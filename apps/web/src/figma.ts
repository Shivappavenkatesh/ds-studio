/**
 * The client's approved system as a Figma library, in the DS Studio plugin's op format
 * ("ds-studio/ops@1", see apps/figma-plugin/code.ts). Pure, no DOM.
 *
 * Library layout:
 *   Primitives   1 mode        core ramps + a short ramp per brand (hidden from pickers)
 *   Color        brand modes   semantic colors; each brand mode aliases its own primitives
 *   Shape        brand modes   control and card radius
 *   Scales       1 mode        space, border widths and motion
 *   Responsive   layout modes  Desktop / Tablet / Mobile (+ Email): type sizes, grid, section spacing, spacing roles
 *   Effect styles  "Elevation/<level> <name>": shadows for the four elevation levels
 *   Text styles  "<Layout>/<Step>", e.g. Mobile/Heading 1 (email styles use Arial)
 *   Foundations page   specimen bound to the variables and styles
 *   Foundations / Color, Typography, Spacing, Shape, Elevation   documentation laid out like BDS
 *                      (figmaFoundationDocs.ts, figmaFoundationDocsShape.ts)
 *   Family pages       Button, Forms, Link, Card, Accordion, Tabs (figmaRecipes.ts, figmaFamilies.ts), Header,
 *                      Section navigation, Right Rail, Footer (figmaNavigation.ts), ISI, Alerts, References, Data Callout,
 *                      Highlight, Table, Data Visualization, Quote (figmaContent.ts), Image, Hero, Internal Banner,
 *                      Carousel, Video, Location Finder, Glossary (figmaMedia.ts), Video Carousel, Video Playlist, Modal,
 *                      Tooltip, Pagination, Search, List (figmaPatterns.ts): sets, tokens
 *                      and a workbook each
 *   Components page    a set per other proposed core component (figmaComponents.ts),
 *                      and Header, Hero, Card, ISI, Footer with a Layout variant each
 *   Components / Pharma  a set per other proposed pharma component
 *   Responsive layouts page   one screen per layout built from those components, and one per brand
 */

import { tokenBinder } from './figmaTokenBinding.ts';
import { itemOf, BORDER_WIDTHS, CONTAINERS, EASING, ELEVATION, ICON_GROUPS, ICON_SIZES, IMAGE_RATIOS, LAYOUT_RECIPES, MOTION_MAP, MOTION_PRESETS, RESPONSIVE, containerWidth, cubicBezier, gridStyle, ratioCss, ratioLabel, RAMP_STEPS, SPACE_ROLES, boxShadow, colorPlan, components, coreTheme, elevationStyle, layoutsOf, motionPlan, ramp, spaceStepFor, spaceSteps, statusOf, themes, typeSteps, type Edits, type Layout, type MvpState, type ShadowLayer } from './mvp.ts';
import { BUTTON_VARIANT, STATUS_LABEL, componentTree, fingerprint, type FrameSpec, type FrameVars, type NodeSpec, type SetProperty, type TreeSet, type TreeVariantList, type VarRef } from './figmaComponents.ts';
import { ICON_NAMES, TYPOGRAPHY_COLLECTION, buttonFamily, contrast, systemVariables, type ButtonType, type IconSpec, type Workbook } from './figmaRecipes.ts';
import { FAMILY_SET_KIND, KIND_FAMILY_SET, componentFamilies } from './figmaFamilies.ts';
import { NAV_ROLE_SET, NAV_SET_KIND, SOCIAL_COLORS, navigationFamilies } from './figmaNavigation.ts';
import { CONTENT_SET_KIND, contentFamilies, contentSetFor } from './figmaContent.ts';
import { mediaFamilies } from './figmaMedia.ts';
import { PATTERN_SET_KIND, patternFamilies, patternSetFor } from './figmaPatterns.ts';
import { foundationDocs, webName, type DocPage } from './figmaFoundationDocs.ts';
import { shapeDocs } from './figmaFoundationDocsShape.ts';
import { layoutDocs } from './figmaFoundationDocsLayout.ts';
import { contentDocs } from './figmaFoundationDocsContent.ts';
import { KIND_META } from './discovery.ts';
import type { Discovery } from './discovery.ts';

type Val = { hex: string } | { number: number } | { string: string } | { alias: { collection: string; name: string } };
interface Ref {
  collection: string;
  name: string;
  hex: string;
}
interface VariantSpec {
  name: string;
  height: number;
  paddingX: number;
  gap: number;
  radius: { collection: string; name: string; value: number };
  fill: Ref | null;
  stroke: (Ref & { weight: number }) | null;
  label: { text: string; family: string; fallbackFamily: string; weight: number; size: number; lineHeight: number; fill: Ref };
}
type SheetSection =
  | { kind: 'ramps'; title: string; ramps: { name: string; swatches: { label: string; hex: string; variable: { collection: string; name: string }; pinned: boolean }[] }[] }
  | { kind: 'semantic'; title: string; collection: string; modes: string[]; tokens: { name: string; variable: { collection: string; name: string }; hex: Record<string, string> }[] }
  | { kind: 'type'; title: string; styles: { style: string; sample: string; meta: string }[] }
  | { kind: 'scale'; title: string; shape: 'bar' | 'radius'; items: { label: string; value: number; variable: { collection: string; name: string } }[] };
export interface KitLayout {
  name: string;
  mode: string;
  width: number;
  columns: number;
  gutter: number;
  margin: number;
  section: number;
  cardsPerRow: number;
  nav: 'full' | 'menu' | 'logo';
  isi: 'pinned' | 'collapsed' | 'inline';
  buttonHeight: number;
  styles: { display: string; heading: string; body: string; legal: string };
}
export type FigmaOp =
  | { op: 'ensureCollection'; key: string; name: string; modes: string[] }
  | { op: 'ensureVariable'; key: string; collection: string; name: string; type: 'COLOR' | 'FLOAT' | 'STRING'; valuesByMode: Record<string, Val>; scopes: string[]; description?: string; codeSyntax?: { WEB?: string } }
  | { op: 'ensureIcons'; key: string; page: string; icons: IconSpec[]; color: Ref }
  | ({ op: 'ensureWorkbook'; key: string } & Workbook)
  | ({ op: 'ensureDocPage'; key: string } & DocPage)
  | { op: 'removeDocPage'; key: string; page: string; prefix: string }
  | { op: 'removeIcons'; key: string; page: string }
  | { op: 'removeWorkbook'; key: string; page: string; name: string }
  | { op: 'ensureEffectStyle'; key: string; name: string; description?: string; shadows: ShadowLayer[] }
  | { op: 'removeEffectStyle'; key: string; name: string }
  | { op: 'ensureGridStyle'; key: string; name: string; description?: string; columns: number; gutter: number; margin: number }
  | { op: 'removeGridStyle'; key: string; name: string }
  | { op: 'ensureTextStyle'; key: string; name: string; family: string; fallbackFamily: string; weight: number; size: number; lineHeight: number; tracking: number; description?: string; fontVar?: { collection: string; name: string } }
  | { op: 'ensurePage'; key: string; name: string }
  | { op: 'ensureComponentSet'; key: string; page: string; name: string; description?: string; props: { name: string; values: string[] }[]; variants: VariantSpec[] }
  | { op: 'ensureFoundationsSheet'; key: string; page: string; sections: SheetSection[] }
  | {
      op: 'ensureResponsiveKit';
      key: string;
      componentsPage: string;
      screensPage: string;
      collections: { color: string; shape: string; responsive: string };
      /** Corporate hex for every semantic color used, so the drawing still reads if a variable is missing. */
      hex: Record<string, string>;
      layouts: KitLayout[];
      brands: { name: string; mode: string }[];
      content: { brand: string; nav: string[]; headline: string; body: string; cta: string; cards: { title: string; text: string }[]; isiTitle: string; isiText: string; footer: string };
    }
  | { op: 'removeFoundationsSheet'; key: string; page: string }
  | { op: 'removeResponsiveKit'; key: string; componentsPage: string; screensPage: string }
  | { op: 'removeVariable'; key: string; collection: string; name: string }
  | { op: 'removeTextStyle'; key: string; name: string }
  | { op: 'removeComponentSet'; key: string; page: string; name: string }
  | { op: 'ensureComponentTree'; key: string; page: string; name: string; description?: string; props: { name: string; values: string[] }[]; variants: TreeVariantList; properties?: SetProperty[]; grid?: TreeSet['grid']; captions?: boolean; backdrop?: TreeSet['backdrop'] };
