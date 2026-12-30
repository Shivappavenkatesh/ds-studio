/**
 * Edits made by hand in the paired Figma file, coming back into DS Studio. The plugin compares the file with
 * what it last applied and reports each difference; here each one is tied to a review item, checked against
 * the locked pharma rules, and accepted (it becomes part of the system and the item goes back to review) or
 * rejected (the next send restores DS Studio's value). Pure, no DOM.
 */

import type { Discovery } from './discovery.ts';
import { BUTTON_VARIANT, fingerprint } from './figmaComponents.ts';
import { FAMILY_SET_KIND, FAMILY_TOKEN_KIND } from './figmaFamilies.ts';
import { NAV_SET_KIND, NAV_SET_ROLE, NAV_TOKEN_KIND } from './figmaNavigation.ts';
import { CONTENT_SET_KIND, CONTENT_SET_ROLE, CONTENT_TOKEN_KIND } from './figmaContent.ts';
import { PATTERN_SET_KIND } from './figmaPatterns.ts';
import { figmaLibrary } from './figma.ts';
import { TYPE_STEPS, components, itemOf, log, typeSlug, type FigmaEdit, type MvpState } from './mvp.ts';

/** One difference as the plugin reports it. */
export interface Incoming {
  key: string;
  kind: string;
  label: string;
  from: string;
  to: string;
  set?: string;
  variant?: string;
}

const LOCKED_KINDS = new Set(['isi', 'safety', 'references', 'hcp-gate']);
const STYLE_WORDS = ['Extra Bold', 'ExtraBold', 'Semi Bold', 'SemiBold', 'Semibold', 'Demi Bold', 'Bold', 'Medium', 'Regular', 'Light', 'Book', 'Roman', 'Normal'];

export const openEdits = (m: MvpState): FigmaEdit[] => (m.figmaEdits ?? []).filter((e) => e.state === 'open');

/** Which review item an edit belongs to, whether the pharma rules lock it, and whether it changes layers. */
export function classify(m: MvpState, d: Discovery, c: Incoming): Pick<FigmaEdit, 'item' | 'locked' | 'structure'> {
  const brandBy = (name: string) => m.brands.find((b) => b.name === name);
  if (c.key.startsWith('var:')) {
    const path = c.key.slice(4, c.key.lastIndexOf('@'));
    const mode = c.key.slice(c.key.lastIndexOf('@') + 1);
    const coll = path.slice(0, path.indexOf('/'));
    const name = path.slice(coll.length + 1);
    const first = m.brands[0]?.name;
    if (coll === 'Primitives') {
      const b = /^brand\/([^/]+)\//.exec(name);
      return { item: b && m.brands.some((x) => x.id === b[1]) ? `b-${b[1]}` : 'f-color', locked: false, structure: false };
    }
    if (coll === 'Color') return { item: mode === first || !brandBy(mode) ? 'f-color' : `b-${brandBy(mode)?.id}`, locked: name === 'border/safety', structure: false };
    if (coll === 'Shape') return { item: name === 'radius/control' && brandBy(mode) ? `b-${brandBy(mode)?.id}` : 'f-space', locked: name === 'radius/safety', structure: false };
    if (coll === 'Responsive') return { item: name.startsWith('layout/') ? 'f-space' : 'f-type', locked: name.endsWith('/legal'), structure: false };
    if (coll === 'Typography') return { item: 'f-type', locked: false, structure: false };
    if (coll === 'System') return { item: 'f-color', locked: name.startsWith('status/'), structure: false };
    if (coll === 'Component') {
      // Component tokens belong to their component: button/on-light/primary/bg → the Primary button, form/border → the inputs.
      const [group = '', , type] = name.split('/');
      const cs = components(m, d);
      const kind = FAMILY_TOKEN_KIND[group] ?? NAV_TOKEN_KIND[group] ?? CONTENT_TOKEN_KIND[group] ?? group;
      const comp = kind === 'button' ? (cs.find((c) => c.kind === 'button' && BUTTON_VARIANT[c.role]?.toLowerCase() === type) ?? cs.find((c) => c.kind === 'button')) : cs.find((c) => c.kind === kind);
      return { item: comp ? itemOf(comp) : 'f-color', locked: false, structure: false };
    }
    return { item: 'f-space', locked: false, structure: false };
  }
  if (c.key.startsWith('style:')) {
    const name = c.key.slice(6, c.key.lastIndexOf(':'));
    const field = c.key.slice(c.key.lastIndexOf(':') + 1);
    return { item: 'f-type', locked: (name.endsWith('/Legal') && field !== 'font') || (name.startsWith('Email/') && field === 'font'), structure: false };
  }
  const comp = componentFor(m, d, c.set ?? '', c.variant ?? '');
  return { item: comp ? itemOf(comp) : 'f-color', locked: !!comp && LOCKED_KINDS.has(comp.kind), structure: c.key.endsWith('|structure') };
}

