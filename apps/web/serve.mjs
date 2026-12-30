// Serves the built DS Studio web app and the Figma pairing endpoints.
// Usage: npm run web:serve   (PORT=5173 by default; build first with npm run web:build)
//
//   POST /api/figma/push            app → server: { project, payload, code? }  → { code, rev }  (same code again = an update)
//   GET  /api/figma/pull?code=      plugin → server: the payload for that code, and its rev
//   POST /api/figma/report?code=    plugin → server: what was applied, in which file, at which rev
//   POST /api/figma/changes?code=   plugin → server: edits made by hand in Figma since the last apply
//   GET  /api/figma/status?code=    app and plugin → server: { pulled, report, rev, changes, changesAt }
//   GET  /api/projects              app → server: { state, savedAt } (state is null before the first save)
//   PUT  /api/projects              app → server: { state }: the workspace, saved to ~/.ds-studio/projects.json
//                                   (or DS_STUDIO_DATA), so projects outlive the browser they were made in
// Codes last 24 hours after their last use and are kept in a file in the temp folder across restarts.
//
// The server listens on localhost only. To share it with designers elsewhere, put Tailscale Serve in front of it
// (docs/SHARING.md) and create accounts (npm.cmd run web:user -- add <name>). Once there is an account, every page
// and API needs a sign-in at /login, except the Figma plugin endpoints, which are reached by pairing code. People
// manage their sign-in on the Profile page in the app (#/profile):
//
//   GET  /api/me                        { name, accounts, created, changed, devices, minPassword } (name is null when signed out)
//   POST /api/account/password          { current, next, again } → { ok, changed }, or { error, field }; ends the
//                                       account's other sign-ins and gives this device a fresh one
//   POST /api/account/sign-out-others   → { ended }: signs the account out everywhere but this device
//   GET/POST /api/people                owners and admins manage people, roles and project access (see peopleApi)
//
// Roles (src/roles.ts): with accounts, /api/projects returns only the projects a person may see, and a save keeps
// the stored version of any project they may not change, or whose approvals their role may not make.
//
// Guest review (src/guest.ts): a client reviewer approves their assigned items through a secure link, with no account.
//   GET/POST /review/<token>        the review page and its decisions (plain forms, no script); unknown tokens are
//                                   throttled like passwords. Only the token's SHA-256 is stored.
//   POST /api/guest/links           signed in: { project, reviewer } → { url, guest }: the link is shown once
//   POST /api/guest/revoke          signed in: { project, link } → { guest }
//   GET  /api/guest/state?project=  signed in: { guest }: links and decisions, for the Approve screen
// Every save puts the server's guest record back over the browser's, so a stale tab can't undo a decision.
//
// /account (the old address) goes to the Profile page. With no accounts, any request that did not come
// straight from this machine is refused.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MIN_PASSWORD, findUser, logPeople, passwordProblem, randomPassword, readPeopleLog, readUsers, removeUser, setPassword, updateUser, validName, verify } from './accounts.mjs';
import { DEFAULT_ROLE, ROLES, LEVELS, canEdit, canSee, isRole, mergeSave, peopleProblem, roleOf } from './src/roles.ts';
import { decisionProblem, delegate, findLink, guestLabel, linkItems, linkState, makeLink, overlayGuest, recordDecision, revokeLink } from './src/guest.ts';
import { guestPage, notice, previewOf } from './src/guestPage.ts';
import { approvalBlock } from './src/componentDocs.ts';
import { log as logMvp } from './src/mvp.ts';

const port = Number(process.env.PORT) || 5173;
const page = new URL('dist/index.html', import.meta.url);

