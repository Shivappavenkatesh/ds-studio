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
// (docs/SHARING.md) and set DS_STUDIO_PASSWORD (12+ characters): every page and API then needs a sign-in at /login,
// except the Figma plugin endpoints, which are reached by pairing code. Without a password, any request that did
// not come straight from this machine is refused.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.PORT) || 5173;
const page = new URL('dist/index.html', import.meta.url);

// ---------------------------------------------------------------- sharing: password sign-in
const PASSWORD = process.env.DS_STUDIO_PASSWORD ?? '';
if (PASSWORD && PASSWORD.length < 12) {
  console.error('DS_STUDIO_PASSWORD must be at least 12 characters.');
  process.exit(1);
}
const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];
const hostOf = (req) => String(req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
// Reached from another machine: through a proxy such as Tailscale Serve, or by a name that is not this machine's.
const remote = (req) => !LOOPBACK.includes(hostOf(req)) || 'x-forwarded-for' in req.headers || 'tailscale-user-login' in req.headers;
const digest = (s) => createHash('sha256').update(String(s)).digest();
const passDigest = PASSWORD ? digest(PASSWORD) : null;
const LOGIN_TTL = 30 * 24 * 60 * 60 * 1000;
const logins = new Map(); // token → expiry
const cookieToken = (req) => /(?:^|;\s*)ds_session=([A-Za-z0-9_-]{20,})/.exec(String(req.headers.cookie ?? ''))?.[1];
const signedIn = (req) => {
  const t = cookieToken(req);
  const exp = t ? logins.get(t) : undefined;
  if (!exp) return false;
  if (exp < Date.now()) return logins.delete(t), false;
  return true;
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
const loginPage = (msg = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DS Studio · Sign in</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111214;color:#ECEDEE;font:14px/1.5 Inter,system-ui,sans-serif}form{display:grid;gap:12px;width:min(320px,88vw);padding:28px;border:1px solid #2A2C31;border-radius:12px;background:#18191C}h1{margin:0;font-size:20px}label{color:#A1A4AB;font-size:12px}input{height:40px;border:1px solid #3A3D44;border-radius:8px;background:#111214;color:inherit;padding:0 12px;font:inherit}button{height:40px;border:0;border-radius:8px;background:#7C5CFC;color:#fff;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}p{margin:0;color:#F97066;font-size:13px}</style></head>
<body><form method="post" action="/login"><h1>DS Studio</h1><label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>${msg ? `<p role="alert">${msg}</p>` : ''}<button type="submit">Sign in</button></form></body></html>`;
const html = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(body);
};
/** Handles sign-in and refuses what isn't allowed. Returns true when it has answered the request. */
async function gate(req, res, url) {
  if (!PASSWORD) {
    if (!remote(req)) return false;
    html(res, 403, '<p>DS Studio is not shared. Set DS_STUDIO_PASSWORD on the server to share it (see docs/SHARING.md).</p>');
    return true;
  }
  if (url.pathname === '/login') {
    if (req.method === 'POST') {
      const ip = clientIp(req);
      if (blocked(`login:${ip}`)) return html(res, 429, loginPage('Too many attempts. Try again in 15 minutes.')), true;
      const pw = new URLSearchParams(await body(req, 4096)).get('password') ?? '';
      if (!timingSafeEqual(digest(pw), passDigest)) return fail(`login:${ip}`), html(res, 401, loginPage('That password is not right.')), true;
      failures.delete(`login:${ip}`);
      const token = randomBytes(32).toString('base64url');
      logins.set(token, Date.now() + LOGIN_TTL);
      const secure = remote(req) ? '; Secure' : '';
      res.writeHead(303, { location: '/', 'cache-control': 'no-store', 'set-cookie': `ds_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${LOGIN_TTL / 1000}${secure}` });
      res.end();
      return true;
    }
    return html(res, 200, loginPage()), true;
  }
  if (url.pathname === '/logout') {
    const t = cookieToken(req);
    if (t) logins.delete(t);
    res.writeHead(303, { location: '/login', 'set-cookie': 'ds_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
    res.end();
    return true;
  }
  // The Figma plugin can't sign in: its endpoints are reached by pairing code, and guessing codes is throttled.
  const pluginApi = url.pathname.startsWith('/api/figma/') && url.pathname !== '/api/figma/push';
  if (req.method === 'OPTIONS' || pluginApi) {
    if (pluginApi && blocked(`code:${clientIp(req)}`)) return json(res, 429, { error: 'Too many unknown codes. Try again in 15 minutes.' }), true;
    return false;
  }
  if (signedIn(req)) return false;
  if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
    res.writeHead(303, { location: '/login', 'cache-control': 'no-store' });
    res.end();
  } else plain(res, 401, { error: 'Sign in to DS Studio first' });
  return true;
}
const sessions = new Map(); // code → { project, payload, at, pulled, report, rev }
// Pairings survive a server restart, so a Figma file paired yesterday still receives updates.
const store = join(tmpdir(), 'ds-studio-figma-pairings.json');
try {
  for (const [k, v] of JSON.parse(readFileSync(store, 'utf8'))) sessions.set(k, v);
} catch {
  /* first run */
}
let saveTimer = null;
const persist = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      writeFileSync(store, JSON.stringify([...sessions]));
    } catch {
      /* not fatal: pairings just won't survive a restart */
    }
  }, 300);
};
const TTL = 24 * 60 * 60 * 1000;

// Projects: one workspace file, written whole and atomically (to a temp file, then renamed over the old one).
const dataDir = process.env.DS_STUDIO_DATA || join(homedir(), '.ds-studio');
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

// ---------------------------------------------------------------- capture jobs
//   POST /api/capture/start         { sites:[{url,type,brand}], emails:[{src,brand}], max, robots, hcpGate } → { job }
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
    return !!PASSWORD && hosts.includes(u.host.toLowerCase());
  } catch {
    return false;
  }
};
const plain = (res, status, data) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(typeof data === 'string' ? data : JSON.stringify(data));
};
const view = (j) => ({ state: j.state, pages: j.pages, last: j.last, perSite: j.perSite, error: j.error, log: j.log.slice(-8) });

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
    const max = Math.max(1, Math.min(200, Number(data.max) || 40));
    const args = [captureMain, '--out', out, '--max', String(max)];
    for (const s of sites) args.push('--site', `${s.url},${s.type},${s.brand}`);
    for (const e of emails) args.push('--email', `${e.src.trim()},${e.brand}`);
    if (data.robots === false) args.push('--no-robots');
    if (data.hcpGate === false) args.push('--no-hcp-gate');
    // An argument list, not a shell string: nothing in a URL or path is interpreted.
    const child = spawn(process.execPath, args, { cwd: repoRoot, windowsHide: true });
    const hosts = sites.map((s) => new URL(s.url).host);
    const rec = { project: data.project, state: 'running', pages: 0, last: '', perSite: {}, log: [], error: '', out, child, at: Date.now() };
    jobs.set(job, rec);
    let buf = '';
    child.stdout.on('data', (c) => {
      buf += c.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const line of lines) {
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
    if (!s && PASSWORD && url.pathname.startsWith('/api/figma/')) fail(`code:${clientIp(req)}`);
    if (url.pathname === '/api/figma/pull' && req.method === 'GET') {
      if (!s) return json(res, 404, { error: 'Unknown or expired code' });
      s.pulled = true;
      persist();
      return json(res, 200, { project: s.project, payload: s.payload, rev: s.rev });
    }
    if (url.pathname === '/api/figma/report' && req.method === 'POST') {
      if (!s) return json(res, 404, { error: 'Unknown or expired code' });
      const r = JSON.parse(await body(req, 64 * 1024));
      s.report = { file: String(r.file ?? ''), done: Number(r.done) || 0, skipped: Number(r.skipped) || 0, failed: Number(r.failed) || 0, warnings: Number(r.warnings) || 0, checked: Number(r.checked) || 0, mismatches: Number(r.mismatches) || 0, rev: Number(r.rev) || s.rev, at: new Date().toISOString() };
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
      if (!sameOrigin(req) || (!PASSWORD && !LOOPBACK.includes(hostOf(req)))) return plain(res, 403, { error: 'Projects can only be read from DS Studio itself' });
      if (req.method === 'GET') return plain(res, 200, readProjects());
      if (req.method === 'PUT') {
        const data = JSON.parse(await body(req, 200 * 1024 * 1024));
        if (!data?.state || !Array.isArray(data.state.projects)) return plain(res, 400, { error: 'Not a DS Studio workspace' });
        return plain(res, 200, { savedAt: writeProjects(data.state) });
      }
    }
    if (url.pathname.startsWith('/api/capture/')) return await captureApi(req, res, url);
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
createServer(handler).listen(port, '127.0.0.1', () => console.log(`DS Studio: http://localhost:${port}/${PASSWORD ? '  (password sign-in on: ready to share)' : ''}`));
createServer(handler).on('error', () => {}).listen(port, '::1');
