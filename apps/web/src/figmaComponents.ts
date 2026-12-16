/**
 * The Components stage as Figma component sets: one set per proposed component, drawn as small auto-layout trees
 * (see NodeSpec, mirrored in apps/figma-plugin/code.ts). Every color is a Color variable, radii are Shape variables
 * and text uses the Desktop text styles, so brand modes and later token changes flow through. Pure, no DOM.
 *
 * Buttons, form controls, cards, accordions, tabs, navigation and the content components (ISI, safety blocks, references,
 * clinical data, tables) are not drawn here: they are detailed families with their own pages and tokens (figmaRecipes.ts,
 * figmaFamilies.ts, figmaNavigation.ts, figmaContent.ts), and the components found on the sites map onto them.
 */

import { KIND_META, type Kind } from './discovery.ts';
import type { Component, ItemStatus } from './mvp.ts';

export interface ColorRef {
  collection: string;
  name: string;
  hex: string;
}
export interface RadiusRef {
  collection: string;
  name: string;
  value: number;
}
type Align = 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
/** A variable by collection and name (typography and other non-color bindings). */
export interface VarRef {
  collection: string;
  name: string;
}
export type NodeSpec =
  | { t: 'frame'; name?: string; dir?: 'H' | 'V'; w?: number; h?: number; fillW?: boolean; pad?: number | [number, number, number, number]; gap?: number; main?: Align; cross?: 'MIN' | 'CENTER' | 'MAX'; fill?: ColorRef; stroke?: ColorRef & { weight: number; side?: 'bottom' | 'top' | 'left' }; radius?: RadiusRef; children?: NodeSpec[]; visibleProp?: string; slot?: string }
  | {
      t: 'text';
      name?: string;
      text: string;
      style: string;
      fill: ColorRef;
      w?: number;
      fillW?: boolean;
      /** Typography variables bound on the text (size, line height, family, weight), as BDS binds its labels. */
      bind?: { fontSize?: VarRef; lineHeight?: VarRef; fontFamily?: VarRef; fontWeight?: VarRef };
      /** A TEXT component property of the set that edits these characters. */
      prop?: string;
      /** BOOLEAN property of the set that shows or hides it. */
      visibleProp?: string;
      underline?: boolean;
      align?: 'CENTER';
    }
  | {
      t: 'rect';
      name?: string;
      w: number;
      h: number;
      fill?: ColorRef;
      radius?: RadiusRef;
      fillW?: boolean;
      stroke?: ColorRef & { weight: number; align?: 'INSIDE' | 'OUTSIDE' | 'CENTER' };
      /** Drawn outside the parent's auto layout, `offset` px around it on every side, stretching with it (focus rings). */
      ring?: { offset: number };
    }
  | {
      t: 'instance';
      name?: string;
      page: string;
      /** A variant of a component set… */
      set?: string;
      variant?: string;
      /** …or a standalone component (icons). */
      component?: string;
      text?: string;
      /** INSTANCE_SWAP property of the set that swaps this instance. */
      prop?: string;
      /** BOOLEAN property of the set that shows or hides it. */
      visibleProp?: string;
      /** Paints the instance's inner "Vector" stroke (icon color), bound to a token. */
      vectorStroke?: ColorRef;
      /** Stretch to the parent's width (auto-layout parents only). */
      fillW?: boolean;
      /** Stretch to the parent's height, e.g. table cells taking the tallest cell's height in their row. */
      fillH?: boolean;
      /** Text by layer name, for building blocks with more than one text (a result's address, a field's helper). */
      texts?: Record<string, string>;
      /** Square size for icons other than 24px. */
      size?: number;
    };
export type FrameSpec = Extract<NodeSpec, { t: 'frame' }>;
export type TreeVariantList = { name: string; root: FrameSpec }[];
/** A component property the set exposes, besides its variant axes. */
export interface SetProperty {
  name: string;
  type: 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP' | 'SLOT';
  /**
   * BOOLEAN: true/false; TEXT: the default text; INSTANCE_SWAP: the default component's name on `page`; SLOT: unused
   * (the content is the slot frame's children: a frame spec with `slot` set to this property's name).
   */
  value: boolean | string;
  /** INSTANCE_SWAP and SLOT: the page of the components (or sets) offered, and their names (preferred values). */
  page?: string;
  preferred?: string[];
}
export interface TreeSet {
  page: string;
  name: string;
  description: string;
  props: { name: string; values: string[] }[];
  variants: { name: string; root: FrameSpec }[];
  properties?: SetProperty[];
  /** Variant axes laid out as columns (the rest are rows); default: the second axis. */
  grid?: { cols: string[] };
  /** Draws the axis values as captions beside the set, as BDS labels its sets. */
  captions?: boolean;
  /** Variants whose name contains `match` sit on a backdrop of this color (dark-surface variants). */
  backdrop?: { match: string; fill: ColorRef };
}

/** Button component role → the Variant value it becomes in the Button set. */
export const BUTTON_VARIANT: Record<string, 'Primary' | 'Secondary' | 'Tertiary' | 'Danger'> = { filled: 'Primary', outline: 'Secondary', text: 'Tertiary', danger: 'Danger' };

export const STATUS_LABEL: Record<ItemStatus, string> = { draft: 'Draft', review: 'In review', approved: 'Approved', rejected: 'Changes requested' };
const LOCKED: Partial<Record<Kind, string>> = {
  'hcp-gate': 'Copy is set by the client’s compliance team.',
};

