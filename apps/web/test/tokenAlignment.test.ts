/**
 * The Figma library and the code tokens are one system: every Figma variable, the Component collection included, has a
 * code token with the same CSS name (its code syntax), and the same value in every brand and layout mode.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/mvp.ts';
import { figmaLibrary } from '../src/figma.ts';
import { tokens, walk, EXT } from '../src/tokensExport.ts';
import { resolve, type Ctx } from '../src/componentDocs.ts';

type Val = { hex: string } | { number: number } | { string: string } | { alias: { collection: string; name: string } };
type VarOp = { op: 'ensureVariable'; collection: string; name: string; valuesByMode: Record<string, Val>; codeSyntax?: { WEB?: string } };
type CollOp = { op: 'ensureCollection'; name: string; modes: string[] };

function sample(extraBrand = false) {
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  for (const g of M.groups(d).filter((x) => x.decide)) m.decisions[g.id] = 'merge';
  m.consolidated = true;
  if (extraBrand) m.brands.push({ id: 'placeholder', name: 'Placeholder Brand', area: 'Placeholder', hex: '#2D7D46' });
  return { m, d };
}

function compare(m: M.MvpState, d: Parameters<typeof tokens>[1]) {
  const ops = figmaLibrary('acme', m, d).batches.flatMap((b) => b.ops) as unknown as (VarOp | CollOp | { op: string })[];
  const colls = new Map(ops.filter((o): o is CollOp => o.op === 'ensureCollection').map((o) => [o.name, o.modes]));
  const vars = new Map(ops.filter((o): o is VarOp => o.op === 'ensureVariable').map((o) => [`${o.collection}/${o.name}`, o]));
  // A Figma value with aliases followed; an alias into another collection uses that collection's same-named mode, or its first.
  const figmaValue = (o: VarOp, mode: string, depth = 0): string | number | undefined => {
    const v = o.valuesByMode[mode] ?? Object.values(o.valuesByMode)[0];
    if (!v || depth > 8) return undefined;
    if ('hex' in v) return v.hex.toUpperCase();
    if ('number' in v) return v.number;
    if ('string' in v) return v.string;
    const target = vars.get(`${v.alias.collection}/${v.alias.name}`);
    if (!target) return undefined;
    const modes = colls.get(v.alias.collection) ?? [];
    return figmaValue(target, modes.includes(mode) ? mode : (modes[0] as string), depth + 1);
  };
  const t = tokens(m, d);
  const byCss = new Map(walk(t).map((x) => [x.token.$extensions[EXT].cssName, x.path.join('.')]));
  const ts = M.themes(m, d);
  const layouts = M.layoutsOf(m);
  const ctxOf = (mode: string): Ctx => {
    const brand = ts.find((x) => x.brand.name === mode);
    if (brand) return { brand: brand.brand.id };
    const layout = layouts.find((l) => l.label === mode);
    return layout ? { layout: layout.id } : {};
  };
  const codeValue = (v: unknown): string | number | undefined => {
    if (typeof v === 'number' || typeof v === 'string') return v;
    if (Array.isArray(v) && v.length === 4) return `cubic-bezier(${v.join(', ')})`;
    if (v && typeof v === 'object' && 'hex' in v) return String((v as { hex: string }).hex).toUpperCase();
    if (v && typeof v === 'object' && 'value' in v) return (v as { value: number }).value;
    return undefined;
  };
  const missing: string[] = [];
  const differ: string[] = [];
  let checked = 0;
  for (const o of vars.values()) {
    const css = o.codeSyntax?.WEB?.replace(/^var\((.*)\)$/, '$1') ?? '';
    const path = byCss.get(css);
    if (!path) {
      missing.push(`${o.collection}/${o.name} (${css || 'no code name'})`);
      continue;
    }
    for (const mode of colls.get(o.collection) ?? []) {
      checked++;
      const f = figmaValue(o, mode);
      let c = codeValue(resolve(t, path, ctxOf(mode)));
      // Ratios: Figma holds the CSS ("16 / 9"), code the number.
      if (typeof f === 'string' && /^\d+ \/ \d+$/.test(f) && typeof c === 'number') c = Math.abs(c - eval(f)) < 0.001 ? f : c;
      if (f === undefined || c === undefined || f !== c) differ.push(`${o.collection}/${o.name} @${mode}: Figma ${f} ≠ code ${c} (${path})`);
    }
  }
  const componentVars = [...vars.values()].filter((o) => o.collection === 'Component');
  return { missing, differ, checked, componentVars: componentVars.length, componentChecked: componentVars.filter((o) => byCss.has(o.codeSyntax?.WEB?.replace(/^var\((.*)\)$/, '$1') ?? '')).length };
}

test('every Figma variable is a code token with the same CSS name and the same value in every mode', () => {
  const { m, d } = sample();
  const r = compare(m, d);
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.differ, []);
  assert.ok(r.checked > 900, `checked ${r.checked} values`);
  assert.ok(r.componentVars > 400 && r.componentChecked === r.componentVars, `all ${r.componentVars} component colors are in code`);
});

test('…also with a brand added after the first sync', () => {
  const { m, d } = sample(true);
  const r = compare(m, d);
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.differ, []);
});
