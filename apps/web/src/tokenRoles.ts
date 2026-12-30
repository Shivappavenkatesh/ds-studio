/**
 * The color roles and shape roles of a system, defined once. The Figma library (figma.ts: the Color and Shape
 * collections) and the code tokens (tokensExport.ts: role.color.* and role.radius.*) are both built from this list,
 * so a role has the same name, the same value in every brand and the same CSS name in Figma and in code.
 *
 * Values point at primitives by their Figma name: core ramps (`neutral/900`), `base/white`, or a brand's own short
 * ramp (`brand/<id>/<step>`). The first brand uses the core ramps, which are built from its color.
 */

import { RAMP_STEPS, type ColorPlan, type Theme } from './mvp.ts';

export type RoleValue = { prim: string } | { hex: string };
export interface ColorRole {
  /** Figma variable name in the Color collection, e.g. `text/primary`. */
  name: string;
  /** What it is for: the docs' "Use" column and the code token's $description. */
  use: string;
  /** Value per brand, keyed by brand name (the Figma mode). */
  values: Record<string, RoleValue>;
  scopes: string[];
  /** Extra guidance for the Figma variable's description. */
  description?: string;
}

/** The steps of each brand's own ramp that roles use (the first brand uses the core ramps instead). */
export const BRAND_STEPS = [50, 100, 600, 700, 800, 900] as const;
/** Network colors the footer's social icons use: the same in every brand. */
export const SOCIAL_COLORS: [string, string][] = [
  ['social/facebook', '#1877F2'],
  ['social/x', '#000000'],
  ['social/youtube', '#FF0000'],
  ['social/instagram', '#E4405F'],
];
/** Fields follow the brand's control radius, but never rounder than 8 (a pill-shaped text area reads badly). */
export const fieldRadius = (control: number) => Math.min(control, 8);

