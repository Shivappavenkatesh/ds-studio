/**
 * More component families at the depth of the BDS reference library, after the Button family (figmaRecipes.ts):
 *
 *   Forms       Text Input, Dropdown (+ private _Dropdown Option), Checkbox, Radio Button, Toggle
 *   Links       Link, Text Link
 *   Card        Card
 *   Accordion   Accordion (+ private _Accordion Item)
 *   Tabs        Tabs (+ private _Tab, _Tab Mobile)
 *
 * Each family has its own page, its own component tokens (`form/…`, `link/on-light/…`, `tabs/on-dark/…`, named as
 * BDS names them) aliasing the brand's semantic colors (Color, one mode per brand) or shared states (System), and a
 * workbook: variant coverage, a state matrix with text and border contrast, layout and type, the token registry
 * and audit notes. Private building blocks start with "_" so Figma keeps them out of the published library.
 *
 * Pure, no DOM. The plugin draws it (apps/figma-plugin/code.ts).
 */

import type { ColorRef, FrameSpec, NodeSpec, RadiusRef, SetProperty, TreeSet, VarRef } from './figmaComponents.ts';
import { TYPE_ROLES } from './tokenRoles.ts';
import { COMPONENT_COLLECTION, ICON_NAMES, TYPOGRAPHY_COLLECTION, contrast, iconName, type Cell, type RecipeVariable, type Workbook } from './figmaRecipes.ts';

type Coll = 'Color' | 'System';
type Target = [Coll, string];
const C = (n: string): Target => ['Color', n];
const Sys = (n: string): Target => ['System', n];

/** Which discovered component kind each family set stands for (review status, Figma edits). */
export const FAMILY_SET_KIND: Record<string, string> = {
  'Text Input': 'input',
  Dropdown: 'dropdown',
  '_Dropdown Option': 'dropdown',
  Checkbox: 'checkbox',
  'Radio Button': 'checkbox',
  Toggle: 'checkbox',
  Card: 'card',
  Accordion: 'accordion',
  '_Accordion Item': 'accordion',
  Tabs: 'tabs',
  _Tab: 'tabs',
  '_Tab Mobile': 'tabs',
};
/** Which kind each component-token group belongs to. Links have no discovered kind of their own. */
export const FAMILY_TOKEN_KIND: Record<string, string> = { form: 'input', dropdown: 'dropdown', card: 'card', accordion: 'accordion', tabs: 'tabs' };
/** The set each discovered kind is drawn as. */
export const KIND_FAMILY_SET: Record<string, string> = { input: 'Text Input', dropdown: 'Dropdown', checkbox: 'Checkbox', card: 'Card', accordion: 'Accordion', tabs: 'Tabs' };

export interface FamilyCtx {
  brandModes: string[];
  /** Shape/radius/field and radius/card in the first brand mode. */
  fieldRadius: number;
  cardRadius: number;
  /** Field radius per brand, for the workbook. */
  fieldRadii: Record<string, number>;
  hex: (collection: Coll, name: string) => string;
  pages: { forms: string; link: string; card: string; accordion: string; tabs: string; icons: string; button: string };
  /** Button Group variants exist (cards use them). */
  buttonGroup: boolean;
}
export interface FamilyPage {
  page: string;
  sets: TreeSet[];
  workbook: Workbook;
}
export interface Families {
  variables: RecipeVariable[];
  pages: FamilyPage[];
}

// ---------------------------------------------------------------- component tokens, as BDS names them
const TOKENS: [string, Target][] = [
  // forms
  ['form/bg', C('surface/page')],
  ['form/border', C('border/control')],
  ['form/border-hover', C('border/action')],
  ['form/border-active', C('border/action')],
  ['form/border-error', Sys('status/danger/border')],
  ['form/focus-ring', C('border/focus')],
  ['form/label', C('text/primary')],
  ['form/label-error', Sys('status/danger/text')],
  ['form/text', C('text/primary')],
  ['form/placeholder', Sys('state/placeholder/text')],
  ['form/helper', C('text/muted')],
  ['form/required', Sys('status/danger/text')],
  ['form/icon', C('icon/default')],
  ['form/mark', C('icon/action')],
  ['form/error-icon', Sys('status/danger/icon')],
  ['form/error-text', Sys('status/danger/text')],
  ['form/disabled-bg', Sys('state/disabled/bg')],
  ['form/disabled-border', Sys('state/disabled/border')],
  ['form/disabled-text', Sys('state/disabled/text')],
  ['form/disabled-icon', Sys('state/disabled/icon')],
  ['form/toggle/track-off', C('surface/control')],
  ['form/toggle/track-hover', C('surface/control-hover')],
  ['form/toggle/track-on', C('action/primary')],
  ['form/toggle/knob', C('surface/page')],
  ['form/toggle/knob-disabled', Sys('state/disabled/border')],
  ['dropdown/bg', C('surface/page')],
  ['dropdown/border', C('border/default')],
  ['dropdown/text', C('text/primary')],
  ['dropdown/text-hover', C('text/link-hover')],
  ['dropdown/bg-hover', C('surface/neutral-hover')],
  ['dropdown/bg-selected', C('fill/accent')],
  ['dropdown/icon', C('icon/action')],
  ['dropdown/focus-ring', C('border/focus')],
  // links
  ...(['light', 'dark'] as const).flatMap((s): [string, Target][] => {
    const d = s === 'dark' ? '-on-dark' : '';
    return [
      [`link/on-${s}/text`, C(`text/link${d}`)],
      [`link/on-${s}/text-hover`, C(`text/link-hover${d}`)],
      [`link/on-${s}/text-disabled`, Sys(`state/disabled/text${d}`)],
      [`link/on-${s}/icon`, C(`icon/action${d}`)],
      [`link/on-${s}/icon-hover`, C(`icon/action-hover${d}`)],
      [`link/on-${s}/focus-ring`, C(`border/focus${d}`)],
      [`text-link/on-${s}/text`, C(s === 'dark' ? 'text/inverse' : 'text/primary')],
      [`text-link/on-${s}/text-hover`, C(`text/link-hover${d}`)],
      [`text-link/on-${s}/icon`, C(`icon/default${d}`)],
      [`text-link/on-${s}/icon-hover`, C(`icon/action-hover${d}`)],
      [`text-link/on-${s}/focus-ring`, C(`border/focus${d}`)],
    ];
  }),
  // card
  ['card/bg', C('surface/page')],
  ['card/border', C('border/default')],
  ['card/media', C('surface/subtle')],
  ['card/caption', C('text/link')],
  ['card/heading', C('text/primary')],
  ['card/text', C('text/muted')],
  // accordion
  ['accordion/container-bg', C('surface/page')],
  ['accordion/bg', C('surface/subtle')],
  ['accordion/bg-hover', C('surface/neutral-hover')],
  ['accordion/body-bg', C('surface/page')],
  ['accordion/heading', C('text/primary')],
  ['accordion/text', C('text/primary')],
  ['accordion/icon', C('icon/action')],
  ['accordion/border-active', C('border/action')],
  ['accordion/focus-ring', C('border/focus')],
  // tabs
  ...(['light', 'dark'] as const).flatMap((s): [string, Target][] => {
    const d = s === 'dark' ? '-on-dark' : '';
    return [
      [`tabs/on-${s}/text`, C(s === 'dark' ? 'text/inverse' : 'text/primary')],
      [`tabs/on-${s}/text-hover`, C(`text/link-hover${d}`)],
      [`tabs/on-${s}/text-active`, C('text/link-hover')],
      [`tabs/on-${s}/bg-active`, C(s === 'dark' ? 'surface/page' : 'fill/accent')],
      [`tabs/on-${s}/indicator`, C(`border/action${d}`)],
      [`tabs/on-${s}/divider`, C(s === 'dark' ? 'border/subtle-on-dark' : 'border/default')],
      [`tabs/on-${s}/focus-ring`, C(`border/focus${d}`)],
    ];
  }),
];
const TARGET = new Map(TOKENS);
const scopesOf = (name: string) => {
  const leaf = name.split('/').slice(1).join('/');
  if (/(^|\/)(text|label|placeholder|helper|heading|caption|required|error-text)/.test(leaf) || /text(-|$)/.test(leaf)) return ['TEXT_FILL'];
  if (/border|ring|indicator|divider/.test(leaf)) return ['STROKE_COLOR'];
  if (/icon|mark/.test(leaf)) return ['STROKE_COLOR', 'SHAPE_FILL'];
  return ['FRAME_FILL', 'SHAPE_FILL'];
};

