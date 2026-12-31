/**
 * The agent pipeline: the shared contract (agents never change the project; every run is logged with its inputs),
 * the orchestrator's order and blocking questions, and the four code-only agents.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/mvp.ts';
import * as A from '../src/agents.ts';
import type { Discovery } from '../src/discovery.ts';
import { agents as agentsView } from '../src/agentScreens.ts';

const AT = '2026-12-24T10:00:00Z';
const acme = () => {
  const m = M.sampleState('acme');
  m.permission = { by: 'Client legal', date: '2026-12-01', hcpSites: m.sites.filter((s) => s.type === 'hcp').map((s) => s.url) };
  return m;
};
const captured = () => {
  const m = acme();
  m.discovery = M.sampleDiscovery('acme');
  return m as M.MvpState & { discovery: Discovery };
};
/** Captured, with the site planner's page list approved, so the page analyst may run. */
const planned = () => {
  const m = captured();
  A.runAgent(m, 1, 'Ana', AT);
  assert.ok(A.approveAgent(m, 1, 'Ana', AT));
  return m;
};
const reviewed = () => {
  const m = planned();
  A.runAgent(m, 2, 'Ana', AT);
  for (const g of M.unreviewed(m, m.discovery)) M.reviewGroup(m, g.id, 'confirmed');
  assert.ok(M.lockCapture(m, m.discovery, 'Ana', AT));
  return m;
};
const project = (m: M.MvpState) => ({ id: 'p1', client: 'Acme', project: 'DS', mode: 'mvp', colors: { primary: '#1F5FA8' }, updated: 'now', mvp: m }) as unknown as Parameters<typeof agentsView>[0];

test('the registry lists all seventeen agents and the orchestrator, with a contract each', () => {
  assert.equal(A.AGENTS.length, 18);
  A.AGENTS.forEach((a, i) => {
    assert.equal(a.id, i);
    assert.ok(a.name && a.job && a.reads && a.produces && a.mustNever.length, `${a.name} has a full contract`);
  });
  assert.deepEqual(A.AGENTS.filter((a) => A.isBuilt(a.id)).map((a) => a.id), [1, 2, 3, 5, 6, 7, 12]);
  assert.ok(A.agentOf(3).aiSlots.length, 'reading picture pages is still marked as needing an AI model');
});

test('agents run on a frozen copy: they cannot change the project', () => {
  const m = planned();
  const f = A.frozen(m);
  assert.throws(() => {
    (f as M.MvpState).consolidated = true;
  });
  const before = JSON.stringify(m.discovery);
  const run = A.runAgent(m, 2, 'Ana', AT);
  assert.ok(!('blocked' in run));
  assert.equal(JSON.stringify(m.discovery), before, 'the page analyst read the capture without changing it');
  const { agents: _agents, log: _log, ...rest } = m;
  const { agents: _a2, log: _l2, ...rest2 } = planned();
  assert.deepEqual(rest, rest2, 'only the run record and the log changed');
});

test('every run and every block is written to the audit log with the agent, version, person and inputs', () => {
  const m = acme();
  const blocked = A.runAgent(m, 2, 'Ana', AT);
  assert.ok('blocked' in blocked && /site planner first/i.test(blocked.blocked), 'out of order: refused');
  A.runAgent(m, 1, 'Ana', AT);
  const log = A.agentsOf(m).log;
  assert.deepEqual(log.map((e) => [e.agent, e.action, e.by, e.version]), [[2, 'blocked', 'Ana', '1'], [1, 'run', 'Ana', '1']]);
  assert.match(log[1]?.inputs ?? '', /^[0-9a-f]{8}$/);
});

test('orchestrator: blocking questions first, then agents in order, each waiting on what it needs', () => {
  const bare = M.newMvp([{ id: 'corp', name: 'Corporate', area: 'Corporate', hex: '#1F5FA8' }], []);
  const qs = A.blockingQuestions(bare).map((q) => q.q);
  assert.equal(qs.length, 3, 'source, brand book and approvers');
  assert.match(A.nextStep(bare).text, /website/);

  const m = acme();
  assert.deepEqual(A.blockingQuestions(m), []);
  assert.equal(A.agentState(m, 1).status, 'ready');
  assert.equal(A.agentState(m, 2).status, 'blocked');
  assert.equal(A.agentState(m, 3).status, 'ready', 'the brand book reader needs only a book');
  assert.equal(A.agentState(m, 4).status, 'not-built');
  assert.match(A.nextStep(m).text, /site planner/i);
});

test('site planner: crawl plan before the capture, templates and unreachable pages after; the designer approves the page list', () => {
  const m = acme();
  const plan = A.runAgent(m, 1, 'Ana', AT);
  assert.ok(!('blocked' in plan));
  assert.ok(plan.findings.some((f) => f.id === 'permission' && f.tone === 'ok'));
  assert.ok(plan.findings.some((f) => f.id.startsWith('plan|')));

  m.discovery = M.sampleDiscovery('acme');
  assert.equal(A.agentState(m, 1).status, 'out-of-date', 'the capture changed its inputs');
  const run = A.runAgent(m, 1, 'Ana', AT);
  assert.ok(!('blocked' in run));
  const tpl = run.findings.filter((f) => f.id.startsWith('tpl|'));
  assert.ok(tpl.length > 1);
  assert.ok(tpl.every((f) => f.evidence.length >= 1 && f.evidence.every((e) => e.href)), 'every template links to its sample pages');
  assert.equal(A.agentState(m, 1).status, 'waiting');
  assert.ok(A.approveAgent(m, 1, 'Ana', AT));
  assert.equal(A.agentState(m, 1).status, 'done');
  assert.equal(A.agentState(m, 1).approval?.by?.by, 'Ana');

  m.sites[0]!.scope = { exclude: ['/careers/*'] };
  assert.equal(A.agentState(m, 1).status, 'out-of-date', 'a changed scope needs a new plan');
  assert.ok(!A.approveAgent(m, 1, 'Ana', AT), 'an out-of-date page list cannot be approved');
});