export function colorRoles(ts: Theme[]): ColorRole[] {
  const corp = ts[0]?.brand.id;
  const brandAlias = (step: number, core: string): Record<string, RoleValue> => Object.fromEntries(ts.map((t) => [t.brand.name, { prim: t.brand.id === corp ? core : `brand/${t.brand.id}/${step}` }]));
  const same = (prim: string): Record<string, RoleValue> => Object.fromEntries(ts.map((t) => [t.brand.name, { prim }]));
  const FILL = ['FRAME_FILL', 'SHAPE_FILL'];
  const ALL = ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR', 'TEXT_FILL'];
  const r = (name: string, values: Record<string, RoleValue>, scopes: string[], use: string, description?: string): ColorRole => ({ name, values, scopes, use, ...(description ? { description } : {}) });
  return [
    r('action/primary', brandAlias(600, 'primary/600'), ALL, 'Primary buttons, selected tabs and toggles'),
    r('action/primary-hover', brandAlias(700, 'primary/700'), ALL, 'Primary buttons on hover'),
    r('action/primary-pressed', brandAlias(800, 'primary/800'), ALL, 'Primary buttons when pressed'),
    r('action/on-primary', same('base/white'), ['TEXT_FILL'], 'Label and icon on a primary button'),
    r('action/secondary', same('secondary/600'), FILL, 'Secondary emphasis fills'),
    r('action/danger', same('danger/600'), FILL, 'Destructive actions'),
    r('action/danger-hover', same('danger/700'), FILL, 'Destructive actions on hover'),
    r('action/danger-pressed', same('danger/800'), FILL, 'Destructive actions when pressed'),
    r('text/primary', same('neutral/900'), ['TEXT_FILL'], 'Body copy, headings, form values'),
    r('text/muted', same('neutral/600'), ['TEXT_FILL'], 'Supporting text, captions, metadata'),
    r('text/inverse', same('base/white'), ['TEXT_FILL'], 'Text on dark surfaces'),
    r('text/disabled', same('neutral/400'), ['TEXT_FILL'], 'Disabled labels (exempt from contrast)'),
    r('surface/page', same('base/white'), FILL, 'Page background, cards, fields'),
    r('surface/subtle', same('neutral/50'), FILL, 'Alternate sections, table stripes'),
    r('surface/inverse', same('neutral/900'), FILL, 'Dark neutral sections, tooltips'),
    r('fill/accent', brandAlias(50, 'primary/50'), FILL, 'Tinted panels: support, callouts'),
    r('control/disabled', same('neutral/100'), FILL, 'Disabled control fills'),
    r('border/default', same('neutral/200'), ['STROKE_COLOR'], 'Dividers, card outlines'),
    r('border/safety', same('neutral/900'), ['STROKE_COLOR', ...FILL], 'ISI and boxed warnings: locked', 'ISI and boxed warnings. Locked: the same in every brand.'),
    r('status/warning', same('warning/600'), [...FILL, 'TEXT_FILL'], 'Warning emphasis'),
    r('status/success', same('success/600'), [...FILL, 'TEXT_FILL'], 'Success emphasis'),
    // Interactive and on-dark roles the component tokens alias (modelled on BDS's brand semantic layer).
    r('text/link', brandAlias(600, 'primary/600'), ['TEXT_FILL'], 'Inline links and text buttons'),
    r('text/link-hover', brandAlias(700, 'primary/700'), ['TEXT_FILL'], 'Links on hover'),
    r('border/action', brandAlias(600, 'primary/600'), ['STROKE_COLOR'], 'Secondary button outline'),
    r('border/focus', brandAlias(600, 'primary/600'), ['STROKE_COLOR'], 'Keyboard focus ring', 'Keyboard focus rings.'),
    r('surface/neutral-hover', same('neutral/100'), FILL, 'Hover on neutral rows and menus'),
    r('surface/brand-dark', brandAlias(900, 'primary/900'), FILL, 'Heroes, banners, footers', 'Dark brand surfaces: heroes, banners, footers. On-dark tokens sit on it.'),
    r('action/primary-on-dark', same('base/white'), FILL, 'Primary button on a dark surface'),
    r('action/primary-hover-on-dark', brandAlias(100, 'primary/100'), FILL, 'Primary button on dark, hover'),
    r('text/on-action-on-dark', brandAlias(600, 'primary/600'), ['TEXT_FILL'], 'Label on the on-dark primary button'),
    r('text/on-action-hover-on-dark', brandAlias(900, 'primary/900'), ['TEXT_FILL'], 'Label on the on-dark button, hover'),
    r('text/link-on-dark', same('base/white'), ['TEXT_FILL'], 'Links on dark surfaces'),
    r('border/action-on-dark', same('base/white'), ['STROKE_COLOR'], 'Secondary button outline on dark'),
    r('border/focus-on-dark', same('base/white'), ['STROKE_COLOR'], 'Focus ring on dark surfaces'),
    r('surface/hover-on-dark', brandAlias(800, 'primary/800'), FILL, 'Hover on dark rows and menus'),
    // Controls, icons and on-dark lines the form, link, accordion and tabs tokens alias.
    r('border/control', same('neutral/500'), ['STROKE_COLOR'], 'Field, checkbox and radio borders', 'Field, checkbox and radio borders: 3:1 against the page (WCAG 1.4.11).'),
    r('surface/control', same('neutral/500'), FILL, 'Toggle track when off', 'Toggle track when off.'),
    r('surface/control-hover', same('neutral/600'), FILL, 'Toggle track on hover'),
    r('icon/default', same('neutral/700'), ['STROKE_COLOR', 'SHAPE_FILL'], 'Icons beside text'),
    r('icon/default-on-dark', same('base/white'), ['STROKE_COLOR', 'SHAPE_FILL'], 'Icons on dark surfaces'),
    r('icon/action', brandAlias(600, 'primary/600'), ['STROKE_COLOR', 'SHAPE_FILL'], 'Interactive icons, chevrons'),
    r('icon/action-hover', brandAlias(700, 'primary/700'), ['STROKE_COLOR', 'SHAPE_FILL'], 'Interactive icons on hover'),
    r('icon/action-on-dark', same('base/white'), ['STROKE_COLOR', 'SHAPE_FILL'], 'Interactive icons on dark'),
    r('icon/action-hover-on-dark', brandAlias(100, 'primary/100'), ['STROKE_COLOR', 'SHAPE_FILL'], 'Interactive icons on dark, hover'),
    r('text/link-hover-on-dark', brandAlias(100, 'primary/100'), ['TEXT_FILL'], 'Links on dark, hover'),
    r('border/subtle-on-dark', brandAlias(700, 'primary/700'), ['STROKE_COLOR'], 'Dividers on dark surfaces'),
    // The networks' own colors for the footer's social icons: the same in every brand.
    ...SOCIAL_COLORS.map(([name, hex]) => r(name, Object.fromEntries(ts.map((t) => [t.brand.name, { hex }])), FILL, 'Network brand color, the same in every brand', 'Network brand color, the same in every brand.')),
  ];
}

