/**
 * Agent 7, the gap filler: what the system needs that the client's sources didn't give, filled from DS Studio's
 * own library and tagged Pre-built. The designer approves every fill at Review B.
 *
 * Three kinds of fill:
 *  - foundation: values a foundation uses that the site didn't give (spacing steps, motion, shadows, …), one fill
 *    per foundation;
 *  - states: for each library component in the system, its states the capture never saw (pressed, disabled,
 *    error, …) and component values it takes from the library, one fill per component;
 *  - component: a library component the system needs but the site doesn't have (the proof components, and the
 *    safety components on a pharma project), added only if the designer approves.
 *
 * An approval is tied to a fingerprint of the fill's exact values: if they change, the fill needs approving again.
 * Once the gap filler has run on a project, an item can't be sent for review or approved while one of its fills
 * waits: no fill goes through without a person saying yes.
 */

import { FOUNDATIONS } from './foundations.ts';
import { components, type MvpState } from './mvp.ts';
import type { Discovery } from './discovery.ts';
import { PROOF_IDS, SAFETY_IDS, SPECS, specFor, tokenPath, type Spec } from './specs.ts';
import { EXT, tokens, walk, type Token } from './tokensExport.ts';

export const PREBUILT = 'Pre-built';
export type FillKind = 'foundation' | 'states' | 'component';
export const FILL_KIND_LABEL: Record<FillKind, string> = { foundation: 'Foundation values', states: 'States and component values', component: 'Component to add' };
export interface Fill {
  id: string;
  kind: FillKind;
  /** The review item the fill belongs to, which it holds until approved. */
  item: string;
  name: string;
  summary: string;
  /** What is filled, one line each, exactly as it will be built. */
  lines: string[];
  /** Fingerprint of `lines`: an approval holds only for these values. */
  fp: string;
  tag: typeof PREBUILT;
}
export interface FillDecision { ok: boolean; fp: string; by: string; at: string; note?: string }
export interface FillsState { decisions: Record<string, FillDecision> }
export type FillStatus = 'open' | 'approved' | 'rejected' | 'changed';
export const FILL_STATUS_LABEL: Record<FillStatus, string> = { open: 'Waiting for the designer', approved: 'Approved', rejected: 'Rejected', changed: 'Changed since it was decided' };

const fnv = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
};
const show = (v: unknown): string => {
  const s = typeof v === 'string' || typeof v === 'number' ? String(v) : JSON.stringify(v);
  return s.length > 60 ? `${s.slice(0, 57)}…` : s;
};
const n = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;

/** Role tokens no foundation lists by prefix: where they belong. */
const EXTRA: Record<string, string> = { 'role/elevation': 'elevation', 'role/motion': 'motion', 'role/icon': 'icons', 'role/border-width': 'shape', 'role/media': 'layout', 'role/focus': 'shape', 'role/size': 'shape' };
const foundationOf = (path: string): string | undefined => {
  if (path.startsWith('component/')) return undefined;
  const f = FOUNDATIONS.find((x) => x.tokens.some((p) => p !== 'component' && (path === p || path.startsWith(`${p}/`))));
  if (f) return f.id;
  const k = Object.keys(EXTRA).find((p) => path === p || path.startsWith(`${p}/`));
  return k ? EXTRA[k] : undefined;
};
const isDefault = (t: Token) => t.$extensions?.[EXT]?.origin === 'default';
const isPharma = (m: MvpState, d: Discovery) => /pharma|life science|biotech/i.test(m.industry) || components(m, d).some((c) => c.layer === 'pharma');

/** Which library component a component token belongs to: by its `component/<group>` prefix, the spec of that name first. */
const OWNERS = (() => {
  const map = new Map<string, Spec>();
  for (const s of SPECS) {
    for (const t of s.tokens) {
      const prefix = tokenPath(s, t.name).split('.').slice(0, 2).join('/');
      const had = map.get(prefix);
      if (!had || (prefix === `component/${s.id}` && had.id !== s.id)) map.set(prefix, s);
    }
  }
  return map;
})();
const ownerOf = (path: string) => (path.startsWith('component/') ? OWNERS.get(path.split('/').slice(0, 2).join('/')) : undefined);

/** The library components a system must have, whether the site has them or not. */
export const requiredSpecs = (m: MvpState, d: Discovery): Spec[] => SPECS.filter((s) => PROOF_IDS.includes(s.id) || (isPharma(m, d) && SAFETY_IDS.includes(s.id)));
/** Library components the found components (or a reviewer's request) already bring in, before any fill. */
const broughtIn = (m: MvpState, d: Discovery): Spec[] => {
  const cs = components(m, d);
  return SPECS.filter((s) => cs.some((c) => specFor(c) === s) || !!m.docs?.[s.id]?.request);
};

