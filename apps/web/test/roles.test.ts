/**
 * Roles and access: what each role may see, change and approve, how a save is merged so nobody overwrites what
 * they may not change, and the rules for managing people. The last tests start the real server with two accounts.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { request } from 'node:http';
import { ROLES, levelFor, canSee, canEdit, canApprove, approvalMarks, saveProblem, mergeSave, peopleProblem, type Person } from '../src/roles.ts';

const proj = (id: string, extra: Record<string, unknown> = {}) => ({ id, client: 'Placeholder Co', project: `Sample ${id}`, mvp: { status: {}, comments: [] }, ...extra });

test('each role has a default access level, raised or lowered per project', () => {
  const lv = Object.fromEntries(ROLES.map((r) => [r.id, r.level]));
  assert.deepEqual(lv, { owner: 'manage', admin: 'view', 'ds-lead': 'approve', designer: 'edit', developer: 'view', 'account-lead': 'comment', viewer: 'view' });
  const dev: Person = { name: 'dev', role: 'developer', access: { p2: 'edit', p3: 'none' } };
  assert.equal(levelFor(dev, 'p1'), 'view');
  assert.equal(levelFor(dev, 'p2'), 'edit');
  assert.ok(canEdit(dev, 'p2') && !canEdit(dev, 'p1'));
  assert.ok(!canSee(dev, 'p3'));
  assert.equal(levelFor({ name: 'old' }, 'p1'), 'edit'); // accounts made before roles are designers
});

test('approval rights are separate from editing', () => {
  const des: Person = { name: 'd', role: 'designer' };
  assert.ok(canApprove(des, 'p1', 'review'));
  assert.ok(!canApprove(des, 'p1', 'gate1')); // a designer approves gates only where given Approve
  assert.ok(canApprove({ name: 'd', role: 'designer', access: { p1: 'approve' } }, 'p1', 'gate1'));
  assert.ok(!canApprove(des, 'p1', 'gate2')); // tokens are the developers' gate
  assert.ok(!canApprove(des, 'p1', 'deliver'));
  assert.ok(!canApprove({ name: 'd', role: 'designer', access: { p1: 'view' } }, 'p1', 'gate1')); // needs Approve-level access too
  assert.ok(canApprove({ name: 'v', role: 'viewer', access: { p1: 'manage' } }, 'p1', 'deliver')); // Manage approves anything
  assert.ok(canApprove({ name: 'dev', role: 'developer', access: { p1: 'approve' } }, 'p1', 'gate2'));
  assert.ok(!canApprove({ name: 'dev', role: 'developer' }, 'p1', 'gate2')); // the right to approve, but only View here
});

test('approval marks are found across the project', () => {
  const p = proj('p1', {
    published: true,
    mvp: { status: { 'f-1': 'approved', 'c-2': 'rejected', 'c-3': 'pending' }, captureReview: { lockedAt: 't' }, docs: { a: { mlr: { by: 'x' } } }, delivered: true },
    uplift: { planApproved: true },
  });
  const kinds = [...approvalMarks(p).values()].sort();
  assert.deepEqual(kinds, ['deliver', 'deliver', 'gate1', 'gate3', 'gate3', 'review', 'review']);
});

test('a save is checked against the role: viewers change nothing, commenters only comment, editors only approve what they may', () => {
  const stored = proj('p1');
  const viewer: Person = { name: 'v', role: 'viewer' };
  assert.equal(saveProblem(viewer, stored, structuredClone(stored)), null); // an unchanged copy is fine
  assert.match(saveProblem(viewer, stored, { ...stored, project: 'Renamed' }) ?? '', /view access/);

  const lead: Person = { name: 'a', role: 'account-lead' };
  const commented = { ...stored, updated: 'now', mvp: { ...stored.mvp, comments: [{ text: 'Placeholder note' }] } };
  assert.equal(saveProblem(lead, stored, commented), null);
  assert.match(saveProblem(lead, stored, { ...commented, project: 'Renamed' }) ?? '', /comment access/);

  const des: Person = { name: 'd', role: 'designer' };
  assert.equal(saveProblem(des, stored, { ...stored, project: 'Renamed' }), null);
  assert.match(saveProblem(des, stored, { ...stored, mvp: { status: { 'c-1': 'approved' } } }) ?? '', /Gate 3/);
  assert.equal(saveProblem({ name: 'd', role: 'designer', access: { p1: 'approve' } }, stored, { ...stored, mvp: { status: { 'c-1': 'approved' } } }), null);
  assert.match(saveProblem(des, stored, { ...stored, published: true }) ?? '', /can’t approve/);
  assert.match(saveProblem({ name: 'd', role: 'designer', access: { p1: 'edit' } }, stored, { ...stored, published: true }) ?? '', /Delivery|deliver/i);
  // Reopening (removing an approval) is ordinary editing.
  const approved = { ...stored, published: true };
  assert.equal(saveProblem(des, approved, { ...approved, published: false }), null);

  assert.match(saveProblem({ name: 'dev', role: 'developer' }, undefined, proj('new')) ?? '', /can’t start projects/);
  assert.equal(saveProblem(des, undefined, proj('new')), null);
});

test('a merged save keeps what the person may not see, change or delete', () => {
  const stored = [proj('a'), proj('b'), proj('hidden')];
  const dev: Person = { name: 'dev', role: 'developer', access: { hidden: 'none', b: 'manage' } };
  // Their copy: "a" changed (refused: view only), "b" left out (deleted: allowed, Manage), "hidden" absent (kept).
  const m = mergeSave(dev, stored, [{ ...proj('a'), project: 'Changed' }]);
  assert.deepEqual(m.projects.map((x) => (x as { id: string }).id).sort(), ['a', 'hidden']);
  assert.equal((m.projects.find((x) => (x as { id: string }).id === 'a') as { project: string }).project, 'Sample a');
  assert.deepEqual(m.refused.map((r) => r.id), ['a']);

  const des: Person = { name: 'd', role: 'designer', access: { hidden: 'none' } };
  const m2 = mergeSave(des, stored, [{ ...proj('a'), project: 'Changed' }, { ...proj('hidden'), project: 'Overwrite' }]);
  assert.equal((m2.projects.find((x) => (x as { id: string }).id === 'a') as { project: string }).project, 'Changed');
  assert.equal((m2.projects.find((x) => (x as { id: string }).id === 'hidden') as { project: string }).project, 'Sample hidden');
  assert.ok(m2.projects.some((x) => (x as { id: string }).id === 'b')); // a designer can't delete
  assert.match(m2.refused.find((r) => r.id === 'b')?.reason ?? '', /Manage/);
});

test('managing people: only owners and admins, never your own role, always one owner', () => {
  const people: Person[] = [
    { name: 'own', role: 'owner' },
    { name: 'adm', role: 'admin' },
    { name: 'des', role: 'designer' },
  ];
  const [own, adm, des] = people as [Person, Person, Person];
  assert.match(peopleProblem(des, people, { op: 'add', name: 'x', role: 'viewer' }) ?? '', /owners and admins/);
  assert.equal(peopleProblem(adm, people, { op: 'add', name: 'x', role: 'viewer' }), null);
  assert.match(peopleProblem(adm, people, { op: 'add', name: 'x', role: 'owner' }) ?? '', /Only an owner/);
  assert.match(peopleProblem(adm, people, { op: 'reset', name: 'own' }) ?? '', /Only an owner/);
  assert.match(peopleProblem(adm, people, { op: 'role', name: 'adm', role: 'owner' }) ?? '', /owner/);
  assert.match(peopleProblem(own, people, { op: 'role', name: 'own', role: 'designer' }) ?? '', /your own role/);
  assert.match(peopleProblem(own, people, { op: 'remove', name: 'own' }) ?? '', /your own account/);
  assert.match(peopleProblem(own, [own, { name: 'o2', role: 'owner' }], { op: 'remove', name: 'o2' }) ?? 'none', /none/);
  assert.match(peopleProblem({ name: 'o2', role: 'owner' }, [own, adm], { op: 'role', name: 'own', role: 'admin' }) ?? '', /at least one owner/);
  assert.match(peopleProblem(own, people, { op: 'add', name: 'des', role: 'viewer' }) ?? '', /already has/);
  assert.match(peopleProblem(own, people, { op: 'access', name: 'des', project: 'p1', level: 'boss' as never }) ?? '', /access level/);
  assert.equal(peopleProblem(own, people, { op: 'access', name: 'des', project: 'p1', level: null }), null);
});

// ---------------------------------------------------------------- the real server
const serve = fileURLToPath(new URL('../serve.mjs', import.meta.url));
const users = fileURLToPath(new URL('../users.mjs', import.meta.url));
const data = mkdtempSync(join(tmpdir(), 'ds-studio-roles-test-'));
const children: ChildProcess[] = [];
after(() => {
  for (const c of children) c.kill();
  rmSync(data, { recursive: true, force: true });
});
const cli = (args: string[]) => execFileSync(process.execPath, [users, ...args], { env: { ...process.env, DS_STUDIO_DATA: data }, encoding: 'utf8', stdio: 'pipe' });
const pw = (out: string) => {
  const p = /Password: (\S+)/.exec(out)?.[1];
  assert.ok(p, out);
  return p;
};
function raw(base: string, path: string, o: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  return new Promise<{ status: number; cookie: string; text: string }>((ok, no) => {
    const r = request(base + path, { method: o.method ?? 'GET', headers: o.headers }, (res) => {
      let text = '';
      res.on('data', (c) => (text += c));
      res.on('end', () => ok({ status: res.statusCode ?? 0, cookie: String(res.headers['set-cookie'] ?? ''), text }));
    });
    r.on('error', no);
    r.end(o.body);
  });
}
async function signIn(base: string, username: string, password: string) {
  const r = await raw(base, '/login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ username, password }).toString() });
  assert.equal(r.status, 303);
  return r.cookie.split(';')[0] ?? '';
}
const asJson = (cookie: string) => ({ cookie, 'content-type': 'application/json' });

test('the server: each person reads only what they may see, and a save changes only what they may change', async () => {
  const ownerPw = pw(cli(['add', 'boss', 'owner']));
  const devPw = pw(cli(['add', 'dev', 'developer']));
  assert.match(cli(['list']), /^dev .*Developer/m);
  cli(['role', 'dev', 'viewer']);
  assert.match(cli(['list']), /^dev .*Viewer/m);
  assert.throws(() => cli(['role', 'dev', 'emperor']));
  writeFileSync(join(data, 'projects.json'), JSON.stringify({ state: { projects: [proj('a'), proj('secret')] }, savedAt: null }));

  const port = 5297;
  const child = spawn(process.execPath, [serve], { env: { ...process.env, PORT: String(port), DS_STUDIO_DATA: data, DS_STUDIO_PASSWORD: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  await new Promise<void>((ok, no) => {
    child.stdout!.on('data', (c) => String(c).includes('DS Studio:') && ok());
    child.on('exit', (code) => no(new Error(`server exited ${code}`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const boss = await signIn(base, 'boss', ownerPw);
  const dev = await signIn(base, 'dev', devPw);

  // The owner hides "secret" from dev.
  assert.equal((await raw(base, '/api/people', { headers: { cookie: dev } })).status, 403);
  const set = await raw(base, '/api/people', { method: 'POST', headers: asJson(boss), body: JSON.stringify({ op: 'access', name: 'dev', project: 'secret', level: 'none' }) });
  assert.equal(set.status, 200, set.text);
  const own = await raw(base, '/api/people', { method: 'POST', headers: asJson(boss), body: JSON.stringify({ op: 'role', name: 'boss', role: 'viewer' }) });
  assert.equal(own.status, 400);
  const list = JSON.parse((await raw(base, '/api/people', { headers: { cookie: boss } })).text);
  assert.deepEqual(list.people.map((p: Person) => `${p.name}:${p.role}`).sort(), ['boss:owner', 'dev:viewer']);
  assert.match(list.log[0].text ?? JSON.stringify(list.log[0]), /secret|Sample secret/);

  const me = JSON.parse((await raw(base, '/api/me', { headers: { cookie: dev } })).text);
  assert.equal(me.role, 'viewer');
  const got = JSON.parse((await raw(base, '/api/projects', { headers: { cookie: dev } })).text);
  assert.deepEqual(got.state.projects.map((p: { id: string }) => p.id), ['a']);
  assert.deepEqual(got.deny, ['secret']);
  assert.equal(got.create, false); // the browser then keeps none of its own sample projects

  // dev (a viewer) renames "a" and sends a workspace without "secret": nothing they may not change is changed.
  const put = await raw(base, '/api/projects', { method: 'PUT', headers: asJson(dev), body: JSON.stringify({ state: { projects: [{ ...proj('a'), project: 'Renamed' }] } }) });
  assert.equal(put.status, 200);
  assert.deepEqual(JSON.parse(put.text).refused.map((r: { id: string }) => r.id), ['a']);
  const stored = JSON.parse(readFileSync(join(data, 'projects.json'), 'utf8')).state.projects;
  assert.deepEqual(stored.map((p: { id: string; project: string }) => `${p.id}:${p.project}`).sort(), ['a:Sample a', 'secret:Sample secret']);

  // The owner may change and delete.
  const put2 = await raw(base, '/api/projects', { method: 'PUT', headers: asJson(boss), body: JSON.stringify({ state: { projects: [{ ...proj('a'), project: 'Renamed' }] } }) });
  assert.deepEqual(JSON.parse(put2.text).refused, []);
  const after2 = JSON.parse(readFileSync(join(data, 'projects.json'), 'utf8')).state.projects;
  assert.deepEqual(after2.map((p: { id: string; project: string }) => `${p.id}:${p.project}`), ['a:Renamed']);

  // Adding a person returns their password once; removing them ends their sign-in.
  const add = JSON.parse((await raw(base, '/api/people', { method: 'POST', headers: asJson(boss), body: JSON.stringify({ op: 'add', name: 'newbie', role: 'designer' }) })).text);
  assert.match(add.password, /^[a-z2-9]{5}(-[a-z2-9]{5}){3}$/);
  assert.equal((await raw(base, '/api/people', { method: 'POST', headers: asJson(boss), body: JSON.stringify({ op: 'remove', name: 'dev' }) })).status, 200);
  assert.equal((await raw(base, '/api/projects', { headers: { cookie: dev } })).status, 401);
});
