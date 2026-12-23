/**
 * Sharing the server: with DS_STUDIO_PASSWORD set, pages and APIs need a sign-in, the Figma plugin endpoints
 * still work by pairing code, and wrong passwords are throttled. Without a password, requests that did not come
 * straight from this machine are refused. Starts the real server on spare ports with a throwaway data folder.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { request } from 'node:http';

const serve = fileURLToPath(new URL('../serve.mjs', import.meta.url));
const data = mkdtempSync(join(tmpdir(), 'ds-studio-serve-test-'));
const children: ChildProcess[] = [];
after(() => {
  for (const c of children) c.kill();
  rmSync(data, { recursive: true, force: true });
});

async function start(port: number, password?: string) {
  const env = { ...process.env, PORT: String(port), DS_STUDIO_DATA: data, DS_STUDIO_PASSWORD: password ?? '' };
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
  return new Promise<{ status: number; cookie: string }>((ok, no) => {
    const r = request(base + path, { method: o.method ?? 'GET', headers: { ...(o.body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}), ...o.headers } }, (res) => {
      res.resume();
      ok({ status: res.statusCode ?? 0, cookie: String(res.headers['set-cookie'] ?? '') });
    });
    r.on('error', no);
    r.end(o.body);
  });
}

const PW = 'correct horse battery';

test('with a password: everything but the plugin endpoints needs a sign-in', async () => {
  const base = await start(5291, PW);
  const page = await fetch(`${base}/`, { redirect: 'manual' });
  assert.equal(page.status, 303);
  assert.equal(page.headers.get('location'), '/login');
  assert.equal((await fetch(`${base}/api/projects`)).status, 401);
  assert.equal((await fetch(`${base}/api/capture/status?job=x`)).status, 401);
  assert.equal((await fetch(`${base}/api/figma/push`, { method: 'POST', body: '{}' })).status, 401);
  // The plugin can't sign in: an unknown code is a 404, not a 401.
  assert.equal((await fetch(`${base}/api/figma/pull?code=ZZZZZZ`)).status, 404);

  const wrong = await fetch(`${base}/login`, { method: 'POST', body: new URLSearchParams({ password: 'nope' }), redirect: 'manual' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get('set-cookie'), null);

  const ok = await fetch(`${base}/login`, { method: 'POST', body: new URLSearchParams({ password: PW }), redirect: 'manual' });
  assert.equal(ok.status, 303);
  const cookie = ok.headers.get('set-cookie') ?? '';
  assert.match(cookie, /^ds_session=[A-Za-z0-9_-]{20,}; HttpOnly; SameSite=Strict/);
  assert.doesNotMatch(cookie, /Secure/); // signed in on this machine, over http
  const session = cookie.split(';')[0] ?? '';
  const projects = await fetch(`${base}/api/projects`, { headers: { cookie: session } });
  assert.equal(projects.status, 200);
  assert.deepEqual(await projects.json(), { state: null, savedAt: null });

  // Through Tailscale Serve: the shared address is the page's own origin, and the cookie is Secure.
  const shared = { host: 'laptop.tailnet.ts.net', 'x-forwarded-for': '100.64.0.7' };
  const viaProxy = await raw(base, '/api/projects', { headers: { ...shared, cookie: session, origin: 'https://laptop.tailnet.ts.net' } });
  assert.equal(viaProxy.status, 200);
  const onPort = await raw(base, '/api/projects', { headers: { host: 'laptop.tailnet.ts.net:8443', 'x-forwarded-for': '100.64.0.7', cookie: session, origin: 'https://laptop.tailnet.ts.net:8443' } });
  assert.equal(onPort.status, 200); // served on its own HTTPS port beside another app
  const other = await raw(base, '/api/projects', { headers: { ...shared, cookie: session, origin: 'https://evil.example' } });
  assert.equal(other.status, 403);
  const login2 = await raw(base, '/login', { method: 'POST', headers: shared, body: new URLSearchParams({ password: PW }).toString() });
  assert.match(login2.cookie, /; Secure$/);

  const out = await fetch(`${base}/logout`, { headers: { cookie: session }, redirect: 'manual' });
  assert.equal(out.status, 303);
  assert.equal((await fetch(`${base}/api/projects`, { headers: { cookie: session } })).status, 401);
});

test('wrong passwords and unknown codes are throttled per address', async () => {
  const base = await start(5292, PW);
  const from = { 'x-forwarded-for': '100.64.0.9', host: 'laptop.tailnet.ts.net' };
  for (let i = 0; i < 10; i++) await raw(base, '/login', { method: 'POST', headers: from, body: new URLSearchParams({ password: `guess${i}` }).toString() });
  const right = await raw(base, '/login', { method: 'POST', headers: from, body: new URLSearchParams({ password: PW }).toString() });
  assert.equal(right.status, 429); // even the right password waits out the block
  const elsewhere = await fetch(`${base}/login`, { method: 'POST', body: new URLSearchParams({ password: PW }), redirect: 'manual' });
  assert.equal(elsewhere.status, 303);

  for (let i = 0; i < 10; i++) await raw(base, `/api/figma/pull?code=AAAAA${i}`, { headers: from });
  assert.equal((await raw(base, '/api/figma/pull?code=BBBBBB', { headers: from })).status, 429);
});

test('without a password: only this machine is served', async () => {
  const base = await start(5293);
  assert.equal((await fetch(`${base}/api/projects`)).status, 200);
  assert.equal((await raw(base, '/api/projects', { headers: { host: 'laptop.tailnet.ts.net' } })).status, 403);
  assert.equal((await raw(base, '/api/projects', { headers: { 'x-forwarded-for': '100.64.0.7' } })).status, 403);
});

test('a short password stops the server', async () => {
  await assert.rejects(start(5294, 'short'), /server exited 1/);
});
