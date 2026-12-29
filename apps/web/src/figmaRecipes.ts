/**
 * Component recipes: detailed component families modelled on the BDS reference library (Button page of
 * "BDS – Components"). A recipe produces everything a family needs in Figma, from one state table:
 *
 *   component tokens   `button/on-light|on-dark/<type>/<slot>` in the Component collection, aliasing the brand's
 *                      semantic colors (Color, one mode per brand) or shared states (System), so every variant
 *                      follows the brand mode it sits in
 *   component sets     every variant axis BDS has (Type × State × Icon position × Theme × Size), a focus ring,
 *                      an icon swap, a label text property, typography variables bound on the label
 *   a workbook         variant coverage, state matrix (with label contrast), layout & type, the token registry
 *                      with its alias chain and resolved values, and audit notes
 *
 * Pure, no DOM. The plugin draws it (see apps/figma-plugin/code.ts: ensureIcons, ensureComponentTree, ensureWorkbook).
 */

import type { ColorRef, FrameSpec, NodeSpec, TreeSet, VarRef } from './figmaComponents.ts';
import { TYPE_ROLES, type StatusSteps } from './tokenRoles.ts';

// ---------------------------------------------------------------- icons
/** 24px line icons: absolute M/L/C/Z paths, drawn with a 2px round stroke. */
const ICON_PATHS: Record<string, string> = {
  'arrow-right': 'M 5 12 L 19 12 M 13 6 L 19 12 L 13 18',
  'arrow-left': 'M 19 12 L 5 12 M 11 6 L 5 12 L 11 18',
  'chevron-down': 'M 6 9 L 12 15 L 18 9',
  'chevron-up': 'M 6 15 L 12 9 L 18 15',
  'chevron-right': 'M 9 6 L 15 12 L 9 18',
  'chevron-left': 'M 15 6 L 9 12 L 15 18',
  'caret-down': 'M 6 9 L 18 9 L 12 15 Z',
  'caret-up': 'M 6 15 L 18 15 L 12 9 Z',
  home: 'M 4 11 L 12 4 L 20 11 M 6 9.5 L 6 20 L 18 20 L 18 9.5 M 10 20 L 10 14 L 14 14 L 14 20',
  plus: 'M 12 5 L 12 19 M 5 12 L 19 12',
  minus: 'M 5 12 L 19 12',
  close: 'M 6 6 L 18 18 M 18 6 L 6 18',
  check: 'M 5 12 L 10 17 L 19 7',
  download: 'M 12 4 L 12 15 M 7 10 L 12 15 L 17 10 M 5 20 L 19 20',
  'external-link': 'M 14 4 L 20 4 L 20 10 M 20 4 L 11 13 M 18 14 L 18 20 L 4 20 L 4 6 L 10 6',
  menu: 'M 4 7 L 20 7 M 4 12 L 20 12 M 4 17 L 20 17',
  search: 'M 17 11 C 17 14.314 14.314 17 11 17 C 7.686 17 5 14.314 5 11 C 5 7.686 7.686 5 11 5 C 14.314 5 17 7.686 17 11 Z M 15.5 15.5 L 20 20',
  play: 'M 8 5 L 19 12 L 8 19 Z',
  info: 'M 21 12 C 21 16.971 16.971 21 12 21 C 7.029 21 3 16.971 3 12 C 3 7.029 7.029 3 12 3 C 16.971 3 21 7.029 21 12 Z M 12 11 L 12 16 M 12 8 L 12 8.5',
  alert: 'M 21 12 C 21 16.971 16.971 21 12 21 C 7.029 21 3 16.971 3 12 C 3 7.029 7.029 3 12 3 C 16.971 3 21 7.029 21 12 Z M 12 7 L 12 13 M 12 16 L 12 16.5',
  error: 'M 21 12 C 21 16.971 16.971 21 12 21 C 7.029 21 3 16.971 3 12 C 3 7.029 7.029 3 12 3 C 16.971 3 21 7.029 21 12 Z M 9 9 L 15 15 M 15 9 L 9 15',
  success: 'M 21 12 C 21 16.971 16.971 21 12 21 C 7.029 21 3 16.971 3 12 C 3 7.029 7.029 3 12 3 C 16.971 3 21 7.029 21 12 Z M 8 12 L 11 15 L 16 9',
  image: 'M 3 5 L 21 5 L 21 19 L 3 19 Z M 3 16 L 9 11 L 13 15 L 16 12 L 21 17 M 15.5 8.5 L 16 8.5',
  mail: 'M 3 6 L 21 6 L 21 18 L 3 18 Z M 3 6 L 12 13 L 21 6',
  calendar: 'M 4 6 L 20 6 L 20 20 L 4 20 Z M 4 10 L 20 10 M 8 3 L 8 7 M 16 3 L 16 7',
  location: 'M 12 21 C 12 21 5 14.5 5 9.5 C 5 5.91 8.134 3 12 3 C 15.866 3 19 5.91 19 9.5 C 19 14.5 12 21 12 21 Z M 14 9.5 C 14 10.605 13.105 11.5 12 11.5 C 10.895 11.5 10 10.605 10 9.5 C 10 8.395 10.895 7.5 12 7.5 C 13.105 7.5 14 8.395 14 9.5 Z',
  phone: 'M 5 4 L 9 4 L 11 9 L 8.5 10.5 C 9.5 12.5 11.5 14.5 13.5 15.5 L 15 13 L 20 15 L 20 19 C 20 19.552 19.552 20 19 20 C 10.716 20 4 13.284 4 5 C 4 4.448 4.448 4 5 4 Z',
};
export const ICON_NAMES = Object.keys(ICON_PATHS);
export const iconName = (id: string) => `Icon/${id}`;
export interface IconSpec {
  name: string;
  /** The path moved so its bounds start at 0,0; x and y place it inside the 24px frame. */
  path: string;
  x: number;
  y: number;
}
/** Figma sizes a vector to its path's bounds, so each path is shifted to start at 0,0 and placed where it was. */
export function iconSpecs(): IconSpec[] {
  return ICON_NAMES.map((id) => {
    const parts = (ICON_PATHS[id] as string).split(' ');
    const nums: [number, number][] = [];
    for (let i = 0; i < parts.length; i++) {
      const v = Number(parts[i]);
      if (!Number.isNaN(v) && parts[i] !== '') nums.push([i, v]);
    }
    // Coordinates come in x, y pairs after each command letter.
    const xs: number[] = [];
    const ys: number[] = [];
    let k = 0;
    for (const [, v] of nums) (k++ % 2 === 0 ? xs : ys).push(v);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    k = 0;
    const path = parts.map((p) => (p === '' || Number.isNaN(Number(p)) ? p : String(Math.round((Number(p) - (k++ % 2 === 0 ? x : y)) * 1000) / 1000))).join(' ');
    return { name: iconName(id), path, x, y };
  });
}