function componentFor(m: MvpState, d: Discovery, set: string, variant: string) {
  const cs = components(m, d);
  // Family sets stand for every component of their kind found on the sites (Text Input ← text and search fields).
  const kind = FAMILY_SET_KIND[set] ?? NAV_SET_KIND[set] ?? CONTENT_SET_KIND[set] ?? PATTERN_SET_KIND[set];
  const role = CONTENT_SET_ROLE[set];
  if (kind && role) return cs.find((c) => c.kind === kind && c.role === role) ?? cs.find((c) => c.kind === kind);
  if (kind === 'navigation') return cs.find((c) => c.kind === kind && c.role === (NAV_SET_ROLE[set] ?? 'header')) ?? cs.find((c) => c.kind === kind);
  if (kind) return cs.find((c) => c.kind === kind);
  if (set === 'Hero') return cs.find((c) => c.kind === 'hero');
  if (set !== 'Button') return cs.find((c) => c.name === set);
  const v = /(?:Variant|Type)=([^,]+)/.exec(variant)?.[1];
  return cs.find((c) => c.kind === 'button' && BUTTON_VARIANT[c.role] === v) ?? cs.find((c) => c.kind === 'button');
}

/**
 * Takes the plugin's latest list. New edits are added as open; open edits that are no longer in Figma (undone, or
 * changed again, which arrives as a new edit) are dropped. Decided edits stay as history. Returns how many are new.
 */
export function mergeIncoming(m: MvpState, d: Discovery, incoming: Incoming[], file: string, at: string): number {
  const ids = new Set(incoming.map((c) => `${c.key}=${c.to}`));
  const list = (m.figmaEdits ?? []).filter((e) => e.state !== 'open' || ids.has(e.id));
  let added = 0;
  for (const c of incoming) {
    const id = `${c.key}=${c.to}`;
    if (list.some((e) => e.id === id)) continue;
    const kind = c.kind === 'variable' || c.kind === 'textStyle' ? c.kind : 'component';
    list.push({ id, key: c.key, kind, label: c.label, from: c.from, to: c.to, ...(c.set ? { set: c.set, variant: c.variant ?? '' } : {}), ...classify(m, d, c), state: 'open', at, file });
    added++;
  }
  m.figmaEdits = list.slice(-300);
  return added;
}

/** Where an accepted edit is stored: style sizes become the responsive type tokens, fonts the heading family. */
function editTarget(e: FigmaEdit): [string, string] | null {
  if (e.kind !== 'textStyle') return [e.key, e.to];
  const name = e.key.slice(6, e.key.lastIndexOf(':'));
  const field = e.key.slice(e.key.lastIndexOf(':') + 1);
  const [layout = '', step = ''] = name.split('/');
  if (field === 'font') {
    if (layout === 'Email') return null;
    const style = STYLE_WORDS.find((w) => e.to.endsWith(` ${w}`));
    return ['font:heading', style ? e.to.slice(0, -style.length - 1) : e.to];
  }
  const t = TYPE_STEPS.find((x) => x.token.split('.').map((w) => w[0]?.toUpperCase() + w.slice(1)).join(' ') === step);
  if (!t || field === 'lineHeight' && e.to === 'auto') return null;
  return [`var:Responsive/${field === 'size' ? 'font-size' : 'line-height'}/${typeSlug(t.token)}@${layout}`, e.to];
}

const fpsBySet = (m: MvpState, d: Discovery, set: string) => figmaLibrary('x', m, d).components.filter((c) => c.set === set);

/** Accepts an edit: it becomes part of the system and its item goes back to review. Returns a message for the user. */
export function acceptEdit(m: MvpState, d: Discovery, id: string, now = new Date().toISOString()): string {
  const e = m.figmaEdits?.find((x) => x.id === id);
  if (!e || e.state !== 'open') return 'That edit is no longer open';
  if (e.locked) return 'Locked by the pharma rules: it can only be reverted';
  if (e.structure && e.set) {
    m.figmaOwned = [...new Set([...(m.figmaOwned ?? []), e.set])];
  } else {
    const target = editTarget(e);
    if (!target) return 'This edit cannot be applied to the system';
    m.edits = { ...(m.edits ?? {}), [target[0]]: target[1] };
  }
  e.state = 'accepted';
  e.decidedAt = now;
  m.status[e.item] = 'review';
  // What Figma has now is what the system says: the component is up to date there.
  if (e.set && m.figma) for (const c of fpsBySet(m, d, e.set)) m.figma.applied = { ...(m.figma.applied ?? {}), [c.id]: c.fp };
  log(m, `Accepted from Figma: ${e.label} → ${e.to}${e.structure ? ' (kept as drawn in Figma)' : ''}. Back to review.`);
  return e.structure ? `${e.set} is now kept as drawn in Figma` : 'Accepted: the system now uses this value';
}

/** Rejects an edit: the next send to Figma restores DS Studio's value. */
export function rejectEdit(m: MvpState, d: Discovery, id: string, now = new Date().toISOString()): string {
  const e = m.figmaEdits?.find((x) => x.id === id);
  if (!e || e.state !== 'open') return 'That edit is no longer open';
  e.state = 'rejected';
  e.decidedAt = now;
  // Its component no longer matches the system in Figma: it is sent again with the next update.
  if (e.set && m.figma) for (const c of fpsBySet(m, d, e.set)) m.figma.applied = { ...(m.figma.applied ?? {}), [c.id]: `reverting:${fingerprint(c.fp)}` };
  log(m, `Reverted in Figma on the next send: ${e.label} (${e.to} → ${e.from})`);
  return 'Rejected: the next send to Figma restores the system value';
}

/** Rejected edits that the last send has not restored yet. */
export const pendingReverts = (m: MvpState): FigmaEdit[] => (m.figmaEdits ?? []).filter((e) => e.state === 'rejected' && (!m.figma?.sentAt || (e.decidedAt ?? '') > m.figma.sentAt));