// ---------------------------------------------------------------- sharing: accounts and sign-in
if (process.env.DS_STUDIO_PASSWORD) console.warn('DS_STUDIO_PASSWORD is no longer used: create accounts with  npm.cmd run web:user -- add <name>');
const accountsOn = () => readUsers().length > 0;
const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];
const hostOf = (req) => String(req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
// Reached from another machine: through a proxy such as Tailscale Serve, or by a name that is not this machine's.
const remote = (req) => !LOOPBACK.includes(hostOf(req)) || 'x-forwarded-for' in req.headers || 'tailscale-user-login' in req.headers;
const LOGIN_TTL = 30 * 24 * 60 * 60 * 1000;
const logins = new Map(); // token → { name, issued, exp }
const cookieToken = (req) => /(?:^|;\s*)ds_session=([A-Za-z0-9_-]{20,})/.exec(String(req.headers.cookie ?? ''))?.[1];
/** The signed-in username, or null. A sign-in ends when it expires, the account is removed or its password changes. */
const whoIs = (req) => {
  const t = cookieToken(req);
  const s = t ? logins.get(t) : undefined;
  if (!s) return null;
  const u = findUser(s.name);
  if (s.exp < Date.now() || !u || s.issued < u.changed) return logins.delete(t), null;
  return s.name;
};
/** Starts a sign-in and returns its cookie. */
const newSession = (req, name) => {
  const token = randomBytes(32).toString('base64url');
  const issued = Date.now();
  logins.set(token, { name, issued, exp: issued + LOGIN_TTL });
  return `ds_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${LOGIN_TTL / 1000}${remote(req) ? '; Secure' : ''}`;
};
/** How many devices are signed in to this account now. */
const live = (s, u = findUser(s.name)) => !!u && s.exp >= Date.now() && s.issued >= u.changed;
const devices = (name) => {
  let n = 0;
  for (const s of logins.values()) if (s.name === name && live(s)) n++;
  return n;
};
// Wrong passwords and unknown pairing codes, per address: 10 in 15 minutes, then a 15-minute wait.
const failures = new Map(); // key → { count, since }
const WINDOW = 15 * 60 * 1000;
const clientIp = (req) => String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress || '';
const blocked = (key) => {
  const f = failures.get(key);
  if (!f || Date.now() - f.since > WINDOW) return false;
  return f.count >= 10;
};
const fail = (key) => {
  const f = failures.get(key);
  if (!f || Date.now() - f.since > WINDOW) failures.set(key, { count: 1, since: Date.now() });
  else f.count++;
};
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// The sign-in page uses the app's own colours and type, light or dark to match the system.
const shell = (title, inner) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>DS Studio · ${title}</title>
<style>:root{color-scheme:light dark;--canvas:light-dark(#F7F7F8,#111214);--surface:light-dark(#FFFFFF,#1A1B1F);--line:light-dark(#E7E7EA,#2D2E35);--line2:light-dark(#D4D5DA,#3A3C44);--ink:light-dark(#17181C,#EDEDF0);--ink2:light-dark(#5C5F66,#A8AAB1);--ink3:light-dark(#8B8E95,#7D8088);--brand:light-dark(#5B4BDB,#8C80F2);--brandSoft:light-dark(#EFEDFF,#272347);--ok:light-dark(#16835A,#4CC38A);--bad:light-dark(#C0362C,#F07167);--badBg:light-dark(#FDECEA,#3A1A18)}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--canvas);color:var(--ink);font:14px/20px Inter,system-ui,sans-serif}
main{width:min(380px,100%);display:grid;gap:20px}.logo{display:flex;gap:10px;align-items:center;font:600 16px/24px Inter,system-ui,sans-serif}.logo i{width:28px;height:28px;border-radius:8px;background:var(--brand);color:#fff;display:grid;place-items:center;font-style:normal;font-size:13px}
form{display:grid;gap:14px;padding:24px;border:1px solid var(--line);border-radius:12px;background:var(--surface);box-shadow:0 1px 3px rgba(23,24,28,.06),0 4px 12px -2px rgba(23,24,28,.04)}
h1{margin:0;font:600 20px/28px Inter,system-ui,sans-serif}.sub{margin:-8px 0 0;color:var(--ink2)}.fld{display:grid;gap:6px}label{font-weight:500;font-size:13px}
.pw{position:relative}input{width:100%;height:40px;border:1px solid var(--line2);border-radius:8px;background:var(--surface);color:inherit;padding:0 12px;font:16px Inter,system-ui,sans-serif}.pw input{padding-right:64px}
input:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.show{position:absolute;right:4px;top:4px;height:32px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:var(--ink2);font:500 13px Inter,system-ui,sans-serif;cursor:pointer}
.go{height:40px;border:0;border-radius:8px;background:var(--brand);color:#fff;font:500 14px Inter,system-ui,sans-serif;cursor:pointer}
.msg{margin:0;padding:8px 12px;border-radius:8px;font-size:13px}.err{background:var(--badBg);color:var(--bad)}.note{background:var(--brandSoft);color:var(--brand)}
.foot{margin:0;color:var(--ink3);font-size:12px;line-height:18px;text-align:center}</style></head><body><main>${inner}</main>
<script>for(const b of document.querySelectorAll('.show'))b.hidden=false,b.addEventListener('click',()=>{const i=b.previousElementSibling,on=i.type==='password';i.type=on?'text':'password';b.textContent=on?'Hide':'Show';b.setAttribute('aria-pressed',String(on))})</script></body></html>`;
const loginPage = (msg = '', name = '', note = '') =>
  shell('Sign in', `<div class="logo"><i aria-hidden="true">◆</i>DS Studio</div><form method="post" action="/login"><h1>Sign in</h1><p class="sub">Use the username and password you were given.</p>${note ? `<p class="msg note" role="status">${escHtml(note)}</p>` : ''}${msg ? `<p class="msg err" role="alert">${escHtml(msg)}</p>` : ''}<div class="fld"><label for="u">Username</label><input id="u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required value="${escHtml(name)}" ${name ? '' : 'autofocus'}></div><div class="fld"><label for="pw">Password</label><div class="pw"><input id="pw" name="password" type="password" autocomplete="current-password" required ${name ? 'autofocus' : ''}><button type="button" class="show" aria-pressed="false" aria-label="Show password" hidden>Show</button></div></div><button type="submit" class="go">Sign in</button></form><p class="foot">Forgot your password? Ask whoever runs DS Studio to reset it.<br>You can change it any time on your Profile page.</p>`);
const html = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(body);
};
/** Handles sign-in and refuses what isn't allowed. Returns true when it has answered the request. */
async function gate(req, res, url) {
  if (!accountsOn()) {
    if (url.pathname === '/api/me') return plain(res, 200, { name: null, accounts: false }), true;
    if (!remote(req)) return false;
    html(res, 403, '<p>DS Studio is not shared. Create an account on the server to share it (see docs/SHARING.md).</p>');
    return true;
  }
  if (url.pathname === '/login') {
    if (req.method === 'POST') {
      const ip = clientIp(req);
      if (blocked(`login:${ip}`)) return html(res, 429, loginPage('Too many attempts. Try again in 15 minutes.')), true;
      const f = new URLSearchParams(await body(req, 4096));
      const name = (f.get('username') ?? '').trim().toLowerCase();
      if (!verify(name, f.get('password') ?? '')) return fail(`login:${ip}`), html(res, 401, loginPage('That username and password don’t match.', name)), true;
      failures.delete(`login:${ip}`);
      res.writeHead(303, { location: '/', 'cache-control': 'no-store', 'set-cookie': newSession(req, name) });
      res.end();
      return true;
    }
    return html(res, 200, loginPage('', '', url.searchParams.has('out') ? 'You’re signed out.' : '')), true;
  }
  if (url.pathname === '/logout') {
    const t = cookieToken(req);
    if (t) logins.delete(t);
    res.writeHead(303, { location: '/login?out', 'set-cookie': 'ds_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
    res.end();
    return true;
  }
  // The Figma plugin can't sign in: its endpoints are reached by pairing code, and guessing codes is throttled.
  const pluginApi = url.pathname.startsWith('/api/figma/') && url.pathname !== '/api/figma/push';
  if (req.method === 'OPTIONS' || pluginApi) {
    if (pluginApi && blocked(`code:${clientIp(req)}`)) return json(res, 429, { error: 'Too many unknown codes. Try again in 15 minutes.' }), true;
    return false;
  }
  const name = whoIs(req);
  if (!name) {
    if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
      res.writeHead(303, { location: '/login', 'cache-control': 'no-store' });
      res.end();
    } else plain(res, 401, { error: 'Sign in to DS Studio first' });
    return true;
  }
  if (url.pathname === '/api/me') {
    const u = findUser(name);
    return plain(res, 200, { name, accounts: true, created: u?.created ?? null, changed: u?.changed ?? null, devices: devices(name), minPassword: MIN_PASSWORD, role: roleOf(u?.role).id, access: u?.access ?? {} }), true;
  }
  if (url.pathname === '/account') {
    res.writeHead(303, { location: '/#/profile', 'cache-control': 'no-store' });
    res.end();
    return true;
  }
  if (url.pathname === '/api/people') return await peopleApi(req, res, name), true;
  if (url.pathname.startsWith('/api/account/')) {
    if (req.method !== 'POST') return plain(res, 405, { error: 'Use POST' }), true;
    if (!sameOrigin(req)) return plain(res, 403, { error: 'Change your sign-in from DS Studio’s own Profile page.' }), true;
    if (url.pathname === '/api/account/sign-out-others') {
      const mine = cookieToken(req);
      let ended = 0;
      for (const [t, s] of logins) if (s.name === name && t !== mine) ended += live(s) ? 1 : 0, logins.delete(t);
      return plain(res, 200, { ended }), true;
    }
    if (url.pathname !== '/api/account/password') return plain(res, 404, { error: 'Not found' }), true;
    const ip = clientIp(req);
    if (blocked(`login:${ip}`)) return plain(res, 429, { error: 'Too many attempts. Try again in 15 minutes.', field: 'current' }), true;
    let f;
    try {
      f = JSON.parse(await body(req, 4096));
    } catch {
      return plain(res, 400, { error: 'Send { current, next, again } as JSON.' }), true;
    }
    const next = String(f?.next ?? '');
    if (!verify(name, String(f?.current ?? ''))) return fail(`login:${ip}`), plain(res, 400, { error: 'Your current password isn’t right.', field: 'current' }), true;
    const problem = passwordProblem(name, next);
    if (problem) return plain(res, 400, { error: problem, field: 'next' }), true;
    if (next !== String(f?.again ?? '')) return plain(res, 400, { error: 'The two new passwords don’t match.', field: 'again' }), true;
    const changed = setPassword(name, next); // ends every other sign-in for this account
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'set-cookie': newSession(req, name) });
    res.end(JSON.stringify({ ok: true, changed }));
    return true;
  }
  return false;
}
// ---------------------------------------------------------------- people, roles and access (src/roles.ts)
const personOf = (name) => {
  const u = name ? findUser(name) : null;
  return u ? { name: u.name, role: isRole(u.role) ? u.role : DEFAULT_ROLE, access: u.access ?? {} } : { name: String(name ?? ''), role: 'viewer', access: {} };
};
const people = () => readUsers().map((u) => personOf(u.name));
const roleLabel = (r) => roleOf(r).label;
const levelLabel = (l) => LEVELS.find((x) => x.id === l)?.label ?? l;
/**
 *   GET  /api/people   owners and admins: { people, projects, roles, levels, log }
 *   POST /api/people   { op: add | role | access | reset | remove, name, role?, project?, level? }
 *                      → { ok, password? } (a new or reset password is shown once), or { error }
 */
async function peopleApi(req, res, name) {
  const me = personOf(name);
  if (!roleOf(me.role).people) return plain(res, 403, { error: 'Only owners and admins manage people.' });
  if (!sameOrigin(req)) return plain(res, 403, { error: 'Manage people from DS Studio itself.' });
  const projectName = (id) => {
    const p = (readProjects().state?.projects ?? []).find((x) => x.id === id);
    return p ? `${p.client} — ${p.project}` : id;
  };
  if (req.method === 'GET') {
    const projects = (readProjects().state?.projects ?? []).filter((p) => !p.hidden).map((p) => ({ id: p.id, client: p.client, project: p.project }));
    const list = readUsers().map((u) => ({ ...personOf(u.name), created: u.created ?? null, changed: u.changed ?? null, devices: devices(u.name) }));
    return plain(res, 200, { me: me.name, people: list, projects, roles: ROLES, levels: LEVELS, log: readPeopleLog().slice(-100).reverse() });
  }
  if (req.method !== 'POST') return plain(res, 405, { error: 'Use GET or POST' });
  let op;
  try {
    op = JSON.parse(await body(req, 4096));
  } catch {
    return plain(res, 400, { error: 'Send the change as JSON.' });
  }
  op = { ...op, name: String(op?.name ?? '').trim().toLowerCase() };
  if (op.op === 'add' && !validName(op.name)) return plain(res, 400, { error: 'Usernames are 2–32 characters: lowercase letters, digits, dot, dash or underscore.' });
  if (!['add', 'role', 'access', 'reset', 'remove'].includes(op.op)) return plain(res, 400, { error: 'Unknown change.' });
  const why = peopleProblem(me, people(), op);
  if (why) return plain(res, 400, { error: why });
  if (op.op === 'add') {
    const password = randomPassword();
    setPassword(op.name, password);
    updateUser(op.name, { role: op.role });
    logPeople(me.name, `Added ${op.name} as ${roleLabel(op.role)}`);
    return plain(res, 200, { ok: true, password });
  }
  if (op.op === 'role') {
    const before = personOf(op.name).role;
    updateUser(op.name, { role: op.role });
    logPeople(me.name, `Changed ${op.name} from ${roleLabel(before)} to ${roleLabel(op.role)}`);
    return plain(res, 200, { ok: true });
  }
  if (op.op === 'access') {
    updateUser(op.name, { access: { [op.project]: op.level } });
    logPeople(me.name, op.level === null ? `Set ${op.name}’s access to ${projectName(op.project)} back to their role’s default` : `Gave ${op.name} ${levelLabel(op.level)} access to ${projectName(op.project)}`);
    return plain(res, 200, { ok: true });
  }
  if (op.op === 'reset') {
    const password = randomPassword();
    setPassword(op.name, password); // ends that person's sign-ins
    logPeople(me.name, `Reset ${op.name}’s password`);
    return plain(res, 200, { ok: true, password });
  }
  removeUser(op.name);
  for (const [t, s] of logins) if (s.name === op.name) logins.delete(t);
  logPeople(me.name, `Removed ${op.name}`);
  return plain(res, 200, { ok: true });
}
const sessions = new Map(); // code → { project, payload, at, pulled, report, rev }
// Pairings survive a server restart, so a Figma file paired yesterday still receives updates. They live in the data
// folder, beside the projects: the system temp folder gets cleaned. A store left there by an older version is read once.
const dataDir = process.env.DS_STUDIO_DATA || join(homedir(), '.ds-studio');
const store = join(dataDir, 'figma-pairings.json');
for (const file of [store, join(tmpdir(), 'ds-studio-figma-pairings.json')]) {
  try {
    for (const [k, v] of JSON.parse(readFileSync(file, 'utf8'))) sessions.set(k, v);
    break;
  } catch {
    /* not there: first run */
  }
}
let saveTimer = null;
const persist = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      mkdirSync(dataDir, { recursive: true });
      writeFileSync(store, JSON.stringify([...sessions]));
    } catch {
      /* not fatal: pairings just won't survive a restart */
    }
  }, 300);
};
const TTL = 24 * 60 * 60 * 1000;