// ---------------------------------------------------------------- tokens
export type ButtonType = 'Primary' | 'Secondary' | 'Tertiary' | 'Danger';
type Slot = 'bg' | 'bg-hover' | 'bg-disabled' | 'border' | 'border-disabled' | 'text' | 'text-hover' | 'text-disabled' | 'icon' | 'icon-hover' | 'icon-disabled';
type Target = [collection: 'Color' | 'System', name: string];
type Surface = 'light' | 'dark';
const C = (n: string): Target => ['Color', n];
const Sys = (n: string): Target => ['System', n];
const onLight = (n: string, dark: boolean) => Sys(`state/disabled/${n}${dark ? '-on-dark' : ''}`);

/** Which semantic or system token each part of each button type uses, per surface. Mirrors BDS's state matrix. */
function slotTable(surface: Surface): Record<ButtonType, Partial<Record<Slot, Target>>> {
  const d = surface === 'dark';
  const dis = (n: string) => onLight(n, d);
  const filled = (bg: string, bgHover: string, on: string, onHover: string) => ({ bg: C(bg), 'bg-hover': C(bgHover), 'bg-disabled': dis('bg'), text: C(on), 'text-hover': C(onHover), 'text-disabled': dis('text'), icon: C(on), 'icon-hover': C(onHover), 'icon-disabled': dis('icon') });
  const link = d ? 'text/link-on-dark' : 'text/link';
  const linkHover = d ? 'text/link-on-dark' : 'text/link-hover';
  return {
    Primary: d ? filled('action/primary-on-dark', 'action/primary-hover-on-dark', 'text/on-action-on-dark', 'text/on-action-hover-on-dark') : filled('action/primary', 'action/primary-hover', 'action/on-primary', 'action/on-primary'),
    Secondary: { border: C(d ? 'border/action-on-dark' : 'border/action'), 'border-disabled': dis('border'), 'bg-hover': C(d ? 'surface/hover-on-dark' : 'fill/accent'), text: C(link), 'text-hover': C(linkHover), 'text-disabled': dis('text'), icon: C(link), 'icon-hover': C(linkHover), 'icon-disabled': dis('icon') },
    Tertiary: { 'bg-hover': C(d ? 'surface/hover-on-dark' : 'surface/neutral-hover'), text: C(link), 'text-hover': C(linkHover), 'text-disabled': dis('text'), icon: C(link), 'icon-hover': C(linkHover), 'icon-disabled': dis('icon') },
    Danger: filled('action/danger', 'action/danger-hover', 'action/on-primary', 'action/on-primary'),
  };
}
export const STATES = ['Default', 'Hover / Pressed', 'Focus', 'Disabled'] as const;
type State = (typeof STATES)[number];
/** The slot each part uses in a state: hover swaps to -hover tokens, disabled to the shared disabled tokens. */
function partSlots(t: Partial<Record<Slot, Target>>, state: State) {
  const pick = (base: 'bg' | 'border' | 'text' | 'icon'): Slot | null => {
    const suffix = state === 'Hover / Pressed' ? '-hover' : state === 'Disabled' ? '-disabled' : '';
    if (base === 'bg' && state === 'Hover / Pressed') return t['bg-hover'] ? 'bg-hover' : t.bg ? 'bg' : null;
    if (base === 'bg' && state === 'Disabled') return t.bg ? 'bg-disabled' : null;
    if (base === 'border') return t.border ? (state === 'Disabled' ? 'border-disabled' : 'border') : null;
    if (!t[base]) return null;
    const s = `${base}${suffix}` as Slot;
    return t[s] ? s : base;
  };
  return { bg: pick('bg'), border: pick('border'), text: pick('text'), icon: pick('icon'), ring: state === 'Focus' };
}

