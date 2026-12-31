/**
 * The reference matcher (agent 6) and Review B: every consolidated component Matched, Extend or New with reasons,
 * the designer's calls taking effect on what each component is built from, and the confirmation.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/mvp.ts';
import * as A from '../src/agents.ts';
import * as X from '../src/matcher.ts';
import { specFor } from '../src/specs.ts';
import { approvalMarks } from '../src/roles.ts';
import { reviewB } from '../src/matchScreens.ts';
import { KINDS, type Discovery } from '../src/discovery.ts';

const AT = '2026-12-30T10:00:00Z';
/** Acme with the capture reviewed and consolidation confirmed: Review A is done. */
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
const byName = (xs: X.Match[], name: string) => xs.find((x) => x.comp.name === name) as X.Match;

test('proposals: same kind and role is Matched; nothing in the library is New; every call has its reasons', () => {
  const m = consolidated();
  const xs = X.matches(m, m.discovery);
  assert.equal(xs.length, M.components(m, m.discovery).length);
  const primary = byName(xs, 'Primary button');
  assert.equal(primary.proposal.call, 'matched');
  assert.equal(primary.spec?.id, 'button');
  assert.match(primary.proposal.reasons[0] ?? '', /covers it as Emphasis: Primary/);
  assert.match(byName(xs, 'Hero').proposal.reasons[0] ?? '', /has one look, and this is it/);
  const chart = byName(xs, 'Efficacy chart');
  assert.equal(chart.proposal.call, 'new');
  assert.equal(chart.proposal.spec, 'data-callout', 'the nearest of the same kind is offered');
  assert.match(chart.proposal.reasons[0] ?? '', /has no “chart” look, so it is built on its own/);
  assert.ok(xs.every((x) => x.proposal.reasons.length >= 2), 'what it replaces is always said');
  // the proposals agree with what the system builds from today
  for (const x of xs) assert.equal(x.spec?.id, specFor(x.comp)?.id, x.comp.name);
});

test('proposals: looks the library doesn’t have are Extend, and a split-off group stays New', () => {
  const m = consolidated();
  const primary = byName(X.matches(m, m.discovery), 'Primary button').comp;
  const merged = { ...primary, variants: [...primary.variants, { ...(primary.variants[0] as M.Component['variants'][number]), id: 'v-pill', role: 'pill' }] };
  const p = X.propose(merged);
  assert.deepEqual([p.call, p.spec, p.looks], ['extend', 'button', ['pill']]);
  assert.match(p.reasons[1] ?? '', /Merged at Review A, it also has “pill”/);
  const kindOnly = X.propose({ ...primary, id: 'g-pill', role: 'pill' });
  assert.deepEqual([kindOnly.call, kindOnly.spec, kindOnly.looks], ['new', 'button', []], 'a role the library doesn’t name defaults to New');
  const split = X.propose({ ...primary, id: 'split-1', splitFrom: primary.id });
  assert.deepEqual([split.call, split.spec], ['new', 'button'], 'the nearest library component is offered, not used');
  const added = X.propose({ ...primary, id: 'add-1', role: 'added', variants: [], addedOn: '/x' });
  assert.equal(added.call, 'matched');
  assert.match(added.reasons[1] ?? '', /Added by the team/);
});

test('Review B: a designer’s call changes what the component is built from; agreeing is recorded too', () => {
  const m = consolidated();
  const d = m.discovery;
  const primary = byName(X.matches(m, d), 'Primary button').comp;
  assert.equal(M.itemOf(primary), 'c-button');
  assert.equal(X.decideMatch(m, d, primary.id, 'new', 'Dee', { at: AT }), null);
  const after = M.components(m, d).find((c) => c.id === primary.id) as M.Component;
  assert.equal(specFor(after), undefined, 'New: built on its own');
  assert.equal(M.itemOf(after), `c-${primary.id}`);
  assert.ok(M.systemSpecs(m, d).some((s) => s.id === 'button'), 'the other buttons still use the library Button');
  const row = byName(X.matches(m, d), 'Primary button');
  assert.deepEqual([row.call, row.proposal.call, row.decision?.by], ['new', 'matched', 'Dee'], 'the proposal is kept beside the decision');
  assert.equal(X.decideMatch(m, d, primary.id, 'matched', 'Dee', { at: AT }), null);
  assert.equal(M.itemOf(M.components(m, d).find((c) => c.id === primary.id) as M.Component), 'c-button');

  // extending the nearest library component instead: the chart's own look must then be settled
  const chart = byName(X.matches(m, d), 'Efficacy chart').comp;
  assert.equal(X.decideMatch(m, d, chart.id, 'extend', 'Dee', { at: AT }), null);
  const ext = byName(X.matches(m, d), 'Efficacy chart');
  assert.deepEqual([ext.spec?.id, ext.looks.map((l) => l.role)], ['data-callout', ['chart']]);
  assert.equal(specFor(M.components(m, d).find((c) => c.id === chart.id) as M.Component)?.id, 'data-callout');

  // a kind the library has nothing for can only be New
  const lone = KINDS.find((k) => !X.libraryFor({ kind: k, role: 'added' }).spec);
  if (lone) {
    (m.captureReview as NonNullable<M.MvpState['captureReview']>).added.push({ id: 'add-lone', name: 'Odd one', kind: lone, page: '/x' } as never);
    assert.match(X.decideMatch(m, d, 'add-lone', 'matched', 'Dee') ?? '', /can only be New/);
  }
});

