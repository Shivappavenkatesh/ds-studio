/**
 * Sync verification: the Figma card says "Verified" only when the plugin re-read the file for this very update and
 * found nothing wrong, and the server keeps what the plugin found so whoever sent the library can see it.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncState } from '../src/figmaSync.ts';
import type { FigmaSend } from '../src/mvp.ts';

type Report = NonNullable<FigmaSend['report']>;
const send = (over: Partial<FigmaSend> = {}): FigmaSend => ({ code: 'ABCD', rev: 2, version: 2, ops: 100, sentAt: '2026-12-30T00:00:00Z', ...over });
const report = (over: Partial<Report> = {}): Report => ({ kind: 'apply', file: 'Placeholder file', done: 40, skipped: 60, failed: 0, warnings: 0, checked: 900, mismatches: 0, issues: [], rev: 2, at: '2026-12-30T00:01:00Z', ...over });

test('sync state: verified only for this update, with checks run and nothing wrong', () => {
  assert.equal(syncState(undefined).id, 'not-sent');
  assert.equal(syncState(send()).id, 'waiting');
  assert.equal(syncState(send({ pulled: true })).id, 'received');
  const ok = syncState(send({ report: report() }));
  assert.equal(ok.id, 'verified');
  assert.equal(ok.tone, 'ok');
  assert.match(ok.detail, /900 checks, no mismatches with update 2/);
});

test('sync state: an older update’s report, no checks, or a skip-everything apply are never "verified"', () => {
  // The plugin applied update 1 while update 2 was sent: the card must not say update 2 is in Figma.
  const older = syncState(send({ pulled: true, report: report({ rev: 1 }) }));
  assert.equal(older.id, 'older');
  assert.match(older.detail, /Update 2 hasn’t been applied yet/);
  // Nothing checked: applied is not the same as confirmed.
  assert.equal(syncState(send({ report: report({ checked: 0 }) })).id, 'unchecked');
  // Everything "already applied" yet the file differs: the re-read catches it.
  const stale = syncState(send({ report: report({ done: 0, skipped: 1200, mismatches: 3, issues: ['Color has modes the system doesn’t: Old brand', 'missing variable Shape/radius/small', 'radius/full: code name not set ≠ var(--ds-radius-full)'] }) }));
  assert.equal(stale.id, 'issues');
  assert.equal(stale.tone, 'warn');
  assert.equal(stale.label, 'Figma has 3 issues');
  assert.equal(stale.issues.length, 3);
  assert.match(stale.detail, /0 changes, 1200 already there/);
  // Failures count as issues too.
  assert.equal(syncState(send({ report: report({ failed: 2, issues: ['Failed: x: boom'] }) })).id, 'issues');
});

test('sync state: a Verify on its own reads as a check, not an apply', () => {
  const s = syncState(send({ report: report({ kind: 'verify', done: 0, skipped: 0 }) }));
  assert.equal(s.id, 'verified');
  assert.match(s.detail, /^Checked again in “Placeholder file”/);
});

// ---------------------------------------------------------------- the server keeps what the plugin found
const serve = fileURLToPath(new URL('../serve.mjs', import.meta.url));
const children: ChildProcess[] = [];
const data = mkdtempSync(join(tmpdir(), 'ds-studio-sync-'));
after(() => {
  for (const c of children) c.kill();
  rmSync(data, { recursive: true, force: true });
});

test('server: a report keeps its update number, kind and issue lines, and pairings live in the data folder', async () => {
  const port = 5298;
  const child = spawn(process.execPath, [serve], { env: { ...process.env, PORT: String(port), DS_STUDIO_DATA: data }, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  await new Promise<void>((ok, no) => {
    child.stdout!.on('data', (c) => String(c).includes('DS Studio:') && ok());
    child.on('exit', (code) => no(new Error(`server exited ${code}`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const post = (path: string, body: unknown) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  const pushed = (await (await post('/api/figma/push', { project: 'Placeholder', payload: { format: 'ds-studio/ops@1', batches: [] } })).json()) as { code: string; rev: number };
  assert.equal(pushed.rev, 1);
  const again = (await (await post('/api/figma/push', { project: 'Placeholder', code: pushed.code, payload: { format: 'ds-studio/ops@1', batches: [] } })).json()) as { code: string; rev: number };
  assert.equal(again.code, pushed.code, 'a second send keeps the code');
  assert.equal(again.rev, 2);

  const long = 'x'.repeat(1000);
  const issues = [...Array.from({ length: 60 }, (_, i) => `missing variable Component/thing-${i}`), long];
  assert.equal((await post(`/api/figma/report?code=${pushed.code}`, { kind: 'apply', file: 'Placeholder file', rev: 1, version: 1, done: 0, skipped: 10, checked: 5, mismatches: 61, issues })).status, 200);
  const st = (await (await fetch(`${base}/api/figma/status?code=${pushed.code}`)).json()) as { rev: number; report: Report };
  assert.equal(st.rev, 2);
  assert.equal(st.report.rev, 1, 'the report says which update the plugin had loaded');
  assert.equal(st.report.kind, 'apply');
  assert.equal(st.report.issues!.length, 50, 'the first 50 issue lines are kept');
  assert.equal(st.report.issues![0], 'missing variable Component/thing-0');
  // Shown to the sender as not yet applied, since the report is for update 1.
  assert.equal(syncState(send({ code: pushed.code, rev: st.rev, report: st.report })).id, 'older');

  const verify = await post(`/api/figma/report?code=${pushed.code}`, { kind: 'verify', file: 'Placeholder file', rev: 2, checked: 7, mismatches: 0, issues: [long] });
  assert.equal(verify.status, 200);
  const st2 = (await (await fetch(`${base}/api/figma/status?code=${pushed.code}`)).json()) as { report: Report };
  assert.equal(st2.report.kind, 'verify');
  assert.equal(st2.report.issues![0]!.length, 300, 'each line is capped');
  assert.equal(syncState(send({ code: pushed.code, rev: 2, report: st2.report })).id, 'verified');

  // Saved beside the projects, not in the system temp folder.
  await new Promise((r) => setTimeout(r, 500));
  const store = join(data, 'figma-pairings.json');
  assert.ok(existsSync(store), 'pairings are saved in the data folder');
  assert.ok(readFileSync(store, 'utf8').includes(pushed.code));
});