export const COMPONENT_COLLECTION = 'Component';
export const SYSTEM_COLLECTION = 'System';
export const TYPOGRAPHY_COLLECTION = 'Typography';
type VarValue = { alias: { collection: string; name: string } } | { number: number } | { string: string } | { hex: string };
export interface RecipeVariable {
  collection: string;
  name: string;
  type: 'COLOR' | 'FLOAT' | 'STRING';
  valuesByMode: Record<string, VarValue>;
  scopes: string[];
  description?: string;
}

/**
 * Shared state and status colors, one mode: they alias the core ramps (Primitives). statusSteps names the step each
 * status text (default 700) and icon (default 600) uses: the library picks the first that passes on the status tint.
 */
export function systemVariables(statusSteps: StatusSteps = {}): RecipeVariable[] {
  const v = (name: string, prim: string, description?: string): RecipeVariable => ({ collection: SYSTEM_COLLECTION, name, type: 'COLOR', valuesByMode: { Value: { alias: { collection: 'Primitives', name: prim } } }, scopes: [], ...(description ? { description } : {}) });
  return [
    v('state/disabled/bg', 'neutral/100', 'Disabled controls: not focusable, no hover.'),
    v('state/disabled/border', 'neutral/300', 'Outline of disabled controls.'),
    v('state/disabled/text', 'neutral/500', 'Label of disabled controls: exempt from contrast minimums.'),
    v('state/disabled/icon', 'neutral/500', 'Icon of disabled controls.'),
    v('state/disabled/bg-on-dark', 'neutral/700', 'Disabled controls on dark surfaces.'),
    v('state/disabled/border-on-dark', 'neutral/500', 'Outline of disabled controls on dark surfaces.'),
    v('state/disabled/text-on-dark', 'neutral/400', 'Label of disabled controls on dark surfaces.'),
    v('state/disabled/icon-on-dark', 'neutral/400', 'Icon of disabled controls on dark surfaces.'),
    v('state/placeholder/text', 'neutral/600', 'Placeholder text in fields: an example, never the label. 4.5:1 on white, like body text.'),
    // Info uses the primary ramp; the other tones have their own.
    ...(['info', 'danger', 'warning', 'success'] as const).flatMap((s) => {
      const ramp = s === 'info' ? 'primary' : s;
      return [v(`status/${s}/bg`, `${ramp}/50`, `Background of ${s} messages.`), v(`status/${s}/border`, `${ramp}/600`, `Outline of ${s} messages and fields.`), v(`status/${s}/icon`, statusSteps[`${s}/icon`] ?? `${ramp}/600`, `Bar and icon of ${s} messages: the first step from 600 that reaches 3:1 on their background.`), v(`status/${s}/text`, statusSteps[`${s}/text`] ?? `${ramp}/700`, 'Status text and headings: the first step from 700 that reads at AA (4.5:1) on the status background.')];
    }),
  ];
}

