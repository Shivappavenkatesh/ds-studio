/**
 * Sharing the server: once an account exists, pages and APIs need a sign-in, the Figma plugin endpoints still work
 * by pairing code, wrong passwords are throttled, and people manage their sign-in from the Profile page. With no
 * accounts, requests that did not come straight from this machine are refused. Starts the real server on spare
 * ports with throwaway data folders.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { request } from 'node:http';

const serve = fileURLToPath(new URL('../serve.mjs', import.meta.url));
const users = fileURLToPath(new URL('../users.mjs', import.meta.url));
const withAccounts = mkdtempSync(join(tmpdir(), 'ds-studio-serve-test-'));
const noAccounts = mkdtempSync(join(tmpdir(), 'ds-studio-serve-test-'));
const children: ChildProcess[] = [];
after(() => {
  for (const c of children) c.kill();
  rmSync(withAccounts, { recursive: true, force: true });
  rmSync(noAccounts, { recursive: true, force: true });
});

const cli = (args: string[]) => execFileSync(process.execPath, [users, ...args], { env: { ...process.env, DS_STUDIO_DATA: withAccounts }, encoding: 'utf8', stdio: 'pipe' });
/** Creates an account with the command-line tool and returns its generated password. */
function addUser(name: string): string {
  const out = cli(['add', name]);
  const pw = /Password: (\S+)/.exec(out)?.[1];
  assert.ok(pw, out);
  return pw;
}

async function start(port: number, data: string) {
  const env = { ...process.env, PORT: String(port), DS_STUDIO_DATA: data, DS_STUDIO_PASSWORD: '' };
  const child = spawn(process.execPath, [serve], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  await new Promise<void>((ok, no) => {
    child.stdout!.on('data', (c) => String(c).includes('DS Studio:') && ok());
    child.on('exit', (code) => no(new Error(`server exited ${code}`)));
  });
  return `http://127.0.0.1:${port}`;
}

// fetch() won't send a custom Host header, so requests "through Tailscale Serve" go out raw.
function raw(base: string, path: string, o: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  return new Promise<{ status: number; cookie: string; text: string }>((ok, no) => {
    const r = request(base + path, { method: o.method ?? 'GET', headers: { ...(o.body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}), ...o.headers } }, (res) => {
      let text = '';
      res.on('data', (c) => (text += c));
      res.on('end', () => ok({ status: res.statusCode ?? 0, cookie: String(res.headers['set-cookie'] ?? ''), text }));
    });
    r.on('error', no);
    r.end(o.body);
  });
}
const form = (o: Record<string, string>) => new URLSearchParams(o).toString();
const signIn = async (base: string, username: string, password: string, headers: Record<string, string> = {}) => {
  const r = await raw(base, '/login', { method: 'POST', headers, body: form({ username, password }) });
  return { ...r, session: r.cookie.split(';')[0] ?? '' };
};

const testPw = addUser('test');
const otherPw = addUser('designer.two');

test('the command line makes readable random passwords and refuses duplicates and bad names', () => {
  assert.match(testPw, /^[a-z2-9]{5}(-[a-z2-9]{5}){3}$/);
  assert.notEqual(testPw, otherPw);
  assert.throws(() => cli(['add', 'test']));
  assert.throws(() => cli(['add', 'Bad Name!']));
  const list = cli(['list']);
  assert.match(list, /^test /m);
  assert.match(list, /^designer\.two /m);
  assert.ok(!list.includes(testPw));
});

test('with accounts: everything but the plugin endpoints needs a sign-in', async () => {
  const base = await start(5291, withAccounts);
  assert.equal((await raw(base, '/')).status, 303);
  assert.equal((await raw(base, '/api/projects')).status, 401);
  assert.equal((await raw(base, '/account')).status, 303);
  assert.equal((await raw(base, '/api/figma/pull?code=ZZZZZZ')).status, 404); // the plugin can't sign in, but still gets through

  assert.equal((await signIn(base, 'test', 'not-the-password')).status, 401);
  assert.equal((await signIn(base, 'nobody', testPw)).status, 401);
  assert.equal((await signIn(base, 'test', otherPw)).status, 401); // another account's password

  const ok = await signIn(base, 'TEST', testPw); // usernames aren't case-sensitive
  assert.equal(ok.status, 303);
  assert.match(ok.cookie, /^ds_session=[A-Za-z0-9_-]{20,}; HttpOnly; SameSite=Strict/);
  assert.doesNotMatch(ok.cookie, /Secure/); // on this machine, over http
  const me = await raw(base, '/api/me', { headers: { cookie: ok.session } });
  assert.deepEqual([JSON.parse(me.text).name, JSON.parse(me.text).accounts], ['test', true]);
  assert.equal((await raw(base, '/api/projects', { headers: { cookie: ok.session } })).status, 200);

  // Through Tailscale Serve: the cookie is Secure.
  const shared = { host: 'laptop.tailnet.ts.net:8443', 'x-forwarded-for': '100.64.0.7' };
  assert.equal((await raw(base, '/api/projects', { headers: { ...shared, cookie: ok.session } })).status, 200);
  assert.match((await signIn(base, 'designer.two', otherPw, shared)).cookie, /; Secure$/);

  assert.equal((await raw(base, '/logout', { headers: { cookie: ok.session } })).status, 303);
  assert.equal((await raw(base, '/api/projects', { headers: { cookie: ok.session } })).status, 401);
});

