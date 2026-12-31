/**
 * Agent 6, the reference matcher: each consolidated component set against DS Studio's own component library
 * (specs.ts) and marked Matched, Extend or New, with its reasons. The designer settles every call at Review B.
 *
 *  - Matched: a library component of the same kind and role covers every look the component has.
 *  - Extend: it matches a library component, but some looks (merged in at Review A) aren't among its options. The
 *    designer says, per look, whether it maps to the nearest option or is added as a new one.
 *  - New: nothing in the library is this kind and role, or the team split it off. Unmatched components default to
 *    New; the nearest library component of the same kind is offered, so the designer can extend it instead.
 *
 * The library holds structure and role tokens only, never a client's values: a match reuses the structure, and its
 * values come from this project's foundations. Nothing is copied from public design systems.
 */

import { KIND_META, type Discovery } from './discovery.ts';
import { components, statusOf, type Component, type MvpState } from './mvp.ts';
import { SPECS, optionFor, specById, type Spec } from './specs.ts';

export type Call = 'matched' | 'extend' | 'new';
export const CALL_LABEL: Record<Call, string> = { matched: 'Matched', extend: 'Extend', new: 'New' };
export type LookChoice = 'nearest' | 'add';
export const LOOK_LABEL: Record<LookChoice, string> = { nearest: 'Use the nearest option', add: 'Add as a new option' };

export interface MatchDecision {
  call: Call;
  /** The library component it is built from: set for Matched and Extend. */
  spec?: string;
  /** For Extend: what each look the library doesn't cover becomes. */
  looks?: Record<string, LookChoice>;
  by: string;
  at: string;
}
export interface MatchesState {
  decisions: Record<string, MatchDecision>;
  /** Review B: the designer confirmed every call. */
  lockedAt?: string;
  lockedBy?: string;
}

export interface Proposal {
  comp: string;
  call: Call;
  /** The library component it would be built from (also for New, when one of the same kind exists). */
  spec?: string;
  /** Looks (found roles) the library component doesn't cover. */
  looks: string[];
  reasons: string[];
  confidence: number;
}

/** The library component for a found one: same kind and role, else same kind only. Ignores any decision. */
export function libraryFor(c: Pick<Component, 'kind' | 'role'>): { spec?: Spec; exact: boolean } {
  const ofKind = SPECS.filter((s) => s.kinds.includes(c.kind));
  if (c.role === 'added') return { ...(ofKind[0] ? { spec: ofKind.find((s) => !s.roles) ?? ofKind[0] } : {}), exact: !!ofKind.length };
  const exact = ofKind.find((s) => !s.roles || s.roles.includes(c.role));
  if (exact) return { spec: exact, exact: true };
  return { ...(ofKind[0] ? { spec: ofKind.find((s) => !s.roles) ?? ofKind[0] } : {}), exact: false };
}
/** Whether a library component already has this look. One that doesn't tell looks apart by role covers every role. */
const distinguishes = (s: Spec) => !!s.roles?.length || s.choices.some((ch) => ch.options.some((o) => o.covers?.length));
const covers = (s: Spec, role: string) => !distinguishes(s) || !!s.roles?.includes(role) || !!optionFor(s, role);
/** The looks a component has that the library component doesn't. */
export function uncovered(c: Pick<Component, 'role' | 'variants'>, s: Spec, exact: boolean): string[] {
  const roles = [...new Set([c.role, ...c.variants.map((v) => v.role)])].filter((r) => r && r !== 'added');
  return roles.filter((r) => !(exact && r === c.role) && !covers(s, r));
}
const lookName = (s: Spec, role: string) => {
  const o = optionFor(s, role);
  return o ? `${o.choice.label}: ${o.option.label}` : null;
};
const n = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;

/** What the matcher proposes for one component, before anyone decides. */
export function propose(c: Component): Proposal {
  const kind = KIND_META[c.kind].label.toLowerCase();
  const { spec, exact } = libraryFor(c);
  const replaces = c.variants.length ? `Replaces ${n(c.variants.length, 'found variant')}.` : 'Added by the team in the capture review, so it replaces no found variants.';
  if (!spec) return { comp: c.id, call: 'new', looks: [], reasons: [`Nothing in the library is a ${kind}, so it is built as a new component.`, replaces], confidence: 0.9 };
  if (c.splitFrom) return { comp: c.id, call: 'new', spec: spec.id, looks: [], reasons: [`The team split it off from another group at the capture review, so it stays its own component. The library’s ${spec.name} is the nearest if the designer would rather build it from that.`, replaces], confidence: 0.7 };
  const looks = uncovered(c, spec, exact);
  if (!exact) return { comp: c.id, call: 'new', spec: spec.id, looks: [], reasons: [`The library’s ${spec.name} is the same kind of component, but has no “${c.role}” look, so it is built on its own. The designer can extend ${spec.name} instead.`, replaces], confidence: 0.6 };
  const own = lookName(spec, c.role);
  const how = own ? `the library’s ${spec.name} covers it as ${own}` : `the library’s ${spec.name} has one look, and this is it`;
  if (looks.length) return { comp: c.id, call: 'extend', spec: spec.id, looks, reasons: [`Same kind and role: ${how}.`, `Merged at Review A, it also has ${looks.map((r) => `“${r}”`).join(', ')}, which ${looks.length === 1 ? 'isn’t one' : 'aren’t'} of ${spec.name}’s options.`, replaces], confidence: 0.6 };
  return { comp: c.id, call: 'matched', spec: spec.id, looks: [], reasons: [`Same kind and role: ${how}.`, replaces], confidence: 0.9 };
}

