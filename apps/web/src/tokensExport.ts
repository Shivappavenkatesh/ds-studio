/**
 * The token file DS Studio hands over, in the Design Tokens Community Group format (stable version 2025.10),
 * so any tool can read it. Three levels: `base` (raw values), `role` (what a value is for) and `component`.
 * Components point at roles, never at base values. Modes (brand and layout) never appear in a token's name:
 * a token holds its default value, and its value in every mode sits in `$extensions["com.ds-studio"].modes`.
 * Every token records its purpose ($description), CSS name and origin. `tokenChecks` fails the build on an
 * unset mode value, a duplicated name, values left for a removed brand, or a component using a base value.
 */

import type { Discovery } from './discovery.ts';
import { BRAND_STEPS, TYPE_ROLES, colorRoles, fieldRadius, statusSteps, type RoleValue } from './tokenRoles.ts';
import { systemVariables } from './figmaRecipes.ts';
import { componentColors } from './componentColors.ts';
import { specFor, tokenPath, type Spec } from './specs.ts';
import {
  BORDER_WIDTHS,
  CONTAINERS,
  EASING,
  ELEVATION,
  ICON_SIZES,
  IMAGE_RATIOS,
  MOTION_PRESETS,
  PALETTE_STEPS,
  RAMP_STEPS,
  ramp,
  SPACE_ROLES,
  channelsOf,
  colorPlan,
  components,
  containerWidth,
  deprecatedAliases,
  coreTheme,
  layoutsOf,
  mix,
  systemSpecs,
  motionPlan,
  ratioCss,
  ratioLabel,
  spaceStepFor,
  spaceSteps,
  themes,
  typePlan,
  typeSlug,
  typeSteps,
  AUDIENCES,
  PATIENT_STACK,
  PATIENT_TYPE,
  audienceStep,
  type Audience,
  type LayoutId,
  type MvpState,
  type Origin,
} from './mvp.ts';

export const DTCG_VERSION = '2025.10';
export const EXT = 'com.ds-studio';

type Value = unknown;
export interface TokenMeta {
  cssName: string;
  origin: Origin;
  /** Mode axis → mode id → value. Every mode of the axis must have one. */
  modes?: Record<string, Record<string, Value>>;
  /** Transitions: what happens instead when the user asks for reduced motion. */
  reducedMotion?: string;
}
export interface Token {
  $type: string;
  $value: Value;
  $description: string;
  $extensions: { [EXT]: TokenMeta };
  /** DTCG: still here so nothing breaks, but on its way out. Says what to use instead. */
  $deprecated?: string;
}
type Group = { [k: string]: Group | Token | unknown };

export const colorValue = (hex: string, alpha?: number) => ({
  colorSpace: 'srgb',
  components: [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 10000) / 10000),
  ...(alpha !== undefined && alpha !== 1 ? { alpha } : {}),
  hex: hex.toUpperCase(),
});
const px = (value: number) => ({ value, unit: 'px' });
const ms = (value: number) => ({ value, unit: 'ms' });
const ref = (...path: (string | number)[]) => `{${path.join('.')}}`;
/** CSS custom property: the path without its level, so names stay short and readable. */
export const cssNameOf = (path: string[]) => `--ds-${path.slice(1).join('-')}`;

/** Builds the token tree. Paths are arrays so a name can never be split or joined by accident. */
function tree() {
  const root: Group = {};
  const put = (path: (string | number)[], type: string, value: Value, description: string, origin: Origin, modes?: TokenMeta['modes'], extra?: Pick<TokenMeta, 'reducedMotion'>) => {
    const keys = path.map(String);
    let g = root;
    for (const k of keys.slice(0, -1)) g = (g[k] ??= {}) as Group;
    const tok: Token = { $type: type, $value: value, $description: description, $extensions: { [EXT]: { cssName: cssNameOf(keys), origin, ...(modes ? { modes } : {}), ...extra } } };
    g[keys[keys.length - 1] as string] = tok;
  };
  return { root, put };
}