/** Everything the gap filler proposes, in the order a designer would check it. */
export function fills(m: MvpState, d: Discovery): Fill[] {
  const out: Fill[] = [];
  const all = walk(tokens(m, d)).map((x) => ({ path: x.path.join('/'), token: x.token }));
  const mk = (f: Omit<Fill, 'fp' | 'tag'>): Fill => ({ ...f, fp: fnv(f.lines.join('\n')), tag: PREBUILT });

  for (const f of FOUNDATIONS) {
    const filled = all.filter((x) => foundationOf(x.path) === f.id && isDefault(x.token));
    if (!filled.length) continue;
    const groups = new Map<string, number>();
    for (const x of filled) {
      const g = x.path.split('/').slice(0, 2).join('/');
      groups.set(g, (groups.get(g) ?? 0) + 1);
    }
    out.push(mk({ id: `fill|${f.item}`, kind: 'foundation', item: f.item, name: f.name, summary: `${n(filled.length, 'value')} the sources didn’t give, from DS Studio’s library: ${[...groups].map(([g, k]) => `${g} (${k})`).join(', ')}.`, lines: filled.map((x) => `${x.path} = ${show(x.token.$value)}`) }));
  }

  const inSystem = broughtIn(m, d);
  const cs = components(m, d);
  for (const s of inSystem) {
    const covered = cs.filter((c) => specFor(c) === s);
    const seen = new Set(covered.flatMap((c) => c.variants.flatMap((v) => v.states ?? [])));
    const known = covered.some((c) => c.variants.some((v) => v.states));
    const states = known ? s.states.filter((x) => x.applies && x.id !== 'default' && !seen.has(x.id as never)) : [];
    const vals = all.filter((x) => isDefault(x.token) && ownerOf(x.path) === s);
    const lines = [...states.map((x) => `state ${x.id}: ${x.change}`), ...vals.map((x) => `${x.path} = ${show(x.token.$value)}`)];
    if (!lines.length) continue;
    const parts = [states.length ? `${n(states.length, 'state')} the capture never saw (${states.map((x) => x.id).join(', ')})` : '', vals.length ? `${n(vals.length, 'component value')} the site didn’t give` : ''].filter(Boolean);
    out.push(mk({ id: `fill|c-${s.id}`, kind: 'states', item: `c-${s.id}`, name: s.name, summary: `${parts.join(' and ')}, from the library’s ${s.name}.`, lines }));
  }

  for (const s of requiredSpecs(m, d)) {
    if (inSystem.includes(s)) continue;
    const why = PROOF_IDS.includes(s.id) ? 'every system has it as a proof component' : 'a pharma system must carry its safety components';
    out.push(mk({ id: `fill|add-${s.id}`, kind: 'component', item: `c-${s.id}`, name: s.name, summary: `The site doesn’t have one, but ${why}. Added from the library if approved.`, lines: [`add ${s.id}: ${s.purpose}`] }));
  }
  return out;
}

export function fillStatus(m: MvpState, f: Fill): FillStatus {
  const dec = m.fills?.decisions[f.id];
  if (!dec) return 'open';
  if (dec.fp !== f.fp) return 'changed';
  return dec.ok ? 'approved' : 'rejected';
}
/** Records the designer's yes or no. A no needs a reason: what the designer will supply instead. */
export function decideFill(m: MvpState, d: Discovery, id: string, ok: boolean, by: string, opts: { note?: string; at?: string } = {}): string | null {
  const f = fills(m, d).find((x) => x.id === id);
  if (!f) return 'That fill isn’t proposed any more.';
  if (!by.trim()) return 'Sign in to decide.';
  const note = opts.note?.trim();
  if (!ok && !note) return 'Say what you’ll use instead.';
  (m.fills ??= { decisions: {} }).decisions[id] = { ok, fp: f.fp, by: by.trim(), at: opts.at ?? new Date().toISOString(), ...(note ? { note } : {}) };
  return null;
}
/** Whether the gap filler has run on this project: until it has, nothing is held. */
export const fillsInUse = (m: MvpState) => !!m.agents?.runs?.[7];
/** The fills that stop a review item going forward: waiting, rejected, or changed since approval. */
export function holding(m: MvpState, d: Discovery | undefined, item: string): Fill[] {
  if (!d || !fillsInUse(m)) return [];
  return fills(m, d).filter((f) => f.item === item && f.kind !== 'component' && fillStatus(m, f) !== 'approved');
}
/** Why an item can't go forward yet, or null. */
export function fillBlock(m: MvpState, d: Discovery | undefined, item: string): string | null {
  const h = holding(m, d, item);
  if (!h.length) return null;
  const f = h[0] as Fill;
  const st = fillStatus(m, f);
  return st === 'rejected'
    ? `${f.name}: its ${PREBUILT} values were rejected. Change them, then approve the new fill at Review B.`
    : `${f.name} has ${PREBUILT} values waiting for approval at Review B.`;
}
export const fillsDone = (m: MvpState, d: Discovery) => fills(m, d).every((f) => fillStatus(m, f) === 'approved' || (f.kind === 'component' && fillStatus(m, f) === 'rejected'));
