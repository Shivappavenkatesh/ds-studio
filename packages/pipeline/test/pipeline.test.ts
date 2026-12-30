import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadStarterRules } from '#knowledge';
import { buildNew, GateBlockedError, reconcile, toCSS, type BrandInput } from '#pipeline';

const input = async (): Promise<BrandInput> =>
  JSON.parse(await readFile(new URL('../../../examples/acme/brand.json', import.meta.url), 'utf8')) as BrandInput;

test('Acme builds end to end with every gate approved and zero standards errors', async () => {
  const res = buildNew(await input(), { rules: await loadStarterRules(), clock: () => 'T' });
  assert.deepEqual(res.model.approvals.map((a) => a.stage), ['setup', 'intake', 'dna', 'foundations', 'components', 'docs']);
  assert.equal(res.report.summary.errors, 0);
  assert.ok(res.store.history.slice(1).every((v) => v.patch?.author && v.patch.reason));
  assert.equal(res.model.brand.dna?.colors.find((c) => c.role === 'primary')?.hex, '#2B59C3');
  assert.equal(res.model.tokens.primitives.find((p) => p.ramp === 'primary' && p.pinned)?.hex, '#2B59C3');
});

test('near-identical colors merge silently; different ones become conflicts', async () => {
  const i = await input();
  const rec = reconcile(i.sources, i.signals);
  assert.equal(rec.colors.primary?.value, '#2B59C3');
  assert.deepEqual(rec.colors.primary?.merged.sort(), ['#2B5AC4', '#2D5BC5']);
  assert.deepEqual(rec.conflicts.map((c) => c.id).sort(), ['color.accent', 'font.display']);
});

test('unresolved conflicts block the intake gate', async () => {
  const i = await input();
  delete i.resolutions;
  assert.throws(
    () => buildNew(i, { rules: [] }),
    (e: unknown) => e instanceof GateBlockedError && e.stage === 'intake',
  );
});

test('a primary channel is required at setup', async () => {
  const i = await input();
  i.project.channels = i.project.channels.map((c) => ({ ...c, primary: false }));
  assert.throws(() => buildNew(i, { rules: [] }), (e: unknown) => e instanceof GateBlockedError && e.stage === 'setup');
});

test('standards errors block foundations approval unless explicitly allowed', async () => {
  const i = await input();
  const rules = (await loadStarterRules()).map((r) => (r.id === 'wcag22.2.5.8' ? { ...r, params: { kind: 'min-control-height' as const, min: 100 } } : r));
  assert.throws(() => buildNew(i, { rules }), (e: unknown) => e instanceof GateBlockedError && e.stage === 'foundations');
  const res = buildNew(i, { rules, allowFailures: true });
  assert.ok(res.report.summary.errors > 0);
});

test('after approval, agents cannot silently rewrite foundations', async () => {
  const res = buildNew(await input(), { rules: await loadStarterRules() });
  assert.throws(() => res.store.commit({ author: 'agent:foundations', reason: 'tweak', ops: [{ op: 'replace', path: '/tokens/semantic/0/modes/light', value: 'neutral.100' }] }), /approved/);
});

test('web export has light and dark custom properties', async () => {
  const res = buildNew(await input(), { rules: await loadStarterRules() });
  const css = toCSS(res.model);
  assert.match(css, /--action-primary: var\(--primary-\d+\);/);
  assert.match(css, /\[data-theme="dark"\]/);
  assert.match(css, /--font-size-body-md: 1rem;/);
});
