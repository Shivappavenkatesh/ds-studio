import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyModel, type DSModel } from '#model';
import { approveRules, extractRules, loadStarterRules, parseExtraction, runRules, validateRule, type GuidelineSection, type ModelProvider } from '#knowledge';

const model = (): DSModel => {
  const m = emptyModel({ id: 'p', tenantId: 't', name: 'n', client: 'c', mode: 'build_new', stage: 'foundations', channels: [{ id: 'web', primary: true }, { id: 'ios', primary: false }], locales: ['en'], brands: ['c'] });
  m.tokens.primitives = [
    { name: 'n.50', ramp: 'n', step: 50, hex: '#FFFFFF', oklch: [1, 0, 0], origin: 'generated' },
    { name: 'n.900', ramp: 'n', step: 900, hex: '#111111', oklch: [0.2, 0, 0], origin: 'generated' },
    { name: 'n.300', ramp: 'n', step: 300, hex: '#BBBBBB', oklch: [0.8, 0, 0], origin: 'generated' },
  ];
  m.tokens.semantic = [
    { name: 'surface/page', usage: 'surface', modes: { light: 'n.50', dark: 'n.900' } },
    { name: 'text/primary', usage: 'text', modes: { light: 'n.900', dark: 'n.50' }, against: 'surface/page' },
    { name: 'text/faint', usage: 'text', modes: { light: 'n.300', dark: 'n.300' }, against: 'surface/page' },
  ];
  m.scales = { spaceBase: 4, space: [4], radius: { control: 8, card: 12, pill: 999 }, controlHeight: { web: 40, ios: 32 }, motion: { fastMs: 100, baseMs: 200, easing: 'x' }, rationale: [] };
  return m;
};

test('every starter rule is valid and cited', async () => {
  const rules = await loadStarterRules();
  assert.ok(rules.length >= 10);
  for (const r of rules) {
    assert.deepEqual(validateRule(r), [], r.id);
    assert.ok(r.source.name && r.source.section, r.id);
  }
});

test('checks catch failing contrast and platform target sizes, with citations', async () => {
  const report = runRules(model(), await loadStarterRules());
  const failed = report.findings.filter((f) => !f.passed);
  assert.ok(failed.some((f) => f.ruleId === 'wcag22.1.4.3.text' && f.target === 'text/faint'));
  assert.ok(failed.some((f) => f.ruleId === 'ios.hig.touch-target' && f.channel === 'ios'));
  assert.ok(failed.every((f) => f.citation.length > 0));
  assert.ok(report.summary.errors >= 1);
});

test('proposed rules are never compiled', async () => {
  const rules = (await loadStarterRules()).map((r) => ({ ...r, status: 'proposed' as const }));
  const report = runRules(model(), rules);
  assert.equal(report.rulesEvaluated.length, 0);
  assert.ok(report.rulesSkipped.every((s) => s.reason.includes('review')));
});

const section: GuidelineSection = { sourceName: 'Example Guide', sourceKind: 'best-practice', section: 'Buttons', text: 'Buttons must be at least 40px tall.' };

test('extraction output is validated, forced to "proposed", and requires designer approval', async () => {
  const provider: ModelProvider = {
    async complete() {
      return '```json\n' + JSON.stringify({
        rules: [
          { id: 'example.button-height', title: 'Buttons at least 40px tall', severity: 'warning', params: { kind: 'min-control-height', min: 40 }, source: { kind: 'best-practice', name: 'Example Guide', section: 'Buttons' }, status: 'approved' },
          { id: 'bad', title: 'x', severity: 'oops', params: { kind: 'made-up' }, source: { kind: 'best-practice', name: 'Example Guide', section: 'Buttons' }, status: 'proposed' },
        ],
      }) + '\n```';
    },
  };
  const res = await extractRules(section, provider);
  assert.equal(res.proposed.length, 1);
  assert.equal(res.proposed[0]?.status, 'proposed', 'model cannot self-approve');
  assert.equal(res.rejected.length, 1);
  const approved = approveRules(res.proposed, ['example.button-height'], 'designer:ananya');
  assert.equal(approved[0]?.status, 'approved');
  assert.equal(approved[0]?.reviewedBy, 'designer:ananya');
});

test('non-JSON model output is rejected, not guessed', () => {
  const res = parseExtraction('Sure! Here are the rules…', section);
  assert.equal(res.proposed.length, 0);
  assert.equal(res.rejected[0]?.issues[0], 'output is not valid JSON');
});