const luminance = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number);
};
/** WCAG contrast, rounded to one decimal as the Figma workbooks show it (figmaRecipes.ts contrast). */
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return Math.round(((x + 0.05) / (y + 0.05)) * 10) / 10;
};

export type Tone = 'info' | 'danger' | 'warning' | 'success';
/** The core ramp each status tone uses. */
export const TONE_RAMP: Record<Tone, string> = { info: 'primary', danger: 'danger', warning: 'warning', success: 'success' };
/** Status text takes the first step from 700 that reads at AA (4.5:1) on its tint: green and amber ramps often need 800. */
export type StatusSteps = Partial<Record<`${Tone}/${'text' | 'icon'}`, string>>;

/**
 * The ramp step each tone's text and icon use: text is the first step from 700 that reads at AA (4.5:1) on the tone's
 * 50 background; the bar and icon the first step from 600 that reaches 3:1 there (WCAG 1.4.11).
 */
export function statusSteps(cp: ColorPlan): StatusSteps {
  const out: StatusSteps = {};
  for (const s of Object.keys(TONE_RAMP) as Tone[]) {
    const id = TONE_RAMP[s];
    const steps = cp.ramps.find((r) => r.id === id)?.steps ?? [];
    const first = (from: number[], need: number) => from.find((n) => contrast(steps[RAMP_STEPS.indexOf(n)] ?? '#000000', steps[0] ?? '#FFFFFF') >= need) ?? 900;
    out[`${s}/text`] = `${id}/${first([700, 800, 900], 4.5)}`;
    out[`${s}/icon`] = `${id}/${first([600, 700, 800, 900], 3)}`;
  }
  return out;
}

/**
 * Typography the components use, the same in every brand (Figma: the Typography collection, beside font/body; code:
 * role.font.weight.*, role.button.*, role.body.*). Name, value, Figma scope, purpose.
 */
export const TYPE_ROLES: [string, number, string, string][] = [
  ['font-weight/regular', 400, 'FONT_WEIGHT', 'Body text'],
  ['font-weight/cta', 700, 'FONT_WEIGHT', 'Calls to action: buttons and links'],
  ['button/default/size', 16, 'FONT_SIZE', 'Button label: size'],
  ['button/default/line-height', 24, 'LINE_HEIGHT', 'Button label: line height'],
  ['button/large/size', 18, 'FONT_SIZE', 'Large button label: size'],
  ['button/large/line-height', 24, 'LINE_HEIGHT', 'Large button label: line height'],
  ['body/default/size', 16, 'FONT_SIZE', 'Component body text: size'],
  ['body/default/line-height', 24, 'LINE_HEIGHT', 'Component body text: line height'],
  ['body/small/size', 14, 'FONT_SIZE', 'Component small text: size'],
  ['body/small/line-height', 22, 'LINE_HEIGHT', 'Component small text: line height'],
];