// ---------------------------------------------------------------- the Button family
export interface RecipeCtx {
  brandModes: string[];
  /** Body/label font per brand mode. */
  fonts: Record<string, string>;
  /** Shape/radius/control in the first brand mode (the value Figma shows by default). */
  radius: number;
  /** Radius per brand mode, for the workbook. */
  radii: Record<string, number>;
  types: ButtonType[];
  /** The primitive each status text aliases (see systemVariables). */
  statusSteps?: StatusSteps;
  /** First-mode hex of a Color or System token, for the workbook and contrast checks. */
  hex: (collection: 'Color' | 'System', name: string) => string;
  pages: { button: string; icons: string };
}
export interface Workbook {
  page: string;
  name: string;
  kicker: string;
  title: string;
  intro: string;
  sheets: Worksheet[];
}
export type Cell = string | { text: string; swatch?: string; mono?: boolean; tone?: 'ok' | 'warn' | 'bad'; /** The swatch is bound to this variable. */ bind?: VarRef };
export interface Worksheet {
  col: 0 | 1;
  title: string;
  intro: string;
  columns: string[];
  widths: number[];
  rows: Cell[][];
  note?: string;
}
export interface Recipe {
  collections: { name: string; modes: string[] }[];
  variables: RecipeVariable[];
  icons: { page: string; icons: IconSpec[] };
  sets: TreeSet[];
  workbook: Workbook;
}

const tokenName = (surface: Surface, type: ButtonType, slot: Slot) => `button/on-${surface}/${type.toLowerCase()}/${slot}`;
const ringName = (surface: Surface) => `button/on-${surface}/focus-ring`;
const ringTarget = (surface: Surface): Target => ['Color', surface === 'dark' ? 'border/focus-on-dark' : 'border/focus'];

/** The Button family's Component variables, for these types: name, the variable it aliases, and its slot (or 'ring'). */
export function buttonComponentColors(types: readonly ButtonType[]): [name: string, target: Target, slot: Slot | 'ring'][] {
  const out: [string, Target, Slot | 'ring'][] = [];
  for (const s of ['light', 'dark'] as Surface[]) {
    const table = slotTable(s);
    for (const type of types) for (const [slot, target] of Object.entries(table[type]) as [Slot, Target][]) out.push([tokenName(s, type, slot), target, slot]);
    out.push([ringName(s), ringTarget(s), 'ring']);
  }
  return out;
}
export const buttonVariantName = (type: string, state = 'Default', icon = 'None', theme = 'Light', size = 'Regular') => `Type=${type}, State=${state}, Icon position=${icon}, Theme=${theme}, Size=${size}`;

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number);
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return Math.round(((x + 0.05) / (y + 0.05)) * 10) / 10;
}

