import type { Kind, Layer } from './discovery.ts';

/**
 * The shape of a system component's record, and small helpers for writing one. specs.ts and the data files
 * (specsCore.ts, specsPharma.ts) use it; it imports nothing at runtime, so they can't form an import cycle.
 */

/** A system component's id: also the last part of its permanent ID (`ds.<id>`). */
export type SpecId = string;
/** The four flexibility levels: what people may change, from nothing to a logged exception. */
export type Flex = 'locked' | 'choose' | 'fill' | 'extend';
export const FLEX_LABEL: Record<Flex, string> = { locked: 'Locked', choose: 'Choose', fill: 'Fill', extend: 'Extend' };
export const FLEX_HELP: Record<Flex, string> = {
  locked: 'Nobody changes it',
  choose: 'Pick from a short list',
  fill: 'Put approved content into an open area (a slot)',
  extend: 'Request an exception, which is logged; three or more pages asking for the same one sends it to the system',
};
export type StateId = 'default' | 'hover' | 'focus' | 'pressed' | 'disabled' | 'error' | 'open';
/** The states the Stable checklist asks for. `open` is added where a component opens. */
export const REQUIRED_STATES: StateId[] = ['default', 'hover', 'focus', 'pressed', 'disabled', 'error'];
export const STATE_LABEL: Record<StateId, string> = { default: 'Default', hover: 'Hover', focus: 'Focus', pressed: 'Pressed', disabled: 'Disabled', error: 'Error', open: 'Open' };

/** A component token: `component.<spec>.<name>`, pointing at a role token. */
export interface SpecToken {
  name: string;
  role: string;
  type: 'color' | 'dimension' | 'fontFamily' | 'fontWeight' | 'shadow' | 'transition' | 'number';
  purpose: string;
}
export interface ChoiceOption {
  id: string;
  label: string;
  use: string;
  /** Found roles (from the capture) this option replaces. */
  covers?: string[];
}
export interface Choice {
  id: string;
  label: string;
  options: ChoiceOption[];
  default: string;
}
export interface Field {
  id: string;
  label: string;
  type: 'text' | 'rich text' | 'link' | 'icon';
  required: boolean | 'when media is an image';
  /** Maximum characters. Safety text has none: it is never shortened. */
  max?: number;
  note: string;
}
export interface Slot {
  id: string;
  label: string;
  approved: string[];
  max: number;
  note: string;
}
export interface StateSpec {
  id: StateId;
  applies: boolean;
  /** What changes (tokens by name), or why the state doesn't apply. */
  change: string;
  tokens: string[];
}
export interface SizeSpec {
  id: string;
  label: string;
  tokens: string[];
  use: string;
}
export interface KeyRow {
  keys: string;
  does: string;
}
/** A color pair the proof checks measure, by component token name. Disabled controls are exempt (WCAG 1.4.3). */
export interface SpecPair {
  label: string;
  fg: string;
  bg: string;
  need: 4.5 | 3;
  /** The choice option or state the pair belongs to. */
  when: string;
}
export interface Spec {
  id: SpecId;
  /** Permanent ID: never changes, even if the component is renamed. Code and CMS components are keyed by it. */
  uid: string;
  name: string;
  group: string;
  layer: Layer;
  /** Found kinds this system component replaces. */
  kinds: Kind[];
  /** Only these found roles of those kinds (Radio is checkbox|radio). All roles when left out. */
  roles?: string[];
  /** Drawn in a line with other content, or across a page (shown in frames at each screen width). */
  canvas: 'inline' | 'page';
  /** The looks the browser check draws at 320px; the first choice's options when left out. */
  looks?: SpecLook[];
  /** Its parts, numbered on the Anatomy page; its tokens are grouped by them. Set in specParts.ts. */
  parts?: Part[];
  /** The look the Anatomy page draws: the one that shows the most parts. */
  anatomyLook?: SpecLook;
  /** Do and Don't pairs, drawn side by side on the Usage page. */
  guidance?: Guidance[];
  purpose: string;
  /** Freedom follows risk: Hero is flexible, Button less so, safety components are locked. */
  freedom: string;
  flex: { level: Flex; what: string }[];
  choices: Choice[];
  fields: Field[];
  slots: Slot[];
  states: StateSpec[];
  sizes: SizeSpec[];
  keyboard: KeyRow[];
  tokens: SpecToken[];
  pairs: SpecPair[];
  /** Interactive heights, checked against the 24px target minimum (WCAG 2.5.8). */
  targets: { label: string; token: string }[];
  limits: string[];
  behavior: string[];
  /** Safety components also need the client's medical, legal and regulatory reviewer. */
  mlr: boolean;
}

/** One drawing of a component: a choice, a state and, for Do and Don't examples, its content. */
export interface SpecLook {
  label: string;
  choice?: Record<string, string>;
  state?: StateId;
  content?: Record<string, string>;
}
/** A named part of a component. `tokens` are token names, or a prefix ending in `*` (`primary.*`). */
export interface Part {
  id: string;
  label: string;
  /** true: always there. false: optional. A string: when it appears (“Select type only”). */
  required: boolean | string;
  tokens: string[];
  note?: string;
  /** Not in the Anatomy drawing: shown in a state or another choice, which the note names. */
  drawn?: false;
}
/** A Do and a Don't, each one or more drawings, with the reason. */
export interface Guidance {
  title: string;
  do: { looks: SpecLook[]; why: string };
  dont: { looks: SpecLook[]; why: string };
}
/** Whether a token name belongs to a part. */
export const inPart = (p: Pick<Part, 'tokens'>, name: string) => p.tokens.some((x) => (x.endsWith('*') ? name.startsWith(x.slice(0, -1)) : name === x));

export const t = (name: string, role: string, type: SpecToken['type'], purpose: string): SpecToken => ({ name, role, type, purpose });
export const pair = (label: string, fg: string, bg: string, need: 4.5 | 3, when: string): SpecPair => ({ label, fg, bg, need, when });

/** Focus ring tokens every interactive component shares. */
export const focusTokens = (ring = 'role.color.border-focus'): SpecToken[] => [
  t('focus.ring', ring, 'color', 'Focus ring'),
  t('focus.width', 'role.focus.width', 'dimension', 'Focus ring width'),
  t('focus.offset', 'role.focus.offset', 'dimension', 'Gap between the component and its focus ring'),
];
/** A text style as two tokens: `<name>-size` and `<name>-line-height`. */
export const textTokens = (name: string, role: string, purpose: string): SpecToken[] => [
  t(`${name}-size`, `role.font.size.${role}`, 'dimension', `${purpose}: size`),
  t(`${name}-line-height`, `role.line-height.${role}`, 'dimension', `${purpose}: line height`),
];
/** A state that applies, with the tokens that change. */
export const on = (id: StateId, change: string, tokens: string[]): StateSpec => ({ id, applies: true, change, tokens });
/** A state that doesn't apply, and why. */
export const off = (id: StateId, why: string): StateSpec => ({ id, applies: false, change: why, tokens: [] });