export interface Match {
  comp: Component;
  proposal: Proposal;
  decision?: MatchDecision;
  /** The call that counts: the designer's, else the proposal. */
  call: Call;
  spec?: Spec;
  /** For Extend: the looks to settle, and what was decided for each. */
  looks: { role: string; choice?: LookChoice }[];
}
const effective = (c: Component, p: Proposal, dec?: MatchDecision): Omit<Match, 'comp' | 'proposal'> => {
  const call = dec?.call ?? p.call;
  const spec = call === 'new' ? undefined : specById(dec?.spec ?? p.spec ?? '');
  const lib = libraryFor(c);
  const roles = call !== 'extend' || !spec ? [] : uncovered(c, spec, lib.exact && lib.spec?.id === spec.id && !c.splitFrom);
  return { ...(dec ? { decision: dec } : {}), call, ...(spec ? { spec } : {}), looks: roles.map((role) => ({ role, ...(dec?.looks?.[role] ? { choice: dec.looks[role] } : {}) })) };
};
/** Every component with the matcher's proposal and the call that counts. Components are read as found, before any decision. */
export function matches(m: MvpState, d: Discovery): Match[] {
  return components({ ...m, matches: undefined }, d).map((c) => {
    const proposal = propose(c);
    return { comp: c, proposal, ...effective(c, proposal, m.matches?.decisions[c.id]) };
  });
}
export const matchesLocked = (m: MvpState) => !!m.matches?.lockedAt;

/** The review item a component's work is tracked under, for a given library component (or none). */
const itemFor = (c: Component, spec?: string) => `c-${spec ?? c.id}`;

/** Records the designer's call for one component. Returns why it was refused, or null. */
export function decideMatch(m: MvpState, d: Discovery, comp: string, call: Call, by: string, opts: { spec?: string; at?: string } = {}): string | null {
  if (matchesLocked(m)) return 'Review B is confirmed. Reopen it to change a call.';
  const x = matches(m, d).find((k) => k.comp.id === comp);
  if (!x) return 'That component isn’t in the consolidated set.';
  const spec = call === 'new' ? undefined : opts.spec ?? x.decision?.spec ?? x.proposal.spec;
  if (call !== 'new' && !specById(spec ?? '')) return `Nothing in the library can be used for ${x.comp.name}: it can only be New.`;
  const before = itemFor(x.comp, x.spec?.id);
  const after = itemFor(x.comp, spec);
  const st = statusOf(m, before);
  if (before !== after && st !== 'draft') return `${x.comp.name}’s current item is ${st === 'review' ? 'in review' : st}. Send it back to draft before changing what it is built from.`;
  const dec: MatchDecision = { call, ...(spec ? { spec } : {}), by, at: opts.at ?? new Date().toISOString() };
  if (x.decision?.looks && x.decision.spec === spec && call === 'extend') dec.looks = x.decision.looks;
  m.matches ??= { decisions: {} };
  // agreeing with the proposal is still recorded: Review B shows who settled each call
  m.matches.decisions[comp] = dec;
  return null;
}
/** For an Extend: what one uncovered look becomes. */
export function decideLook(m: MvpState, d: Discovery, comp: string, role: string, choice: LookChoice, by: string, at = new Date().toISOString()): string | null {
  if (matchesLocked(m)) return 'Review B is confirmed. Reopen it to change a call.';
  const x = matches(m, d).find((k) => k.comp.id === comp);
  if (!x || x.call !== 'extend' || !x.looks.some((l) => l.role === role)) return 'That look isn’t waiting for a decision.';
  m.matches ??= { decisions: {} };
  const dec = m.matches.decisions[comp] ?? { call: 'extend', ...(x.spec ? { spec: x.spec.id } : {}), by, at };
  dec.looks = { ...dec.looks, [role]: choice };
  dec.by = by;
  dec.at = at;
  m.matches.decisions[comp] = dec;
  return null;
}
/** What still stops Review B from being confirmed. */
export function matchesOpen(m: MvpState, d: Discovery): string[] {
  const out: string[] = [];
  for (const x of matches(m, d)) {
    const open = x.looks.filter((l) => !l.choice);
    if (x.call === 'extend' && open.length) out.push(`${x.comp.name}: say what ${open.map((l) => `“${l.role}”`).join(', ')} ${open.length === 1 ? 'becomes' : 'become'}.`);
  }
  return out;
}
/** Review B: the designer confirms every call. Proposals nobody changed are confirmed as proposed. */
export function lockMatches(m: MvpState, d: Discovery, by: string, at = new Date().toISOString()): string | null {
  if (matchesLocked(m)) return 'Already confirmed.';
  if (!by.trim()) return 'Sign in to confirm.';
  const open = matchesOpen(m, d);
  if (open.length) return open[0] as string;
  m.matches ??= { decisions: {} };
  m.matches.lockedAt = at;
  m.matches.lockedBy = by.trim();
  return null;
}
export function reopenMatches(m: MvpState): boolean {
  if (!m.matches?.lockedAt) return false;
  delete m.matches.lockedAt;
  delete m.matches.lockedBy;
  return true;
}
