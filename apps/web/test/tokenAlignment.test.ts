/**
 * The Figma library and the code tokens are one system: every Figma variable, the Component collection included, has a
 * code token with the same CSS name (its code syntax), and the same value in every brand and layout mode. The check
 * itself is the app's (parity.ts), so what passes here is what Gate 2 and delivery see.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/mvp.ts';
import { tokens } from '../src/tokensExport.ts';
import { parity, parityCheck, projectTokenChecks } from '../src/parity.ts';

function sample(extraBrand = false) {
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  for (const g of M.groups(d).filter((x) => x.decide)) m.decisions[g.id] = 'merge';
  m.consolidated = true;
  if (extraBrand) m.brands.push({ id: 'placeholder', name: 'Placeholder Brand', area: 'Placeholder', hex: '#2D7D46' });
  return { m, d };
}
type Tok = { $value: unknown };
const at = (t: Record<string, unknown>, path: string) => path.split('.').reduce<unknown>((g, k) => (g as Record<string, unknown>)[k], t) as Tok;

test('every Figma variable is a code token with the same CSS name and the same value in every mode', () => {
  const { m, d } = sample();
  const r = parity(m, d);
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.differ, []);
  assert.ok(r.variables > 700, `compared ${r.variables} variables`);
  assert.ok(r.values > 900, `compared ${r.values} values`);
});

test('…also with a brand added after the first sync', () => {
  const { m, d } = sample(true);
  const r = parity(m, d);
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.differ, []);
});

test('parity catches a token that drifts from Figma, and one that goes missing', () => {
  const { m, d } = sample();
  const t = tokens(m, d);
  // A developer points a component color somewhere else, and a role token disappears.
  at(t, 'component.alert.text').$value = '{role.color.text-muted}';
  delete (at(t, 'role.color') as unknown as Record<string, unknown>)['border-focus'];
  const c = parityCheck(m, d, t);
  assert.equal(c.id, 'parity');
  assert.ok(c.errors.some((e) => e.startsWith('Component/alert/text in Value: Figma #') && e.includes('(--ds-alert-text)')), 'the drift names the variable, the mode and both values');
  assert.ok(c.errors.some((e) => e === 'Color/border/focus: no code token --ds-color-border-focus'), 'the missing token is named');
  // Gate 2 and delivery read it with the other token checks.
  const all = projectTokenChecks(m, d, t);
  assert.equal(all.at(-1)!.id, 'parity');
  assert.ok(all.at(-1)!.errors.length >= 2);
  // The untouched project still passes: the cache doesn't mix them up.
  assert.deepEqual(parityCheck(m, d).errors, []);
});
