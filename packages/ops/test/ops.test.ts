import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadStarterRules } from '#knowledge';
import { buildNew, type BrandInput } from '#pipeline';
import { applyPatch } from '#model';
import { compileOps, desiredOps, opIdentity, COLLECTIONS, COMPONENT_COLLECTION } from '#ops';

const acme = async () => {
  const input = JSON.parse(await readFile(new URL('../../../examples/acme/brand.json', import.meta.url), 'utf8')) as BrandInput;
  return buildNew(input, { rules: await loadStarterRules(), clock: () => 'T' });
};

test('first compile creates everything, in dependency order, with unique keys', async () => {
  const { model, store } = await acme();
  const ops = compileOps(null, model, { projectId: 'acme', fromVersion: null, toVersion: store.head });
  const flat = ops.batches.flatMap((b) => b.ops);
  assert.equal(ops.summary.creates, desiredOps(model).length);
  const firstVar = flat.findIndex((o) => o.op === 'ensureVariable');
  assert.ok(flat.slice(0, firstVar).every((o) => o.op === 'ensureCollection'));
  const lastPrimitive = flat.map((o) => o.op === 'ensureVariable' && o.collection === COLLECTIONS.primitives).lastIndexOf(true);
  const firstSemantic = flat.findIndex((o) => o.op === 'ensureVariable' && o.collection === COLLECTIONS.color);
  assert.ok(lastPrimitive < firstSemantic, 'aliases target existing primitives');
  assert.equal(new Set(flat.map((o) => o.key)).size, flat.length);
});

test('compiling the same model twice is deterministic', async () => {
  const { model } = await acme();
  const a = compileOps(null, model, { projectId: 'acme', fromVersion: null, toVersion: 1 });
  const b = compileOps(null, model, { projectId: 'acme', fromVersion: null, toVersion: 1 });
  assert.deepEqual(a, b);
});

test('a small model change produces a small diff and an exact inverse', async () => {
  const { model } = await acme();
  const i = model.tokens.semantic.findIndex((t) => t.name === 'text/secondary');
  const next = applyPatch(model, [{ op: 'replace', path: `/tokens/semantic/${i}/modes/light`, value: 'neutral.700' }]);
  const ops = compileOps(model, next, { projectId: 'acme', fromVersion: 1, toVersion: 2 });
  // The token itself changes; the Foundations sheet, which shows it, is redrawn alongside.
  const all = ops.batches.flatMap((b) => b.ops).filter((o) => o.op !== 'ensureCollection' && o.op !== 'ensurePage');
  assert.ok(all.some((o) => o.op === 'ensureFoundationsSheet'));
  const changed = all.filter((o) => o.op !== 'ensureFoundationsSheet');
  assert.equal(ops.summary.updates, 2);
  assert.equal(changed.length, 1);
  assert.equal(opIdentity(changed[0]!), `variable:${COLLECTIONS.color}:text/secondary`);
  const inv = ops.inverse.flatMap((b) => b.ops).filter((o) => o.op !== 'ensureFoundationsSheet');
  assert.equal(inv.length, 1);
  assert.deepEqual((inv[0] as { valuesByMode: unknown }).valuesByMode, { Light: { alias: { collection: 'Primitives', name: 'neutral/600' } }, Dark: { alias: { collection: 'Primitives', name: 'neutral/300' } } });
});

test('removed tokens become remove ops, re-created by the inverse', async () => {
  const { model } = await acme();
  const next = structuredClone(model);
  next.tokens.semantic = next.tokens.semantic.filter((t) => t.name !== 'fill/accent');
  const ops = compileOps(model, next, { projectId: 'acme', fromVersion: 1, toVersion: 2 });
  assert.equal(ops.summary.removes, 1);
  assert.ok(ops.inverse.flatMap((b) => b.ops).some((o) => o.op === 'ensureVariable' && o.name === 'fill/accent'));
});

test('type variables use one mode per channel (the Platform dimension)', async () => {
  const { model } = await acme();
  const typeCollection = desiredOps(model).find((o) => o.op === 'ensureCollection' && o.name === COLLECTIONS.type);
  assert.deepEqual(typeCollection && 'modes' in typeCollection ? typeCollection.modes : [], ['Web', 'iOS', 'Android', 'Website', 'Email']);
});

test('components: tokens alias primitives, sets come after their tokens, undo removes sets before tokens', async () => {
  const { model, store } = await acme();
  const ops = compileOps(null, model, { projectId: 'acme', fromVersion: null, toVersion: store.head });
  const flat = ops.batches.flatMap((b) => b.ops);
  const firstSet = flat.findIndex((o) => o.op === 'ensureComponentSet');
  const lastToken = flat.map((o) => o.op === 'ensureVariable' && o.collection === COMPONENT_COLLECTION).lastIndexOf(true);
  const lastPage = flat.map((o) => o.op === 'ensurePage').lastIndexOf(true);
  assert.ok(firstSet > lastToken && firstSet > lastPage);
  const tokens = flat.filter((o) => o.op === 'ensureVariable' && o.collection === COMPONENT_COLLECTION);
  assert.ok(tokens.every((t) => t.op === 'ensureVariable' && Object.values(t.valuesByMode).every((v) => 'alias' in v && v.alias.collection === COLLECTIONS.primitives)));
  const tokenNames = new Set(tokens.map((t) => (t.op === 'ensureVariable' ? t.name : '')));
  for (const op of flat) {
    if (op.op !== 'ensureComponentSet') continue;
    for (const v of op.variants) for (const ref of [v.fill, v.stroke, v.label.fill]) if (ref) assert.ok(tokenNames.has(ref.name), `${v.name} → ${ref.name}`);
  }
  const inv = ops.inverse.flatMap((b) => b.ops);
  const lastRemoveSet = inv.map((o) => o.op === 'removeComponentSet').lastIndexOf(true);
  const firstRemoveToken = inv.findIndex((o) => o.op === 'removeVariable' && o.collection === COMPONENT_COLLECTION);
  assert.ok(lastRemoveSet >= 0 && lastRemoveSet < firstRemoveToken);
  // Planned (unbuilt) components are never compiled.
  const plannedOnly = { ...model, components: model.components.map((c) => ({ ...c, status: 'planned' as const })) };
  assert.equal(desiredOps(plannedOnly).filter((o) => o.op === 'ensureComponentSet').length, 0);
});
