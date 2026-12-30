/**
 * The Components stage as Figma component sets: one set per proposed component, drawn as small auto-layout trees
 * (see NodeSpec, mirrored in apps/figma-plugin/code.ts). Every color is a Color variable, radii are Shape variables
 * and text uses the Desktop text styles, so brand modes and later token changes flow through. Pure, no DOM.
 *
 * Buttons, form controls, cards, accordions, tabs, navigation, the content components (ISI, safety blocks, references,
 * clinical data, tables) and the dialogs (modals, exit notices, the HCP gate) are not drawn here: they are detailed
 * families with their own pages and tokens (figmaRecipes.ts, figmaFamilies.ts, figmaNavigation.ts, figmaContent.ts,
 * figmaPatterns.ts), and the components found on the sites map onto them.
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
export interface FrameVars {
  pad?: VarRef;
  /** Top and bottom padding. */
  padY?: VarRef;
  /** Left and right padding. */
  padX?: VarRef;
  /** One side each, over pad, padY and padX: asymmetric padding. */
  padT?: VarRef;
  padR?: VarRef;
  padB?: VarRef;
  padL?: VarRef;
  gap?: VarRef;
  stroke?: VarRef;
  w?: VarRef;
}
export type NodeSpec =
  | { t: 'frame'; name?: string; dir?: 'H' | 'V'; w?: number; h?: number; fillW?: boolean; pad?: number | [number, number, number, number]; gap?: number; main?: Align; cross?: 'MIN' | 'CENTER' | 'MAX'; fill?: ColorRef; stroke?: ColorRef & { weight: number; side?: 'bottom' | 'top' | 'left' }; radius?: RadiusRef; children?: NodeSpec[]; visibleProp?: string; slot?: string; /** Shows its subtree in these variable modes (a brand, a layout). */ modes?: { collection: string; mode: string }[]; /** Variables bound over the plain numbers: padding (all sides, or block/inline), gap, stroke width, fixed width. */ vars?: FrameVars; /** Effect style applied by name (an elevation level). */ effect?: string; /** Grid style applied by name (a layout's column grid). */ grid?: string }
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
      /** Documentation text with no text style (style ''): drawn in this family, size, weight and line height. */
      size?: number;
      weight?: number;
      family?: string;
      lh?: number;
      mono?: boolean;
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
      /** Variables bound over the plain numbers: width, height, stroke width. */
      vars?: { w?: VarRef; h?: VarRef; stroke?: VarRef };
      effect?: string;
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
      /** Fills the vector with the same token as its stroke: solid shapes such as a tooltip's caret. */
      vectorFill?: boolean;
      /** Stretch to the parent's width (auto-layout parents only). */
      fillW?: boolean;
      /** Stretch to the parent's height, e.g. table cells taking the tallest cell's height in their row. */
      fillH?: boolean;
      /** Text by layer name, for building blocks with more than one text (a result's address, a field's helper). */
      texts?: Record<string, string>;
      /** Square size for icons other than 24px. */
      size?: number;
      /** A variable bound over the square size (icon-size). */
      sizeVar?: VarRef;
    }
  | {
      /** A drawn line: an absolute M/L/C path whose bounds are 0,0 to w,h (an easing curve). */
      t: 'path';
      name?: string;
      d: string;
      w: number;
      h: number;
      stroke: ColorRef & { weight: number };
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
export interface TreeContext {
  ref: (semantic: string) => ColorRef;
  control: RadiusRef;
  card: RadiusRef;
  safety: RadiusRef;
  pages: { core: string; pharma: string };
}

const S = { display: 'Desktop/Display', h3: 'Desktop/Heading 3', h4: 'Desktop/Heading 4', body: 'Desktop/Body', bodyL: 'Desktop/Body Large', small: 'Desktop/Small', legal: 'Desktop/Legal' };

/** Kinds drawn as detailed families (figmaRecipes.ts, figmaFamilies.ts) instead of a set of their own. */
export const FAMILY_KINDS = new Set<Kind>(['button', 'hero', 'input', 'dropdown', 'checkbox', 'card', 'accordion', 'tabs', 'navigation', 'isi', 'safety', 'references', 'clinical', 'table', 'modal', 'hcp-gate']);

export function componentTree(c: Component, status: ItemStatus, x: TreeContext): TreeSet | null {
  if (FAMILY_KINDS.has(c.kind)) return null;
  const { ref } = x;
  const T = (text: string, style: string, fill: string, o: Partial<Extract<NodeSpec, { t: 'text' }>> = {}): NodeSpec => ({ t: 'text', text, style, fill: ref(fill), ...o });
  const F = (o: Omit<FrameSpec, 't'>): FrameSpec => ({ t: 'frame', ...o });
  const R = (w: number, h: number, fill: string, o: Partial<Extract<NodeSpec, { t: 'rect' }>> = {}): NodeSpec => ({ t: 'rect', w, h, fill: ref(fill), ...o });
  const border = (name = 'border/default', weight = 1) => ({ ...ref(name), weight });
  const states = <K extends string>(prop: string, values: K[], make: (v: K) => FrameSpec) => ({ props: [{ name: prop, values }], variants: values.map((v) => ({ name: `${prop}=${v}`, root: make(v) })) });

  // Any kind without a family of its own: a content block.
  const body = states('State', ['Default', 'Hover'], (s) =>
    F({ w: 320, gap: 0, fill: ref('surface/page'), stroke: border(s === 'Hover' ? 'action/primary' : 'border/default'), radius: x.card, children: [R(320, 160, 'surface/subtle', { name: 'Image', fillW: true }), F({ fillW: true, pad: 16, gap: 8, children: [T(KIND_META[c.kind].label, S.h4, 'text/primary', { fillW: true }), T('Efficacy data from the phase 3 program.', S.body, 'text/muted', { fillW: true }), T('Learn more →', S.small, 'action/primary')] })] }),
  );
  const pharma = c.layer === 'pharma';
  return {
    page: pharma ? x.pages.pharma : x.pages.core,
    name: c.name,
    description: `${STATUS_LABEL[status]} · ${KIND_META[c.kind].label}. Replaces ${c.variants.length} variant${c.variants.length === 1 ? '' : 's'} found on ${c.pages} page${c.pages === 1 ? '' : 's'}.`,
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
