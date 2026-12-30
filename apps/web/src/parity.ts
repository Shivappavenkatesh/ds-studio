/**
 * Figma and code parity: every variable the Figma library will have is a code token with the same CSS name (its
 * code syntax) and the same value in every brand and layout mode. Runs on the project itself, at Gate 2 and before
 * anything is delivered; code-only tokens (sizes, shadows, transitions) have no Figma variable and are fine.
 */
import { figmaLibrary } from './figma.ts';
import { resolve, type Ctx } from './componentDocs.ts';
import { EXT, tokenChecks, tokens, walk, type TokenCheck } from './tokensExport.ts';
import { layoutsOf, themes, type MvpState } from './mvp.ts';
import type { Discovery } from './discovery.ts';

type Val = { hex: string } | { number: number } | { string: string } | { alias: { collection: string; name: string } };
type VarOp = { op: 'ensureVariable'; collection: string; name: string; valuesByMode: Record<string, Val>; codeSyntax?: { WEB?: string } };
type CollOp = { op: 'ensureCollection'; name: string; modes: string[] };

export interface Parity {
  /** Figma variables with no code token of the same CSS name. */
  missing: string[];
  /** Values that differ (or can't be read) in some mode. */
  differ: string[];
  /** Variables compared, and values compared across their modes. */
  variables: number;
  values: number;
}

const last: { key: string; result: Parity } = { key: '', result: { missing: [], differ: [], variables: 0, values: 0 } };

export function parity(m: MvpState, d: Discovery, t: Record<string, unknown> = tokens(m, d)): Parity {
  // The library is built from the same project state as the tokens, so the tokens' content is a fair cache key.
  const key = JSON.stringify(t);
  if (key === last.key) return last.result;
  const ops = figmaLibrary('parity', m, d).batches.flatMap((b) => b.ops) as unknown as (VarOp | CollOp | { op: string })[];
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
  const byCss = new Map(walk(t).map((x) => [x.token.$extensions[EXT].cssName, x.path.join('.')]));
  const ts = themes(m, d);
  const layouts = layoutsOf(m);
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
  const ratio = (s: string) => {
    const [w, h] = s.split('/').map((x) => Number(x.trim()));
    return w && h ? w / h : NaN;
  };
  const missing: string[] = [];
  const differ: string[] = [];
  let values = 0;
  for (const o of vars.values()) {
    const css = o.codeSyntax?.WEB?.replace(/^var\((.*)\)$/, '$1') ?? '';
    const path = byCss.get(css);
    if (!path) {
      missing.push(`${o.collection}/${o.name}: no code token ${css || '(no code name)'}`);
      continue;
    }
    for (const mode of colls.get(o.collection) ?? []) {
      values++;
      const f = figmaValue(o, mode);
      let c = codeValue(resolve(t, path, ctxOf(mode)));
      // Ratios: Figma holds the CSS ("16 / 9"), code the number.
      if (typeof f === 'string' && /^\d+ \/ \d+$/.test(f) && typeof c === 'number' && Math.abs(c - ratio(f)) < 0.001) c = f;
      if (f === undefined || c === undefined || f !== c) differ.push(`${o.collection}/${o.name} in ${mode}: Figma ${f ?? 'nothing'}, code ${c ?? 'nothing'} (${css})`);
    }
  }
  const result = { missing, differ, variables: vars.size, values };
  last.key = key;
  last.result = result;
  return result;
}

/** Parity as one token check: it fails the build, Gate 2 and delivery like the others. */
export function parityCheck(m: MvpState, d: Discovery, t?: Record<string, unknown>): TokenCheck {
  const p = parity(m, d, t);
  return { id: 'parity', label: 'Figma and code match: the same names and values in every mode', errors: [...p.missing, ...p.differ] };
}

/** Every check on the project's tokens: the file's own checks, then parity with the Figma library. */
export function projectTokenChecks(m: MvpState, d: Discovery, t: Record<string, unknown> = tokens(m, d)): TokenCheck[] {
  return [...tokenChecks(t, m.brands.map((b) => b.id)), parityCheck(m, d, t)];
}