test('Review B: a call can’t move work that is already in review', () => {
  const m = consolidated();
  const d = m.discovery;
  const primary = byName(X.matches(m, d), 'Primary button').comp;
  m.status['c-button'] = 'review';
  assert.match(X.decideMatch(m, d, primary.id, 'new', 'Dee') ?? '', /in review/);
  assert.equal(M.itemOf(M.components(m, d).find((c) => c.id === primary.id) as M.Component), 'c-button');
});

test('Review B: Extend looks must be settled before confirming; confirmed calls are frozen until reopened', () => {
  const m = consolidated();
  const d = m.discovery;
  const primary = byName(X.matches(m, d), 'Primary button').comp;
  // make one component carry a look the library Button doesn't have
  const v = d.variants.find((x) => primary.variants.some((p) => p.id === x.id)) as Discovery['variants'][number];
  d.variants.push({ ...v, id: 'v-pill', role: 'pill' });
  const ext = X.matches(m, d).find((x) => x.looks.length);
  if (!ext) {
    // the sample keeps one role per group: force an Extend by choosing it
    assert.equal(X.decideMatch(m, d, primary.id, 'extend', 'Dee', { at: AT }), null);
  }
  const xs = X.matches(m, d);
  const open = X.matchesOpen(m, d);
  const extend = xs.filter((x) => x.call === 'extend' && x.looks.length);
  assert.equal(open.length, extend.length);
  if (extend.length) {
    assert.match(X.lockMatches(m, d, 'Dee', AT) ?? '', /say what/);
    for (const x of extend) for (const l of x.looks) assert.equal(X.decideLook(m, d, x.comp.id, l.role, 'add', 'Dee', AT), null);
  }
  assert.equal(X.lockMatches(m, d, 'Dee', AT), null);
  assert.ok(X.matchesLocked(m));
  assert.match(X.decideMatch(m, d, primary.id, 'new', 'Dee') ?? '', /Reopen/);
  assert.ok(X.reopenMatches(m));
  assert.equal(X.decideMatch(m, d, primary.id, 'new', 'Dee'), null);
});

test('agent 6 runs after Review A, proposes every call, and waits for the designer to confirm Review B', () => {
  const m = consolidated();
  const d = m.discovery;
  assert.equal(A.agentState(m, 6).status, 'ready');
  const before = JSON.stringify({ ...m, agents: undefined });
  const run = A.runAgent(m, 6, 'Ana', AT);
  assert.ok(!('blocked' in run));
  assert.equal(JSON.stringify({ ...m, agents: undefined }), before, 'the matcher proposes; the designer decides');
  assert.equal(run.findings.length, M.components(m, d).length);
  assert.match(run.summary, /Matched, \d+ Extend, \d+ New/);
  assert.match(run.summary, /structure and role tokens only/);
  assert.equal(A.agentState(m, 6).status, 'waiting');
  assert.equal(A.approveAgent(m, 6, 'Ana', AT), false, 'confirmed through Review B, not a generic approval');
  // a decision doesn't make the matcher's own proposals out of date
  const primary = byName(X.matches(m, d), 'Primary button').comp;
  X.decideMatch(m, d, primary.id, 'new', 'Dee', { at: AT });
  assert.equal(A.agentState(m, 6).status, 'waiting');
  assert.equal(X.lockMatches(m, d, 'Dee', AT), null);
  assert.equal(A.agentState(m, 6).status, 'done');

  const bare = M.sampleState('acme');
  bare.discovery = M.sampleDiscovery('acme');
  assert.equal(A.agentState(bare, 6).status, 'blocked', 'it waits for Review A');
});

test('Review B on the Components screen, and every call is an approval the server checks', () => {
  const m = consolidated();
  const d = m.discovery;
  assert.match(reviewB(m, d), /Run the reference matcher/);
  A.runAgent(m, 6, 'Ana', AT);
  const html = reviewB(m, d);
  assert.match(html, /Review B · library matches/);
  assert.match(html, /data-match="[^"]+"/);
  assert.match(html, /Confirm library matches/);
  const primary = byName(X.matches(m, d), 'Primary button').comp;
  X.decideMatch(m, d, primary.id, 'new', 'Dee', { at: AT });
  X.lockMatches(m, d, 'Dee', AT);
  const locked = reviewB(m, d);
  assert.match(locked, /Confirmed by Dee/);
  assert.doesNotMatch(locked, /data-match=/, 'confirmed calls show as badges, not choices');
  const marks = [...approvalMarks({ id: 'p1', mvp: m }).entries()];
  assert.ok(marks.some(([k, v]) => k.startsWith(`match:${primary.id}:`) && v === 'review'));
  assert.ok(marks.some(([k, v]) => k.startsWith('matches:') && v === 'review'));
  assert.equal(reviewB({ ...m, consolidated: false }, d), '', 'nothing to show before Review A');
});