// Projects: one workspace file, written whole and atomically (to a temp file, then renamed over the old one).
const projectsFile = join(dataDir, 'projects.json');
const readProjects = () => {
  try {
    return JSON.parse(readFileSync(projectsFile, 'utf8'));
  } catch {
    return { state: null, savedAt: null };
  }
};
const writeProjects = (state) => {
  mkdirSync(dataDir, { recursive: true });
  const savedAt = new Date().toISOString();
  const tmp = `${projectsFile}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify({ state, savedAt }));
  renameSync(tmp, projectsFile);
  return savedAt;
};
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L

const newCode = () => {
  for (;;) {
    const code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    if (!sessions.has(code)) return code;
  }
};
const body = (req, limit = 30 * 1024 * 1024) =>
  new Promise((ok, no) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        no(new Error('too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => ok(Buffer.concat(chunks).toString('utf8')));
    req.on('error', no);
  });
// The plugin's UI runs in a sandboxed iframe (origin "null"), so the API answers any origin.
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const json = (res, status, data) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors });
  res.end(JSON.stringify(data));
};

// ---------------------------------------------------------------- guest review (src/guest.ts)
const sha = (t) => createHash('sha256').update(t).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');
/** The project and link a token opens, read fresh from the store. */
const byToken = (token) => {
  const data = readProjects();
  const hash = sha(token);
  for (const p of data.state?.projects ?? []) {
    const l = p?.mvp ? findLink(p.mvp, hash) : null;
    if (l) return { data, p, m: p.mvp, l };
  }
  return null;
};
/** The address a link is opened at: the page that asked for it (the shared https address, or localhost). */
const originOf = (req) => {
  const o = req.headers.origin;
  if (o && o !== 'null') return o;
  return `${remote(req) ? 'https' : 'http'}://${req.headers['x-forwarded-host'] ?? req.headers.host}`;
};
// The token is in the address: never send it on as a referrer, never index the page, run no script.
const GUEST_HEADERS = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src data: https:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" };
const guestHtml = (res, status, page, extra = {}) => {
  res.writeHead(status, { ...GUEST_HEADERS, ...extra });
  res.end(page);
};
const GUEST_DONE = { ok: { tone: 'ok', text: 'Approved. It’s recorded with your name, the time and the version you saw.' }, no: { tone: 'note', text: 'Sent to the designer. The item comes back here, marked “Changed”, once it’s revised.' } };
async function guestRoute(req, res, url) {
  const ip = clientIp(req);
  if (!accountsOn() && remote(req)) return guestHtml(res, 403, notice('Not shared', 'This DS Studio is not shared yet.'));
  if (blocked(`guest:${ip}`)) return guestHtml(res, 429, notice('Too many attempts', 'Try again in 15 minutes.'));
  const token = /^\/review\/([A-Za-z0-9_-]{40,64})$/.exec(url.pathname)?.[1];
  // Read the form before the store: nothing may wait between reading the store and writing it back, or a save
  // that lands in between would be lost.
  const form = req.method === 'POST' && token ? new URLSearchParams(await body(req, 16 * 1024)) : null;
  const found = token ? byToken(token) : null;
  if (!found) {
    fail(`guest:${ip}`);
    return guestHtml(res, 404, notice('Link not found', 'This review link isn’t valid. Check you copied all of it, or ask whoever sent it for a new one.'));
  }
  const { data, p, m, l } = found;
  const action = `/review/${token}`;
  const show = (status, o = {}) => guestHtml(res, status, guestPage(p.client, m, l, action, o));
  if (req.method === 'GET') {
    if (linkState(l) === 'live') {
      l.opened = (l.opened ?? 0) + 1;
      l.lastSeen = new Date().toISOString();
      writeProjects(data.state);
    }
    const r = url.searchParams.get('r');
    return show(200, r && GUEST_DONE[r] ? { msg: GUEST_DONE[r] } : {});
  }
  if (req.method !== 'POST') return guestHtml(res, 405, notice('Not allowed', 'Use the review page.'));
  if (!sameOrigin(req)) return show(403, { msg: { tone: 'err', text: 'Send your decision from this page.' } });
  const f = form ?? new URLSearchParams();
  const at = new Date().toISOString();
  if (f.get('op') === 'delegate') {
    const t2 = newToken();
    const next = delegate(m, l, f.get('name') ?? '', sha(t2), { id: randomUUID(), at });
    if (typeof next === 'string') return show(400, { msg: { tone: 'err', text: next } });
    logMvp(m, `${l.name} passed their review to ${next.name} (guest link)`);
    writeProjects(data.state);
    return show(200, { msg: { tone: 'ok', text: `Your review is passed to ${next.name}.` }, passed: { name: next.name, url: `${originOf(req)}/review/${t2}` } });
  }
  const item = f.get('item') ?? '';
  const ok = f.get('decision') === 'ok';
  const note = f.get('note') ?? '';
  const why = decisionProblem(m, l, item, ok, note);
  if (why) return show(400, { msg: { tone: 'err', text: why } });
  const d = m.discovery;
  const pv = d ? previewOf(m, d, l, item) : null;
  if (!pv) return show(400, { msg: { tone: 'err', text: 'That item can’t be shown right now. Try again later.' } });
  // The record says which version was approved: if it changed while the page was open, look again first.
  if (f.get('fp') !== pv.fp) return show(409, { msg: { tone: 'err', text: 'This item changed while you had the page open. Look at the new version, then decide.' } });
  const block = ok ? approvalBlock(m, d, item, l.name) : null;
  if (block) return show(400, { msg: { tone: 'err', text: `It can’t be approved yet: ${block}. Ask ${l.by}.` } });
  const ua = String(req.headers['user-agent'] ?? '');
  recordDecision(m, { id: randomUUID(), link: l.id, item, ok, note, by: l.name, at, fp: pv.fp, device: /Mobi|Android|iPhone|iPad/i.test(ua) ? 'phone' : 'desktop' });
  const label = guestLabel(linkItems(m, l).find((x) => x.item.id === item)?.item ?? { id: item, area: 'components', name: item });
  logMvp(m, `${l.name} ${ok ? 'approved' : 'requested changes to'} ${label} (guest link)`);
  writeProjects(data.state);
  res.writeHead(303, { location: `${action}?r=${ok ? 'ok' : 'no'}#i-${encodeURIComponent(item)}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
  res.end();
}
/** The designer's side: make, revoke and read links. Signed in (the gate has checked), from DS Studio itself. */
async function guestApi(req, res, url) {
  if (!sameOrigin(req) || (!accountsOn() && !LOOPBACK.includes(hostOf(req)))) return plain(res, 403, { error: 'Only DS Studio itself can manage review links' });
  const me = accountsOn() ? personOf(whoIs(req)) : null;
  let data = readProjects();
  const find = (id) => (data.state?.projects ?? []).find((x) => x?.id === id && x.mvp);
  if (url.pathname === '/api/guest/state' && req.method === 'GET') {
    const p = find(url.searchParams.get('project'));
    if (!p || (me && !canSee(me, p.id))) return plain(res, 404, { error: 'No such project' });
    return plain(res, 200, { guest: p.mvp.guest ?? null });
  }
  if (req.method !== 'POST') return plain(res, 405, { error: 'Use POST' });
  let r;
  try {
    r = JSON.parse(await body(req, 4096));
  } catch {
    return plain(res, 400, { error: 'Send JSON.' });
  }
  data = readProjects(); // fresh, so nothing waits between reading the store and writing it back
  const p = find(String(r?.project ?? ''));
  if (!p || (me && !canSee(me, p.id))) return plain(res, 404, { error: 'No such project' });
  if (me && !canEdit(me, p.id)) return plain(res, 403, { error: 'You need edit access to send or end review links.' });
  const by = me?.name ?? 'Designer';
  if (url.pathname === '/api/guest/links') {
    const token = newToken();
    const link = makeLink(p.mvp, String(r.reviewer ?? ''), sha(token), by, { id: randomUUID() });
    if (!link) return plain(res, 400, { error: 'Nothing of theirs is waiting for review: send their items for review first.' });
    logMvp(p.mvp, `${by} sent ${link.name} a review link for ${link.items.length} item${link.items.length === 1 ? '' : 's'}`);
    writeProjects(data.state);
    return plain(res, 200, { url: `${originOf(req)}/review/${token}`, link: link.id, guest: p.mvp.guest });
  }
  if (url.pathname === '/api/guest/revoke') {
    if (!revokeLink(p.mvp, String(r.link ?? ''), by)) return plain(res, 400, { error: 'That link has already ended.' });
    logMvp(p.mvp, `${by} ended a review link`);
    writeProjects(data.state);
    return plain(res, 200, { guest: p.mvp.guest });
  }
  return plain(res, 404, { error: 'Not found' });
}

// ---------------------------------------------------------------- capture jobs
//   POST /api/capture/start         { sites:[{url,type,brand}], emails:[{src,brand}], max, sitemap, robots, hcpGate } → { job }
//   GET  /api/capture/status?job=   { state, pages, last, perSite, error, log }
//   GET  /api/capture/result?job=   the capture file, once state is "done"
//   POST /api/capture/cancel?job=
// Runs the capture tool (apps/capture) as a child process on this machine. These endpoints send no CORS headers
// and refuse requests from other origins, so a web page elsewhere cannot start a crawl through this server.
const captureMain = fileURLToPath(new URL('../capture/src/main.ts', import.meta.url));
const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const jobs = new Map(); // job → { state, pages, last, perSite, log, error, out, child, at }
const SITE_TYPES = ['corporate', 'hcp', 'patient', 'support'];
const sameOrigin = (req) => {
  const o = req.headers.origin;
  if (!o) return true;
  try {
    const u = new URL(o);
    if (LOOPBACK.includes(u.hostname) && Number(u.port || 80) === port) return true;
    // Shared (signed in through Tailscale Serve): the page's own address, as the proxy passed it on.
    const hosts = [req.headers.host, req.headers['x-forwarded-host']].filter(Boolean).map((h) => String(h).toLowerCase());
    return accountsOn() && hosts.includes(u.host.toLowerCase());
  } catch {
    return false;
  }
};
const plain = (res, status, data) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(typeof data === 'string' ? data : JSON.stringify(data));
};
const view = (j) => ({ state: j.state, pages: j.pages, skipped: j.skipped, last: j.last, perSite: j.perSite, error: j.error, log: j.log.slice(-8) });

/** A path glob from the app: starts with /, and has no comma or bar (they separate fields in --site). */
const okPath = (x) => typeof x === 'string' && x.startsWith('/') && x.length <= 200 && !/[,|\s]/.test(x);
/** --site url,type,brand plus the site's own scope, if it has one. Values are validated, never passed to a shell. */
function siteArg(s) {
  const f = [s.url, s.type, s.brand];
  const sc = s.scope && typeof s.scope === 'object' ? s.scope : null;
  if (sc) {
    if (sc.all === true) f.push('all');
    if (Number.isFinite(Number(sc.max)) && Number(sc.max) > 0) f.push(`max=${Math.max(1, Math.min(500, Math.round(Number(sc.max))))}`);
    for (const k of ['include', 'exclude']) {
      const paths = Array.isArray(sc[k]) ? sc[k].filter(okPath).slice(0, 20) : [];
      if (paths.length) f.push(`${k}=${paths.join('|')}`);
    }
  }
  return f.join(',');
}

async function captureApi(req, res, url) {
  if (!sameOrigin(req)) return plain(res, 403, { error: 'Capture can only be started from DS Studio itself' });
  const id = url.searchParams.get('job') ?? '';
  const j = jobs.get(id);
  if (url.pathname === '/api/capture/start' && req.method === 'POST') {
    const data = JSON.parse(await body(req, 256 * 1024));
    const sites = (Array.isArray(data.sites) ? data.sites : []).filter((s) => {
      try {
        return /^https?:$/.test(new URL(s.url).protocol) && SITE_TYPES.includes(s.type) && typeof s.brand === 'string' && s.brand;
      } catch {
        return false;
      }
    });
    const emails = (Array.isArray(data.emails) ? data.emails : []).filter((e) => typeof e.src === 'string' && e.src.trim() && typeof e.brand === 'string' && e.brand);
    if (!sites.length && !emails.length) return plain(res, 400, { error: 'No sites or emails to capture' });
    for (const [k, old] of jobs) if (old.state === 'running' && old.project === data.project) old.child.kill(), jobs.delete(k);
    const job = randomUUID();
    const out = join(tmpdir(), `ds-studio-capture-${job}.json`);
    const max = Math.max(1, Math.min(500, Number(data.max) || 40));
    const args = [captureMain, '--out', out, '--max', String(max)];
    for (const s of sites) args.push('--site', siteArg(s));
    for (const e of emails) args.push('--email', `${e.src.trim()},${e.brand}`);
    if (data.robots === false) args.push('--no-robots');
    if (data.sitemap === true) args.push('--sitemap');
    if (data.hcpGate === false) args.push('--no-hcp-gate');
    // An argument list, not a shell string: nothing in a URL or path is interpreted.
    const child = spawn(process.execPath, args, { cwd: repoRoot, windowsHide: true });
    const hosts = sites.map((s) => new URL(s.url).host);
    const rec = { project: data.project, state: 'running', pages: 0, skipped: 0, last: '', perSite: {}, log: [], error: '', out, child, at: Date.now() };
    jobs.set(job, rec);
    let buf = '';
    child.stdout.on('data', (c) => {
      buf += c.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const line of lines) {
        const k = /^\s*skip\s+(\S+)\s+(\S+)$/.exec(line);
        if (k) {
          rec.skipped += 1;
          continue;
        }
        const m = /^\s*(\d+)\s+(\S+)$/.exec(line);
        if (m) {
          rec.pages = Number(m[1]);
          rec.last = m[2];
          let key = m[2].startsWith('email://') ? m[2].split('/').slice(0, 3).join('/') : '';
          if (!key) {
            try {
              key = hosts.find((h) => new URL(m[2]).host === h) ?? new URL(m[2]).host;
            } catch {
              key = m[2];
            }
          }
          rec.perSite[key] = (rec.perSite[key] ?? 0) + 1;
        } else if (line.trim()) rec.log.push(line.trim());
      }
    });
    child.stderr.on('data', (c) => rec.log.push(...c.toString().split(/\r?\n/).filter((x) => x.trim())));
    child.on('close', (codeNum) => {
      if (rec.state !== 'running') return;
      rec.state = codeNum === 0 ? 'done' : 'failed';
      if (codeNum !== 0) rec.error = rec.log.slice(-3).join(' · ') || `Capture stopped (exit ${codeNum})`;
    });
    child.on('error', (e) => {
      rec.state = 'failed';
      rec.error = String(e.message ?? e);
    });
    return plain(res, 200, { job });
  }
  if (!j) return plain(res, 404, { error: 'Unknown capture job (the server may have restarted)' });
  if (url.pathname === '/api/capture/status' && req.method === 'GET') return plain(res, 200, view(j));
  if (url.pathname === '/api/capture/result' && req.method === 'GET') {
    if (j.state !== 'done') return plain(res, 409, { error: 'Capture not finished' });
    return plain(res, 200, await readFile(j.out, 'utf8'));
  }
  if (url.pathname === '/api/capture/cancel' && req.method === 'POST') {
    if (j.state === 'running') (j.state = 'failed'), (j.error = 'Cancelled'), j.child.kill();
    return plain(res, 200, { ok: true });
  }
  return plain(res, 404, { error: 'Not found' });
}

const handler = async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${port}`);
  const now = Date.now();
  for (const [k, s] of sessions) if (now - s.at > TTL) sessions.delete(k);
  try {
    // A guest reviewer has no account: the link is the key.
    if (url.pathname.startsWith('/review/')) return await guestRoute(req, res, url);
    if (await gate(req, res, url)) return;
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors);
      return res.end();
    }
    if (url.pathname === '/api/figma/push' && req.method === 'POST') {
      const data = JSON.parse(await body(req));
      if (data?.payload?.format !== 'ds-studio/ops@1') return json(res, 400, { error: 'Not a DS Studio library' });
      // A project keeps its code: sending again replaces the library under the same code and bumps rev,
      // so a plugin that is already paired sees "update available" instead of needing a new code.
      const prev = typeof data.code === 'string' ? sessions.get(data.code.toUpperCase()) : undefined;
      const code = prev ? data.code.toUpperCase() : newCode();
      const rev = prev ? prev.rev + 1 : 1;
      sessions.set(code, { project: String(data.project ?? 'Design system'), payload: data.payload, at: now, pulled: false, report: null, rev });
      persist();
      return json(res, 200, { code, rev });
    }
    const code = (url.searchParams.get('code') ?? '').toUpperCase();
    const s = sessions.get(code);
    if (!s && accountsOn() && url.pathname.startsWith('/api/figma/')) fail(`code:${clientIp(req)}`);
    if (url.pathname === '/api/figma/pull' && req.method === 'GET') {
      if (!s) return json(res, 404, { error: 'Unknown or expired code' });
      s.pulled = true;
      persist();
      return json(res, 200, { project: s.project, payload: s.payload, rev: s.rev });
    }
    if (url.pathname === '/api/figma/report' && req.method === 'POST') {
      if (!s) return json(res, 404, { error: 'Unknown or expired code' });
      const r = JSON.parse(await body(req, 64 * 1024));
      // What the plugin found when it re-read the file: counts, plus the first lines of what failed or doesn't match,
      // so whoever sent the library sees them in DS Studio. rev says which update the plugin had loaded.
      const issues = (Array.isArray(r.issues) ? r.issues : []).slice(0, 50).map((x) => String(x ?? '').slice(0, 300));
      s.report = { kind: r.kind === 'verify' ? 'verify' : 'apply', file: String(r.file ?? '').slice(0, 300), done: Number(r.done) || 0, skipped: Number(r.skipped) || 0, failed: Number(r.failed) || 0, warnings: Number(r.warnings) || 0, checked: Number(r.checked) || 0, mismatches: Number(r.mismatches) || 0, issues, rev: Number(r.rev) || s.rev, version: Number(r.version) || null, at: new Date().toISOString() };
      persist();
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/figma/changes' && req.method === 'POST') {
      if (!s) return json(res, 404, { error: 'Unknown or expired code' });
      const r = JSON.parse(await body(req, 2 * 1024 * 1024));
      const str = (v) => String(v ?? '').slice(0, 300);
      s.changes = (Array.isArray(r.changes) ? r.changes : []).slice(0, 2000).map((c) => ({ key: str(c.key), kind: str(c.kind), label: str(c.label), from: str(c.from), to: str(c.to), ...(c.set ? { set: str(c.set), variant: str(c.variant) } : {}) }));
      s.changesAt = new Date().toISOString();
      if (r.file) s.file = str(r.file);
      persist();
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/figma/status' && req.method === 'GET') {
      if (!s) return json(res, 404, { error: 'Unknown or expired code' });
      s.at = now; // a project that is still being worked on keeps its code
      return json(res, 200, { pulled: s.pulled, report: s.report, rev: s.rev, changes: s.changes ?? null, changesAt: s.changesAt ?? null });
    }
    if (url.pathname === '/api/projects') {
      // Client work: no CORS headers, and only DS Studio itself may read or write it: reached by a loopback name,
      // or, when shared, by a signed-in designer (the gate above has already checked the sign-in).
      if (!sameOrigin(req) || (!accountsOn() && !LOOPBACK.includes(hostOf(req)))) return plain(res, 403, { error: 'Projects can only be read from DS Studio itself' });
      // With accounts, each person reads only the projects they may see, and a save changes only what they may change.
      const me = accountsOn() ? personOf(whoIs(req)) : null;
      if (req.method === 'GET') {
        const data = readProjects();
        if (!me || !data.state) return plain(res, 200, data);
        const all = data.state.projects ?? [];
        return plain(res, 200, { ...data, state: { ...data.state, projects: all.filter((x) => canSee(me, x.id)) }, deny: all.filter((x) => !canSee(me, x.id)).map((x) => x.id), create: roleOf(me.role).create });
      }
      if (req.method === 'PUT') {
        const data = JSON.parse(await body(req, 200 * 1024 * 1024));
        if (!data?.state || !Array.isArray(data.state.projects)) return plain(res, 400, { error: 'Not a DS Studio workspace' });
        const stored = readProjects().state;
        overlayGuest(stored?.projects ?? [], data.state.projects); // the server's guest record wins
        if (!me) return plain(res, 200, { savedAt: writeProjects(data.state) });
        const merged = mergeSave(me, stored?.projects ?? [], data.state.projects);
        const savedAt = writeProjects({ ...(stored ?? {}), ...data.state, projects: merged.projects });
        return plain(res, 200, { savedAt, refused: merged.refused });
      }
    }
    if (url.pathname.startsWith('/api/capture/')) return await captureApi(req, res, url);
    if (url.pathname.startsWith('/api/guest/')) return await guestApi(req, res, url);
    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(await readFile(page));
    }
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  } catch (e) {
    json(res, 400, { error: String(e?.message ?? e) });
  }
};
// Loopback only, IPv4 and IPv6, so "localhost" works whichever the browser or Figma picks.
createServer(handler).listen(port, '127.0.0.1', () => console.log(`DS Studio: http://localhost:${port}/${accountsOn() ? `  (sign-in on: ${readUsers().length} account${readUsers().length === 1 ? '' : 's'})` : ''}`));
createServer(handler).on('error', () => {}).listen(port, '::1');