test('the Profile page: details, changing your own password, signing out other devices', async () => {
  const base = await start(5292, withAccounts);
  const a = await signIn(base, 'designer.two', otherPw);
  const b = await signIn(base, 'designer.two', otherPw); // the same person on another device
  const me = JSON.parse((await raw(base, '/api/me', { headers: { cookie: a.session } })).text);
  assert.equal(me.name, 'designer.two');
  assert.equal(me.devices, 2);
  assert.equal(me.minPassword, 12);
  assert.ok(Date.parse(me.created) > 0 && me.changed > 0);
  const old = await raw(base, '/account', { headers: { cookie: a.session } });
  assert.equal(old.status, 303); // the old address goes to the in-app Profile page

  const post = (fields: Record<string, string>, extra: Record<string, string> = {}) =>
    raw(base, '/api/account/password', { method: 'POST', headers: { cookie: a.session, 'content-type': 'application/json', ...extra }, body: JSON.stringify(fields) });
  const err = async (fields: Record<string, string>) => {
    const r = await post(fields);
    assert.equal(r.status, 400);
    return JSON.parse(r.text) as { error: string; field: string };
  };
  const next = 'a-new-long-password-2026';
  assert.deepEqual(await err({ current: 'wrong', next, again: next }), { error: 'Your current password isn’t right.', field: 'current' });
  assert.equal((await err({ current: otherPw, next, again: next + 'x' })).field, 'again');
  assert.match((await err({ current: otherPw, next: 'short', again: 'short' })).error, /at least 12/);
  assert.match((await err({ current: otherPw, next: 'designer.two-123', again: 'designer.two-123' })).error, /username/);
  assert.equal((await post({ current: otherPw, next, again: next }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await raw(base, '/api/account/password', { method: 'POST', body: '{}' })).status, 401); // signed out

  await new Promise((r) => setTimeout(r, 5)); // sessions issued in the same millisecond as the change would survive it
  const done = await post({ current: otherPw, next, again: next });
  assert.equal(done.status, 200);
  assert.equal(JSON.parse(done.text).ok, true);
  const fresh = done.cookie.split(';')[0] ?? '';
  assert.equal((await raw(base, '/api/me', { headers: { cookie: fresh } })).status, 200); // this device stays signed in
  assert.equal((await raw(base, '/api/me', { headers: { cookie: b.session } })).status, 401); // the other is signed out
  assert.equal((await signIn(base, 'designer.two', otherPw)).status, 401);

  // Signing out other devices keeps this one.
  const c = await signIn(base, 'designer.two', next);
  assert.equal(JSON.parse((await raw(base, '/api/me', { headers: { cookie: fresh } })).text).devices, 2);
  const ended = await raw(base, '/api/account/sign-out-others', { method: 'POST', headers: { cookie: fresh } });
  assert.deepEqual(JSON.parse(ended.text), { ended: 1 });
  assert.equal((await raw(base, '/api/me', { headers: { cookie: c.session } })).status, 401);
  assert.equal((await raw(base, '/api/me', { headers: { cookie: fresh } })).status, 200);
  assert.equal((await raw(base, '/api/account/sign-out-others', { headers: { cookie: fresh } })).status, 405);

  // Signing out lands on the sign-in page, which says so.
  const out = await raw(base, '/logout', { headers: { cookie: fresh } });
  assert.equal(out.status, 303);
  assert.match((await raw(base, '/login?out')).text, /You’re signed out/);
});

test('wrong passwords and unknown codes are throttled per address', async () => {
  const base = await start(5293, withAccounts);
  const from = { 'x-forwarded-for': '100.64.0.9', host: 'laptop.tailnet.ts.net' };
  for (let i = 0; i < 10; i++) await signIn(base, 'test', `guess-${i}`, from);
  assert.equal((await signIn(base, 'test', testPw, from)).status, 429); // even the right password waits
  assert.equal((await signIn(base, 'test', testPw)).status, 303); // another address is not blocked

  for (let i = 0; i < 10; i++) await raw(base, `/api/figma/pull?code=AAAAA${i}`, { headers: from });
  assert.equal((await raw(base, '/api/figma/pull?code=BBBBBB', { headers: from })).status, 429);
});

test('with no accounts: only this machine is served', async () => {
  const base = await start(5294, noAccounts);
  assert.equal((await raw(base, '/api/projects')).status, 200);
  assert.deepEqual(JSON.parse((await raw(base, '/api/me')).text), { name: null, accounts: false });
  assert.equal((await raw(base, '/api/projects', { headers: { host: 'laptop.tailnet.ts.net' } })).status, 403);
  assert.equal((await raw(base, '/api/projects', { headers: { 'x-forwarded-for': '100.64.0.7' } })).status, 403);
});