type NoKey<T> = T extends unknown ? Omit<T, 'key'> : never;
export interface FigmaPayload {
  format: 'ds-studio/ops@1';
  projectId: string;
  fromVersion: number | null;
  toVersion: number;
  batches: { id: string; index: number; ops: FigmaOp[] }[];
  inverse: { id: string; index: number; ops: FigmaOp[] }[];
  summary: { creates: number; updates: number; removes: number; total: number };
  /** Each proposed component, the Figma set that holds it, and a fingerprint of what was drawn. Ignored by the plugin. */
  components: { id: string; set: string; fp: string }[];
  /** Figma edits the team accepted or rejected (`key=value`): the plugin may overwrite them. Others it leaves alone. */
  decided: string[];
}

export const COLL = { primitives: 'Primitives', color: 'Color', shape: 'Shape', scales: 'Scales', responsive: 'Responsive' } as const;
export const PAGES = { foundations: 'Foundations', foundationsColor: 'Foundations / Color', foundationsType: 'Foundations / Typography', foundationsSpacing: 'Foundations / Spacing', foundationsShape: 'Foundations / Shape', foundationsElevation: 'Foundations / Elevation', foundationsGrid: 'Foundations / Grid & Layout', foundationsResponsive: 'Foundations / Responsive', foundationsMotion: 'Foundations / Motion', foundationsIcons: 'Foundations / Iconography', foundationsContent: 'Foundations / Content', foundationsImagery: 'Foundations / Imagery', components: 'Components', button: 'Components / Button', forms: 'Components / Forms', link: 'Components / Link', card: 'Components / Card', accordion: 'Components / Accordion', tabs: 'Components / Tabs', header: 'Components / Header', section: 'Components / Section navigation', rightRail: 'Components / Right Rail', footer: 'Components / Footer', isi: 'Components / ISI', alerts: 'Components / Alerts', references: 'Components / References', dataCallout: 'Components / Data Callout', highlight: 'Components / Highlight', table: 'Components / Table', dataViz: 'Components / Data Visualization', quote: 'Components / Quote', media: 'Components / Image', hero: 'Components / Hero', banner: 'Components / Internal Banner', carousel: 'Components / Carousel', video: 'Components / Video', locationFinder: 'Components / Location Finder', glossary: 'Components / Glossary', videoCarousel: 'Components / Video Carousel', playlist: 'Components / Video Playlist', modal: 'Components / Modal', tooltip: 'Components / Tooltip', pagination: 'Components / Pagination', search: 'Components / Search', list: 'Components / List', pharma: 'Components / Pharma', email: 'Components / Email', icons: 'Icons', screens: 'Responsive layouts' } as const;

const styleName = (token: string) => token.split('.').map((w) => w[0]?.toUpperCase() + w.slice(1)).join(' '); // heading.1 → Heading 1
const varSlug = (token: string) => token.replace(/\./g, '-'); // body.large → body-large
const p = (collection: string, name: string) => ({ alias: { collection, name } });
/** Fields follow the brand's control radius, but never rounder than 8 (a pill-shaped text area reads badly). */
const fieldRadius = (control: number) => Math.min(control, 8);

/** What the library will contain, for the Deliver screen. */
export interface LibrarySummary {
  variables: Record<string, number>;
  modes: Record<string, string[]>;
  textStyles: number;
  componentSets: string[];
  pages: string[];
  ops: number;
}