export interface TreeContext {
  ref: (semantic: string) => ColorRef;
  control: RadiusRef;
  card: RadiusRef;
  safety: RadiusRef;
  pages: { core: string; pharma: string; buttons: string };
  /** The Button set's variant name for a type, at its default state (see figmaRecipes). */
  buttonVariant?: (type: string) => string;
  brand: string;
  /** Button variants that exist, so dialogs only use buttons the system has. */
  buttons: Set<string>;
}

const S = { display: 'Desktop/Display', h3: 'Desktop/Heading 3', h4: 'Desktop/Heading 4', body: 'Desktop/Body', bodyL: 'Desktop/Body Large', small: 'Desktop/Small', legal: 'Desktop/Legal' };

/** Kinds drawn as detailed families (figmaRecipes.ts, figmaFamilies.ts) instead of a set of their own. */
export const FAMILY_KINDS = new Set<Kind>(['button', 'input', 'dropdown', 'checkbox', 'card', 'accordion', 'tabs', 'navigation', 'isi', 'safety', 'references', 'clinical', 'table']);

export function componentTree(c: Component, status: ItemStatus, x: TreeContext): TreeSet | null {
  if (FAMILY_KINDS.has(c.kind)) return null;
  const { ref } = x;
  const T = (text: string, style: string, fill: string, o: Partial<Extract<NodeSpec, { t: 'text' }>> = {}): NodeSpec => ({ t: 'text', text, style, fill: ref(fill), ...o });
  const F = (o: Omit<FrameSpec, 't'>): FrameSpec => ({ t: 'frame', ...o });
  const R = (w: number, h: number, fill: string, o: Partial<Extract<NodeSpec, { t: 'rect' }>> = {}): NodeSpec => ({ t: 'rect', w, h, fill: ref(fill), ...o });
  const btn = (variant: 'Primary' | 'Secondary' | 'Tertiary' | 'Danger', text: string): NodeSpec =>
    x.buttons.has(variant) ? { t: 'instance', page: x.pages.buttons, set: 'Button', variant: x.buttonVariant ? x.buttonVariant(variant) : `Variant=${variant}, State=Default, Size=M`, text } : T(text, S.h4, variant === 'Primary' ? 'action/primary' : 'text/primary');
  const border = (name = 'border/default', weight = 1) => ({ ...ref(name), weight });
  const one = (root: FrameSpec) => ({ props: [{ name: 'State', values: ['Default'] }], variants: [{ name: 'State=Default', root }] });
  const states = <K extends string>(prop: string, values: K[], make: (v: K) => FrameSpec) => ({ props: [{ name: prop, values }], variants: values.map((v) => ({ name: `${prop}=${v}`, root: make(v) })) });

  let body: { props: TreeSet['props']; variants: TreeSet['variants'] };
  switch (`${c.kind}|${c.role}`) {
    case 'modal|dialog':
    case 'modal|exit': {
      const exit = c.role === 'exit';
      body = one(F({ w: 480, pad: 24, gap: 16, fill: ref('surface/page'), stroke: border(), radius: x.card, children: [T(exit ? 'You are leaving this site' : 'Request a representative', S.h3, 'text/primary', { fillW: true }), T(exit ? `The site you are going to is not run by ${x.brand}. ${x.brand} is not responsible for its content.` : 'A representative will contact you within two business days.', S.body, 'text/muted', { fillW: true }), F({ dir: 'H', gap: 8, fillW: true, main: 'MAX', children: [btn('Secondary', 'Cancel'), btn('Primary', exit ? 'Continue' : 'Send request')] })] }));
      break;
    }
    case 'hcp-gate|interstitial':
      body = one(F({ w: 560, pad: 32, gap: 16, fill: ref('surface/page'), stroke: border(), radius: x.card, children: [T('This site is intended for US healthcare professionals', S.h3, 'text/primary', { fillW: true }), T('The information on this site is for healthcare professionals in the United States.', S.body, 'text/muted', { fillW: true }), F({ dir: 'H', gap: 8, children: [btn('Primary', 'I am a healthcare professional'), btn('Tertiary', 'I am a patient')] })] }));
      break;
    default:
      // Any role without its own drawing: a content block.
      body = states('State', ['Default', 'Hover'], (s) =>
        F({ w: 320, gap: 0, fill: ref('surface/page'), stroke: border(s === 'Hover' ? 'action/primary' : 'border/default'), radius: x.card, children: [R(320, 160, 'surface/subtle', { name: 'Image', fillW: true }), F({ fillW: true, pad: 16, gap: 8, children: [T(KIND_META[c.kind].label, S.h4, 'text/primary', { fillW: true }), T('Efficacy data from the phase 3 program.', S.body, 'text/muted', { fillW: true }), T('Learn more →', S.small, 'action/primary')] })] }),
      );
  }
  const pharma = c.layer === 'pharma';
  return {
    page: pharma ? x.pages.pharma : x.pages.core,
    name: c.name,
    description: [`${STATUS_LABEL[status]} · ${KIND_META[c.kind].label}. Replaces ${c.variants.length} variant${c.variants.length === 1 ? '' : 's'} found on ${c.pages} page${c.pages === 1 ? '' : 's'}.`, LOCKED[c.kind] ?? ''].filter(Boolean).join(' '),
    ...body,
  };
}

/** A short, stable fingerprint of what is drawn, so the app can tell which components changed since the last send. */
export function fingerprint(value: unknown): string {
  const s = JSON.stringify(value);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