const STRONG = 'font-weight/cta';
const TYPE_VARS: [string, number, string][] = TYPE_ROLES.filter(([n]) => n.startsWith('body/') || n === 'font-weight/regular').map(([n, v, scope]) => [n, v, scope]);

/** The body typography variables the families add, for workbooks that document them without adding them again. */
export const familyTypeVariables = (brandModes: string[]): RecipeVariable[] => TYPE_VARS.map(([name, n, scope]): RecipeVariable => ({ collection: TYPOGRAPHY_COLLECTION, name, type: 'FLOAT', valuesByMode: Object.fromEntries(brandModes.map((m) => [m, { number: n }])), scopes: [scope] }));

export function componentFamilies(ctx: FamilyCtx): Families {
  const hexOf = (token: string) => {
    const t = TARGET.get(token);
    return t ? ctx.hex(t[0], t[1]) : '#FF00FF';
  };
  const ref = (token: string): ColorRef => ({ collection: COMPONENT_COLLECTION, name: token, hex: hexOf(token) });
  const variables: RecipeVariable[] = [
    ...TOKENS.map(([name, [coll, target]]): RecipeVariable => ({ collection: COMPONENT_COLLECTION, name, type: 'COLOR', valuesByMode: { Value: { alias: { collection: coll, name: target } } }, scopes: scopesOf(name) })),
    ...familyTypeVariables(ctx.brandModes),
  ];

  // ---- building helpers
  const tv = (name: string): VarRef => ({ collection: TYPOGRAPHY_COLLECTION, name });
  const bind = (size: 'default' | 'small', strong = false) => ({ fontSize: tv(`body/${size}/size`), lineHeight: tv(`body/${size}/line-height`), fontFamily: tv('font/body'), fontWeight: tv(strong ? STRONG : 'font-weight/regular') });
  type TextSpec = Extract<NodeSpec, { t: 'text' }>;
  const text = (t: string, token: string, size: 'default' | 'small', o: Partial<TextSpec> & { strong?: boolean } = {}): NodeSpec => {
    const { strong, ...rest } = o;
    return { t: 'text', text: t, style: size === 'small' ? 'Desktop/Small' : 'Desktop/Body', fill: ref(token), bind: bind(size, strong), ...rest };
  };
  const F = (o: Omit<FrameSpec, 't'>): FrameSpec => ({ t: 'frame', ...o });
  const field: RadiusRef = { collection: 'Shape', name: 'radius/field', value: ctx.fieldRadius };
  const card: RadiusRef = { collection: 'Shape', name: 'radius/card', value: ctx.cardRadius };
  const lit = (value: number): RadiusRef => ({ collection: '', name: '', value });
  const icon = (id: string, token: string | null, size = 24, prop?: string): NodeSpec => ({ t: 'instance', name: 'Icon', page: ctx.pages.icons, component: iconName(id), ...(size !== 24 ? { size } : {}), ...(prop ? { prop } : {}), ...(token ? { vectorStroke: ref(token) } : {}) });
  const ring = (token: string, offset: number, radius: number, align: 'OUTSIDE' | 'INSIDE' = 'OUTSIDE'): NodeSpec => ({ t: 'rect', name: 'Focus ring', w: 10, h: 10, radius: lit(radius), stroke: { ...ref(token), weight: 2, align }, ring: { offset } });
  const stroke = (token: string, weight = 2, side?: 'bottom' | 'top' | 'left') => ({ ...ref(token), weight, ...(side ? { side } : {}) });
  const iconSwap = (value: string): SetProperty => ({ name: 'Icon', type: 'INSTANCE_SWAP', value: iconName(value), page: ctx.pages.icons, preferred: ICON_NAMES.map(iconName) });
  const darkBackdrop = { match: 'Theme=Dark', fill: { collection: 'Color', name: 'surface/brand-dark', hex: ctx.hex('Color', 'surface/brand-dark') } };
  const page = { light: ctx.hex('Color', 'surface/page'), dark: ctx.hex('Color', 'surface/brand-dark') };

  /** A state-matrix row: token per part, and the text's contrast on its background (or the surface under it). */
  const rows: Record<string, Cell[][]> = {};
  const mono = (t?: string): Cell => ({ text: t ?? '—', mono: true });
  const checks: Record<string, { pass: number; checked: number; borderPass: number; borderChecked: number }> = {};
  const matrixRow = (family: string, labels: string[], p: { bg?: string; border?: string; text?: string; icon?: string; ring?: string }, surface: 'light' | 'dark', exempt = false, borderIsBoundary = false) => {
    const list = (rows[family] ??= []);
    const c = (checks[family] ??= { pass: 0, checked: 0, borderPass: 0, borderChecked: 0 });
    const bgHex = p.bg ? hexOf(p.bg) : page[surface];
    const ratio = p.text ? contrast(hexOf(p.text), bgHex) : 0;
    let textCell: Cell = mono();
    if (p.text) {
      if (exempt) textCell = { text: `${ratio}:1 · exempt`, tone: 'warn' };
      else {
        c.checked++;
        if (ratio >= 4.5) c.pass++;
        textCell = { text: `${ratio}:1 · ${ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'fails AA'}`, tone: ratio >= 4.5 ? 'ok' : 'bad' };
      }
    }
    let borderCell: Cell = mono();
    if (borderIsBoundary && p.border) {
      const r = contrast(hexOf(p.border), page[surface]);
      if (exempt) borderCell = { text: `${r}:1 · exempt`, tone: 'warn' };
      else {
        c.borderChecked++;
        if (r >= 3) c.borderPass++;
        borderCell = { text: `${r}:1 · ${r >= 3 ? 'meets 3:1' : 'below 3:1'}`, tone: r >= 3 ? 'ok' : 'bad' };
      }
    }
    list.push([String(list.length + 1), ...labels, mono(p.bg), mono(p.border), mono(p.text), mono(p.icon), mono(p.ring), textCell, borderCell]);
  };

  // ================================================================ Forms
  const labelRow = (required: boolean, dis: boolean, err: boolean, label = 'Email address'): NodeSpec =>
    F({ name: 'Label', dir: 'H', gap: 4, visibleProp: 'Label', children: [text(label, dis ? 'form/disabled-text' : err ? 'form/label-error' : 'form/label', 'default', { strong: true, name: 'Label', prop: 'Label text' }), required ? text('*', dis ? 'form/disabled-text' : 'form/required', 'default', { strong: true, name: 'Required' }) : text('(optional)', dis ? 'form/disabled-text' : 'form/helper', 'default', { name: 'Optional' })] });
  const helper = (t: string, dis: boolean): NodeSpec => text(t, dis ? 'form/disabled-text' : 'form/helper', 'small', { name: 'Supporting text', fillW: true, visibleProp: 'Supporting text' });
  const errorRow = (t: string): NodeSpec => F({ name: 'Error', dir: 'H', gap: 8, fillW: true, cross: 'CENTER', children: [icon('info', 'form/error-icon', 16), text(t, 'form/error-text', 'small', { fillW: true })] });

  // ---- Text Input: State × Type
  const IN_STATES = ['Default', 'Focus', 'Filled', 'Error', 'Disabled'] as const;
  const IN_TYPES = ['Default', 'Optional', 'Text Area', 'Trailing icon'] as const;
  const inputVariants: TreeSet['variants'] = [];
  for (const type of IN_TYPES)
    for (const state of IN_STATES) {
      const dis = state === 'Disabled';
      const err = state === 'Error';
      const filled = state === 'Filled' || err;
      const area = type === 'Text Area';
      const border = dis ? 'form/disabled-border' : err ? 'form/border-error' : state === 'Focus' ? 'form/border-active' : 'form/border';
      const value = filled ? (area ? 'My question is about dosing during travel.' : err ? 'jordan.lee@clinic' : 'jordan.lee@clinic.org') : area ? 'Tell us about your question' : 'name@clinic.org';
      const valueToken = dis ? 'form/disabled-text' : filled ? 'form/text' : 'form/placeholder';
      const fieldNode = F({
        name: 'Field',
        dir: 'H',
        h: area ? 108 : 52,
        fillW: true,
        pad: [12, 16, 12, 16],
        gap: state === 'Focus' ? 2 : 8,
        cross: area ? 'MIN' : 'CENTER',
        fill: ref(dis ? 'form/disabled-bg' : 'form/bg'),
        stroke: stroke(border),
        radius: field,
        children: [...(state === 'Focus' ? [{ t: 'rect', name: 'Caret', w: 2, h: 24, fill: ref('form/text') } as NodeSpec] : []), text(value, valueToken, 'default', { name: 'Value', fillW: true }), ...(type === 'Trailing icon' ? [icon('calendar', dis ? 'form/disabled-icon' : 'form/icon', 24, 'Icon')] : [])],
      });
      const below = err ? errorRow('Enter an email address like name@clinic.org') : area ? F({ name: 'Supporting row', dir: 'H', gap: 16, fillW: true, children: [helper('Do not include personal health details.', dis), text(filled ? '41/200' : '0/200', dis ? 'form/disabled-text' : 'form/helper', 'small', { name: 'Counter' })] }) : helper('We only use this to reply to you.', dis);
      inputVariants.push({ name: `State=${state}, Type=${type}`, root: F({ dir: 'V', w: 342, gap: 8, children: [labelRow(type !== 'Optional', dis, err), fieldNode, below] }) });
      if (type === 'Default') matrixRow('forms', ['Text Input', state], { bg: dis ? 'form/disabled-bg' : 'form/bg', border, text: valueToken, icon: dis ? 'form/disabled-icon' : 'form/icon' }, 'light', dis, true);
    }
  const formProps = (label = 'Email address'): SetProperty[] => [{ name: 'Label', type: 'BOOLEAN', value: true }, { name: 'Label text', type: 'TEXT', value: label }, { name: 'Supporting text', type: 'BOOLEAN', value: true }];
  const textInput: TreeSet = {
    page: ctx.pages.forms,
    name: 'Text Input',
    description: 'Single-line fields, text areas and fields with a trailing icon (date, search). Label above, supporting text or the error message below. Required fields show “*”; optional ones say “(optional)”. Focus shows the action border and a caret; errors keep the value and explain how to fix it.',
    props: [
      { name: 'State', values: [...IN_STATES] },
      { name: 'Type', values: [...IN_TYPES] },
    ],
    variants: inputVariants,
    properties: [...formProps(), iconSwap('calendar')],
    grid: { cols: ['State'] },
    captions: true,
  };

  // ---- _Dropdown Option (private) and Dropdown
  const OPT_STATES = ['Default', 'Hover / Pressed', 'Focus', 'Selected'] as const;
  const optionVariants: TreeSet['variants'] = OPT_STATES.map((state) => {
    const sel = state === 'Selected';
    const bg = state === 'Hover / Pressed' ? 'dropdown/bg-hover' : sel ? 'dropdown/bg-selected' : undefined;
    const tok = state === 'Hover / Pressed' ? 'dropdown/text-hover' : 'dropdown/text';
    matrixRow('forms', ['_Dropdown Option', state], { ...(bg ? { bg } : { bg: 'dropdown/bg' }), text: tok, ...(sel ? { icon: 'dropdown/icon' } : {}), ...(state === 'Focus' ? { ring: 'dropdown/focus-ring' } : {}) }, 'light');
    return {
      name: `State=${state}`,
      root: F({ dir: 'H', w: 326, pad: [8, 12, 8, 12], gap: 8, cross: 'CENTER', radius: field, ...(bg ? { fill: ref(bg) } : {}), children: [text('Option', tok, 'default', { name: 'Label', fillW: true, prop: 'Label', strong: sel }), ...(sel ? [icon('check', 'dropdown/icon')] : []), ...(state === 'Focus' ? [ring('dropdown/focus-ring', 0, ctx.fieldRadius, 'INSIDE')] : [])] }),
    };
  });
  const option: TreeSet = {
    page: ctx.pages.forms,
    name: '_Dropdown Option',
    description: 'Private building block of Dropdown: one option in the open list. Selected shows a check; Focus is the keyboard ring inside the option.',
    props: [{ name: 'State', values: [...OPT_STATES] }],
    variants: optionVariants,
    properties: [{ name: 'Label', type: 'TEXT', value: 'Option' }],
    grid: { cols: ['State'] },
    captions: true,
  };
  const DD_STATES = ['Default', 'Open', 'Hover / Selected', 'Disabled'] as const;
  const OPTIONS = ['Rheumatoid arthritis', 'Psoriatic arthritis', 'Ulcerative colitis', 'Crohn’s disease'];
  const ddVariants: TreeSet['variants'] = DD_STATES.map((state) => {
    const dis = state === 'Disabled';
    const open = state === 'Open' || state === 'Hover / Selected';
    const chosen = state === 'Hover / Selected';
    const border = dis ? 'form/disabled-border' : open ? 'form/border-active' : 'form/border';
    const valueToken = dis ? 'form/disabled-text' : chosen ? 'form/text' : 'form/placeholder';
    const fieldNode = F({ name: 'Field', dir: 'H', h: 52, fillW: true, pad: [12, 16, 12, 16], gap: 8, cross: 'CENTER', fill: ref(dis ? 'form/disabled-bg' : 'form/bg'), stroke: stroke(border), radius: field, children: [text(chosen ? 'Psoriatic arthritis' : 'Select a condition', valueToken, 'default', { name: 'Value', fillW: true }), icon(open ? 'chevron-up' : 'chevron-down', dis ? 'form/disabled-icon' : 'form/icon')] });
    const list = F({ name: 'Options', dir: 'V', fillW: true, pad: 8, gap: 0, fill: ref('dropdown/bg'), stroke: stroke('dropdown/border', 1), radius: field, children: OPTIONS.map((o, i): NodeSpec => ({ t: 'instance', name: 'Option', page: ctx.pages.forms, set: '_Dropdown Option', variant: `State=${chosen && i === 1 ? 'Selected' : chosen && i === 2 ? 'Hover / Pressed' : 'Default'}`, text: o, fillW: true })) });
    matrixRow('forms', ['Dropdown', state], { bg: dis ? 'form/disabled-bg' : 'form/bg', border, text: valueToken, icon: dis ? 'form/disabled-icon' : 'form/icon' }, 'light', dis, true);
    return { name: `State=${state}`, root: F({ dir: 'V', w: 342, gap: 8, children: [labelRow(true, dis, false, 'Condition'), fieldNode, ...(open ? [list] : [helper('Choose the closest match.', dis)])] }) };
  });
  const dropdown: TreeSet = {
    page: ctx.pages.forms,
    name: 'Dropdown',
    description: 'Choose one option from a list. Open shows the list under the field (instances of _Dropdown Option); Hover / Selected shows a chosen value, its check and the hovered option. Use radio buttons instead when there are five options or fewer and space allows.',
    props: [{ name: 'State', values: [...DD_STATES] }],
    variants: ddVariants,
    properties: formProps('Condition'),
    grid: { cols: ['State'] },
    captions: true,
  };

  // ---- Checkbox and Radio Button: Checked × State
  const CHECK_STATES = ['Default', 'Hover', 'Focus', 'Error', 'Disabled'] as const;
  const choice = (radio: boolean) => {
    const variants: TreeSet['variants'] = [];
    for (const checked of ['False', 'True'] as const)
      for (const state of CHECK_STATES) {
        const on = checked === 'True';
        const dis = state === 'Disabled';
        const err = state === 'Error';
        const border = dis ? 'form/disabled-border' : err ? 'form/border-error' : on ? 'form/border-active' : state === 'Hover' ? 'form/border-hover' : 'form/border';
        const markToken = dis ? 'form/disabled-icon' : 'form/mark';
        const r = radio ? 12 : Math.min(ctx.fieldRadius, 6);
        const mark: NodeSpec[] = on ? [radio ? { t: 'rect', name: 'Dot', w: 12, h: 12, radius: lit(6), fill: ref(markToken) } : icon('check', markToken, 20)] : [];
        const box = F({ name: radio ? 'Radio' : 'Box', dir: 'H', w: 24, h: 24, main: 'CENTER', cross: 'CENTER', fill: ref(dis ? 'form/disabled-bg' : 'form/bg'), stroke: stroke(border), radius: radio ? lit(r) : { ...field, value: r }, children: [...mark, ...(state === 'Focus' ? [ring('form/focus-ring', 2, r + 2)] : [])] });
        const labelToken = dis ? 'form/disabled-text' : 'form/label';
        const label = text(radio ? 'Email me updates' : 'I am a US healthcare professional', labelToken, 'default', { name: 'Label', fillW: true, prop: 'Label text', visibleProp: 'Label' });
        const below = err ? errorRow(radio ? 'Choose how we should contact you.' : 'Confirm to continue.') : helper(radio ? 'About once a month.' : 'Required to see this content.', dis);
        variants.push({ name: `Checked=${checked}, State=${state}`, root: F({ dir: 'V', w: 342, gap: 8, children: [F({ name: 'Container', dir: 'H', gap: 8, fillW: true, cross: 'MIN', children: [box, label] }), below] }) });
        matrixRow('forms', [radio ? 'Radio Button' : 'Checkbox', `${on ? 'Checked' : 'Unchecked'} · ${state}`], { bg: dis ? 'form/disabled-bg' : 'form/bg', border, text: labelToken, ...(on ? { icon: markToken } : {}), ...(state === 'Focus' ? { ring: 'form/focus-ring' } : {}) }, 'light', dis, true);
      }
    return variants;
  };
  const checkbox: TreeSet = {
    page: ctx.pages.forms,
    name: 'Checkbox',
    description: 'Independent yes/no choices, and consent. The whole row is the touch target (at least 24px tall). Error replaces the supporting text with the message. Focus draws a 2px ring 2px outside the box.',
    props: [
      { name: 'Checked', values: ['False', 'True'] },
      { name: 'State', values: [...CHECK_STATES] },
    ],
    variants: choice(false),
    properties: [{ name: 'Label', type: 'BOOLEAN', value: true }, { name: 'Label text', type: 'TEXT', value: 'I am a US healthcare professional' }, { name: 'Supporting text', type: 'BOOLEAN', value: true }],
    grid: { cols: ['State'] },
    captions: true,
  };
  const radio: TreeSet = {
    page: ctx.pages.forms,
    name: 'Radio Button',
    description: 'One choice from a short list (two to five options): stack them 16px apart with a group label above. Same states and tokens as Checkbox.',
    props: [
      { name: 'Checked', values: ['False', 'True'] },
      { name: 'State', values: [...CHECK_STATES] },
    ],
    variants: choice(true),
    properties: [{ name: 'Label', type: 'BOOLEAN', value: true }, { name: 'Label text', type: 'TEXT', value: 'Email me updates' }, { name: 'Supporting text', type: 'BOOLEAN', value: true }],
    grid: { cols: ['State'] },
    captions: true,
  };

  // ---- Toggle: Toggle × State
  const TOGGLE_STATES = ['Default', 'Hover', 'Focus', 'Disabled'] as const;
  const toggleVariants: TreeSet['variants'] = [];
  for (const t of ['Off', 'On'] as const)
    for (const state of TOGGLE_STATES) {
      const on = t === 'On';
      const dis = state === 'Disabled';
      const track = dis ? 'form/disabled-bg' : on ? 'form/toggle/track-on' : state === 'Hover' ? 'form/toggle/track-hover' : 'form/toggle/track-off';
      const knob = dis ? 'form/toggle/knob-disabled' : 'form/toggle/knob';
      const trackNode = F({ name: 'Track', dir: 'H', w: 44, h: 24, pad: 4, main: on ? 'MAX' : 'MIN', cross: 'CENTER', fill: ref(track), radius: lit(12), ...(dis ? { stroke: stroke('form/disabled-border', 1) } : {}), children: [{ t: 'rect', name: 'Knob', w: 16, h: 16, radius: lit(8), fill: ref(knob) }, ...(state === 'Focus' ? [ring('form/focus-ring', 2, 14)] : [])] });
      toggleVariants.push({ name: `Toggle=${t}, State=${state}`, root: F({ dir: 'H', gap: 12, cross: 'CENTER', children: [trackNode, text('Show references', dis ? 'form/disabled-text' : 'form/label', 'default', { name: 'Label', prop: 'Label text', visibleProp: 'Label' })] }) });
      // The label sits on the page, not on the track; the track is the control's boundary (3:1 against the page).
      matrixRow('forms', ['Toggle', `${t} · ${state}`], { border: track, text: dis ? 'form/disabled-text' : 'form/label', icon: knob, ...(state === 'Focus' ? { ring: 'form/focus-ring' } : {}) }, 'light', dis, true);
    }
  const toggle: TreeSet = {
    page: ctx.pages.forms,
    name: 'Toggle',
    description: 'Turns a setting on or off with immediate effect (no submit). 44 × 24 track, 16px knob. The label says what is switched, never “on/off”.',
    props: [
      { name: 'Toggle', values: ['Off', 'On'] },
      { name: 'State', values: [...TOGGLE_STATES] },
    ],
    variants: toggleVariants,
    properties: [{ name: 'Label', type: 'BOOLEAN', value: true }, { name: 'Label text', type: 'TEXT', value: 'Show references' }],
    grid: { cols: ['State'] },
    captions: true,
  };

  // ================================================================ Links
  const THEMES = ['Light', 'Dark'] as const;
  const ICON_POS = ['None', 'Leading', 'Trailing'] as const;
  const LINK_STATES = ['Default', 'Hover / Pressed', 'Focus', 'Disabled'] as const;
  const linkVariants: TreeSet['variants'] = [];
  for (const theme of THEMES)
    for (const size of ['Regular', 'Small'] as const)
      for (const state of LINK_STATES)
        for (const pos of ICON_POS) {
          const s = theme === 'Dark' ? 'dark' : 'light';
          const hover = state === 'Hover / Pressed';
          const dis = state === 'Disabled';
          const tok = `link/on-${s}/${dis ? 'text-disabled' : hover ? 'text-hover' : 'text'}`;
          const iconTok = dis ? `link/on-${s}/text-disabled` : `link/on-${s}/${hover ? 'icon-hover' : 'icon'}`;
          const sm = size === 'Small';
          const lbl = text('Link label', tok, sm ? 'small' : 'default', { name: 'Label', strong: true, prop: 'Label', ...(hover ? { underline: true } : {}) });
          const ic = icon('arrow-right', iconTok, sm ? 16 : 24, 'Icon');
          const kids: NodeSpec[] = pos === 'Leading' ? [ic, lbl] : pos === 'Trailing' ? [lbl, ic] : [lbl];
          if (state === 'Focus') kids.push(ring(`link/on-${s}/focus-ring`, 4, 4));
          linkVariants.push({ name: `Theme=${theme}, Size=${size}, State=${state}, Icon position=${pos}`, root: F({ dir: 'H', gap: sm ? 4 : 8, cross: 'CENTER', children: kids }) });
          if (size === 'Regular' && pos === 'Trailing') matrixRow('links', ['Link', theme, state], { text: tok, icon: iconTok, ...(state === 'Focus' ? { ring: `link/on-${s}/focus-ring` } : {}) }, s, dis);
        }
  const link: TreeSet = {
    page: ctx.pages.link,
    name: 'Link',
    description: 'Standalone links: “Learn more”, “See the full Prescribing Information”. Bold, the action color, an optional arrow. Hover underlines and darkens. Use Button for actions that change something; use Link to go somewhere.',
    props: [
      { name: 'Theme', values: [...THEMES] },
      { name: 'Size', values: ['Regular', 'Small'] },
      { name: 'State', values: [...LINK_STATES] },
      { name: 'Icon position', values: [...ICON_POS] },
    ],
    variants: linkVariants,
    properties: [{ name: 'Label', type: 'TEXT', value: 'Link label' }, iconSwap('arrow-right')],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop: darkBackdrop,
  };
  const TL_STATES = ['Default', 'Hover / Pressed', 'Focus'] as const;
  const textLinkVariants: TreeSet['variants'] = [];
  for (const theme of THEMES)
    for (const size of ['Large', 'Small'] as const)
      for (const state of TL_STATES)
        for (const pos of ICON_POS) {
          const s = theme === 'Dark' ? 'dark' : 'light';
          const hover = state === 'Hover / Pressed';
          const tok = `text-link/on-${s}/${hover ? 'text-hover' : 'text'}`;
          const iconTok = `text-link/on-${s}/${hover ? 'icon-hover' : 'icon'}`;
          const sm = size === 'Small';
          const lbl = text('Link label', tok, sm ? 'small' : 'default', { name: 'Label', prop: 'Label', ...(!sm || hover ? { underline: true } : {}) });
          const ic = icon('external-link', iconTok, 16, 'Icon');
          const kids: NodeSpec[] = pos === 'Leading' ? [ic, lbl] : pos === 'Trailing' ? [lbl, ic] : [lbl];
          if (state === 'Focus') kids.push(ring(`text-link/on-${s}/focus-ring`, 2, 4));
          textLinkVariants.push({ name: `Theme=${theme}, Size=${size}, State=${state}, Icon position=${pos}`, root: F({ dir: 'H', gap: 4, cross: 'CENTER', children: kids }) });
          if (size === 'Large' && pos === 'None') matrixRow('links', ['Text Link', theme, state], { text: tok, icon: iconTok, ...(state === 'Focus' ? { ring: `text-link/on-${s}/focus-ring` } : {}) }, s);
        }
  const textLink: TreeSet = {
    page: ctx.pages.link,
    name: 'Text Link',
    description: 'Links inside running text, references and legal copy. Body color with an underline, so they never rely on color alone. Small is for footnotes and the footer. External links take the external-link icon.',
    props: [
      { name: 'Theme', values: [...THEMES] },
      { name: 'Size', values: ['Large', 'Small'] },
      { name: 'State', values: [...TL_STATES] },
      { name: 'Icon position', values: [...ICON_POS] },
    ],
    variants: textLinkVariants,
    properties: [{ name: 'Label', type: 'TEXT', value: 'Link label' }, iconSwap('external-link')],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop: darkBackdrop,
  };

  // ================================================================ Card
  const cardVariants: TreeSet['variants'] = [];
  for (const device of ['Desktop', 'Mobile'] as const)
    for (const variant of ['With Image', 'With Avatar'] as const)
      for (const align of ['Left', 'Centre'] as const) {
        const w = device === 'Desktop' ? 384 : 343;
        const centre = align === 'Centre';
        const a = centre ? ({ align: 'CENTER' } as const) : {};
        const media: NodeSpec = variant === 'With Image' ? { t: 'rect', name: 'Image', w, h: device === 'Desktop' ? 200 : 180, fill: ref('card/media'), fillW: true } : F({ name: 'Avatar row', dir: 'H', fillW: true, pad: [24, 24, 0, 24], main: centre ? 'CENTER' : 'MIN', children: [{ t: 'rect', name: 'Avatar', w: 80, h: 80, radius: lit(40), fill: ref('card/media') }] });
        const body = F({
          name: 'Content',
          dir: 'V',
          fillW: true,
          pad: [variant === 'With Image' ? 24 : 16, 24, 0, 24],
          gap: 8,
          cross: centre ? 'CENTER' : 'MIN',
          children: [
            text('PATIENT SUPPORT', 'card/caption', 'small', { name: 'Caption', strong: true, fillW: true, visibleProp: 'Caption', ...a }),
            { t: 'text', name: 'Heading', text: 'Savings and support', style: 'Desktop/Heading 4', fill: ref('card/heading'), fillW: true, prop: 'Heading', ...a },
            text('Pay as little as $0 a month with the savings card, and talk to a nurse educator.', 'card/text', 'default', { name: 'Body', fillW: true, visibleProp: 'Body', ...a }),
          ],
        });
        const footer: NodeSpec[] = ctx.buttonGroup ? [F({ name: 'Actions', dir: 'H', fillW: true, pad: 24, main: centre ? 'CENTER' : 'MIN', visibleProp: 'Buttons', children: [{ t: 'instance', name: 'Button Group', page: ctx.pages.button, set: 'Button Group', variant: `Device=${device}, Type=Primary + Secondary, Theme=Light`, ...(device === 'Mobile' ? { fillW: true } : {}) }] })] : [F({ name: 'Actions', dir: 'H', fillW: true, pad: 24, visibleProp: 'Buttons', children: [{ t: 'instance', name: 'Link', page: ctx.pages.link, set: 'Link', variant: 'Theme=Light, Size=Regular, State=Default, Icon position=Trailing' }] })];
        cardVariants.push({ name: `Device=${device}, Variant=${variant}, Align=${align}`, root: F({ dir: 'V', w, gap: 0, fill: ref('card/bg'), stroke: stroke('card/border', 1), radius: card, children: [media, body, ...footer] }) });
      }
  matrixRow('card', ['Card', 'Caption'], { bg: 'card/bg', border: 'card/border', text: 'card/caption' }, 'light');
  matrixRow('card', ['Card', 'Heading'], { bg: 'card/bg', text: 'card/heading' }, 'light');
  matrixRow('card', ['Card', 'Body'], { bg: 'card/bg', text: 'card/text' }, 'light');
  const cardSet: TreeSet = {
    page: ctx.pages.card,
    name: 'Card',
    description: 'A teaser that leads to more: an image or an avatar, a caption, a heading, a short body and up to two actions (Button Group). Cards in a row share the same variant and alignment. Turn off Caption, Body or Buttons rather than leaving them empty.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'Variant', values: ['With Image', 'With Avatar'] },
      { name: 'Align', values: ['Left', 'Centre'] },
    ],
    variants: cardVariants,
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Savings and support' }, { name: 'Caption', type: 'BOOLEAN', value: true }, { name: 'Body', type: 'BOOLEAN', value: true }, { name: 'Buttons', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Variant', 'Align'] },
    captions: true,
  };

  // ================================================================ Accordion
  const ACC_STATES = ['Default', 'Hover / Focus', 'Expanded'] as const;
  const itemVariants: TreeSet['variants'] = [];
  for (const device of ['Desktop', 'Mobile'] as const)
    for (const state of ACC_STATES) {
      const w = device === 'Desktop' ? 1040 : 342;
      const open = state === 'Expanded';
      const hover = state === 'Hover / Focus';
      const header = F({ name: 'Header', dir: 'H', fillW: true, pad: [12, 16, 12, 16], gap: 12, cross: 'CENTER', fill: ref(hover ? 'accordion/bg-hover' : 'accordion/bg'), radius: open ? undefined : field, children: [{ t: 'text', name: 'Title', text: 'How do I take my first dose?', style: 'Desktop/Heading 4', fill: ref('accordion/heading'), fillW: true, prop: 'Title' }, icon(open ? 'chevron-up' : 'chevron-down', 'accordion/icon'), ...(hover ? [ring('accordion/focus-ring', 2, ctx.fieldRadius + 2)] : [])] });
      const panel = F({ name: 'Panel', dir: 'V', fillW: true, pad: 16, fill: ref('accordion/body-bg'), children: [text('Take your first dose at your doctor’s office. Your nurse will show you how to give the injection at home after that.', 'accordion/text', 'default', { name: 'Body', fillW: true, prop: 'Body' })] });
      itemVariants.push({ name: `Device=${device}, State=${state}`, root: F({ dir: 'V', w, gap: 0, radius: field, ...(open ? { stroke: stroke('accordion/border-active') } : {}), children: open ? [header, panel] : [header] }) });
      if (device === 'Desktop') matrixRow('accordion', ['_Accordion Item', state], { bg: hover ? 'accordion/bg-hover' : 'accordion/bg', ...(open ? { border: 'accordion/border-active' } : {}), text: 'accordion/heading', icon: 'accordion/icon', ...(hover ? { ring: 'accordion/focus-ring' } : {}) }, 'light');
    }
  matrixRow('accordion', ['_Accordion Item', 'Expanded · panel'], { bg: 'accordion/body-bg', text: 'accordion/text' }, 'light');
  const item: TreeSet = {
    page: ctx.pages.accordion,
    name: '_Accordion Item',
    description: 'Private building block of Accordion: one question and its answer. Expanded draws the action border around the header and panel. The whole header is the button; the chevron is decorative.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'State', values: [...ACC_STATES] },
    ],
    variants: itemVariants,
    properties: [{ name: 'Title', type: 'TEXT', value: 'How do I take my first dose?' }, { name: 'Body', type: 'TEXT', value: 'Take your first dose at your doctor’s office. Your nurse will show you how to give the injection at home after that.' }],
    grid: { cols: ['State'] },
    captions: true,
  };
  const QUESTIONS = ['How do I take my first dose?', 'What if I miss a dose?', 'Can I travel with my medicine?', 'Who do I call with questions?'];
  const accVariants: TreeSet['variants'] = (['Desktop', 'Mobile'] as const).map((device) => ({
    name: `Device=${device}`,
    root: F({
      dir: 'V',
      w: device === 'Desktop' ? 1136 : 390,
      pad: device === 'Desktop' ? 48 : [32, 24, 32, 24],
      gap: device === 'Desktop' ? 24 : 16,
      fill: ref('accordion/container-bg'),
      children: [
        F({ name: 'Headline', dir: device === 'Desktop' ? 'H' : 'V', fillW: true, gap: 16, cross: device === 'Desktop' ? 'CENTER' : 'MIN', main: 'SPACE_BETWEEN', children: [{ t: 'text', name: 'Heading', text: 'Frequently asked questions', style: 'Desktop/Heading 3', fill: ref('accordion/heading'), prop: 'Heading' }, { t: 'instance', name: 'Expand all', page: ctx.pages.link, set: 'Link', variant: 'Theme=Light, Size=Regular, State=Default, Icon position=Trailing', text: 'Expand all', visibleProp: 'Expand all' }] }),
        F({ name: 'Items', dir: 'V', fillW: true, gap: 8, children: QUESTIONS.map((q, i): NodeSpec => ({ t: 'instance', name: `Item ${i + 1}`, page: ctx.pages.accordion, set: '_Accordion Item', variant: `Device=${device}, State=${i === 0 ? 'Expanded' : 'Default'}`, text: q, fillW: true, ...(i === 3 ? { visibleProp: 'Item 4' } : {}) })) }),
      ],
    }),
  }));
  const accordion: TreeSet = {
    page: ctx.pages.accordion,
    name: 'Accordion',
    description: 'Questions and answers, or long content in sections. Heading and an “Expand all” link, then the items 8px apart. Open the first item by default when the answers matter (dosing, safety). Not for the ISI: safety information is never hidden.',
    props: [{ name: 'Device', values: ['Desktop', 'Mobile'] }],
    variants: accVariants,
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Frequently asked questions' }, { name: 'Expand all', type: 'BOOLEAN', value: true }, { name: 'Item 4', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Device'] },
    captions: true,
  };

  // ================================================================ Tabs
  const TAB_STATES = ['Default', 'Hover', 'Active', 'Focus', 'Focus Active'] as const;
  const tabVariants: TreeSet['variants'] = [];
  for (const theme of THEMES)
    for (const state of TAB_STATES) {
      const s = theme === 'Dark' ? 'dark' : 'light';
      const active = state === 'Active' || state === 'Focus Active';
      const focus = state.startsWith('Focus');
      const tok = `tabs/on-${s}/${active ? 'text-active' : state === 'Hover' ? 'text-hover' : 'text'}`;
      const line = `tabs/on-${s}/${active ? 'indicator' : 'divider'}`;
      tabVariants.push({ name: `Theme=${theme}, State=${state}`, root: F({ dir: 'H', pad: [12, 24, 12, 24], gap: 8, cross: 'CENTER', ...(active ? { fill: ref(`tabs/on-${s}/bg-active`) } : {}), stroke: stroke(line, active ? 3 : 2, 'bottom'), children: [text('Tab label', tok, 'default', { name: 'Label', strong: active, prop: 'Label' }), ...(focus ? [ring(`tabs/on-${s}/focus-ring`, 0, 0, 'INSIDE')] : [])] }) });
      matrixRow('tabs', ['_Tab', theme, state], { ...(active ? { bg: `tabs/on-${s}/bg-active` } : {}), border: line, text: tok, ...(focus ? { ring: `tabs/on-${s}/focus-ring` } : {}) }, s);
    }
  const tab: TreeSet = {
    page: ctx.pages.tabs,
    name: '_Tab',
    description: 'Private building block of Tabs (Desktop): one tab. Active has the selected background, bold label and a 3px indicator; the others sit on a 2px divider. Focus draws the ring inside the tab so neighbours never overlap it.',
    props: [
      { name: 'Theme', values: [...THEMES] },
      { name: 'State', values: [...TAB_STATES] },
    ],
    variants: tabVariants,
    properties: [{ name: 'Label', type: 'TEXT', value: 'Tab label' }],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop: darkBackdrop,
  };
  const mobileTabVariants: TreeSet['variants'] = [];
  for (const theme of THEMES)
    for (const state of ['Default', 'Active'] as const) {
      const s = theme === 'Dark' ? 'dark' : 'light';
      const active = state === 'Active';
      mobileTabVariants.push({ name: `Theme=${theme}, State=${state}`, root: F({ dir: 'V', w: 342, pad: [12, 24, 12, 24], ...(active ? { fill: ref(`tabs/on-${s}/bg-active`) } : {}), stroke: stroke(`tabs/on-${s}/${active ? 'indicator' : 'divider'}`, active ? 3 : 2, 'left'), children: [text('Tab label', `tabs/on-${s}/${active ? 'text-active' : 'text'}`, 'default', { name: 'Label', strong: active, prop: 'Label' })] }) });
    }
  const tabMobile: TreeSet = {
    page: ctx.pages.tabs,
    name: '_Tab Mobile',
    description: 'Private building block of Tabs (Mobile): tabs stack as a list with the indicator on the left.',
    props: [
      { name: 'Theme', values: [...THEMES] },
      { name: 'State', values: ['Default', 'Active'] },
    ],
    variants: mobileTabVariants,
    properties: [{ name: 'Label', type: 'TEXT', value: 'Tab label' }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop,
  };
  const TABS = ['Overview', 'Efficacy', 'Safety', 'Dosing', 'Resources'];
  const tabsVariants: TreeSet['variants'] = [];
  for (const device of ['Desktop', 'Mobile'] as const)
    for (const theme of THEMES)
      tabsVariants.push({
        name: `Device=${device}, Theme=${theme}`,
        root:
          device === 'Desktop'
            ? F({ dir: 'H', gap: 0, children: TABS.map((t, i): NodeSpec => ({ t: 'instance', name: `Tab ${i + 1}`, page: ctx.pages.tabs, set: '_Tab', variant: `Theme=${theme}, State=${i === 0 ? 'Active' : 'Default'}`, text: t, ...(i >= 3 ? { visibleProp: `Tab ${i + 1}` } : {}) })) })
            : F({ dir: 'V', w: 342, gap: 0, children: TABS.map((t, i): NodeSpec => ({ t: 'instance', name: `Tab ${i + 1}`, page: ctx.pages.tabs, set: '_Tab Mobile', variant: `Theme=${theme}, State=${i === 0 ? 'Active' : 'Default'}`, text: t, fillW: true, ...(i >= 3 ? { visibleProp: `Tab ${i + 1}` } : {}) })) }),
      });
  const tabs: TreeSet = {
    page: ctx.pages.tabs,
    name: 'Tabs',
    description: 'Switch between views of the same content (Efficacy, Safety, Dosing). Three to five tabs; labels of one or two words. Desktop sits in a row on a divider; Mobile stacks. Turn tabs 4 and 5 off with their properties.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'Theme', values: [...THEMES] },
    ],
    variants: tabsVariants,
    properties: [
      { name: 'Tab 4', type: 'BOOLEAN', value: true },
      { name: 'Tab 5', type: 'BOOLEAN', value: true },
    ],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop,
  };

  // ================================================================ workbooks
  const fieldRadii = ctx.brandModes.map((m) => `${m} ${ctx.fieldRadii[m] ?? ctx.fieldRadius}px`).join(' · ');
  const wb = (key: string, title: string, pageName: string, sets: TreeSet[], prefixes: string[], layout: Cell[][], audit: [string, string][]): FamilyPage => {
    const vars = variables.filter((v) => (v.collection === COMPONENT_COLLECTION && prefixes.some((p) => v.name.startsWith(`${p}/`))) || (v.collection === TYPOGRAPHY_COLLECTION && key !== 'card'));
    const c = checks[key] ?? { pass: 0, checked: 0, borderPass: 0, borderChecked: 0 };
    const contrastNote = `${c.pass} of ${c.checked} text/background pairs meet WCAG AA (4.5:1)${c.borderChecked ? `; ${c.borderPass} of ${c.borderChecked} control borders meet 3:1 against the page (WCAG 1.4.11)` : ''}. ${c.pass === c.checked && c.borderPass === c.borderChecked ? 'All pass.' : 'Fix the failing pairs in the brand theme before approval.'}`;
    return {
      page: pageName,
      sets,
      workbook: familyWorkbook({
        page: pageName,
        title,
        sets,
        variables: vars,
        matrix: rows[key] ?? [],
        layout,
        audit: [...audit, ['Contrast', contrastNote], ['Mode resolution', `Component and System have one mode; they alias Color, which has one mode per brand (${ctx.brandModes.join(', ')}). Set the brand on a frame and the component follows.`]],
        hexOf: (v) => {
          const val = Object.values(v.valuesByMode)[0];
          if (v.type !== 'COLOR' || !val || !('alias' in val)) return null;
          return ctx.hex(val.alias.collection as Coll, val.alias.name);
        },
      }),
    };
  };
  const pages: FamilyPage[] = [
    wb(
      'forms',
      'Form controls',
      ctx.pages.forms,
      [option, textInput, dropdown, checkbox, radio, toggle],
      ['form', 'dropdown'],
      [
        ['Text Input', 'Width / layout', '342 px (fills its column in use); vertical, 8 px gap', 'Mixed', 'Label, field, supporting text or error'],
        ['Text Input', 'Field height', '52 px · Text Area 108 px', 'Derived', '24 px line + 12 px padding + 2 px border, top and bottom'],
        ['Text Input', 'Field padding / gap', '12 px vertical / 16 px horizontal / 8 px', 'Variables', 'Trailing icon 24 px'],
        ['All fields', 'Corner radius', mono('Shape / radius/field'), 'Variable (per brand)', fieldRadii],
        ['All fields', 'Border', '2 px inside', 'Variables', 'Default, hover, active, error and disabled paints are bound'],
        ['Labels', 'Type', mono('Typography / body/default · font-weight/cta'), 'Variables', '16 / 24 bold; required “*” in form/required'],
        ['Values, options', 'Type', mono('Typography / body/default · font-weight/regular'), 'Variables', '16 / 24 regular'],
        ['Supporting, error', 'Type', mono('Typography / body/small'), 'Variables', '14 / 22; error row has a 16 px info icon'],
        ['Checkbox / Radio', 'Control', '24 × 24, 2 px border; mark 20 px / dot 12 px', 'Mixed', 'Focus ring 2 px, 2 px outside'],
        ['Toggle', 'Track / knob', '44 × 24 track, 4 px padding, 16 px knob', 'Mixed', 'On moves the knob to the end'],
        ['Dropdown', 'Options list', '8 px padding, options 40 px tall (8 / 12 padding)', 'Mixed', 'Built from _Dropdown Option instances'],
      ],
      [
        ['Labels', 'Every field has a visible label. Placeholder text is an example, never the label.'],
        ['Errors', 'Shown on submit or when leaving the field, never while typing. The message says how to fix it; the value stays.'],
        ['Disabled', 'Exempt from contrast rules but kept legible. Prefer read-only text over disabled fields.'],
        ['Building blocks', '_Dropdown Option is private: Figma keeps it out of the published library, but its tokens are listed here.'],
      ],
    ),
    wb(
      'links',
      'Links',
      ctx.pages.link,
      [link, textLink],
      ['link', 'text-link'],
      [
        ['Link', 'Layout', 'Horizontal, hug; gap 8 px (Small 4 px)', 'Variables', 'Optional leading or trailing icon'],
        ['Link', 'Regular / Small label', mono('Typography / body/default · body/small · font-weight/cta'), 'Variables', '16 / 24 and 14 / 22, bold'],
        ['Link', 'Icon', '24 px (Small 16 px)', 'Instance', 'Icon property swaps it; color stays bound'],
        ['Text Link', 'Label', mono('Typography / body/* · font-weight/regular'), 'Variables', 'Large is underlined; Small underlines on hover'],
        ['Both', 'Focus ring', '2 px, 4 px outside (Text Link 2 px)', 'Mixed', 'Radius 4 px'],
      ],
      [
        ['Link or button', 'Links go somewhere; buttons do something. Never style a link as a button to make it louder.'],
        ['Underline', 'Text links inside copy are underlined so they never rely on color alone (WCAG 1.4.1).'],
        ['External sites', 'Use the external-link icon and the exit dialog when leaving the brand’s sites.'],
      ],
    ),
    wb(
      'card',
      'Card',
      ctx.pages.card,
      [cardSet],
      ['card'],
      [
        ['Card', 'Width', 'Desktop 384 px · Mobile 343 px', 'Literal', 'Fills its grid column in use'],
        ['Card', 'Corner radius / border', mono('Shape / radius/card · 1 px card/border'), 'Variable / literal', 'Image is clipped by the card'],
        ['Card', 'Media', 'Image 200 px (Mobile 180 px) · Avatar 80 px', 'Literal', 'Image placeholder bound to card/media'],
        ['Card', 'Content padding / gap', '24 px sides, 8 px gap', 'Variables', 'Caption, heading (Heading 4), body'],
        ['Card', 'Actions', 'Button Group instance, 24 px padding', 'Instance', 'Mobile stacks full width'],
      ],
      [
        ['One action', 'If the whole card is a link, keep only one action inside it.'],
        ['Equal height', 'Cards in a row align to the tallest; turn parts off rather than leaving them empty.'],
      ],
    ),
    wb(
      'accordion',
      'Accordion',
      ctx.pages.accordion,
      [item, accordion],
      ['accordion'],
      [
        ['_Accordion Item', 'Header', '12 / 16 padding, 12 px gap, Heading 4 title, 24 px chevron', 'Variables', 'Hover / Focus also draws the ring 2 px outside'],
        ['_Accordion Item', 'Expanded', '2 px accordion/border-active around header and panel', 'Variables', 'Panel 16 px padding'],
        ['Accordion', 'Container', 'Desktop 1136 px, 48 px padding · Mobile 390 px, 32 / 24 padding', 'Mixed', 'Items 8 px apart'],
        ['All', 'Corner radius', mono('Shape / radius/field'), 'Variable (per brand)', fieldRadii],
      ],
      [
        ['Safety information', 'Never put the ISI or boxed warning inside an accordion: it must stay visible.'],
        ['Keyboard', 'Enter and Space toggle an item; the header is a button with aria-expanded.'],
      ],
    ),
    wb(
      'tabs',
      'Tabs',
      ctx.pages.tabs,
      [tab, tabMobile, tabs],
      ['tabs'],
      [
        ['_Tab', 'Padding / gap', '12 px vertical / 24 px horizontal / 8 px', 'Variables', 'space/3, space/5, space/inline/sm; hug width'],
        ['_Tab', 'Line', 'Divider 2 px · indicator 3 px, bottom', 'Variables', 'Paints bound to divider / indicator'],
        ['_Tab', 'Label', mono('Typography / body/default'), 'Variables', 'Regular; Active is bold (font-weight/cta)'],
        ['_Tab Mobile', 'Layout', '342 px wide, 12 / 24 padding, line on the left', 'Mixed', 'Stacked list'],
        ['Tabs', 'Count', '3 to 5 tabs', 'Properties', 'Tab 4 and Tab 5 turn off'],
      ],
      [
        ['Tabs or links', 'Tabs switch views on the same page; to go to another page, use navigation.'],
        ['Keyboard', 'Arrow keys move between tabs; Tab moves into the panel.'],
      ],
    ),
  ];
  return { variables, pages };
}

