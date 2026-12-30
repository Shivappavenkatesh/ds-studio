import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadStarterRules } from '#knowledge';
import { buildNew, type BrandInput } from '#pipeline';
import { applyTerminology, contrastRatio, generateDocs, planComponents, reviewGolden, BUTTON_STATES, BUTTON_VARIANTS } from '#engines';

const build = async (mut?: (i: BrandInput) => void) => {
  const i = JSON.parse(await readFile(new URL('../../../examples/acme/brand.json', import.meta.url), 'utf8')) as BrandInput;
  mut?.(i);
  return buildNew(i, { rules: await loadStarterRules(), clock: () => 'T' });
};

test('plan: channel-specific components only for selected channels', async () => {
  const { model, plan } = await build();
  const chs = model.project.channels.map((c) => c.id);
  for (const spec of plan.components) {
    assert.ok(spec.channels.length > 0);
    assert.ok(spec.channels.every((c) => chs.includes(c)), spec.id);
    assert.deepEqual(Object.keys(spec.variants).sort(), [...spec.channels].sort());
  }
  assert.equal(plan.counts.total, plan.counts.core + plan.counts.channel);
  assert.equal(plan.components[0]?.id, 'button');
  const webOnly = await build((i) => { i.project.channels = [{ id: 'web', primary: true }]; });
  assert.equal(webOnly.plan.counts.channel, 0);
  assert.ok(webOnly.plan.components.every((c) => c.variants.web === 'shared'));
});

test('plan: sets are nested and email gets a bulletproof button', async () => {
  const { model } = await build((i) => { i.project.channels = [{ id: 'web', primary: true }, { id: 'email', primary: false }]; });
  const s = planComponents(model, 'starter');
  const p = planComponents(model, 'product');
  const e = planComponents(model, 'enterprise');
  assert.ok(s.counts.total < p.counts.total && p.counts.total < e.counts.total);
  assert.equal(p.components.find((c) => c.id === 'button')?.variants.email, 'bulletproof');
  assert.equal(p.components.find((c) => c.id === 'input')?.variants.email, undefined);
});

test('golden: every enabled cell meets 4.5:1 and checks pass for Acme', async () => {
  const { model, golden } = await build();
  for (const mode of ['light', 'dark'] as const)
    for (const v of BUTTON_VARIANTS)
      for (const s of BUTTON_STATES) {
        if (s === 'disabled') continue;
        const cell = golden.matrix[mode][v][s];
        if (cell.fill) assert.ok(contrastRatio(cell.label, cell.fill) >= 4.5, `${mode} ${v} ${s}`);
      }
  assert.ok(golden.checks.every((c) => c.status !== 'fail'), JSON.stringify(golden.checks));
  assert.ok(golden.iterations.at(-1)?.startsWith('All checks pass'));
  assert.equal(golden.propagates.channels, model.project.channels.length);
  assert.equal(model.components.find((c) => c.id === 'button')?.status, 'built');
});

test('golden: ios and android adaptations follow their target sizes', async () => {
  const { golden } = await build((i) => { i.project.channels = [{ id: 'ios', primary: true }, { id: 'android', primary: false }]; });
  assert.match(golden.adaptations.ios ?? '', /44pt/);
  assert.match(golden.adaptations.android ?? '', /48dp/);
  assert.equal(golden.checks.find((c) => c.id === 'targets')?.status, 'pass');
});

test('docs: pages for foundations, every component and every channel', async () => {
  const { model, plan, golden, docs } = await build();
  assert.equal(docs.pages.filter((p) => p.section === 'Components').length, plan.components.length);
  assert.equal(docs.pages.filter((p) => p.section === 'Channels').length, model.project.channels.length);
  const btn = docs.pages.find((p) => p.id === 'component-button');
  assert.ok(btn && btn.dos.length && btn.donts.length && btn.channelNotes.length);
  const tech = generateDocs(model, plan, golden, 'technical');
  assert.notEqual(tech.pages[0]?.intro, generateDocs(model, plan, golden, 'friendly').pages[0]?.intro);
});

test('docs: terminology applies everywhere, whole words, case kept', async () => {
  const { docs } = await build();
  const withVisit = { ...docs, pages: docs.pages.map((p, i) => (i === 0 ? { ...p, intro: 'Visit the visitor page. Book a visit.' } : p)) };
  const { set, changes } = applyTerminology(withVisit, 'visit', 'appointment');
  assert.equal(changes, 2);
  assert.equal(set.pages[0]?.intro, 'Appointment the visitor page. Book a appointment.');
  const page0 = docs.pages[0] as (typeof docs.pages)[number];
  const tokens = applyTerminology({ ...docs, pages: [{ ...page0, intro: 'Use action/primary for the main action. on-action stays.' }] }, 'action', 'task');
  assert.equal(tokens.set.pages[0]?.intro, 'Use action/primary for the main task. on-action stays.');
});