export function buttonFamily(ctx: RecipeCtx): Recipe {
  const surfaces: Surface[] = ['light', 'dark'];
  const tables = { light: slotTable('light'), dark: slotTable('dark') };
  const tok = (name: string, hex: string): ColorRef => ({ collection: COMPONENT_COLLECTION, name, hex });
  const resolve = (t: Target) => ctx.hex(t[0], t[1]);

  // ---- system and component tokens
  const variables: RecipeVariable[] = [...systemVariables(ctx.statusSteps)];
  for (const [name, target, slot] of buttonComponentColors(ctx.types)) {
    if (slot === 'ring') variables.push({ collection: COMPONENT_COLLECTION, name, type: 'COLOR', valuesByMode: { Value: { alias: { collection: target[0], name: target[1] } } }, scopes: ['STROKE_COLOR'], description: 'Keyboard focus. 2px, 4px outside the control.' });
    else variables.push({ collection: COMPONENT_COLLECTION, name, type: 'COLOR', valuesByMode: { Value: { alias: { collection: target[0], name: target[1] } } }, scopes: slot.startsWith('text') ? ['TEXT_FILL'] : slot.startsWith('border') ? ['STROKE_COLOR'] : ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR'] });
  }
  const targetOf = (name: string): Target | undefined => {
    for (const s of surfaces) {
      if (name === ringName(s)) return ringTarget(s);
      for (const type of ctx.types) for (const [slot, t] of Object.entries(tables[s][type]) as [Slot, Target][]) if (tokenName(s, type, slot) === name) return t;
    }
    return undefined;
  };
  const hexOfToken = (name: string) => {
    const t = targetOf(name);
    return t ? resolve(t) : '#FF00FF';
  };
  const ref = (name: string) => tok(name, hexOfToken(name));

  // ---- typography variables (one mode per brand: the label font follows the brand)
  const typo = (name: string, type: 'FLOAT' | 'STRING', values: (mode: string) => VarValue, scopes: string[], description?: string): RecipeVariable => ({ collection: TYPOGRAPHY_COLLECTION, name, type, valuesByMode: Object.fromEntries(ctx.brandModes.map((m) => [m, values(m)])), scopes, ...(description ? { description } : {}) });
  variables.push(
    typo('font/body', 'STRING', (m) => ({ string: ctx.fonts[m] ?? 'Inter' }), ['FONT_FAMILY'], 'Labels and body text: the brand’s font.'),
    // Weight and label sizes come from the shared list (tokenRoles.ts), so code has the same values.
    ...TYPE_ROLES.filter(([n]) => n === 'font-weight/cta' || n.startsWith('button/')).map(([n, v, scope]) => typo(n, 'FLOAT', () => ({ number: v }), [scope], n === 'font-weight/cta' ? 'Calls to action: buttons and links.' : undefined)),
  );
  const tv = (name: string): VarRef => ({ collection: TYPOGRAPHY_COLLECTION, name });
  const label = (size: 'Regular' | 'Large') => {
    const k = size === 'Large' ? 'large' : 'default';
    return { fontSize: tv(`button/${k}/size`), lineHeight: tv(`button/${k}/line-height`), fontFamily: tv('font/body'), fontWeight: tv('font-weight/cta') };
  };

  // ---- Button: Type × State × Icon position × Theme × Size
  const radius = { collection: 'Shape', name: 'radius/control', value: ctx.radius };
  const ring = (s: Surface): NodeSpec => ({ t: 'rect', name: 'Focus ring', w: 10, h: 10, radius: { collection: '', name: '', value: ctx.radius + 4 }, stroke: { ...ref(ringName(s)), weight: 2, align: 'OUTSIDE' }, ring: { offset: 4 } });
  const icon = (token: string | null, withProp = true): NodeSpec => ({ t: 'instance', name: 'Icon', page: ctx.pages.icons, component: iconName('arrow-right'), ...(withProp ? { prop: 'Icon' } : {}), ...(token ? { vectorStroke: ref(token) } : {}) });
  const parts = (s: Surface, type: ButtonType, state: State) => {
    const slots = partSlots(tables[s][type], state);
    return {
      fill: slots.bg ? ref(tokenName(s, type, slots.bg)) : undefined,
      stroke: slots.border ? { ...ref(tokenName(s, type, slots.border)), weight: 2 } : undefined,
      text: slots.text ? tokenName(s, type, slots.text) : tokenName(s, type, 'text'),
      icon: slots.icon ? tokenName(s, type, slots.icon) : null,
      ring: slots.ring,
    };
  };
  const ICON_POS = ['None', 'Leading', 'Trailing'] as const;
  const SIZES = ['Regular', 'Large'] as const;
  const THEMES = ['Light', 'Dark'] as const;
  const buttonVariants: TreeSet['variants'] = [];
  for (const type of ctx.types)
    for (const state of STATES)
      for (const pos of ICON_POS)
        for (const theme of THEMES)
          for (const size of SIZES) {
            const s: Surface = theme === 'Dark' ? 'dark' : 'light';
            const p = parts(s, type, state);
            const lbl: NodeSpec = { t: 'text', name: 'Label', text: 'Button label', style: 'Desktop/Heading 4', fill: ref(p.text), bind: label(size), prop: 'Label' };
            const kids: NodeSpec[] = pos === 'Leading' ? [icon(p.icon), lbl] : pos === 'Trailing' ? [lbl, icon(p.icon)] : [lbl];
            if (p.ring) kids.push(ring(s));
            const root: FrameSpec = { t: 'frame', dir: 'H', pad: size === 'Large' ? [16, 24, 16, 24] : [12, 24, 12, 24], gap: 8, main: 'CENTER', cross: 'CENTER', radius, children: kids, ...(p.fill ? { fill: p.fill } : {}), ...(p.stroke ? { stroke: p.stroke } : {}) };
            buttonVariants.push({ name: buttonVariantName(type, state, pos, theme, size), root });
          }
  const backdrop = { match: 'Theme=Dark', fill: { collection: 'Color', name: 'surface/brand-dark', hex: ctx.hex('Color', 'surface/brand-dark') } };
  const iconProp = { name: 'Icon', type: 'INSTANCE_SWAP' as const, value: iconName('arrow-right'), page: ctx.pages.icons, preferred: ICON_NAMES.map(iconName) };
  const button: TreeSet = {
    page: ctx.pages.button,
    name: 'Button',
    description: `Primary for the main action, Secondary beside it, Tertiary for low-emphasis actions${ctx.types.includes('Danger') ? ', Danger for destructive ones' : ''}. Large (56px) is the mobile and hero size. Hover and Pressed share a state. Disabled is not focusable. Theme=Dark is for dark surfaces: it uses the on-dark tokens, not a variable mode.`,
    props: [
      { name: 'Type', values: [...ctx.types] },
      { name: 'State', values: [...STATES] },
      { name: 'Icon position', values: [...ICON_POS] },
      { name: 'Theme', values: [...THEMES] },
      { name: 'Size', values: [...SIZES] },
    ],
    variants: buttonVariants,
    properties: [{ name: 'Label', type: 'TEXT', value: 'Button label' }, iconProp],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop,
  };

  // ---- Icon Button: Type × Theme × State, 48 × 48
  const iconButtonVariants: TreeSet['variants'] = [];
  for (const type of ctx.types)
    for (const theme of THEMES)
      for (const state of STATES) {
        const s: Surface = theme === 'Dark' ? 'dark' : 'light';
        const p = parts(s, type, state);
        const kids: NodeSpec[] = [icon(p.icon)];
        if (p.ring) kids.push(ring(s));
        iconButtonVariants.push({ name: `Type=${type}, Theme=${theme}, State=${state}`, root: { t: 'frame', dir: 'H', pad: 12, gap: 0, main: 'CENTER', cross: 'CENTER', radius, children: kids, ...(p.fill ? { fill: p.fill } : {}), ...(p.stroke ? { stroke: p.stroke } : {}) } });
      }
  const iconButton: TreeSet = {
    page: ctx.pages.button,
    name: 'Icon Button',
    description: 'Icon-only actions (close, play, menu). 48 × 48: a 24px icon with 12px padding, a full touch target. Always give it an accessible name in code.',
    props: [
      { name: 'Type', values: [...ctx.types] },
      { name: 'Theme', values: [...THEMES] },
      { name: 'State', values: [...STATES] },
    ],
    variants: iconButtonVariants,
    properties: [iconProp],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop,
  };

  // ---- Button Group: two Buttons, Desktop side by side, Mobile stacked full width
  const pairs: [string, ButtonType, ButtonType, 0 | 1][] = [];
  if (ctx.types.includes('Secondary')) pairs.push(['Primary + Secondary', 'Primary', 'Secondary', 1]);
  if (ctx.types.includes('Tertiary')) pairs.push(['Tertiary + Primary', 'Tertiary', 'Primary', 0]);
  const groupVariants: TreeSet['variants'] = [];
  for (const device of ['Desktop', 'Mobile'] as const)
    for (const [name, a, b, optional] of pairs)
      for (const theme of THEMES) {
        const kids: NodeSpec[] = [a, b].map((type, i) => ({ t: 'instance', name: 'Button', page: ctx.pages.button, set: 'Button', variant: buttonVariantName(type, 'Default', 'None', theme, device === 'Mobile' ? 'Large' : 'Regular'), ...(device === 'Mobile' ? { fillW: true } : {}), ...(i === optional ? { visibleProp: 'Secondary Button' } : {}) }));
        groupVariants.push({ name: `Device=${device}, Type=${name}, Theme=${theme}`, root: device === 'Desktop' ? { t: 'frame', dir: 'H', gap: 24, cross: 'CENTER', children: kids } : { t: 'frame', dir: 'V', w: 343, gap: 16, children: kids } });
      }
  const group: TreeSet = {
    page: ctx.pages.button,
    name: 'Button Group',
    description: 'Two actions together. Desktop: side by side, 24px apart. Mobile: stacked, full width (343px), Large buttons, primary on top. Turn off “Secondary Button” for a single action.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'Type', values: pairs.map((p) => p[0]) },
      { name: 'Theme', values: [...THEMES] },
    ],
    variants: groupVariants,
    properties: [{ name: 'Secondary Button', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop,
  };
  const sets = pairs.length ? [button, iconButton, group] : [button, iconButton];

  return {
    collections: [
      { name: SYSTEM_COLLECTION, modes: ['Value'] },
      { name: TYPOGRAPHY_COLLECTION, modes: ctx.brandModes },
      { name: COMPONENT_COLLECTION, modes: ['Value'] },
    ],
    variables,
    icons: { page: ctx.pages.icons, icons: iconSpecs() },
    sets,
    workbook: buttonWorkbook(ctx, sets, variables, tables, resolve),
  };
}

// ---------------------------------------------------------------- the workbook
function buttonWorkbook(ctx: RecipeCtx, sets: TreeSet[], variables: RecipeVariable[], tables: Record<Surface, Record<ButtonType, Partial<Record<Slot, Target>>>>, resolve: (t: Target) => string): Workbook {
  // How many variants use each token (fills, strokes, label and icon colors).
  const uses = new Map<string, number>();
  for (const set of sets)
    for (const v of set.variants) {
      const seen = new Set<string>();
      const walk = (n: NodeSpec) => {
        const refs = [n.t === 'frame' ? [n.fill?.name, n.stroke?.name] : n.t === 'text' ? [n.fill.name, ...Object.values(n.bind ?? {}).map((x) => x?.name)] : n.t === 'rect' ? [n.stroke?.name, n.fill?.name] : n.t === 'path' ? [n.stroke.name] : [n.vectorStroke?.name]].flat();
        for (const r of refs) if (r) seen.add(r);
        if (n.t === 'frame') for (const c of n.children ?? []) walk(c);
      };
      walk(v.root);
      for (const r of seen) uses.set(r, (uses.get(r) ?? 0) + 1);
    }
  const page = { light: ctx.hex('Color', 'surface/page'), dark: ctx.hex('Color', 'surface/brand-dark') };
  const mono = (text: string): Cell => ({ text, mono: true });
  const swatch = (hex: string): Cell => ({ text: hex, swatch: hex, mono: true });

  const coverage: Cell[][] = sets.map((s, i) => [String(i + 1), s.name, String(s.variants.length), s.props.map((p) => `${p.name}: ${p.values.join(' / ')}`).join(' · '), (s.properties ?? []).map((p) => (p.type === 'INSTANCE_SWAP' ? `${p.name} swap · ${p.preferred?.length ?? 0} icons` : p.type === 'BOOLEAN' ? `${p.name} · boolean · ${p.value}` : `${p.name} · text`)).join(' · ') || '—']);

  const matrix: Cell[][] = [];
  let pass = 0;
  let checked = 0;
  for (const s of ['light', 'dark'] as Surface[])
    for (const type of ctx.types)
      for (const state of STATES) {
        const p = partSlots(tables[s][type], state);
        const bgHex = p.bg ? resolve(tables[s][type][p.bg] as Target) : page[s];
        const textHex = p.text ? resolve(tables[s][type][p.text] as Target) : '#FF00FF';
        const ratio = contrast(textHex, bgHex);
        const exempt = state === 'Disabled';
        if (!exempt) {
          checked++;
          if (ratio >= 4.5) pass++;
        }
        matrix.push([String(matrix.length + 1), s === 'dark' ? 'Dark' : 'Light', type, state, mono(p.bg ?? '—'), mono(p.border ?? '—'), mono(p.text ?? '—'), mono(p.icon ?? '—'), mono(p.ring ? 'focus-ring' : '—'), exempt ? { text: `${ratio}:1 · exempt`, tone: 'warn' } : { text: `${ratio}:1 · ${ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'fails AA'}`, tone: ratio >= 4.5 ? 'ok' : 'bad' }]);
      }

  const radii = ctx.brandModes.map((m) => `${m} ${ctx.radii[m] ?? ctx.radius}px`).join(' · ');
  const layout: Cell[][] = [
    ['Text buttons', 'Overall layout', 'Horizontal; hug width and height', 'Layout rule', 'Width follows label and icon content; Mobile groups set width to fill'],
    ['Text buttons', 'Regular height', '48 px', 'Derived', '24 px line height + 2 × 12 px padding'],
    ['Text buttons', 'Large height', '56 px', 'Derived', '24 px line height + 2 × 16 px padding'],
    ['Text buttons', 'Padding · regular', '12 px vertical / 24 px horizontal', 'Variables', 'space/3 and space/5; the same in every brand'],
    ['Text buttons', 'Padding · large', '16 px vertical / 24 px horizontal', 'Variables', 'space/inset/md and space/5; the same in every brand'],
    ['Text buttons', 'Icon size / gap', '24 × 24 / 8 px', 'Variables / instance', 'Leading or trailing; None omits the icon'],
    ['All buttons', 'Corner radius', mono('Shape / radius/control'), 'Variable (per brand)', radii],
    ['Text buttons', 'Regular label', mono('Typography / button/default/size · line-height'), 'Variables', '16 / 24, family font/body, weight font-weight/cta (700)'],
    ['Text buttons', 'Large label', mono('Typography / button/large/size · line-height'), 'Variables', '18 / 24, same family and weight'],
    ['Secondary', 'Border', '2 px inside', 'Variables', 'Paint is bound; see the state matrix'],
    ['All buttons', 'Focus ring', '2 px outside, 4 px offset', 'Mixed', `Radius ${ctx.radius + 4} px (control radius + 4); stretches with the button`],
    ['Icon Button', 'Size / padding', '48 × 48 / 12 px', 'Derived', '24 px icon, full 48 px touch target'],
    ['Button Group · Desktop', 'Direction / gap / width', 'Horizontal / 24 px / hug', 'Variables', 'Children use their own Regular size'],
    ['Button Group · Mobile', 'Direction / gap / width', 'Vertical / 16 px / 343 px', 'Mixed', 'Children fill the width, Large size'],
  ];

  const registry: Cell[][] = [];
  const add = (path: string, collection: string, target: string, hex: string | null, use: string, bind?: VarRef) => registry.push([String(registry.length + 1), mono(path), collection, mono(target), hex ? { ...(swatch(hex) as object), text: hex, ...(bind ? { bind } : {}) } : mono('—'), use]);
  for (const v of variables) {
    const val = Object.values(v.valuesByMode)[0];
    const target = val && 'alias' in val ? `${val.alias.collection} / ${val.alias.name}` : val && 'number' in val ? String(val.number) : val && 'string' in val ? val.string : '—';
    const hex = v.type !== 'COLOR' ? null : v.collection === SYSTEM_COLLECTION ? ctx.hex('System', v.name) : val && 'alias' in val ? resolve([val.alias.collection as 'Color' | 'System', val.alias.name]) : null;
    const n = uses.get(v.name) ?? 0;
    add(v.name, v.collection, target, hex, n ? `Bound · ${n} variant${n === 1 ? '' : 's'}` : 'Alias source', v.type === 'COLOR' ? { collection: v.collection, name: v.name } : undefined);
  }

  const typeList = ctx.types.join(', ');
  const audit: Cell[][] = [
    ['01', 'Source of truth', `${sets.reduce((n, s) => n + s.variants.length, 0)} variants across ${sets.map((s) => s.name).join(', ')}, generated by DS Studio from the approved foundations. Edits made in Figma come back to DS Studio for review.`],
    ['02', 'Mode resolution', `Component and System have one mode; they alias Color, which has one mode per brand (${ctx.brandModes.join(', ')}). Set the brand on a frame and every button follows.`],
    ['03', 'Light and Dark', 'Theme is a variant axis, not a variable mode: Dark variants use the on-dark tokens and belong on dark brand surfaces.'],
    ['04', 'Hover and Pressed', 'One state, as in BDS: pressed feedback comes from the hover color.'],
    ['05', 'Disabled', 'Not focusable and exempt from contrast rules, but kept legible. Prefer hiding an action over disabling it when there is no reason to show it.'],
    ['06', 'Contrast', `${pass} of ${checked} label/background pairs meet WCAG AA (4.5:1). ${pass === checked ? 'All pass.' : 'Fix the failing pairs in the brand theme before approval.'}`],
    ['07', 'Types in this system', `${typeList}: from the buttons found on the client’s sites.`],
  ];

  return {
    page: ctx.pages.button,
    name: 'Button token architecture · Workbook',
    kicker: 'DESIGN SYSTEM / COMPONENT WORKBOOK',
    title: 'Button token architecture',
    intro: 'Variant coverage, state bindings, geometry, typography and the full variable alias chain.',
    sheets: [
      { col: 0, title: 'Variant coverage', intro: `${sets.length} component sets on the Button page. “Light” and “Dark” are variant axes, not variable modes.`, columns: ['#', 'Component set', 'Variants', 'Variant axes and options', 'Additional property'], widths: [40, 160, 80, 520, 280], rows: coverage },
      { col: 0, title: 'State matrix', intro: 'Read each cell as button/on-{surface}/{type}/{cell}, except focus-ring: button/on-{surface}/focus-ring. “—” means no paint or layer. Contrast is the label on its background (or on the page / dark surface when the button has none).', columns: ['#', 'Surface', 'Type', 'State', 'Background', 'Border', 'Label', 'Icon', 'Focus ring', 'Label contrast'], widths: [40, 70, 90, 130, 120, 150, 140, 130, 100, 150], rows: matrix },
      { col: 0, title: 'Layout & typography', intro: 'Geometry separately from color. Variables: bound to the spacing, border-width and icon-size tokens. Mixed: spacing and borders bound, widths and heights set on the component. Literal: set on the component, not bound to a variable.', columns: ['Component', 'Property', 'Value', 'Source', 'Implementation note'], widths: [170, 170, 290, 150, 300], rows: layout },
      { col: 0, title: 'Audit notes', intro: 'Scope and exceptions to keep in view when implementing the button family.', columns: ['#', 'Topic', 'What to know'], widths: [40, 170, 870], rows: audit },
      { col: 1, title: 'Variable & alias registry', intro: `${variables.length} variables: ${variables.filter((v) => v.collection === COMPONENT_COLLECTION).length} component tokens, ${variables.filter((v) => v.collection === SYSTEM_COLLECTION).length} system tokens and ${variables.filter((v) => v.collection === TYPOGRAPHY_COLLECTION).length} typography variables. Swatches are bound to the documented variable, so they show the brand mode of the frame they sit in.`, columns: ['#', 'Variable path', 'Collection', 'Immediate alias target', 'Resolved value', 'Usage'], widths: [40, 330, 110, 290, 120, 150], rows: registry },
    ],
  };
}