// ---------------------------------------------------------------- a family workbook (same layout as the Button workbook)
export function familyWorkbook(o: { page: string; title: string; sets: TreeSet[]; variables: RecipeVariable[]; matrix: Cell[][]; layout: Cell[][]; audit: [string, string][]; hexOf: (v: RecipeVariable) => string | null }): Workbook {
  const uses = new Map<string, number>();
  for (const set of o.sets)
    for (const v of set.variants) {
      const seen = new Set<string>();
      const walk = (n: NodeSpec) => {
        const refs = n.t === 'frame' ? [n.fill?.name, n.stroke?.name] : n.t === 'text' ? [n.fill.name, ...Object.values(n.bind ?? {}).map((x) => x?.name)] : n.t === 'rect' ? [n.stroke?.name, n.fill?.name] : n.t === 'path' ? [n.stroke.name] : [n.vectorStroke?.name];
        for (const r of refs) if (r) seen.add(r);
        if (n.t === 'frame') for (const c of n.children ?? []) walk(c);
      };
      walk(v.root);
      for (const r of seen) uses.set(r, (uses.get(r) ?? 0) + 1);
    }
  const mono = (text: string): Cell => ({ text, mono: true });
  const coverage: Cell[][] = o.sets.map((s, i) => [String(i + 1), s.name, String(s.variants.length), s.props.map((p) => `${p.name}: ${p.values.join(' / ')}`).join(' · '), (s.properties ?? []).map((p) => (p.type === 'INSTANCE_SWAP' ? `${p.name} swap · ${p.preferred?.length ?? 0} icons` : p.type === 'SLOT' ? `${p.name} slot · ${p.preferred?.join(', ') ?? 'any'}` : p.type === 'BOOLEAN' ? `${p.name} · boolean` : `${p.name} · text`)).join(' · ') || '—']);
  const registry: Cell[][] = o.variables.map((v, i) => {
    const val = Object.values(v.valuesByMode)[0];
    const target = val && 'alias' in val ? `${val.alias.collection} / ${val.alias.name}` : val && 'number' in val ? String(val.number) : val && 'string' in val ? val.string : '—';
    const hex = o.hexOf(v);
    const n = uses.get(v.name) ?? 0;
    return [String(i + 1), mono(v.name), v.collection, mono(target), hex ? { text: hex, swatch: hex, mono: true, bind: { collection: v.collection, name: v.name } } : mono('—'), n ? `Bound · ${n} variant${n === 1 ? '' : 's'}` : v.collection === TYPOGRAPHY_COLLECTION ? 'Typography' : 'Documented'];
  });
  const total = o.sets.reduce((n, s) => n + s.variants.length, 0);
  const audit: Cell[][] = [['01', 'Source of truth', `${total} variants across ${o.sets.map((s) => s.name).join(', ')}, generated by DS Studio from the approved foundations. Edits made in Figma come back to DS Studio for review.`], ...o.audit.map(([t, x], i): Cell[] => [String(i + 2).padStart(2, '0'), t, x])];
  return {
    page: o.page,
    name: `${o.title} token architecture · Workbook`,
    kicker: 'DESIGN SYSTEM / COMPONENT WORKBOOK',
    title: `${o.title} token architecture`,
    intro: 'Variant coverage, state bindings, geometry, typography and the full variable alias chain.',
    sheets: [
      { col: 0, title: 'Variant coverage', intro: `${o.sets.length} component set${o.sets.length === 1 ? '' : 's'} on this page. Sets starting with “_” are private building blocks.`, columns: ['#', 'Component set', 'Variants', 'Variant axes and options', 'Additional property'], widths: [40, 170, 80, 520, 300], rows: coverage },
      { col: 0, title: 'State matrix', intro: 'The component token each part uses per state. “—” means no paint or layer. Text contrast is the text on its background (or the surface under it); border contrast is the control’s boundary against the page.', columns: ['#', 'Set', 'State', 'Background', 'Border / line', 'Text', 'Icon / mark', 'Focus ring', 'Text contrast', 'Border contrast'], widths: [40, 140, 150, 170, 190, 180, 170, 160, 140, 140], rows: normalize(o.matrix) },
      { col: 0, title: 'Layout & typography', intro: 'Geometry separately from color. Variables: bound to the spacing, border-width and icon-size tokens. Mixed: spacing and borders bound, widths and heights set on the component. Literal: set on the component, not bound to a variable.', columns: ['Component', 'Property', 'Value', 'Source', 'Implementation note'], widths: [170, 170, 330, 150, 320], rows: o.layout },
      { col: 0, title: 'Audit notes', intro: 'Scope and exceptions to keep in view when implementing these components.', columns: ['#', 'Topic', 'What to know'], widths: [40, 170, 930], rows: audit },
      { col: 1, title: 'Variable & alias registry', intro: `${o.variables.length} variables. Swatches are bound to the documented variable, so they show the brand mode of the frame they sit in.`, columns: ['#', 'Variable path', 'Collection', 'Immediate alias target', 'Resolved value', 'Usage'], widths: [40, 330, 110, 290, 120, 150], rows: registry },
    ],
  };
}

/** Matrix rows carry 1 to 3 label cells before the tokens; fold the labels into the Set and State columns. */
function normalize(rows: Cell[][]): Cell[][] {
  return rows.map((r) => {
    const labels = r.slice(1, r.length - 7).map((c) => (typeof c === 'string' ? c : c.text));
    return [r[0] as Cell, labels[0] ?? '', labels.slice(1).join(' · '), ...r.slice(r.length - 7)];
  });
}

/** This file's Component variables: each name and the Color or System variable it aliases. The code export writes the same (componentColors.ts). */
export const FAMILY_COMPONENT_COLORS: readonly (readonly [string, readonly [string, string]])[] = TOKENS;