export function tokens(m: MvpState, d: Discovery): Record<string, unknown> {
  const { root, put } = tree();
  const cp = colorPlan(d, m.brands[0]?.hex, m.edits);
  const tp = typePlan(d, m.edits);
  const scale = typeSteps(m.edits);
  const space = spaceSteps(m.edits);
  const layouts = layoutsOf(m);
  const ts = themes(m, d);
  const ct = coreTheme(d, m.brands[0]?.hex, m.edits);
  const perLayout = (f: (l: (typeof layouts)[number]) => Value) => ({ layout: Object.fromEntries(layouts.map((l) => [l.id, f(l)])) });
  const perBrand = (f: (t: (typeof ts)[number]) => Value) => ({ brand: Object.fromEntries(ts.map((t) => [t.brand.id, f(t)])) });

  // ---- base: raw values
  for (const r of cp.ramps) {
    r.steps.forEach((h, i) => {
      const step = RAMP_STEPS[i] as number;
      const isBase = h === r.base;
      put(['base', 'color', r.id, step], 'color', colorValue(h), `${r.name} ramp, step ${step}${isBase ? ': the ramp’s base color' : ''}`, isBase || r.origin === 'default' ? r.origin : 'inferred');
    });
  }
  put(['base', 'color', 'white'], 'color', colorValue('#FFFFFF'), 'White: page and surface background', 'default');
  // Each brand's own short ramp, which its brand mode points at (Figma: Primitives / brand/<id>/<step>).
  for (const t of ts) {
    const steps = ramp(t.primary);
    for (const step of BRAND_STEPS) put(['base', 'color', 'brand', t.brand.id, step], 'color', colorValue(steps[RAMP_STEPS.indexOf(step)] as string), `${t.brand.name} ramp, step ${step}${step === 600 ? ': the brand’s primary' : ''}`, t.origin.primary === 'found' ? 'found' : 'inferred');
  }
  put(['base', 'font', 'family', 'base'], 'fontFamily', tp.heading, 'The brand typeface for headings and text', tp.headingOrigin);
  space.forEach((v, i) => put(['base', 'space', i + 1], 'dimension', px(v), `Space scale step ${i + 1} (4px base)`, 'default'));
  for (const x of motionPlan(m.edits)) put(['base', 'duration', x.token.split('.')[1] as string], 'duration', ms(x.ms), x.use, 'default');
  for (const b of BORDER_WIDTHS) put(['base', 'border-width', b.name], 'dimension', px(b.px), b.use, 'default');
  for (const e of ELEVATION) {
    if (!e.layers) continue; // Level 0 has no shadow: surfaces are separated by a border.
    put(['base', 'shadow', e.level], 'shadow', [e.layers.key, e.layers.ambient].map((l) => ({ color: colorValue('#000000', l.opacity), offsetX: px(l.x), offsetY: px(l.y), blur: px(l.blur), spread: px(l.spread) })), `${e.name}: ${e.use}`, 'default');
  }
  for (const e of EASING) put(['base', 'easing', e.name], 'cubicBezier', e.curve, e.use, 'default');
  for (const p of MOTION_PRESETS) put(['base', 'transition', p.name], 'transition', { duration: ref('base', 'duration', p.duration), delay: ms(0), timingFunction: ref('base', 'easing', p.easing) }, `${p.use}. Moves: ${p.moves}. Reduced motion: ${p.reduced}`, 'default', undefined, { reducedMotion: p.reduced });
  for (const x of ICON_SIZES) put(['base', 'icon-size', x.name], 'dimension', px(x.px), x.use, 'default');
  for (const r of IMAGE_RATIOS) put(['base', 'ratio', r.name], 'number', Math.round((r.w / r.h) * 10000) / 10000, `${ratioLabel(r)} (CSS aspect-ratio: ${ratioCss(r)}). ${r.use}`, 'default');

  // ---- role: what a value is for. Responsive values change per layout mode.
  // Colors: the same roles, values and CSS names as the Figma Color and System collections (tokenRoles.ts). Keys are
  // flat (role.color["status-warning-bg"]) because Figma has both status/warning and status/warning/bg.
  const primRef = (prim: string) => (prim.startsWith('base/') ? ref('base', 'color', prim.slice(5)) : ref('base', 'color', ...prim.split('/')));
  const colorOf = (v: RoleValue) => ('prim' in v ? primRef(v.prim) : colorValue(v.hex));
  const colorKey = (name: string) => name.replace(/\//g, '-');
  for (const r of colorRoles(ts)) {
    const vals = ts.map((t) => colorOf(r.values[t.brand.name] as RoleValue));
    const differ = vals.some((v) => JSON.stringify(v) !== JSON.stringify(vals[0]));
    put(['role', 'color', colorKey(r.name)], 'color', vals[0], r.use, 'inferred', differ ? perBrand((t) => colorOf(r.values[t.brand.name] as RoleValue)) : undefined);
  }
  for (const v of systemVariables(statusSteps(cp))) {
    const val = v.valuesByMode.Value;
    if (val && 'alias' in val) put(['role', 'color', colorKey(v.name)], 'color', primRef(val.alias.name), (v.description ?? v.name).replace(/\.$/, ''), 'inferred');
  }
  put(['role', 'color', 'overlay-scrim'], 'color', colorValue('#000000', 0.5), 'Covers the page behind dialogs and gates', 'default');
  // Shape: the Figma Shape collection.
  put(['role', 'radius', 'control'], 'dimension', px(ct.radius), 'Corner radius of buttons and fields, set per brand', ts.every((t) => t.origin.radius === 'found') ? 'found' : 'default', perBrand((t) => px(t.radius)));
  put(['role', 'radius', 'field'], 'dimension', px(fieldRadius(ct.radius)), 'Fields, checkboxes, options, accordion items: the control radius, at most 8', 'default', perBrand((t) => px(fieldRadius(t.radius))));
  put(['role', 'radius', 'card'], 'dimension', px(8), 'Corner radius of cards, dialogs and panels', 'default');
  put(['role', 'radius', 'safety'], 'dimension', px(0), 'Square corners: regulated components (ISI, boxed warning), locked in every brand', 'default');
  // Typography the components use: the Figma Typography collection.
  put(['role', 'font', 'body'], 'fontFamily', ts[0]?.heading ?? ct.heading, 'Labels and body text: the brand’s font', ts.every((t) => t.origin.heading === 'found') ? 'found' : 'default', perBrand((t) => t.heading));
  for (const [name, value, , use] of TYPE_ROLES) {
    const path = name.startsWith('font-weight/') ? ['font', 'weight', name.slice(12)] : name.split('/');
    put(['role', ...path], name.startsWith('font-weight/') ? 'fontWeight' : 'dimension', name.startsWith('font-weight/') ? value : px(value), use, 'default');
  }
  put(['role', 'focus', 'width'], 'dimension', ref('base', 'border-width', 'md'), 'Focus ring width', 'default');
  put(['role', 'focus', 'offset'], 'dimension', ref('base', 'border-width', 'md'), 'Gap between a control and its focus ring', 'default');
  put(['role', 'border-width', 'default'], 'dimension', ref('base', 'border-width', 'sm'), 'Dividers, card and field outlines', 'default');
  put(['role', 'border-width', 'strong'], 'dimension', ref('base', 'border-width', 'md'), 'Outlined buttons and selected states', 'default');
  put(['role', 'border-width', 'safety'], 'dimension', ref('base', 'border-width', 'lg'), 'The rule above the ISI and around boxed warnings', 'default');
  const CONTROL: Record<string, [number, number]> = { sm: [32, 40], md: [40, 48], lg: [48, 56] };
  for (const [k, [desk, mob]] of Object.entries(CONTROL)) put(['role', 'size', 'control', k], 'dimension', px(desk), `Height of ${k === 'sm' ? 'small' : k === 'md' ? 'medium' : 'large'} controls; taller on mobile for touch`, 'default', perLayout((l) => px(l.id === 'mobile' ? mob : desk)));
  put(['role', 'font', 'weight', 'strong'], 'fontWeight', 600, 'Headings, labels and buttons', 'default');
  put(['role', 'icon', 'sm'], 'dimension', ref('base', 'icon-size', 'sm'), 'Icons beside small text', 'default');
  put(['role', 'icon', 'md'], 'dimension', ref('base', 'icon-size', 'md'), 'Icons beside body text and in buttons', 'default');
  for (const e of ELEVATION) if (e.layers) put(['role', 'elevation', e.name.toLowerCase()], 'shadow', ref('base', 'shadow', e.level), e.use, 'default');
  put(['role', 'motion', 'micro'], 'transition', ref('base', 'transition', 'micro'), 'Hover and pressed changes', 'default');
  put(['role', 'motion', 'expand'], 'transition', ref('base', 'transition', 'expand'), 'Opening and closing in place: accordions, the ISI tray', 'default');
  put(['role', 'media', 'hero'], 'number', ref('base', 'ratio', '4-3'), 'Shape of hero media', 'default');
  // Small controls (the phase 4 components).
  put(['role', 'radius', 'small'], 'dimension', px(4), 'Small corners: checkboxes, alerts', 'default');
  put(['role', 'radius', 'full'], 'dimension', px(999), 'Fully round: radios, pills, search', 'default');
  put(['role', 'size', 'indicator'], 'dimension', px(20), 'Checkbox and radio box', 'default');
  put(['role', 'size', 'target'], 'dimension', px(24), 'Smallest tap area: 24px, 44px on mobile', 'default', perLayout((l) => px(l.id === 'mobile' ? 44 : 24)));
  put(['role', 'size', 'header'], 'dimension', px(72), 'Height of the global header; shorter on mobile', 'default', perLayout((l) => px(l.id === 'mobile' ? 56 : 72)));
  put(['role', 'motion', 'dialog'], 'transition', ref('base', 'transition', 'dialog'), 'Dialogs and notices opening', 'default');
  // Layout modes.
  // Audience modes: for a token that also changes by layout, each audience holds its value per layout.
  const perAudience = (f: (a: Audience) => Value) => ({ audience: Object.fromEntries(AUDIENCES.map((a) => [a.id, f(a.id)])) });
  for (const t of scale) {
    const desk = t.by.desktop;
    const up = PATIENT_TYPE[t.token] ? scale.find((x) => x.token === PATIENT_TYPE[t.token]) : undefined;
    const at = (a: Audience) => (a === 'patient' && up ? up : t);
    const forAudience = (i: 0 | 1) => (up ? perAudience((a) => perLayout((l) => px(at(a).by[l.id][i]))) : {});
    put(['role', 'font', 'size', typeSlug(t.token)], 'dimension', px(desk[0]), `Font size of ${t.token} text${up ? `; for patients, the ${up.token} size` : ''}`, 'default', { ...perLayout((l) => px(t.by[l.id][0])), ...forAudience(0) });
    put(['role', 'line-height', typeSlug(t.token)], 'dimension', px(desk[1]), `Line height of ${t.token} text${up ? `; for patients, the ${up.token} line height` : ''}`, 'default', { ...perLayout((l) => px(t.by[l.id][1])), ...forAudience(1) });
  }
  put(['role', 'font', 'family', 'text'], 'fontFamily', ref('base', 'font', 'family', 'base'), 'Typeface for text: email falls back to Arial, which every client has', tp.headingOrigin, perLayout((l) => (l.id === 'email' ? ['Arial', 'Helvetica', 'sans-serif'] : ref('base', 'font', 'family', 'base'))));
  for (const r of SPACE_ROLES) {
    const roomier = r.group === 'stack' && PATIENT_STACK.includes(r.size);
    const step = (a: Audience, l: LayoutId) => audienceStep(a, r.group, r.size, spaceStepFor(l, r.steps));
    put(['role', 'space', r.group, r.size], 'dimension', ref('base', 'space', spaceStepFor('desktop', r.steps)), `${r.use}${roomier ? '; one step more for patients' : ''}`, 'default', { ...perLayout((l) => ref('base', 'space', spaceStepFor(l.id, r.steps))), ...(roomier ? perAudience((a) => perLayout((l) => ref('base', 'space', step(a, l.id)))) : {}) });
  }
  const lay = (name: string, type: string, purpose: string, f: (l: (typeof layouts)[number]) => Value) => {
    const first = layouts[0];
    if (first) put(['role', 'layout', name], type, f(first), purpose, 'default', perLayout(f));
  };
  lay('columns', 'number', 'Grid columns', (l) => l.columns);
  lay('gutter', 'dimension', 'Gap between grid columns', (l) => px(l.gutter));
  lay('margin', 'dimension', 'Space between the grid and the screen edge', (l) => px(l.margin));
  lay('max-width', 'dimension', 'Widest the content grid gets', (l) => px(l.maxWidth));
  lay('container-text', 'dimension', 'Reading width: about 75 characters a line', (l) => px(containerWidth(CONTAINERS[2] as (typeof CONTAINERS)[number], l)));
  lay('container-narrow', 'dimension', 'Forms and gates', (l) => px(containerWidth(CONTAINERS[3] as (typeof CONTAINERS)[number], l)));
  lay('section', 'dimension', 'Space between page sections', (l) => px(l.section));
  lay('min-viewport', 'dimension', 'Narrowest screen this layout applies from', (l) => px(l.min));

  // ---- component: each points at a role.
  // The proof components' tokens come from their spec: one record for tokens, previews and docs.
  for (const sp of systemSpecs(m, d) as Spec[]) for (const x of sp.tokens) put(tokenPath(sp, x.name).split('.'), x.type, ref(...x.role.split('.')), `${sp.name}: ${x.purpose}`, 'inferred');
  // The Figma library's Component collection: the same names and the same roles (componentColors.ts). A spec token at
  // the same path, or with the same CSS name, must hold the same value: they are one token.
  const cssTaken = new Map<string, string>();
  for (const x of walk(root)) cssTaken.set(x.token.$extensions[EXT].cssName, String(x.token.$value));
  for (const c of componentColors(m, d)) {
    const path = ['component', ...c.name.split('/')];
    const value = `{role.color.${colorKey(c.target.name)}}`;
    const taken = cssTaken.get(cssNameOf(path));
    if (taken !== undefined) {
      if (taken !== value) throw new Error(`${c.name}: Figma aliases ${c.target.collection}/${c.target.name} but code has ${taken} for ${cssNameOf(path)}`);
      continue;
    }
    put(path, 'color', value, `Figma component color: ${c.target.collection} / ${c.target.name}`, 'default');
    cssTaken.set(cssNameOf(path), value);
  }
  for (const c of components(m, d)) {
    if (specFor(c)) continue;
    const radius = c.kind === 'button' || c.kind === 'input' || c.kind === 'dropdown' ? 'control' : c.kind === 'isi' || c.kind === 'safety' ? 'safety' : 'card';
    put(['component', c.kind, c.addedOn || c.splitFrom ? c.id : c.role, 'radius'], 'dimension', ref('role', 'radius', radius), `Corner radius of the ${c.name}`, 'inferred');
  }

  // Renamed in a release: the old name stays as a deprecated alias of the new one until the next major release.
  const tokenAtPath = (keys: string[]): Token | undefined => {
    let g: unknown = root;
    for (const k of keys) g = g && typeof g === 'object' ? (g as Record<string, unknown>)[k] : undefined;
    return g && typeof g === 'object' && '$value' in g ? (g as Token) : undefined;
  };
  const free = (keys: string[]) => {
    let g: unknown = root;
    for (const k of keys) {
      if (!g || typeof g !== 'object') return true;
      if ('$value' in (g as object)) return false; // a token where a group would go
      g = (g as Record<string, unknown>)[k];
    }
    return g === undefined;
  };
  for (const a of deprecatedAliases(m)) {
    const from = a.from.split('.');
    const target = tokenAtPath(a.to.split('.'));
    if (!target || !free(from)) continue;
    put(from, target.$type, `{${a.to}}`, `Renamed to ${a.to} in ${a.since}`, 'default');
    const tok = tokenAtPath(from) as Token;
    tok.$deprecated = `Renamed to ${cssNameOf(a.to.split('.'))} in ${a.since}; removed in the next major release`;
  }

  const brands = ts.map((t) => t.brand.id);
  return {
    $description: `DS Studio tokens, Design Tokens Community Group format ${DTCG_VERSION}. Levels: base, role, component.`,
    $extensions: { [EXT]: { format: DTCG_VERSION, ...(m.releases?.length ? { version: m.releases[m.releases.length - 1]!.version } : {}), channels: channelsOf(m), levels: ['base', 'role', 'component'], modes: { layout: layouts.map((l) => l.id), brand: brands, audience: AUDIENCES.map((a) => a.id) } } },
    ...root,
  };
}

const isToken = (x: unknown): x is Token => !!x && typeof x === 'object' && '$value' in (x as object);
export function countTokens(t: unknown): number {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return 0;
  if (isToken(t)) return 1;
  return Object.entries(t as object).reduce((n: number, [k, v]) => (k.startsWith('$') ? n : n + countTokens(v)), 0);
}
/** Every token with its path. */
export function walk(t: unknown, path: string[] = []): { path: string[]; token: Token }[] {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return [];
  if (isToken(t)) return [{ path, token: t }];
  return Object.entries(t as object).flatMap(([k, v]) => (k.startsWith('$') ? [] : walk(v, [...path, k])));
}

export interface TokenCheck {
  id: string;
  label: string;
  errors: string[];
}
/**
 * The checks the token build runs. Any error fails the build: the tokens file is not handed over.
 * `brands` is the project's current brand list, so values left behind for a removed brand are caught.
 */
/** Token checks are pure on the tokens object, so each object is checked once (the Components page asks 25 times). */
const checked = new WeakMap<object, Map<string, TokenCheck[]>>();
export function tokenChecks(t: Record<string, unknown>, brands: string[]): TokenCheck[] {
  const key = brands.join('|');
  const byT = checked.get(t) ?? new Map<string, TokenCheck[]>();
  checked.set(t, byT);
  const hit = byT.get(key);
  if (hit) return hit;
  const out = runTokenChecks(t, brands);
  byT.set(key, out);
  return out;
}
function runTokenChecks(t: Record<string, unknown>, brands: string[]): TokenCheck[] {
  const all = walk(t);
  const declared = ((t.$extensions as Record<string, { modes?: Record<string, string[]> }> | undefined)?.[EXT]?.modes ?? {}) as Record<string, string[]>;
  const byPath = new Set(all.map((x) => x.path.join('.')));
  const name = (p: string[]) => p.join('.');
  const out: TokenCheck[] = [];
  const check = (id: string, label: string, errors: string[]) => out.push({ id, label, errors });

  check('names', 'Names use no dots, braces or a leading $', all.filter((x) => x.path.some((k) => /[.{}]/.test(k) || k.startsWith('$'))).map((x) => `${name(x.path)}: invalid name`));
  const seen = new Map<string, string>();
  const dup: string[] = [];
  for (const x of all) {
    const css = x.token.$extensions?.[EXT]?.cssName ?? '';
    if (seen.has(css)) dup.push(`${css} is used by ${seen.get(css)} and ${name(x.path)}`);
    else seen.set(css, name(x.path));
  }
  check('unique', 'Every CSS name is unique', dup);
  check('purpose', 'Every token records its purpose, CSS name and origin', all.filter((x) => !x.token.$description || !x.token.$extensions?.[EXT]?.cssName || !x.token.$extensions?.[EXT]?.origin).map((x) => `${name(x.path)}: missing purpose, CSS name or origin`));
  const unset: string[] = [];
  const stale: string[] = [];
  for (const x of all) {
    const modes = x.token.$extensions?.[EXT]?.modes ?? {};
    for (const [axis, values] of Object.entries(modes)) {
      for (const mode of declared[axis] ?? []) if (values[mode] === undefined || values[mode] === null || values[mode] === '') unset.push(`${name(x.path)}: no value for ${axis} ${mode}`);
      for (const mode of Object.keys(values)) {
        if (!(declared[axis] ?? []).includes(mode)) unset.push(`${name(x.path)}: value for undeclared ${axis} ${mode}`);
        if (axis === 'brand' && !brands.includes(mode)) stale.push(`${name(x.path)}: values remain for removed brand ${mode}`);
      }
    }
  }
  for (const b of declared.brand ?? []) if (!brands.includes(b)) stale.push(`Brand mode ${b} is declared but the brand was removed`);
  check('modes', 'Every mode has a value', unset);
  check('brands', 'No values remain for removed brands', stale);
  const refs = (v: unknown): string[] => (typeof v === 'string' ? [...v.matchAll(/\{([^}]+)\}/g)].map((r) => r[1] as string) : v && typeof v === 'object' ? Object.values(v).flatMap(refs) : []);
  const broken: string[] = [];
  for (const x of all) for (const r of [...refs(x.token.$value), ...refs(x.token.$extensions?.[EXT]?.modes)]) if (!byPath.has(r)) broken.push(`${name(x.path)} points at ${r}, which does not exist`);
  check('aliases', 'Every reference points at a token that exists', broken);
  check('levels', 'Components use role tokens, never base values', all.filter((x) => x.path[0] === 'component' && !x.token.$deprecated).filter((x) => { const r = refs(x.token.$value); return !r.length || r.some((p) => !p.startsWith('role.')); }).map((x) => `${name(x.path)} must point at a role token`));
  return out;
}
export const tokenErrors = (checks: TokenCheck[]) => checks.flatMap((c) => c.errors);
