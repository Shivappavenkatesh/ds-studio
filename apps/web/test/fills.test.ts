/**
 * The gap filler (agent 7) and the second half of Review B: everything the sources didn't give, filled from the
 * library and tagged Pre-built, and nothing going through without the designer's yes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/mvp.ts';
import * as A from '../src/agents.ts';
import * as F from '../src/fills.ts';
import * as X from '../src/matcher.ts';
import { approvalMarks } from '../src/roles.ts';
import { reviewBFills } from '../src/matchScreens.ts';
import type { Discovery } from '../src/discovery.ts';

const AT = '2026-12-31T10:00:00Z';
function consolidated(): M.MvpState & { discovery: Discovery } {
  const m = M.sampleState('acme');
  m.permission = { by: 'Client legal', date: '2026-12-01', hcpSites: m.sites.filter((s) => s.type === 'hcp').map((s) => s.url) };
  const d = M.sampleDiscovery('acme') as Discovery;
  m.discovery = d;
  A.runAgent(m, 1, 'Ana', AT);
  A.approveAgent(m, 1, 'Ana', AT);
  A.runAgent(m, 2, 'Ana', AT);
  for (const g of M.unreviewed(m, d)) M.reviewGroup(m, g.id, 'confirmed');
  assert.ok(M.lockCapture(m, d, 'Ana', AT));
  for (const g of M.undecided(m, d)) m.decisions[g.id] = 'keep';
  m.consolidated = true;
  A.runAgent(m, 5, 'Ana', AT);
  return m as M.MvpState & { discovery: Discovery };
}
/** Review B's matches confirmed, so the gap filler may run. */
const matched = () => {
  const m = consolidated();
  A.runAgent(m, 6, 'Ana', AT);
  assert.equal(X.lockMatches(m, m.discovery, 'Dee', AT), null);
  return m;
};

test('fills: foundation values and component states the sources didn’t give, each tagged Pre-built with its values', () => {
  const m = consolidated();
  const fs = F.fills(m, m.discovery);
  assert.ok(fs.length > 0);
  assert.ok(fs.every((f) => f.tag === 'Pre-built' && f.lines.length > 0 && /^[0-9a-f]{8}$/.test(f.fp)));
  const space = fs.find((f) => f.id === 'fill|f-space');
  assert.ok(space, 'spacing steps are DS Studio’s, so they are a fill');
  assert.ok(space.lines.every((l) => /^(base|role)\/space\//.test(l)), 'only spacing values in the spacing fill');
  const button = fs.find((f) => f.id === 'fill|c-button');
  assert.equal(button?.kind, 'states');
  assert.equal(button?.item, 'c-button');
  assert.ok(button?.lines.every((l) => l.startsWith('state ') || l.startsWith('component/')));
  // nothing found on the site is ever presented as a fill
  assert.ok(!fs.some((f) => f.lines.some((l) => l.startsWith('base/font/'))), 'the found typeface isn’t a fill');
});

test('fills: a required library component the site lacks is proposed, and joins the system only when approved', () => {
  const m = consolidated();
  const d = m.discovery;
  for (const x of X.matches(m, d).filter((k) => k.spec?.id === 'isi')) assert.equal(X.decideMatch(m, d, x.comp.id, 'new', 'Dee', { at: AT }), null);
  assert.ok(!M.systemSpecs(m, d).some((s) => s.id === 'isi'));
  const add = F.fills(m, d).find((f) => f.id === 'fill|add-isi');
  assert.equal(add?.kind, 'component');
  assert.match(add?.summary ?? '', /proof component/);
  assert.equal(F.decideFill(m, d, 'fill|add-isi', true, 'Dee', { at: AT }), null);
  assert.ok(M.systemSpecs(m, d).some((s) => s.id === 'isi'), 'approved: the library component is in the system');
});

test('nothing is held until the gap filler runs; then an item waits for its fills, and a no needs a reason', () => {
  const m = matched();
  const d = m.discovery;
  assert.equal(F.fillBlock(m, d, 'f-space'), null, 'before the gap filler runs, nothing changes for existing projects');
  const run = A.runAgent(m, 7, 'Ana', AT);
  assert.ok(!('blocked' in run));
  assert.match(F.fillBlock(m, d, 'f-space') ?? '', /Pre-built values waiting for approval/);
  assert.match(F.decideFill(m, d, 'fill|f-space', false, 'Dee') ?? '', /what you’ll use instead/);
  assert.equal(F.decideFill(m, d, 'fill|f-space', false, 'Dee', { note: 'We use the agency 8px grid', at: AT }), null);
  assert.match(F.fillBlock(m, d, 'f-space') ?? '', /were rejected/);
  assert.equal(F.decideFill(m, d, 'fill|f-space', true, 'Dee', { at: AT }), null);
  assert.equal(F.fillBlock(m, d, 'f-space'), null);
  // the values change after approval: the approval no longer holds
  const dec = m.fills?.decisions['fill|f-space'] as F.FillDecision;
  dec.fp = '00000000';
  const f = F.fills(m, d).find((x) => x.id === 'fill|f-space') as F.Fill;
  assert.equal(F.fillStatus(m, f), 'changed');
  assert.ok(F.fillBlock(m, d, 'f-space'));
});

test('agent 7 runs after the matches are confirmed, proposes, and is done only when every fill is decided', () => {
  const m = consolidated();
  const d = m.discovery;
  A.runAgent(m, 6, 'Ana', AT);
  assert.equal(A.agentState(m, 7).status, 'blocked', 'it waits for the matches at Review B');
  assert.equal(X.lockMatches(m, d, 'Dee', AT), null);
  const before = JSON.stringify({ ...m, agents: undefined });
  const run = A.runAgent(m, 7, 'Ana', AT);
  assert.ok(!('blocked' in run));
  assert.equal(JSON.stringify({ ...m, agents: undefined }), before, 'the gap filler proposes; it fills nothing itself');
  assert.ok(run.findings.filter((x) => x.id.startsWith('fill|')).every((x) => x.title.startsWith('Pre-built · ')));
  assert.ok(run.findings.some((x) => x.id.startsWith('ask|')), 'components the library has no answer for go to the designer');
  assert.equal(A.agentState(m, 7).status, 'waiting');
  for (const f of F.fills(m, d)) F.decideFill(m, d, f.id, true, 'Dee', { at: AT });
  assert.equal(A.agentState(m, 7).status, 'done');
});

test('Review B fills card, and every decision is an approval the server checks', () => {
  const m = matched();
  const d = m.discovery;
  assert.match(reviewBFills(m, d), /Run the gap filler/);
  A.runAgent(m, 7, 'Ana', AT);
  const html = reviewBFills(m, d);
  assert.match(html, /Review B · Pre-built fills/);
  assert.match(html, /data-action="fill-ok" data-arg="fill\|f-space"/);
  assert.match(html, /Approve all \d+ waiting/);
  F.decideFill(m, d, 'fill|f-space', true, 'Dee', { at: AT });
  assert.match(reviewBFills(m, d), /Approved/);
  assert.ok([...approvalMarks({ id: 'p1', mvp: m }).entries()].some(([k, v]) => k.startsWith('fill:fill|f-space:') && v === 'review'));
});