test('templates group pages by URL pattern and pick the richest pages as samples', () => {
  const page = (url: string, k: number) => ({ url, site: 'https://a.example', type: 'corporate' as const, kinds: [], variants: Array.from({ length: k }, (_, i) => `v${i}`), values: 0 });
  const ts = A.templates({ pages: [page('https://a.example/', 3), page('https://a.example/products/x', 1), page('https://a.example/products/y', 5), page('https://a.example/products/z', 2), page('https://a.example/about', 1), page('https://a.example/contact', 2)] });
  const by = Object.fromEntries(ts.map((t) => [t.pattern, t]));
  assert.equal(by['/products/*']?.pages.length, 3);
  assert.deepEqual(by['/products/*']?.samples.map((p) => p.url), ['https://a.example/products/y', 'https://a.example/products/z']);
  assert.equal(by['Other top-level pages']?.pages.length, 2);
  assert.equal(by['/']?.pages.length, 1);
  assert.equal(A.templates({ pages: [page('email://acme/welcome', 2)] }).length, 0, 'emails are not web templates');
});

test('page analyst: low-confidence finds go to the review queue; what it cannot measure is listed, not guessed', () => {
  const m = planned();
  const run = A.runAgent(m, 2, 'Ana', AT);
  assert.ok(!('blocked' in run));
  assert.ok(run.findings.every((f) => f.confidence >= 0 && f.confidence <= 1));
  const low = run.findings.filter(A.needsReview);
  const rare = M.groupsOf(m, m.discovery).filter((g) => M.confidence(g) === 'low');
  assert.equal(low.length, rare.length, 'every rare group is queued for a person');
  assert.ok(run.notMeasured.some((x) => /1440/.test(x)), 'the missing screen sizes are named');
  assert.ok(run.notMeasured.some((x) => /sample/i.test(x)));
});

test('rationalizer waits for the reviewed capture, proposes merges and never merges itself', () => {
  const m = planned();
  A.runAgent(m, 2, 'Ana', AT);
  assert.match(A.agentState(m, 5).waitingFor ?? '', /page analyst/i, 'the page analyst waits for the capture review');
  const r = reviewed();
  const before = JSON.stringify(r.decisions);
  const run = A.runAgent(r, 5, 'Ana', AT);
  assert.ok(!('blocked' in run));
  assert.equal(JSON.stringify(r.decisions), before, 'decisions are left to the designer at Review A');
  assert.ok(run.findings.some((f) => f.id === 'map'));
  assert.ok(run.notMeasured.some((x) => /brand book/.test(x)), 'with no book read, it says only the website is compared');
});

test('colors that look the same are proposed as one; spacing snaps to the scale', () => {
  const cl = A.colorClusters([{ hex: '#1F5FA8', uses: 10 }, { hex: '#1F5FA9', uses: 2 }, { hex: '#D0021B', uses: 4 }]);
  assert.deepEqual(cl, [{ keep: '#1F5FA8', merge: ['#1F5FA9'] }]);
  const s = A.snap([5, 15, 30], M.SPACE_STEPS);
  assert.deepEqual([...s.values()], [4, 16, 32]);
});

test('build verifier checks every gate after consolidation and links to the evidence', () => {
  const m = reviewed();
  assert.equal(A.agentState(m, 12).status, 'blocked');
  m.consolidated = true;
  assert.match(A.agentState(m, 12).waitingFor ?? '', /rationalizer/i, 'runs in order');
  A.runAgent(m, 5, 'Ana', AT);
  assert.equal(A.agentState(m, 5).status, 'done', 'Review A is settled once consolidation is confirmed');
  const run = A.runAgent(m, 12, 'Ana', AT);
  assert.ok(!('blocked' in run));
  for (const g of ['g1|', 'g2|', 'g3|']) assert.ok(run.findings.some((f) => f.id.startsWith(g)), `${g} checked`);
  assert.ok(run.findings.filter((f) => f.id.startsWith('g3|')).every((f) => f.evidence[0]?.comp), 'components link to their pages');
  assert.match(run.summary, /Gate 1: .* · Gate 2: .* · Gate 3: /);
});

test('run ready agents runs what it can; an agent waiting on a person holds up only the agents that need it', () => {
  const m = captured();
  const ran = A.runReady(m, 'Ana', AT);
  assert.deepEqual(ran, [1, 3], 'the site planner ran and waits for the designer; the brand book reader doesn’t need its output');
  assert.equal(A.agentState(m, 1).status, 'waiting');
  A.approveAgent(m, 1, 'Ana', AT);
  assert.deepEqual(A.runReady(m, 'Ana', AT), [2]);
});

test('the Agents screen shows the pipeline, an agent’s findings with confidence, and the audit log', () => {
  const m = planned();
  A.runAgent(m, 2, 'Ana', AT);
  const v = agentsView(project(m), 2);
  assert.match(v.main, /Page analyst/);
  assert.match(v.main, /Review queue/);
  assert.match(v.main, /AI steps, not run/);
  assert.match(v.main, /Not built yet/);
  assert.match(v.panel ?? '', /Must never/);
  assert.match(v.panel ?? '', /Audit log/);
  assert.doesNotMatch(v.main + (v.panel ?? ''), /undefined|NaN/);
  const empty = agentsView(project(M.newMvp([{ id: 'corp', name: 'Corporate', area: 'Corporate', hex: '#1F5FA8' }], [])), null);
  assert.match(empty.main, /Blocking questions/);
});
