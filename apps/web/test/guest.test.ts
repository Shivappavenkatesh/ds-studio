/**
 * Guest review: a client reviewer approves their components and Brand DNA through a secure link, with no account.
 * Decisions count for the round they were made in, survive a stale designer save, and can be passed on.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from '../src/mvp.ts';
import { applyGuest, decisionProblem, delegate, linkItems, linkState, makeLink, overlayGuest, recordDecision } from '../src/guest.ts';
import { guestPage, previewOf } from '../src/guestPage.ts';

function sample() {
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  for (const g of M.groups(d).filter((x) => x.decide)) m.decisions[g.id] = 'merge';
  m.consolidated = true;
  M.sendForReview(m, M.items(m).map((i) => i.id));
  for (const id of Object.keys(m.sent ?? {})) m.sent![id] = '2026-12-30T09:00:00Z'; // sent before the decisions below
  return { m, d };
}
const H = (n: number) => String(n).repeat(64).slice(0, 64);
const decide = (m: M.MvpState, link: ReturnType<typeof makeLink>, item: string, ok: boolean, note: string, at: string) => {
  const d = m.discovery!;
  assert.equal(decisionProblem(m, link!, item, ok, note, Date.parse(at)), null);
  return recordDecision(m, { id: `d-${item}-${at}`, link: link!.id, item, ok, note, by: link!.name, at, fp: previewOf(m, d, link!, item).fp, device: 'phone' });
};

test('a link covers the reviewer’s components and Brand DNA waiting for review, never foundations', () => {
  const { m } = sample();
  const brandLead = m.reviewers.find((r) => M.items(m).some((i) => i.area === 'brands' && i.reviewer?.id === r.id))!;
  const l = makeLink(m, brandLead.id, H(1), 'Placeholder Designer', { id: 'l1', at: '2026-12-30T10:00:00Z' })!;
  assert.ok(l.items.length > 0);
  assert.ok(l.items.every((id) => !id.startsWith('f-')), 'foundations are approved in DS Studio');
  assert.ok(l.items.every((id) => M.items(m).find((i) => i.id === id)?.reviewer?.id === brandLead.id), 'only their own items');
  assert.equal(l.expires, '2027-01-13T10:00:00.000Z', '14 days');
  // A new link for the same reviewer ends the old one: one link that works per reviewer.
  const l2 = makeLink(m, brandLead.id, H(2), 'Placeholder Designer', { id: 'l2', at: '2026-12-30T11:00:00Z' })!;
  assert.equal(linkState(l, Date.parse('2026-12-30T12:00:00Z')), 'revoked');
  assert.equal(linkState(l2, Date.parse('2026-12-30T12:00:00Z')), 'live');
  assert.equal(linkState(l2, Date.parse('2027-01-14T00:00:00Z')), 'expired');
  assert.match(decisionProblem(m, l2, l2.items[0]!, true, '', Date.parse('2027-01-14T00:00:00Z')) ?? '', /expired/);
  // Nothing waiting: no link.
  m.status = {};
  assert.equal(makeLink(m, brandLead.id, H(3), 'Placeholder Designer', { id: 'l3' }), null);
});

test('changes need a note; a decision counts once, for its round; the revised item comes back as changed', () => {
  const { m } = sample();
  const r = M.items(m).find((i) => i.area === 'brands')!.reviewer!;
  const l = makeLink(m, r.id, H(1), 'Placeholder Designer', { id: 'l1', at: '2026-12-30T10:00:00Z' })!;
  const [a, b] = l.items as [string, string];
  assert.match(decisionProblem(m, l, a, false, '  ', Date.parse('2026-12-30T10:05:00Z')) ?? '', /Say what needs to change/);
  decide(m, l, a, true, '', '2026-12-30T10:05:00Z');
  assert.equal(M.statusOf(m, a), 'approved');
  assert.deepEqual({ by: m.approvals![a]!.by, via: m.approvals![a]!.via }, { by: r.name, via: 'guest' });
  decide(m, l, b, false, 'Placeholder: make the heading font match the brand book.', '2026-12-30T10:06:00Z');
  assert.equal(M.statusOf(m, b), 'rejected');
  assert.equal(applyGuest(m).length, 0, 'applying again changes nothing');
  // The designer revises and sends it again: the old request doesn't count for the new round.
  M.revise(m, b);
  M.sendForReview(m, [b]);
  m.sent![b] = '2026-12-30T11:00:00Z';
  applyGuest(m);
  assert.equal(M.statusOf(m, b), 'review');
  const it = linkItems(m, l).find((x) => x.item.id === b)!;
  assert.equal(it.stand, 'changed', 're-review what changed');
  assert.equal(linkItems(m, l).find((x) => x.item.id === a)!.stand, 'approved');
  assert.match(decisionProblem(m, l, a, true, '', Date.parse('2026-12-30T11:00:00Z')) ?? '', /isn’t waiting/);
});

test('a save from a stale tab keeps the server’s guest decisions, and can’t bring its own', () => {
  const { m } = sample();
  const r = M.items(m).find((i) => i.area === 'brands')!.reviewer!;
  const stale = structuredClone(m);
  const l = makeLink(m, r.id, H(1), 'Placeholder Designer', { id: 'l1', at: '2026-12-30T10:00:00Z' })!;
  decide(m, l, l.items[0]!, true, 'Looks right.', '2026-12-30T10:05:00Z');
  const stored = [{ id: 'p1', mvp: m }];
  const incoming = [{ id: 'p1', mvp: stale }];
  overlayGuest(stored, incoming);
  assert.equal(M.statusOf(stale, l.items[0]!), 'approved', 'the decision survives the stale save');
  assert.deepEqual(stale.approvals![l.items[0]!], m.approvals![l.items[0]!], 'the same approval record, so the save adds no new approval');
  // A browser can't write its own guest record: the server's (here: none) wins.
  const forged = structuredClone(stale);
  forged.guest = { links: [], decisions: [{ id: 'x', link: 'x', item: 'b-zentavi', ok: true, note: '', by: 'Someone', at: '2030-01-01T00:00:00Z', fp: '', device: 'desktop' }] };
  overlayGuest([{ id: 'p2', mvp: M.sampleState('acme') }], [{ id: 'p2', mvp: forged }]);
  assert.equal(forged.guest, undefined);
});

test('passing a review on: the colleague’s link covers what’s still open, and the first one stops', () => {
  const { m } = sample();
  const r = M.items(m).find((i) => i.area === 'brands')!.reviewer!;
  const l = makeLink(m, r.id, H(1), 'Placeholder Designer', { id: 'l1', at: '2026-12-30T10:00:00Z' })!;
  decide(m, l, l.items[0]!, true, '', '2026-12-30T10:05:00Z');
  assert.equal(delegate(m, l, ' ', H(2), { id: 'l2' }), 'Enter your colleague’s name.');
  const next = delegate(m, l, 'Placeholder Colleague', H(2), { id: 'l2', at: '2026-12-30T10:10:00Z' });
  assert.ok(typeof next !== 'string');
  assert.deepEqual(next.items, l.items.slice(1), 'only what is still open');
  assert.equal(linkState(l), 'delegated');
  assert.match(decisionProblem(m, l, l.items[1]!, true, '') ?? '', /passed this review to Placeholder Colleague/);
  decide(m, next, next.items[0]!, true, '', '2026-12-30T10:15:00Z');
  assert.equal(m.approvals![next.items[0]!]!.by, 'Placeholder Colleague', 'recorded under the colleague’s name');
});

test('the page shows only this reviewer’s items, on desktop and phone, with no script', () => {
  const { m } = sample();
  const r = M.items(m).find((i) => i.area === 'components')!.reviewer!;
  const l = makeLink(m, r.id, H(1), 'Placeholder Designer', { id: 'l1' })!;
  const html = guestPage('Placeholder Client', m, l, '/review/x');
  const mine = M.items(m).filter((i) => l.items.includes(i.id));
  const others = M.items(m).filter((i) => i.area !== 'foundations' && i.reviewer?.id !== r.id);
  for (const i of mine) assert.ok(html.includes(`id="i-${i.id}"`), `${i.name} is on the page`);
  for (const i of others) assert.ok(!html.includes(`id="i-${i.id}"`), `${i.name} belongs to someone else`);
  assert.ok(html.includes('class="pv pv-d"') && html.includes('class="pv pv-p"'), 'desktop and phone previews');
  assert.ok(!/<script/i.test(html));
  assert.ok(html.includes('name="decision" value="ok"') && html.includes('name="decision" value="no"'));
});

// ---------------------------------------------------------------- the server, end to end
const serve = fileURLToPath(new URL('../serve.mjs', import.meta.url));
const children: ChildProcess[] = [];
const data = mkdtempSync(join(tmpdir(), 'ds-studio-guest-'));
after(() => {
  for (const c of children) c.kill();
  rmSync(data, { recursive: true, force: true });
});

test('server: make a link, review through it with no sign-in, and keep the decision through a stale save', async () => {
  const port = 5299;
  const child = spawn(process.execPath, [serve], { env: { ...process.env, PORT: String(port), DS_STUDIO_DATA: data }, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  await new Promise<void>((ok, no) => {
    child.stdout!.on('data', (c) => String(c).includes('DS Studio:') && ok());
    child.on('exit', (code) => no(new Error(`server exited ${code}`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const json = (path: string, method: string, body: unknown) => fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const { m } = sample();
  const project = { id: 'p1', client: 'Placeholder Client', project: 'Design system', mode: 'build', updated: 'now', colors: { primary: '#123456' }, mvp: m };
  const workspace = { projects: [project], currentId: 'p1' };
  assert.equal((await json('/api/projects', 'PUT', { state: workspace })).status, 200);

  const r = M.items(m).find((i) => i.area === 'brands')!.reviewer!;
  const made = (await (await json('/api/guest/links', 'POST', { project: 'p1', reviewer: r.id })).json()) as { url: string; guest: { links: { hash: string; items: string[] }[] } };
  const path = new URL(made.url).pathname;
  assert.match(path, /^\/review\/[A-Za-z0-9_-]{43}$/);
  assert.ok(!JSON.stringify(made.guest).includes(path.slice(8)), 'the server keeps only the fingerprint of the token');

  const page = await fetch(base + path);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('referrer-policy'), 'no-referrer');
  const html = await page.text();
  const item = made.guest.links[0]!.items[0]!;
  const fp = new RegExp(`name="item" value="${item}"><input type="hidden" name="fp" value="([0-9a-f]{8})"`).exec(html)?.[1];
  assert.ok(fp, 'the form carries the version shown');

  const form = (f: Record<string, string>) => fetch(base + path, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'Placeholder iPhone Mobile' }, body: new URLSearchParams(f).toString() });
  assert.equal((await form({ op: 'decide', item, decision: 'ok', note: '', fp: '00000000' })).status, 409, 'a changed version must be looked at again');
  const done = await form({ op: 'decide', item, decision: 'ok', note: 'Placeholder note.', fp: fp! });
  assert.equal(done.status, 303);

  const st = (await (await fetch(`${base}/api/guest/state?project=p1`)).json()) as { guest: { decisions: { item: string; ok: boolean; by: string; device: string }[] } };
  assert.deepEqual(st.guest.decisions.map((x) => ({ item: x.item, ok: x.ok, by: x.by, device: x.device })), [{ item, ok: true, by: r.name, device: 'phone' }]);

  // The designer's tab still has the old copy: saving it keeps the decision.
  assert.equal((await json('/api/projects', 'PUT', { state: workspace })).status, 200);
  const saved = (await (await fetch(`${base}/api/projects`)).json()) as { state: { projects: { mvp: M.MvpState }[] } };
  assert.equal(saved.state.projects[0]!.mvp.status[item], 'approved');
  assert.equal(saved.state.projects[0]!.mvp.approvals![item]!.via, 'guest');

  assert.equal((await fetch(`${base}/review/${'x'.repeat(43)}`)).status, 404);
});