export function figmaLibrary(projectId: string, m: MvpState, d: Discovery, version = 1): FigmaPayload {
  const cp = colorPlan(d, m.brands[0]?.hex, m.edits);
  const TYPE_STEPS = typeSteps(m.edits);
  const SPACE_STEPS = spaceSteps(m.edits);
  const MOTION_PLAN = motionPlan(m.edits);
  const core = coreTheme(d, m.brands[0]?.hex, m.edits);
  const ts = themes(m, d);
  const baseRadius = ts[0]?.radius ?? core.radius; // the first mode is what Figma shows by default
  const layouts = layoutsOf(m);
  const brandModes = ts.map((t) => t.brand.name);
  const layoutModes = layouts.map((l) => l.label);
  const font = core.heading;
  const ops: NoKey<FigmaOp>[] = [];
  const hexOf: Record<string, string> = {};

  // ---- collections
  ops.push({ op: 'ensureCollection', name: COLL.primitives, modes: ['Value'] });
  ops.push({ op: 'ensureCollection', name: COLL.color, modes: brandModes });
  ops.push({ op: 'ensureCollection', name: COLL.shape, modes: brandModes });
  ops.push({ op: 'ensureCollection', name: COLL.scales, modes: ['Value'] });
  ops.push({ op: 'ensureCollection', name: COLL.responsive, modes: layoutModes });

  // ---- primitives: core ramps, then 50/600/700 for each brand
  const prim = (name: string, hex: string, description: string) => {
    hexOf[`P:${name}`] = hex;
    ops.push({ op: 'ensureVariable', collection: COLL.primitives, name, type: 'COLOR', valuesByMode: { Value: { hex } }, scopes: [], description });
  };
  prim('base/white', '#FFFFFF', 'White');
  for (const r of cp.ramps) r.steps.forEach((h, i) => prim(`${r.id}/${RAMP_STEPS[i]}`, h, h === r.base ? 'Brand color (pinned)' : 'Generated'));
  const brandSteps = [50, 100, 600, 700, 800, 900];
  for (const t of ts) {
    const steps = ramp(t.primary);
    for (const s of brandSteps) prim(`brand/${t.brand.id}/${s}`, steps[RAMP_STEPS.indexOf(s)] as string, s === 600 ? `${t.brand.name} primary` : `${t.brand.name}`);
  }

  // ---- semantic colors, one mode per brand
  const corp = ts[0]?.brand.id;
  const brandAlias = (step: number, coreName: string) => Object.fromEntries(ts.map((t) => [t.brand.name, t.brand.id === corp ? p(COLL.primitives, `${coreName}`) : p(COLL.primitives, `brand/${t.brand.id}/${step}`)]));
  const same = (name: string) => Object.fromEntries(brandModes.map((b) => [b, p(COLL.primitives, name)]));
  const SEM: { name: string; values: Record<string, Val>; scopes: string[]; description?: string }[] = [
    { name: 'action/primary', values: brandAlias(600, 'primary/600'), scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR', 'TEXT_FILL'] },
    { name: 'action/primary-hover', values: brandAlias(700, 'primary/700'), scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR', 'TEXT_FILL'] },
    { name: 'action/on-primary', values: same('base/white'), scopes: ['TEXT_FILL'] },
    { name: 'action/secondary', values: same('secondary/600'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'action/danger', values: same('danger/600'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'action/danger-hover', values: same('danger/700'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'text/primary', values: same('neutral/900'), scopes: ['TEXT_FILL'] },
    { name: 'text/muted', values: same('neutral/600'), scopes: ['TEXT_FILL'] },
    { name: 'text/inverse', values: same('base/white'), scopes: ['TEXT_FILL'] },
    { name: 'text/disabled', values: same('neutral/400'), scopes: ['TEXT_FILL'] },
    { name: 'surface/page', values: same('base/white'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'surface/subtle', values: same('neutral/50'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'surface/inverse', values: same('neutral/900'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'fill/accent', values: brandAlias(50, 'primary/50'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'control/disabled', values: same('neutral/100'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'border/default', values: same('neutral/200'), scopes: ['STROKE_COLOR'] },
    { name: 'border/safety', values: same('neutral/900'), scopes: ['STROKE_COLOR', 'FRAME_FILL', 'SHAPE_FILL'], description: 'ISI and boxed warnings. Locked: the same in every brand.' },
    { name: 'status/warning', values: same('warning/600'), scopes: ['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL'] },
    { name: 'status/success', values: same('success/600'), scopes: ['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL'] },
    // Interactive and on-dark roles the component tokens alias (modelled on BDS's brand semantic layer).
    { name: 'text/link', values: brandAlias(600, 'primary/600'), scopes: ['TEXT_FILL'] },
    { name: 'text/link-hover', values: brandAlias(700, 'primary/700'), scopes: ['TEXT_FILL'] },
    { name: 'border/action', values: brandAlias(600, 'primary/600'), scopes: ['STROKE_COLOR'] },
    { name: 'border/focus', values: brandAlias(600, 'primary/600'), scopes: ['STROKE_COLOR'], description: 'Keyboard focus rings.' },
    { name: 'surface/neutral-hover', values: same('neutral/100'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'surface/brand-dark', values: brandAlias(900, 'primary/900'), scopes: ['FRAME_FILL', 'SHAPE_FILL'], description: 'Dark brand surfaces: heroes, banners, footers. On-dark tokens sit on it.' },
    { name: 'action/primary-on-dark', values: same('base/white'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'action/primary-hover-on-dark', values: brandAlias(100, 'primary/100'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'text/on-action-on-dark', values: brandAlias(600, 'primary/600'), scopes: ['TEXT_FILL'] },
    { name: 'text/on-action-hover-on-dark', values: brandAlias(900, 'primary/900'), scopes: ['TEXT_FILL'] },
    { name: 'text/link-on-dark', values: same('base/white'), scopes: ['TEXT_FILL'] },
    { name: 'border/action-on-dark', values: same('base/white'), scopes: ['STROKE_COLOR'] },
    { name: 'border/focus-on-dark', values: same('base/white'), scopes: ['STROKE_COLOR'] },
    { name: 'surface/hover-on-dark', values: brandAlias(800, 'primary/800'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    // Controls, icons and on-dark lines the form, link, accordion and tabs tokens alias.
    { name: 'border/control', values: same('neutral/500'), scopes: ['STROKE_COLOR'], description: 'Field, checkbox and radio borders: 3:1 against the page (WCAG 1.4.11).' },
    { name: 'surface/control', values: same('neutral/500'), scopes: ['FRAME_FILL', 'SHAPE_FILL'], description: 'Toggle track when off.' },
    { name: 'surface/control-hover', values: same('neutral/600'), scopes: ['FRAME_FILL', 'SHAPE_FILL'] },
    { name: 'icon/default', values: same('neutral/700'), scopes: ['STROKE_COLOR', 'SHAPE_FILL'] },
    { name: 'icon/default-on-dark', values: same('base/white'), scopes: ['STROKE_COLOR', 'SHAPE_FILL'] },
    { name: 'icon/action', values: brandAlias(600, 'primary/600'), scopes: ['STROKE_COLOR', 'SHAPE_FILL'] },
    { name: 'icon/action-hover', values: brandAlias(700, 'primary/700'), scopes: ['STROKE_COLOR', 'SHAPE_FILL'] },
    { name: 'icon/action-on-dark', values: same('base/white'), scopes: ['STROKE_COLOR', 'SHAPE_FILL'] },
    { name: 'icon/action-hover-on-dark', values: brandAlias(100, 'primary/100'), scopes: ['STROKE_COLOR', 'SHAPE_FILL'] },
    { name: 'text/link-hover-on-dark', values: brandAlias(100, 'primary/100'), scopes: ['TEXT_FILL'] },
    { name: 'border/subtle-on-dark', values: brandAlias(700, 'primary/700'), scopes: ['STROKE_COLOR'] },
    // The networks' own colors for the footer's social icons: the same in every brand.
    ...SOCIAL_COLORS.map(([name, hex]) => ({ name, values: Object.fromEntries(brandModes.map((b) => [b, { hex }])) as Record<string, Val>, scopes: ['FRAME_FILL', 'SHAPE_FILL'], description: 'Network brand color, the same in every brand.' })),
  ];
  const resolve = (v: Val): string => ('hex' in v ? v.hex : 'alias' in v ? (hexOf[`P:${v.alias.name}`] ?? '#FF00FF') : '#FF00FF');
  for (const s of SEM) {
    ops.push({ op: 'ensureVariable', collection: COLL.color, name: s.name, type: 'COLOR', valuesByMode: s.values, scopes: s.scopes, ...(s.description ? { description: s.description } : {}) });
    hexOf[s.name] = resolve(s.values[brandModes[0] as string] as Val);
  }
  const ref = (name: string): Ref => ({ collection: COLL.color, name, hex: hexOf[name] ?? '#FF00FF' });

  // ---- shape (per brand) and scales
  ops.push({ op: 'ensureVariable', collection: COLL.shape, name: 'radius/control', type: 'FLOAT', valuesByMode: Object.fromEntries(ts.map((t) => [t.brand.name, { number: t.radius }])), scopes: ['CORNER_RADIUS'], description: 'Buttons, inputs, tabs' });
  ops.push({ op: 'ensureVariable', collection: COLL.shape, name: 'radius/field', type: 'FLOAT', valuesByMode: Object.fromEntries(ts.map((t) => [t.brand.name, { number: fieldRadius(t.radius) }])), scopes: ['CORNER_RADIUS'], description: 'Fields, checkboxes, options, accordion items: the control radius, at most 8.' });
  ops.push({ op: 'ensureVariable', collection: COLL.shape, name: 'radius/card', type: 'FLOAT', valuesByMode: Object.fromEntries(ts.map((t) => [t.brand.name, { number: 8 }])), scopes: ['CORNER_RADIUS'] });
  ops.push({ op: 'ensureVariable', collection: COLL.shape, name: 'radius/safety', type: 'FLOAT', valuesByMode: Object.fromEntries(ts.map((t) => [t.brand.name, { number: 0 }])), scopes: ['CORNER_RADIUS'], description: 'Locked: ISI and safety blocks stay square in every brand.' });
  SPACE_STEPS.forEach((px, i) => ops.push({ op: 'ensureVariable', collection: COLL.scales, name: `space/${i + 1}`, type: 'FLOAT', valuesByMode: { Value: { number: px } }, scopes: ['GAP', 'WIDTH_HEIGHT'] }));
  for (const b of BORDER_WIDTHS) ops.push({ op: 'ensureVariable', collection: COLL.scales, name: `border-width/${b.name}`, type: 'FLOAT', valuesByMode: { Value: { number: b.px } }, scopes: ['STROKE_FLOAT'], description: b.use });
  for (const x of MOTION_PLAN) ops.push({ op: 'ensureVariable', collection: COLL.scales, name: x.token.replace('.', '/'), type: 'FLOAT', valuesByMode: { Value: { number: x.ms } }, scopes: [], description: x.use });
  // Easing has no Figma property to bind: string variables, for code and handoff.
  for (const e of EASING) ops.push({ op: 'ensureVariable', collection: COLL.scales, name: `easing/${e.name}`, type: 'STRING', valuesByMode: { Value: { string: cubicBezier(e.curve) } }, scopes: [], description: e.use });
  for (const r of IMAGE_RATIOS) ops.push({ op: 'ensureVariable', collection: COLL.scales, name: `ratio/${r.name}`, type: 'STRING', valuesByMode: { Value: { string: ratioCss(r) } }, scopes: [], description: `${ratioLabel(r)}: ${r.use}` });
  for (const x of ICON_SIZES) ops.push({ op: 'ensureVariable', collection: COLL.scales, name: `icon-size/${x.name}`, type: 'FLOAT', valuesByMode: { Value: { number: x.px } }, scopes: ['WIDTH_HEIGHT'], description: x.use });

  // ---- responsive: one mode per layout
  const per = (f: (l: Layout) => number) => Object.fromEntries(layouts.map((l) => [l.label, { number: f(l) }]));
  for (const t of TYPE_STEPS) {
    ops.push({ op: 'ensureVariable', collection: COLL.responsive, name: `font-size/${varSlug(t.token)}`, type: 'FLOAT', valuesByMode: per((l) => t.by[l.id][0]), scopes: ['FONT_SIZE'] });
    ops.push({ op: 'ensureVariable', collection: COLL.responsive, name: `line-height/${varSlug(t.token)}`, type: 'FLOAT', valuesByMode: per((l) => t.by[l.id][1]), scopes: ['LINE_HEIGHT'] });
  }
  ops.push({ op: 'ensureVariable', collection: COLL.responsive, name: 'layout/columns', type: 'FLOAT', valuesByMode: per((l) => l.columns), scopes: [] });
  ops.push({ op: 'ensureVariable', collection: COLL.responsive, name: 'layout/gutter', type: 'FLOAT', valuesByMode: per((l) => l.gutter), scopes: ['GAP'] });
  ops.push({ op: 'ensureVariable', collection: COLL.responsive, name: 'layout/margin', type: 'FLOAT', valuesByMode: per((l) => l.margin), scopes: ['GAP'] });
  ops.push({ op: 'ensureVariable', collection: COLL.responsive, name: 'layout/max-width', type: 'FLOAT', valuesByMode: per((l) => l.maxWidth), scopes: ['WIDTH_HEIGHT'] });
  ops.push({ op: 'ensureVariable', collection: COLL.responsive, name: 'layout/section', type: 'FLOAT', valuesByMode: per((l) => l.section), scopes: ['GAP'] });
  for (const c of CONTAINERS.filter((x) => x.by)) ops.push({ op: 'ensureVariable', collection: COLL.responsive, name: `layout/container-${c.name}`, type: 'FLOAT', valuesByMode: per((l) => containerWidth(c, l)), scopes: ['WIDTH_HEIGHT'], description: c.use });
  // Spacing roles: each layout's value aliases a step of the space scale.
  for (const r of SPACE_ROLES) ops.push({ op: 'ensureVariable', collection: COLL.responsive, name: `space/${r.group}/${r.size}`, type: 'FLOAT', valuesByMode: Object.fromEntries(layouts.map((l) => [l.label, p(COLL.scales, `space/${spaceStepFor(l.id, r.steps)}`)])), scopes: ['GAP'], description: r.use });

  // ---- elevation: an effect style per level (level 0 has no shadow, so it can be applied to say so)
  // ---- grid styles: one per layout, columns stretching inside the margins
  for (const l of layouts) ops.push({ op: 'ensureGridStyle', name: gridStyle(l), description: `${l.note}. Gutter ${l.gutter}, margin ${l.margin}, frame ${l.frame} wide.`, columns: l.columns, gutter: l.gutter, margin: l.margin });
  for (const e of ELEVATION) ops.push({ op: 'ensureEffectStyle', name: elevationStyle(e), description: `${e.use}. CSS: box-shadow: ${boxShadow(e)}`, shadows: e.layers ? [e.layers.key, e.layers.ambient] : [] });

  // ---- the Button family: tokens, icons, Button / Icon Button / Button Group and their workbook (figmaRecipes.ts)
  type V = ButtonType;
  // The project's button components decide which Type values exist (a merged-away button drops out).
  const comps = components(m, d);
  const found = new Set(comps.filter((c) => c.kind === 'button').map((c) => BUTTON_VARIANT[c.role]).filter((v): v is V => !!v));
  const buttonValues = (['Primary', 'Secondary', 'Tertiary', 'Danger'] as V[]).filter((v) => !found.size || found.has(v));
  // System tokens alias the core ramps; their first-mode hex comes from the primitives. Status text takes the first
  // step from 700 that reads at AA on its tint (green and amber ramps often need 800).
  const statusText = Object.fromEntries(
    (['danger', 'warning', 'success'] as const).map((s) => {
      const steps = cp.ramps.find((r) => r.id === s)?.steps ?? [];
      const step = [700, 800, 900].find((n) => contrast(steps[RAMP_STEPS.indexOf(n)] ?? '#000000', steps[0] ?? '#FFFFFF') >= 4.5) ?? 900;
      return [s, `${s}/${step}`];
    }),
  );
  for (const v of systemVariables(statusText)) {
    const val = v.valuesByMode.Value;
    if (val && 'alias' in val) hexOf[`S:${v.name}`] = hexOf[`P:${val.alias.name}`] ?? '#FF00FF';
  }
  const recipe = buttonFamily({
    brandModes,
    statusText,
    fonts: Object.fromEntries(ts.map((t) => [t.brand.name, t.heading])),
    radius: baseRadius,
    radii: Object.fromEntries(ts.map((t) => [t.brand.name, t.radius])),
    types: buttonValues,
    hex: (coll, name) => (coll === 'System' ? hexOf[`S:${name}`] : hexOf[name]) ?? '#FF00FF',
    pages: { button: PAGES.button, icons: PAGES.icons },
  });
  for (const c of recipe.collections) ops.push({ op: 'ensureCollection', name: c.name, modes: c.modes });
  for (const v of recipe.variables) ops.push({ op: 'ensureVariable', ...v, valuesByMode: v.valuesByMode as Record<string, Val> });
  // Text styles come after the Typography collection (above), so web styles can take the brand's font variable.
  // ---- text styles: one set per layout
  for (const l of layouts) {
    for (const t of TYPE_STEPS) {
      const [size, lh] = t.by[l.id];
      // Web styles take the typeface from the brand mode (Typography / font/body); email stays Arial in every brand.
      ops.push({ op: 'ensureTextStyle', name: `${l.label}/${styleName(t.token)}`, family: l.id === 'email' ? 'Arial' : font, fallbackFamily: l.id === 'email' ? 'Arial' : 'Inter', weight: t.weight === 'Semi Bold' ? 600 : 400, size, lineHeight: lh, tracking: 0, description: l.id === 'email' ? 'Email: web fonts fall back to Arial in Outlook and Gmail' : `${l.label} · ${l.note}`, ...(l.id === 'email' ? {} : { fontVar: { collection: TYPOGRAPHY_COLLECTION, name: 'font/body' } }) });
    }
  }

  // ---- pages
  for (const name of [PAGES.foundations, PAGES.components, PAGES.screens]) ops.push({ op: 'ensurePage', name });

  // ---- foundations specimen
  const sections: SheetSection[] = [
    { kind: 'ramps', title: 'Color · core ramps', ramps: cp.ramps.map((r) => ({ name: r.name, swatches: r.steps.map((h, i) => ({ label: String(RAMP_STEPS[i]), hex: h, variable: { collection: COLL.primitives, name: `${r.id}/${RAMP_STEPS[i]}` }, pinned: h === r.base })) })) },
    { kind: 'ramps', title: 'Color · brands', ramps: ts.map((t) => ({ name: t.brand.name, swatches: brandSteps.map((s) => ({ label: String(s), hex: hexOf[`P:brand/${t.brand.id}/${s}`] ?? '', variable: { collection: COLL.primitives, name: `brand/${t.brand.id}/${s}` }, pinned: s === 600 })) })) },
    { kind: 'semantic', title: 'Color · semantic, by brand', collection: COLL.color, modes: brandModes, tokens: SEM.map((s) => ({ name: s.name, variable: { collection: COLL.color, name: s.name }, hex: Object.fromEntries(brandModes.map((b) => [b, resolve(s.values[b] as Val)])) })) },
    ...layouts.map((l): SheetSection => ({ kind: 'type', title: `Type · ${l.label}`, styles: TYPE_STEPS.map((t) => ({ style: `${l.label}/${styleName(t.token)}`, sample: t.token === 'legal' ? 'Important Safety Information' : t.by[l.id][0] >= 24 ? 'Care, simplified' : 'Talk to your doctor about treatment', meta: `${l.label}/${styleName(t.token)} · ${t.by[l.id][0]}/${t.by[l.id][1]}${l.id === 'email' ? ' · Arial' : ''}` })) })),
    { kind: 'scale', title: 'Spacing', shape: 'bar', items: SPACE_STEPS.map((px, i) => ({ label: `space/${i + 1} · ${px}`, value: px, variable: { collection: COLL.scales, name: `space/${i + 1}` } })) },
    { kind: 'scale', title: 'Radius', shape: 'radius', items: [['radius/control', baseRadius], ['radius/card', 8], ['radius/safety', 0]].map(([n, v]) => ({ label: `${n} · ${v}`, value: v as number, variable: { collection: COLL.shape, name: n as string } })) },
  ];
  ops.push({ op: 'ensureFoundationsSheet', page: PAGES.foundations, sections });
  ops.push({ op: 'ensurePage', name: PAGES.icons });
  ops.push({ op: 'ensureIcons', page: PAGES.icons, icons: recipe.icons.icons, color: ref('text/primary') });
  ops.push({ op: 'ensurePage', name: PAGES.button });
  // The family's review status leads each description, as on every other component: the least advanced one wins.
  const order = ['rejected', 'draft', 'review', 'approved'] as const;
  const familyStatus = comps.filter((c) => c.kind === 'button').map((c) => statusOf(m, itemOf(c))).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0] ?? 'draft';
  // Component padding, gaps, borders, icon sizes and overlay shadows bound to the foundation tokens (figmaTokenBinding.ts).
  const binder = tokenBinder({
    space: spaceSteps(),
    roles: SPACE_ROLES.map((r) => ({ group: r.group, size: r.size, px: layouts.map((l) => spaceSteps()[spaceStepFor(l.id, r.steps) - 1] ?? 0) })),
    borders: BORDER_WIDTHS,
    icons: ICON_SIZES,
    margin: layouts.find((l) => l.id === 'desktop')?.margin ?? 120,
    elevation: { 1: elevationStyle(ELEVATION[1]!), 2: elevationStyle(ELEVATION[2]!), 3: elevationStyle(ELEVATION[3]!) },
  });
  recipe.sets = recipe.sets.map(binder.set);
  for (const set of recipe.sets) ops.push({ op: 'ensureComponentTree', ...set, description: `${STATUS_LABEL[familyStatus]} · Buttons. ${set.description}` });
  ops.push({ op: 'ensureWorkbook', ...recipe.workbook });
  const buttonOp = recipe.sets[0];

  // ---- form controls, links, card, accordion and tabs: a page, tokens and a workbook per family (figmaFamilies.ts)
  const families = componentFamilies({
    brandModes,
    fieldRadius: fieldRadius(baseRadius),
    cardRadius: 8,
    fieldRadii: Object.fromEntries(ts.map((t) => [t.brand.name, fieldRadius(t.radius)])),
    hex: (coll, name) => (coll === 'System' ? hexOf[`S:${name}`] : hexOf[name]) ?? '#FF00FF',
    pages: { forms: PAGES.forms, link: PAGES.link, card: PAGES.card, accordion: PAGES.accordion, tabs: PAGES.tabs, icons: PAGES.icons, button: PAGES.button },
    buttonGroup: recipe.sets.some((x) => x.name === 'Button Group'),
  });
  for (const v of families.variables) ops.push({ op: 'ensureVariable', ...v, valuesByMode: v.valuesByMode as Record<string, Val> });
  const kindStatus = (kind: string | undefined) => comps.filter((c) => c.kind === kind).map((c) => statusOf(m, itemOf(c))).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0] ?? 'draft';
  // ---- navigation and the footer: header, section navigation, right rail and footer pages (figmaNavigation.ts)
  const primaryType = buttonValues.includes('Primary') ? 'Primary' : (buttonValues[0] ?? null);
  const nav = navigationFamilies({
    brandModes,
    brand: ts[0]?.brand.name ?? 'Brand',
    fieldRadius: fieldRadius(baseRadius),
    cardRadius: 8,
    hex: (coll, name) => (coll === 'System' ? hexOf[`S:${name}`] : hexOf[name]) ?? '#FF00FF',
    pages: { header: PAGES.header, section: PAGES.section, rightRail: PAGES.rightRail, footer: PAGES.footer, icons: PAGES.icons, link: PAGES.link, button: PAGES.button },
    buttonType: recipe.sets.some((x) => x.name === 'Button') ? primaryType : null,
  });
  for (const v of nav.variables) ops.push({ op: 'ensureVariable', ...v, valuesByMode: v.valuesByMode as Record<string, Val> });
  // ---- content: ISI, alerts, references and footnotes, data callout, highlight, table, data visualization, quote (figmaContent.ts)
  const content = contentFamilies({
    brandModes,
    cardRadius: 8,
    hex: (coll, name) => (coll === 'System' ? hexOf[`S:${name}`] : hexOf[name]) ?? '#FF00FF',
    pages: { isi: PAGES.isi, alerts: PAGES.alerts, references: PAGES.references, dataCallout: PAGES.dataCallout, highlight: PAGES.highlight, table: PAGES.table, dataViz: PAGES.dataViz, quote: PAGES.quote, icons: PAGES.icons, link: PAGES.link, button: PAGES.button },
    buttonTypes: recipe.sets.some((x) => x.name === 'Button') ? buttonValues : [],
  });
  for (const v of content.variables) ops.push({ op: 'ensureVariable', ...v, valuesByMode: v.valuesByMode as Record<string, Val> });
  // ---- media and page-level: image, hero, internal banner, carousel, video, location finder, glossary (figmaMedia.ts)
  const familySets = new Set(families.pages.flatMap((p) => p.sets.map((s) => s.name)));
  const mediaFam = mediaFamilies({
    brandModes,
    cardRadius: 8,
    hex: (coll, name) => (coll === 'System' ? hexOf[`S:${name}`] : hexOf[name]) ?? '#FF00FF',
    pages: { media: PAGES.media, hero: PAGES.hero, banner: PAGES.banner, carousel: PAGES.carousel, video: PAGES.video, locationFinder: PAGES.locationFinder, glossary: PAGES.glossary, icons: PAGES.icons, link: PAGES.link, button: PAGES.button, card: PAGES.card, forms: PAGES.forms },
    buttonTypes: recipe.sets.some((x) => x.name === 'Button') ? buttonValues : [],
    hasCard: familySets.has('Card'),
    hasForms: familySets.has('Text Input') && familySets.has('Dropdown'),
  });
  for (const v of mediaFam.variables) ops.push({ op: 'ensureVariable', ...v, valuesByMode: v.valuesByMode as Record<string, Val> });
  // ---- overlays, wayfinding and video collections (figmaPatterns.ts)
  const patterns = patternFamilies({
    brandModes,
    cardRadius: 8,
    fieldRadius: fieldRadius(baseRadius),
    brand: ts[0]?.brand.name ?? 'Brand',
    hex: (coll, name) => (coll === 'System' ? hexOf[`S:${name}`] : hexOf[name]) ?? '#FF00FF',
    pages: { videoCarousel: PAGES.videoCarousel, playlist: PAGES.playlist, modal: PAGES.modal, tooltip: PAGES.tooltip, pagination: PAGES.pagination, search: PAGES.search, list: PAGES.list, video: PAGES.video, carousel: PAGES.carousel, icons: PAGES.icons, button: PAGES.button },
    buttonTypes: recipe.sets.some((x) => x.name === 'Button') ? buttonValues : [],
  });
  for (const v of patterns.variables) ops.push({ op: 'ensureVariable', ...v, valuesByMode: v.valuesByMode as Record<string, Val> });
  const familyOps = new Map<string, NoKey<FigmaOp>>();
  for (const fp of [...families.pages, ...nav.pages, ...content.pages, ...mediaFam.pages, ...patterns.pages]) {
    ops.push({ op: 'ensurePage', name: fp.page });
    for (const set of fp.sets.map(binder.set)) {
      const o: NoKey<FigmaOp> = { op: 'ensureComponentTree', ...set, description: `${STATUS_LABEL[kindStatus(FAMILY_SET_KIND[set.name] ?? NAV_SET_KIND[set.name] ?? CONTENT_SET_KIND[set.name] ?? PATTERN_SET_KIND[set.name])]} · ${set.description}` };
      familyOps.set(set.name, o);
      ops.push(o);
    }
    ops.push({ op: 'ensureWorkbook', ...fp.workbook });
  }

  // ---- every other proposed component: its own set, core on Components, pharma on Components / Pharma
  const radius = (name: string, value: number) => ({ collection: COLL.shape, name, value });
  const ctx = { ref, control: radius('radius/control', baseRadius), card: radius('radius/card', 8), safety: radius('radius/safety', 0), pages: { core: PAGES.components, pharma: PAGES.pharma } };
  const compIndex: FigmaPayload['components'] = [];
  const trees = comps.map((c) => { const t = componentTree(c, statusOf(m, itemOf(c)), ctx); return { c, tree: t ? binder.set(t) : t }; });
  if (trees.some((x) => x.tree?.page === PAGES.pharma)) ops.push({ op: 'ensurePage', name: PAGES.pharma });
  for (const { c, tree } of trees) {
    if (!tree) {
      const setName = c.kind === 'button' && c.role !== 'icon' ? 'Button' : c.kind === 'hero' ? 'Hero' : c.kind === 'navigation' ? (NAV_ROLE_SET[c.role] ?? 'Global Navigation') : (contentSetFor(c.kind, c.role) ?? patternSetFor(c.kind) ?? KIND_FAMILY_SET[c.kind] ?? c.name);
      compIndex.push({ id: c.id, set: setName, fp: fingerprint([c.kind === 'button' ? buttonOp : familyOps.get(setName), statusOf(m, itemOf(c))]) });
      continue;
    }
    ops.push({ op: 'ensureComponentTree', ...tree });
    compIndex.push({ id: c.id, set: tree.name, fp: fingerprint(tree) });
  }
  const email = layouts.find((l) => l.id === 'email');
  if (email) {
    ops.push({ op: 'ensurePage', name: PAGES.email });
    ops.push({
      op: 'ensureComponentSet',
      page: PAGES.email,
      name: 'Email button',
      description: 'Bulletproof: a table cell with a link. Outlook ignores the radius, so it is a plain value.',
      props: [{ name: 'Variant', values: ['Primary', 'Secondary'] }, { name: 'State', values: ['Default'] }],
      variants: (['Primary', 'Secondary'] as const).map((v) => ({
        name: `Variant=${v}, State=Default`,
        height: 44,
        paddingX: 24,
        gap: 8,
        radius: { collection: '', name: '', value: 4 },
        fill: v === 'Primary' ? ref('action/primary') : ref('surface/page'),
        stroke: v === 'Secondary' ? { ...ref('action/primary'), weight: 2 } : null,
        label: { text: v === 'Primary' ? 'See the new data' : 'Download PI', family: 'Arial', fallbackFamily: 'Arial', weight: 700, size: 16, lineHeight: 24, fill: v === 'Primary' ? ref('action/on-primary') : ref('action/primary') },
      })),
    });
  }

  // ---- responsive components and screens
  const kit = (l: Layout): KitLayout => ({
    name: l.label,
    mode: l.label,
    width: l.frame,
    columns: l.columns,
    gutter: l.gutter,
    margin: l.id === 'desktop' ? l.margin : l.margin,
    section: l.section,
    cardsPerRow: l.id === 'desktop' ? 3 : l.id === 'mobile' ? 1 : 2,
    nav: l.id === 'desktop' ? 'full' : l.id === 'email' ? 'logo' : 'menu',
    isi: l.id === 'email' ? 'inline' : l.id === 'mobile' ? 'collapsed' : 'pinned',
    buttonHeight: l.id === 'mobile' ? 48 : l.id === 'email' ? 44 : 40,
    styles: { display: `${l.label}/Display`, heading: `${l.label}/Heading 4`, body: `${l.label}/Body`, legal: `${l.label}/Legal` },
  });
  const brand = ts[0]?.brand.name ?? 'Brand';
  ops.push({
    op: 'ensureResponsiveKit',
    componentsPage: PAGES.components,
    screensPage: PAGES.screens,
    collections: { color: COLL.color, shape: COLL.shape, responsive: COLL.responsive },
    hex: Object.fromEntries(SEM.map((s) => [s.name, hexOf[s.name] ?? '#FF00FF'])),
    layouts: layouts.map(kit),
    brands: ts.map((t) => ({ name: t.brand.name, mode: t.brand.name })),
    content: {
      brand,
      nav: ['Efficacy', 'Safety', 'Dosing', 'Resources'],
      headline: 'Care, simplified',
      body: 'Sample content laid out with the approved system: type, spacing, grid and components change by layout.',
      cta: 'Request a rep',
      cards: [
        { title: 'Proven in clinical trials', text: 'Efficacy data from the phase 3 program.' },
        { title: 'Dosing made simple', text: 'Once-daily dosing with clear adjustments.' },
        { title: 'Support for patients', text: 'Savings, nurse support and refill reminders.' },
      ],
      isiTitle: 'IMPORTANT SAFETY INFORMATION',
      isiText: 'WARNING: Serious infections and other risks. Sample text: the client’s approved ISI is placed here word for word and is never edited by the system.',
      footer: `© ${brand} · Privacy · Terms · Report an adverse event`,
    },
  });

  // ---- foundations documentation: Color and Typography pages, laid out like BDS (figmaFoundationDocs.ts)
  const docs: DocPage[] = foundationDocs({
    brands: ts.map((t) => ({ name: t.brand.name, id: t.brand.id, primary: t.primary, font: t.heading, radius: t.radius })),
    ramps: cp.ramps.map((r) => ({ id: r.id, name: r.name, base: r.base, steps: r.steps })),
    rampSteps: RAMP_STEPS,
    brandSteps,
    prim: Object.fromEntries(Object.entries(hexOf).filter(([k]) => k.startsWith('P:')).map(([k, v]) => [k.slice(2), v])),
    semantic: SEM.map((s) => ({ name: s.name, ...(s.description ? { description: s.description } : {}), values: Object.fromEntries(brandModes.map((b) => { const v = s.values[b] as Val; return [b, { ...('alias' in v ? { alias: v.alias.name } : {}), hex: resolve(v) }]; })) })),
    system: systemVariables(statusText).map((v) => { const val = v.valuesByMode.Value; return { name: v.name, alias: val && 'alias' in val ? val.alias.name : '', hex: hexOf[`S:${v.name}`] ?? '#FF00FF' }; }),
    buttonToken: buttonValues.includes('Primary') && recipe.sets.some((x) => x.name === 'Button') ? 'button/on-light/primary/bg' : null,
    type: TYPE_STEPS.map((t) => ({ token: t.token, style: styleName(t.token), weight: t.weight === 'Semi Bold' ? 600 : 400, by: Object.fromEntries(layouts.map((l) => [l.label, t.by[l.id]])) })),
    layouts: layouts.map((l) => ({ id: l.id, label: l.label, min: l.min, frame: l.frame })),
    coreFont: font,
    pages: { color: PAGES.foundationsColor, type: PAGES.foundationsType },
  });
  // Spacing, Shape and Elevation (figmaFoundationDocsShape.ts)
  docs.push(...shapeDocs({
    brands: ts.map((t) => ({ name: t.brand.name })),
    color: Object.fromEntries(SEM.map((s) => [s.name, hexOf[s.name] ?? '#FF00FF'])),
    space: SPACE_STEPS,
    roles: SPACE_ROLES.map((r) => ({ group: r.group, size: r.size, use: r.use, step: Object.fromEntries(layouts.map((l) => [l.label, spaceStepFor(l.id, r.steps)])) })),
    layouts: layouts.map((l) => ({ id: l.id, label: l.label, section: l.section })),
    radii: [
      { name: 'radius/control', values: Object.fromEntries(ts.map((t) => [t.brand.name, t.radius])), use: 'Buttons, tabs, chips', rule: 'The brand’s own corner' },
      { name: 'radius/field', values: Object.fromEntries(ts.map((t) => [t.brand.name, fieldRadius(t.radius)])), use: 'Fields, checkboxes, options, accordion items', rule: 'The control radius, at most 8' },
      { name: 'radius/card', values: Object.fromEntries(ts.map((t) => [t.brand.name, 8])), use: 'Cards, panels, modals, menus', rule: 'Fixed at 8' },
      { name: 'radius/safety', values: Object.fromEntries(ts.map((t) => [t.brand.name, 0])), use: 'ISI, boxed warnings, safety blocks', rule: 'Locked at 0 in every brand' },
    ],
    borders: BORDER_WIDTHS,
    elevation: ELEVATION.map((e) => ({ level: e.level, name: e.name, style: elevationStyle(e), use: e.use, css: boxShadow(e), layers: e.layers })),
    pages: { spacing: PAGES.foundationsSpacing, shape: PAGES.foundationsShape, elevation: PAGES.foundationsElevation },
  }));
  // Grid & Layout, Responsive, Motion and Iconography (figmaFoundationDocsLayout.ts)
  const grouped = new Set(ICON_GROUPS.flatMap((g) => g.icons));
  const iconGroups = [...ICON_GROUPS.map((g) => ({ name: g.name, icons: g.icons.filter((i) => ICON_NAMES.includes(i)) })), { name: 'Other', icons: ICON_NAMES.filter((i) => !grouped.has(i)) }].filter((g) => g.icons.length);
  docs.push(...layoutDocs({
    color: Object.fromEntries(SEM.map((s) => [s.name, hexOf[s.name] ?? '#FF00FF'])),
    layouts: layouts.map((l) => ({ id: l.id, label: l.label, min: l.min, frame: l.frame, columns: l.columns, gutter: l.gutter, margin: l.margin, maxWidth: l.maxWidth, section: l.section, grid: gridStyle(l), note: l.note })),
    containers: CONTAINERS.map((c) => ({ name: c.name, use: c.use, token: c.name === 'full' ? '—' : c.name === 'wide' ? 'layout/max-width' : `layout/container-${c.name}`, widths: Object.fromEntries(layouts.map((l) => [l.label, containerWidth(c, l)])) })),
    recipes: LAYOUT_RECIPES,
    type: TYPE_STEPS.map((t) => ({ token: t.token, slug: varSlug(t.token), by: Object.fromEntries(layouts.map((l) => [l.label, t.by[l.id]])) })),
    space: Object.fromEntries(SPACE_ROLES.map((r) => [`${r.group}/${r.size}`, Object.fromEntries(layouts.map((l) => [l.label, SPACE_STEPS[spaceStepFor(l.id, r.steps) - 1] ?? 0]))])),
    components: (Object.keys(RESPONSIVE) as (keyof typeof RESPONSIVE)[]).map((k) => ({ name: KIND_META[k].label, by: Object.fromEntries(layouts.map((l) => [l.label, RESPONSIVE[k][l.id]])) })),
    motion: {
      durations: MOTION_PLAN.map((d) => ({ name: d.token.split('.')[1] ?? d.token, ms: d.ms, use: d.use })),
      easing: EASING.map((e) => ({ name: e.name, curve: e.curve, css: cubicBezier(e.curve), use: e.use })),
      presets: MOTION_PRESETS,
      map: MOTION_MAP,
    },
    icons: { page: PAGES.icons, groups: iconGroups, sizes: ICON_SIZES },
    pages: { grid: PAGES.foundationsGrid, responsive: PAGES.foundationsResponsive, motion: PAGES.foundationsMotion, icons: PAGES.foundationsIcons },
  }));
  // Content and Imagery (figmaFoundationDocsContent.ts): specimens in the first layout's text styles.
  const specLayout = layouts[0]!;
  docs.push(...contentDocs({
    color: Object.fromEntries(SEM.map((s) => [s.name, hexOf[s.name] ?? '#FF00FF'])),
    product: brand,
    type: Object.fromEntries(TYPE_STEPS.map((t) => [t.token, { style: `${specLayout.label}/${styleName(t.token)}`, px: t.by[specLayout.id][0], lh: t.by[specLayout.id][1] }])),
    layout: specLayout.label,
    measure: 75,
    ratios: IMAGE_RATIOS.map((r) => ({ ...r, label: ratioLabel(r), css: ratioCss(r) })),
    cardRadius: 8,
    icons: PAGES.icons,
    pages: { content: PAGES.foundationsContent, imagery: PAGES.foundationsImagery },
  }));
  for (const dp of docs) {
    ops.push({ op: 'ensurePage', name: dp.page });
    ops.push({ op: 'ensureDocPage', ...dp });
  }

  // ---- accepted Figma edits, and component sets the team keeps as drawn in Figma
  applyEdits(ops, m.edits ?? {}, hexOf);
  const owned = new Set(m.figmaOwned ?? []);
  for (let i = ops.length - 1; i >= 0; i--) {
    const o = ops[i] as NoKey<FigmaOp>;
    if ((o.op === 'ensureComponentTree' || o.op === 'ensureComponentSet') && owned.has(o.name)) ops.splice(i, 1);
  }

  // ---- code names: every variable carries the CSS custom property it is in code (Dev Mode and inspect show it)
  for (const o of ops) if (o.op === 'ensureVariable') o.codeSyntax = { WEB: `var(${webName(o.collection, o.name)})` };

  // ---- keys, batches, inverse
  const withKeys = ops.map((o, i) => ({ ...o, key: `${projectId}:v${version}:fwd:${i}` }) as FigmaOp);
  const size = 60;
  const batches = Array.from({ length: Math.ceil(withKeys.length / size) }, (_, i) => ({ id: `b${i + 1}`, index: i, ops: withKeys.slice(i * size, (i + 1) * size) }));
  const inv: FigmaOp[] = [];
  const ik = () => `${projectId}:v${version}:inv:${inv.length}`;
  for (const o of [...withKeys].reverse()) {
    if (o.op === 'ensureResponsiveKit') inv.push({ op: 'removeResponsiveKit', key: ik(), componentsPage: o.componentsPage, screensPage: o.screensPage });
    else if (o.op === 'ensureComponentSet' || o.op === 'ensureComponentTree') inv.push({ op: 'removeComponentSet', key: ik(), page: o.page, name: o.name });
    else if (o.op === 'ensureIcons') inv.push({ op: 'removeIcons', key: ik(), page: o.page });
    else if (o.op === 'ensureWorkbook') inv.push({ op: 'removeWorkbook', key: ik(), page: o.page, name: o.name });
    else if (o.op === 'ensureDocPage') inv.push({ op: 'removeDocPage', key: ik(), page: o.page, prefix: o.prefix });
    else if (o.op === 'ensureFoundationsSheet') inv.push({ op: 'removeFoundationsSheet', key: ik(), page: o.page });
    else if (o.op === 'ensureTextStyle') inv.push({ op: 'removeTextStyle', key: ik(), name: o.name });
    else if (o.op === 'ensureEffectStyle') inv.push({ op: 'removeEffectStyle', key: ik(), name: o.name });
    else if (o.op === 'ensureGridStyle') inv.push({ op: 'removeGridStyle', key: ik(), name: o.name });
    else if (o.op === 'ensureVariable') inv.push({ op: 'removeVariable', key: ik(), collection: o.collection, name: o.name });
  }
  return {
    format: 'ds-studio/ops@1',
    projectId,
    fromVersion: version > 1 ? version - 1 : null,
    toVersion: version,
    batches,
    inverse: [{ id: 'inv1', index: 0, ops: inv }],
    summary: { creates: withKeys.length, updates: 0, removes: 0, total: withKeys.length },
    components: compIndex,
    decided: (m.figmaEdits ?? []).filter((e) => e.state !== 'open').map((e) => e.id),
  };
}

/** Parses an edit value as the plugin reported it: "#HEX", a number, or "→Collection/name". */
function editVal(v: string): Val {
  if (v.startsWith('→')) {
    const path = v.slice(1);
    const cut = path.indexOf('/');
    return { alias: { collection: path.slice(0, cut), name: path.slice(cut + 1) } };
  }
  return /^#[0-9A-F]{6}$/i.test(v) ? { hex: v.toUpperCase() } : { number: Number(v) };
}
const editRef = (v: string, hexOf: Record<string, string>): Ref => {
  const x = editVal(v);
  return 'alias' in x ? { collection: x.alias.collection, name: x.alias.name, hex: hexOf[x.alias.name] ?? '#000000' } : { collection: '', name: '', hex: 'hex' in x ? x.hex : '#000000' };
};
const editRadius = (v: string, prev: number) => {
  const x = editVal(v);
  return 'alias' in x ? { collection: x.alias.collection, name: x.alias.name, value: prev } : { collection: '', name: '', value: 'number' in x ? x.number : prev };
};

/** "→Scales/space/5" → the variable; "-" → none. */
const editVar = (v: string): VarRef | undefined => {
  if (!v.startsWith('→')) return undefined;
  const x = editVal(v);
  return 'alias' in x ? x.alias : undefined;
};
const withVar = (vars: FrameVars | undefined, k: keyof FrameVars, v: VarRef | undefined): FrameVars => {
  const out: FrameVars = { ...(vars ?? {}) };
  if (v) out[k] = v;
  else delete out[k];
  return out;
};
/** "2→Scales/border-width/md" or "2": a width and its variable. Per-side values keep the widest side. */
const editBorder = (v: string): { weight: number; v?: VarRef } | null => {
  const sides = v.split(' ').map((x) => {
    const [n = '', ref] = x.split('→');
    return { weight: Number(n), v: ref ? editVar(`→${ref}`) : undefined };
  });
  const best = sides.filter((x) => Number.isFinite(x.weight)).sort((a, b) => b.weight - a.weight)[0];
  return best && best.weight > 0 ? (best.v ? { weight: best.weight, v: best.v } : { weight: best.weight }) : null;
};

/**
 * Applies accepted edits to the ops: any variable mode (semantic aliases, card radius, durations…), and component
 * layers by path (fill, stroke, radius, padding, gap, their tokens, border width, shadow, icon size). Foundations edits already shaped the plans; this covers the rest.
 */
function applyEdits(ops: NoKey<FigmaOp>[], edits: Edits, hexOf: Record<string, string>): void {
  const comp = Object.entries(edits).filter(([k]) => k.startsWith('comp:'));
  for (const o of ops) {
    if (o.op === 'ensureVariable') {
      for (const mode of Object.keys(o.valuesByMode)) {
        const v = edits[`var:${o.collection}/${o.name}@${mode}`];
        if (v !== undefined) o.valuesByMode[mode] = editVal(v);
      }
    } else if (o.op === 'ensureComponentTree' || o.op === 'ensureComponentSet') {
      for (const [k, v] of comp) {
        const [set, variant, path = '', field = ''] = k.slice(5).split('|');
        if (set !== o.name) continue;
        if (o.op === 'ensureComponentSet') {
          const vs = o.variants.find((x) => x.name === variant);
          if (!vs) continue;
          if (path === '0' && field === 'fill') vs.label.fill = editRef(v, hexOf);
          else if (path === '' && field === 'fill') vs.fill = v === 'none' ? null : editRef(v, hexOf);
          else if (path === '' && field === 'stroke') vs.stroke = v === 'none' ? null : { ...editRef(v, hexOf), weight: vs.stroke?.weight ?? 1 };
          else if (path === '' && field === 'radius') vs.radius = editRadius(v, vs.radius.value);
          else if (path === '' && field === 'padding') vs.paddingX = Number(v.split(' ')[3]) || vs.paddingX;
          else if (path === '' && field === 'gap') vs.gap = Number(v) || 0;
          continue;
        }
        const tv = o.variants.find((x) => x.name === variant);
        let node: NodeSpec | undefined = tv?.root;
        for (const i of path ? path.split('/') : []) node = node && node.t === 'frame' ? node.children?.[Number(i)] : undefined;
        if (!node) continue;
        if (field === 'fill' && node.t !== 'instance' && node.t !== 'path') {
          if (v === 'none' && node.t === 'frame') delete node.fill;
          else if (v !== 'none') node.fill = editRef(v, hexOf);
        } else if (node.t === 'frame') {
          const f: FrameSpec = node;
          if (field === 'stroke') {
            if (v === 'none') delete f.stroke;
            else f.stroke = { ...editRef(v, hexOf), weight: f.stroke?.weight ?? 1, ...(f.stroke?.side ? { side: f.stroke.side } : {}) };
          } else if (field === 'radius') f.radius = editRadius(v, f.radius?.value ?? 0);
          else if (field === 'padding') f.pad = v.split(' ').map(Number) as [number, number, number, number];
          else if (field === 'gap') f.gap = Number(v) || 0;
          else if (field === 'paddingVars') {
            // One token (or none, '-') per side; written per side so a side can drop its binding.
            const vars: FrameVars = { ...(f.vars ?? {}) };
            const sides = [vars.padT ?? vars.padY ?? vars.pad, vars.padR ?? vars.padX ?? vars.pad, vars.padB ?? vars.padY ?? vars.pad, vars.padL ?? vars.padX ?? vars.pad];
            delete vars.pad;
            delete vars.padX;
            delete vars.padY;
            v.split(' ').forEach((x, i) => (sides[i] = editVar(x)));
            (['padT', 'padR', 'padB', 'padL'] as const).forEach((k, i) => (sides[i] ? (vars[k] = sides[i]) : delete vars[k]));
            f.vars = vars;
          } else if (field === 'gapVar') f.vars = withVar(f.vars, 'gap', editVar(v));
          else if (field === 'border') {
            const b = editBorder(v);
            if (b && f.stroke) {
              f.stroke = { ...f.stroke, weight: b.weight };
              f.vars = withVar(f.vars, 'stroke', b.v);
            }
          } else if (field === 'effect') {
            if (v === 'none' || v === 'custom') delete f.effect;
            else f.effect = v;
          }
        } else if (node.t === 'rect' && field === 'radius') node.radius = editRadius(v, node.radius?.value ?? 0);
        else if (node.t === 'rect' && field === 'border') {
          const b = editBorder(v);
          if (b && node.stroke) {
            node.stroke = { ...node.stroke, weight: b.weight };
            const vars = { ...(node.vars ?? {}) };
            if (b.v) vars.stroke = b.v;
            else delete vars.stroke;
            node.vars = vars;
          }
        } else if (node.t === 'instance' && field === 'size') {
          const b = editBorder(v);
          if (b) {
            node.size = b.weight;
            if (b.v) node.sizeVar = b.v;
            else delete node.sizeVar;
          }
        }
      }
    }
  }
}

export function summarize(payload: FigmaPayload): LibrarySummary {
  const ops = payload.batches.flatMap((b) => b.ops);
  const variables: Record<string, number> = {};
  const modes: Record<string, string[]> = {};
  const componentSets: string[] = [];
  const pages: string[] = [];
  let textStyles = 0;
  for (const o of ops) {
    if (o.op === 'ensureCollection') modes[o.name] = o.modes;
    else if (o.op === 'ensureVariable') variables[o.collection] = (variables[o.collection] ?? 0) + 1;
    else if (o.op === 'ensureTextStyle') textStyles++;
    else if (o.op === 'ensurePage') pages.push(o.name);
    else if (o.op === 'ensureComponentSet' || o.op === 'ensureComponentTree') componentSets.push(o.name);
    else if (o.op === 'ensureResponsiveKit') componentSets.push(...['Header', 'Hero', 'Card', 'ISI', 'Footer'].map((k) => `Responsive / ${k}`));
  }
  return { variables, modes, textStyles, componentSets, pages, ops: ops.length };
}
