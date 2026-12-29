/**
 * Foundations documentation pages, laid out like the BDS foundations (Foundation v1.0): a frame per topic with a header
 * band in the brand's dark surface and numbered section cards holding tables and drawn examples. Everything is derived
 * from the project's data (ramps, brands, semantic aliases, the type scale, layouts): hex values, contrast ratios, line
 * height ratios and fluid type are computed, and every swatch and specimen is bound to the variable or text style it
 * documents, so the pages follow the library. Pure, no DOM; the plugin draws it (ensureDocPage in apps/figma-plugin/code.ts).
 *
 * Slice 1: Color (C00 overview, C01 brand palettes, C02 primitive ramps, C03 semantic roles, C04 contrast) and
 * Typography (T00 overview and typefaces, T01 type scale, T02 weight, leading, tracking and measure).
 */

import type { ColorRef, FrameSpec, NodeSpec } from './figmaComponents.ts';
import { contrast, type Cell } from './figmaRecipes.ts';

export type DocBlock = { k: 'nodes'; node: FrameSpec } | { k: 'table'; columns: string[]; widths: number[]; rows: Cell[][]; note?: string } | { k: 'text'; text: string };
export interface DocSection {
  title: string;
  intro?: string;
  aside?: string;
  blocks: DocBlock[];
}
export interface DocFrame {
  name: string;
  kicker: string;
  title: string;
  intro: string;
  sections: DocSection[];
}
export interface DocPage {
  page: string;
  /** Frames whose name starts with this are the page's: redrawn on every apply, removed on undo. */
  prefix: string;
  band: ColorRef;
  accent: ColorRef;
  frames: DocFrame[];
}

export interface FoundationCtx {
  /** Brand modes in order; the first is what Figma shows by default. */
  brands: { name: string; id: string; primary: string; font: string; radius: number }[];
  /** Core ramps (Primitives `<id>/<step>`). */
  ramps: { id: string; name: string; base: string; steps: string[] }[];
  rampSteps: number[];
  /** Steps every brand gets as Primitives `brand/<id>/<step>`. */
  brandSteps: number[];
  /** Primitives hex by name (`primary/600`, `brand/x/600`, `base/white`). */
  prim: Record<string, string>;
  /** Semantic colors: per brand mode, the primitive aliased (if any) and the resolved hex. */
  semantic: { name: string; description?: string; values: Record<string, { alias?: string; hex: string }> }[];
  /** System colors (one mode): the primitive aliased and its hex. */
  system: { name: string; alias: string; hex: string }[];
  /** Component token a primary button's fill is bound to, to show the full alias chain (null without a Primary button). */
  buttonToken: string | null;
  type: { token: string; style: string; weight: number; by: Record<string, [number, number]> }[];
  layouts: { id: string; label: string; min: number; frame: number }[];
  /** Family of the shared text styles. */
  coreFont: string;
  pages: { color: string; type: string };
}

export const W = 1120; // inside a section card
export const C = (name: string, hex: string): ColorRef => ({ collection: 'Color', name, hex });
export const S = (name: string, hex: string): ColorRef => ({ collection: 'System', name, hex });
export const Pr = (name: string, hex: string): ColorRef => ({ collection: 'Primitives', name, hex });
export const plain = (hex: string): ColorRef => ({ collection: '', name: '', hex });
export const INK = plain('#17181C');
export const MUTED = plain('#5C5F66');
export const LINE = plain('#E4E6EA');
export const SOFT = plain('#F6F7F9');
export const txt = (text: string, size: number, weight: number, fill: ColorRef, o: Partial<Extract<NodeSpec, { t: 'text' }>> = {}): NodeSpec => ({ t: 'text', text, style: '', fill, size, weight, ...o });
export const styled = (text: string, style: string, fill: ColorRef, w?: number): NodeSpec => ({ t: 'text', text, style, fill, ...(w ? { w } : {}) });
export const fr = (o: Omit<FrameSpec, 't'>): FrameSpec => ({ t: 'frame', ...o });
export const dot = (fill: ColorRef, size = 24): NodeSpec => ({ t: 'rect', w: size, h: size, fill, radius: { collection: '', name: '', value: size / 2 }, stroke: { ...LINE, weight: 1 } });
export const cssVar = (group: string, name: string) => `--ds-${group}-${name.replace(/\//g, '-')}`;
/** Color collections whose names don't say "color": their CSS names do. */
const COLOR_COLLECTIONS = new Set(['Primitives', 'Color', 'System']);
/**
 * The CSS custom property a Figma variable is in code: `--ds-` and its path, with `color-` in front of colors
 * (Color / text/primary → --ds-color-text-primary, Scales / space/2 → --ds-space-2). Set as each variable's code
 * syntax, and shown in the foundation docs.
 */
export const webName = (collection: string, name: string) => (COLOR_COLLECTIONS.has(collection) ? cssVar('color', name) : `--ds-${name.replace(/\//g, '-')}`);
/** Rows of at most `per` items, `gap` apart. */
export const grid = (items: NodeSpec[], per: number, gap = 16, name = 'Grid'): FrameSpec =>
  fr({ name, dir: 'V', gap, children: Array.from({ length: Math.ceil(items.length / per) }, (_, r) => fr({ dir: 'H', gap, cross: 'MIN', children: items.slice(r * per, r * per + per) })) });
export const widthFor = (per: number, gap = 16) => Math.floor((W - gap * (per - 1)) / per);
export const verdict = (ratio: number, need: number): Cell => ({ text: `${ratio.toFixed(1)}:1 · ${ratio >= 7 && need === 4.5 ? 'AAA' : ratio >= need ? (need === 3 ? 'AA (3:1)' : 'AA') : 'fails'}`, tone: ratio >= need ? 'ok' : 'bad' });

// What each role is for: the "Use" column of the semantic tables.
const USE: Record<string, string> = {
  'action/primary': 'Primary buttons, selected tabs and toggles',
  'action/primary-hover': 'Primary buttons on hover and press',
  'action/on-primary': 'Label and icon on a primary button',
  'action/secondary': 'Secondary emphasis fills',
  'action/danger': 'Destructive actions',
  'action/danger-hover': 'Destructive actions on hover',
  'text/primary': 'Body copy, headings, form values',
  'text/muted': 'Supporting text, captions, metadata',
  'text/inverse': 'Text on dark surfaces',
  'text/disabled': 'Disabled labels (exempt from contrast)',
  'text/link': 'Inline links and text buttons',
  'text/link-hover': 'Links on hover',
  'surface/page': 'Page background, cards, fields',
  'surface/subtle': 'Alternate sections, table stripes',
  'surface/inverse': 'Dark neutral sections, tooltips',
  'fill/accent': 'Tinted panels: support, callouts',
  'control/disabled': 'Disabled control fills',
  'border/default': 'Dividers, card outlines',
  'border/safety': 'ISI and boxed warnings: locked',
  'status/warning': 'Warning emphasis',
  'status/success': 'Success emphasis',
  'border/action': 'Secondary button outline',
  'border/focus': 'Keyboard focus ring',
  'surface/neutral-hover': 'Hover on neutral rows and menus',
  'surface/brand-dark': 'Heroes, banners, footers',
  'action/primary-on-dark': 'Primary button on a dark surface',
  'action/primary-hover-on-dark': 'Primary button on dark, hover',
  'text/on-action-on-dark': 'Label on the on-dark primary button',
  'text/on-action-hover-on-dark': 'Label on the on-dark button, hover',
  'text/link-on-dark': 'Links on dark surfaces',
  'border/action-on-dark': 'Secondary button outline on dark',
  'border/focus-on-dark': 'Focus ring on dark surfaces',
  'surface/hover-on-dark': 'Hover on dark rows and menus',
  'border/control': 'Field, checkbox and radio borders',
  'surface/control': 'Toggle track when off',
  'surface/control-hover': 'Toggle track on hover',
  'icon/default': 'Icons beside text',
  'icon/default-on-dark': 'Icons on dark surfaces',
  'icon/action': 'Interactive icons, chevrons',
  'icon/action-hover': 'Interactive icons on hover',
  'icon/action-on-dark': 'Interactive icons on dark',
  'icon/action-hover-on-dark': 'Interactive icons on dark, hover',
  'text/link-hover-on-dark': 'Links on dark, hover',
  'border/subtle-on-dark': 'Dividers on dark surfaces',
};
const GROUPS: { title: string; intro: string; match: (n: string) => boolean }[] = [
  { title: 'Action', intro: 'Buttons and other controls that act. Each brand maps these to its own primary.', match: (n) => n.startsWith('action/') && !n.includes('on-dark') },
  { title: 'Text', intro: 'Every text color sits on surface/page at 4.5:1 or better (text/disabled is exempt).', match: (n) => n.startsWith('text/') && !n.includes('on-dark') },
  { title: 'Surface & fill', intro: 'Backgrounds, from the page to tinted panels. Text roles are checked against each of them.', match: (n) => /^(surface|fill|control)\//.test(n) && !n.includes('on-dark') },
  { title: 'Border', intro: 'Lines and outlines. Control borders and the focus ring need 3:1 against the page (WCAG 1.4.11).', match: (n) => n.startsWith('border/') && !n.includes('on-dark') },
  { title: 'Icon', intro: 'Icons follow the text they sit beside; interactive icons follow the action color.', match: (n) => n.startsWith('icon/') && !n.includes('on-dark') },
  { title: 'Status', intro: 'Status emphasis. Status messages use the System set below, the same in every brand.', match: (n) => n.startsWith('status/') },
  { title: 'On dark surfaces', intro: 'The same jobs on surface/brand-dark: heroes, banners and footers.', match: (n) => n.includes('on-dark') },
  { title: 'Social', intro: 'The networks’ own colors, for the footer’s social icons: the same in every brand.', match: (n) => n.startsWith('social/') },
];

export function foundationDocs(x: FoundationCtx): DocPage[] {
  const first = x.brands[0]?.name ?? '';
  const semHex = (name: string, brand = first) => x.semantic.find((s) => s.name === name)?.values[brand]?.hex ?? '#FF00FF';
  const sysHex = (name: string) => x.system.find((s) => s.name === name)?.hex ?? '#FF00FF';
  const c = (name: string) => C(name, semHex(name));
  const band = c('surface/brand-dark');
  const accent = c('action/primary-hover-on-dark');
  return [colorPage(x, c, semHex, sysHex, band, accent), typePage(x, c, band, accent)];
}

// ---------------------------------------------------------------- color
function colorPage(x: FoundationCtx, c: (n: string) => ColorRef, semHex: (n: string, b?: string) => string, sysHex: (n: string) => string, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Color · ';
  const first = x.brands[0];
  const radius = (name: string, value: number) => ({ collection: 'Shape', name, value });

  // C00 · one design for every brand: the same layers, each card in its brand's Color and Shape mode.
  const per = Math.min(3, x.brands.length) || 1;
  const cw = widthFor(per);
  const brandCard = (b: FoundationCtx['brands'][number]): NodeSpec => {
    const f = b.font;
    return fr({
      name: b.name,
      dir: 'V',
      w: cw,
      pad: 16,
      gap: 12,
      fill: c('surface/page'),
      stroke: { ...c('border/default'), weight: 1 },
      radius: { collection: '', name: '', value: 12 },
      modes: [{ collection: 'Color', mode: b.name }, { collection: 'Shape', mode: b.name }],
      children: [
        txt(b.name.toUpperCase(), 11, 700, c('text/muted'), { fillW: true }),
        fr({ name: 'Hero', dir: 'V', fillW: true, pad: 20, gap: 8, fill: c('surface/brand-dark'), radius: radius('radius/card', 8), children: [
          txt('Proven support, today and tomorrow', 18, 700, c('text/inverse'), { family: f, fillW: true, lh: 24 }),
          txt('Find out if treatment could be right for you.', 12, 400, c('text/inverse'), { family: f, fillW: true }),
          fr({ name: 'Button', dir: 'H', pad: [8, 16, 8, 16], fill: c('action/primary-on-dark'), radius: radius('radius/control', b.radius), children: [txt('Learn more', 13, 700, c('text/on-action-on-dark'), { family: f })] }),
        ] }),
        fr({ name: 'Buttons', dir: 'H', gap: 8, children: [
          fr({ name: 'Primary', dir: 'H', pad: [8, 16, 8, 16], fill: c('action/primary'), radius: radius('radius/control', b.radius), children: [txt('Sign up', 13, 700, c('action/on-primary'), { family: f })] }),
          fr({ name: 'Secondary', dir: 'H', pad: [7, 15, 7, 15], stroke: { ...c('border/action'), weight: 1 }, radius: radius('radius/control', b.radius), children: [txt('Download', 13, 700, c('text/link'), { family: f })] }),
        ] }),
        fr({ name: 'Accent panel', dir: 'V', fillW: true, pad: 16, gap: 4, fill: c('fill/accent'), radius: radius('radius/card', 8), children: [
          txt('ACCESS & SUPPORT', 10, 700, c('text/muted'), { family: f }),
          txt('Help paying for treatment', 14, 700, c('text/primary'), { family: f, fillW: true }),
          txt('Eligible patients may pay as little as $0.', 12, 400, c('text/muted'), { family: f, fillW: true }),
          txt('Learn more →', 12, 700, c('text/link'), { family: f, underline: true }),
        ] }),
        fr({ name: 'Error', dir: 'H', fillW: true, pad: [10, 12, 10, 12], gap: 8, cross: 'MIN', fill: S('status/danger/bg', sysHex('status/danger/bg')), stroke: { ...S('status/danger/border', sysHex('status/danger/border')), weight: 3, side: 'left' }, children: [
          dot(S('status/danger/icon', sysHex('status/danger/icon')), 10),
          fr({ dir: 'V', gap: 2, children: [txt('Check this field', 12, 700, S('status/danger/text', sysHex('status/danger/text')), { family: f }), txt('Enter a valid ZIP code.', 12, 400, c('text/primary'), { family: f })] }),
        ] }),
      ],
    });
  };

  // C00 · how a color travels: brand guide → primitive → semantic role → component token → code.
  const actionAlias = first ? x.semantic.find((s) => s.name === 'action/primary')?.values[first.name]?.alias : undefined;
  const step = (n: number, title: string, children: NodeSpec[], highlight = false): NodeSpec =>
    fr({ name: title, dir: 'V', w: 190, pad: 14, gap: 8, fill: highlight ? c('fill/accent') : SOFT, stroke: highlight ? { ...c('border/focus'), weight: 1 } : undefined, radius: { collection: '', name: '', value: 8 }, children: [txt(`${n} · ${title}`.toUpperCase(), 10, 700, INK), ...children] });
  const arrow = txt('→', 16, 400, MUTED);
  const travel = fr({ name: 'Alias chain', dir: 'H', gap: 12, cross: 'CENTER', children: [
    step(1, 'Brand guide', [{ t: 'rect', w: 162, h: 32, fill: plain(first?.primary ?? '#000000'), radius: { collection: '', name: '', value: 4 } }, txt(`${first?.name ?? ''} primary`, 11, 400, MUTED), txt(first?.primary ?? '', 11, 400, INK, { mono: true })]),
    arrow,
    step(2, 'Primitive', [fr({ dir: 'H', gap: 4, children: (actionAlias ? [actionAlias] : []).map((a) => ({ t: 'rect', w: 32, h: 32, fill: Pr(a, x.prim[a] ?? '#FF00FF'), radius: { collection: '', name: '', value: 4 } }) as NodeSpec) }), txt(`Primitives / ${actionAlias ?? '—'}`, 11, 400, INK, { mono: true, w: 162 })]),
    arrow,
    step(3, 'Semantic role', [fr({ dir: 'H', pad: [2, 8, 2, 8], fill: plain('#FFFFFF'), radius: { collection: '', name: '', value: 10 }, children: [txt('action/primary', 11, 600, INK)] }), txt(`Color / action/primary, one value per brand mode`, 11, 400, MUTED, { w: 162 })], true),
    arrow,
    step(4, 'Component', [fr({ dir: 'H', pad: [6, 12, 6, 12], fill: x.buttonToken ? { collection: 'Component', name: x.buttonToken, hex: semHex('action/primary') } : c('action/primary'), radius: radius('radius/control', first?.radius ?? 6), children: [txt('Button', 12, 700, c('action/on-primary'))] }), txt(x.buttonToken ? `Component / ${x.buttonToken}` : 'Bound to Color / action/primary', 11, 400, INK, { mono: true, w: 162 })]),
    arrow,
    step(5, 'Code', [fr({ dir: 'V', pad: 10, fill: plain('#17181C'), radius: { collection: '', name: '', value: 6 }, children: [txt(`background: var(${cssVar('color', 'action/primary')});`, 10, 400, plain('#FFFFFF'), { mono: true, w: 142 })] })]),
  ] });

  const rampDots = (names: string[]) => fr({ dir: 'H', gap: 6, children: names.map((n) => dot(Pr(n, x.prim[n] ?? '#FF00FF'))) });
  const pw = widthFor(Math.min(4, x.brands.length) || 1);
  const palettes = grid(x.brands.map((b) => fr({ name: b.name, dir: 'V', w: pw, pad: 16, gap: 8, stroke: { ...LINE, weight: 1 }, radius: { collection: '', name: '', value: 10 }, children: [
    txt(b.name, 16, 700, INK),
    txt('Brand ramp', 11, 400, MUTED),
    rampDots(x.brandSteps.map((s) => `brand/${b.id}/${s}`)),
    txt(`${b.primary} at 600 · ${b.font}`, 11, 400, MUTED, { mono: true }),
  ] })), Math.min(4, x.brands.length) || 1);
  const cpw = widthFor(3);
  const corePalettes = grid(x.ramps.map((r) => fr({ name: r.name, dir: 'V', w: cpw, pad: 16, gap: 8, stroke: { ...LINE, weight: 1 }, radius: { collection: '', name: '', value: 10 }, children: [
    txt(r.name, 16, 700, INK),
    rampDots(x.rampSteps.map((s) => `${r.id}/${s}`)),
    txt(r.id === 'primary' || r.id === 'secondary' ? 'Core: the corporate brand. Other brands override the action roles.' : r.id === 'neutral' ? 'Shared grays for text, borders and surfaces. The same in every brand.' : 'State color. The same in every brand, always with an icon and text.', 11, 400, MUTED, { w: cpw - 32 }),
  ] })), 3);

  const overview: DocFrame = {
    name: `${prefix}C00 Overview`,
    kicker: 'Foundations / Color',
    title: 'Color system',
    intro: `How color works across ${x.brands.length === 1 ? 'the brand' : `all ${x.brands.length} brands`}: one set of roles, a mode per brand, and contrast checked on every pair. For the designers building in Figma and the developers shipping it.`,
    sections: [
      { title: 'One design for every brand', aside: 'The same layers in each brand’s Color mode.', intro: 'Each card is identical: only the Color and Shape modes differ. Change a brand’s primary once and every component follows.', blocks: [{ k: 'nodes', node: grid(x.brands.map(brandCard), per) }] },
      { title: 'How a color travels from brand guide to live page', intro: 'Components never use a hex or a primitive directly. They bind to a role (or a component token that aliases one), so a brand is a mode, not a fork.', blocks: [{ k: 'nodes', node: travel }] },
      { title: 'Brand palettes at a glance', intro: 'Each brand’s primary becomes a ramp with the brand color kept exactly at 600.', blocks: [{ k: 'nodes', node: palettes }] },
      { title: 'Core palettes at a glance', intro: 'Ten steps per ramp, from 50 to 900. Neutral and the state colors are shared by every brand.', blocks: [{ k: 'nodes', node: corePalettes }] },
    ],
  };

  // C01 · brand palettes: one section per brand; the roles each step feeds come from the aliases.
  const feeds = (brand: string, prim: string) => x.semantic.filter((s) => s.values[brand]?.alias === prim).map((s) => s.name);
  const strip = (names: string[], labels: string[]) => {
    const w = Math.floor(W / names.length);
    return fr({ name: 'Ramp', dir: 'H', children: names.map((n, i) => {
      const hex = x.prim[n] ?? '#FF00FF';
      const onWhite = contrast(hex, '#FFFFFF');
      return fr({ name: labels[i], dir: 'V', w, gap: 6, children: [
        { t: 'rect', w, h: 88, fill: Pr(n, hex) } as NodeSpec,
        fr({ dir: 'V', pad: [0, 8, 0, 8], gap: 2, children: [txt(labels[i] ?? '', 12, 700, INK), txt(hex, 11, 400, INK, { mono: true }), txt(`${onWhite.toFixed(1)}:1 on white`, 10, 400, onWhite >= 4.5 ? plain('#067647') : MUTED)] }),
      ] });
    }) });
  };
  const rampRows = (names: string[], labels: string[], use: (n: string) => string): Cell[][] =>
    names.map((n, i) => {
      const hex = x.prim[n] ?? '#FF00FF';
      const w = contrast(hex, '#FFFFFF');
      const k = contrast(hex, '#000000');
      return [labels[i] ?? '', { text: hex, swatch: hex, bind: { collection: 'Primitives', name: n }, mono: true }, verdict(w, 4.5), verdict(k, 4.5), { text: `${n}`, mono: true }, use(n) || '—'];
    });
  const brandPalettes: DocFrame = {
    name: `${prefix}C01 Brand palettes`,
    kicker: 'Foundations / Color',
    title: 'Brand palettes',
    intro: 'Every brand gets the same steps, generated from its primary. The roles column shows which semantic colors alias each step in that brand.',
    sections: x.brands.map((b, i) => {
      const names = x.brandSteps.map((s) => `brand/${b.id}/${s}`);
      // The first brand is the core: its roles alias the core ramps, not brand/<id>/*.
      const use = (n: string) => feeds(b.name, i === 0 ? n.replace(`brand/${b.id}/`, 'primary/') : n).join(', ');
      return {
        title: b.name,
        aside: `Primitives / brand/${b.id}/*`,
        intro: `Generated from ${b.primary}, kept exactly at 600. Typeface ${b.font}; control radius ${b.radius}px.${i === 0 ? ' This is the core brand: its roles alias the core Primary ramp (see Primitive ramps).' : ''}`,
        blocks: [
          { k: 'nodes', node: strip(names, x.brandSteps.map(String)) },
          { k: 'table', columns: ['Step', 'Hex', 'On white', 'On black', 'Variable', 'Roles it feeds in this brand'], widths: [70, 150, 150, 150, 220, 380], rows: rampRows(names, x.brandSteps.map(String), use) },
        ],
      };
    }),
  };

  // C02 · primitive ramps.
  const usedBy = (prim: string) => {
    const roles = [...new Set(x.semantic.filter((s) => Object.values(s.values).some((v) => v.alias === prim)).map((s) => s.name))];
    const sys = x.system.filter((s) => s.alias === prim).map((s) => `System ${s.name}`);
    return [...roles, ...sys].join(', ');
  };
  const primitives: DocFrame = {
    name: `${prefix}C02 Primitive ramps`,
    kicker: 'Foundations / Color',
    title: 'Primitive ramps',
    intro: 'The raw palette. Primitives are hidden from Figma’s pickers: designers pick roles, never ramps. Ratios are against white and black; 4.5:1 is the bar for text.',
    sections: x.ramps.map((r) => {
      const names = x.rampSteps.map((s) => `${r.id}/${s}`);
      const firstAA = x.rampSteps.find((s) => contrast(x.prim[`${r.id}/${s}`] ?? '#FFFFFF', '#FFFFFF') >= 4.5);
      return {
        title: r.name,
        aside: `Primitives / ${r.id}/*`,
        intro: `Base ${r.base}${firstAA ? `; text on white from ${firstAA} up` : ''}.`,
        blocks: [
          { k: 'nodes', node: strip(names, x.rampSteps.map(String)) },
          { k: 'table', columns: ['Step', 'Hex', 'On white', 'On black', 'Variable', 'Used by'], widths: [70, 150, 150, 150, 180, 420], rows: rampRows(names, x.rampSteps.map(String), usedBy) },
        ],
      };
    }),
  };

  // C03 · semantic roles, grouped by job; one hex column per brand.
  const n = x.brands.length || 1;
  const bw = Math.max(96, Math.floor((W - 280 - 240) / n));
  const roleRows = (names: string[]): Cell[][] =>
    names.map((name) => {
      const s = x.semantic.find((v) => v.name === name);
      const alias = s?.values[first?.name ?? '']?.alias;
      return [
        { text: `${name}\n${cssVar('color', name)}`, swatch: semHex(name), bind: { collection: 'Color', name } },
        ...x.brands.map((b): Cell => ({ text: s?.values[b.name]?.hex ?? '—', swatch: s?.values[b.name]?.hex ?? '#FF00FF', mono: true })),
        `${USE[name] ?? s?.description ?? ''}${alias ? `\n→ ${alias}` : ''}`,
      ];
    });
  const sections: DocSection[] = GROUPS.map((g) => ({ g, names: x.semantic.map((s) => s.name).filter(g.match) }))
    .filter((v) => v.names.length)
    .map(({ g, names }) => ({ title: g.title, aside: `${names.length} roles`, intro: g.intro, blocks: [{ k: 'table', columns: ['Role · CSS variable', ...x.brands.map((b) => b.name), `Use · alias in ${first?.name ?? ''}`], widths: [280, ...x.brands.map(() => bw), 240], rows: roleRows(names) }] }));
  sections.push({
    title: 'System: states and status messages',
    aside: `${x.system.length} roles · one mode`,
    intro: 'Disabled, placeholder and status-message colors are the same in every brand, so a warning always looks like a warning. Status text takes the first step from 700 that reads at 4.5:1 on its tint.',
    blocks: [{ k: 'table', columns: ['Role', 'Hex', 'Alias', 'CSS variable'], widths: [300, 200, 260, 360], rows: x.system.map((s) => [{ text: s.name, swatch: s.hex, bind: { collection: 'System', name: s.name } }, { text: s.hex, mono: true }, { text: s.alias, mono: true }, { text: webName('System', s.name), mono: true }]) }],
  });
  const semantic: DocFrame = {
    name: `${prefix}C03 Semantic roles`,
    kicker: 'Foundations / Color',
    title: 'Semantic roles',
    intro: `${x.semantic.length} roles in the Color collection, one mode per brand. Each role says what a color is for; its value per brand is an alias to that brand’s primitives.`,
    sections,
  };

  // C04 · contrast: the pairs components use, in every brand; then a full matrix per brand.
  type Pair = { fg: string; bg: string; need: number; where: string };
  const pairs: Pair[] = [
    { fg: 'text/primary', bg: 'surface/page', need: 4.5, where: 'Body copy' },
    { fg: 'text/muted', bg: 'surface/page', need: 4.5, where: 'Supporting text' },
    { fg: 'text/primary', bg: 'surface/subtle', need: 4.5, where: 'Alternate sections' },
    { fg: 'text/muted', bg: 'surface/subtle', need: 4.5, where: 'Captions on alternate sections' },
    { fg: 'text/link', bg: 'surface/page', need: 4.5, where: 'Inline links' },
    { fg: 'text/link', bg: 'fill/accent', need: 4.5, where: 'Links in tinted panels' },
    { fg: 'text/primary', bg: 'fill/accent', need: 4.5, where: 'Text in tinted panels' },
    { fg: 'action/on-primary', bg: 'action/primary', need: 4.5, where: 'Primary button' },
    { fg: 'action/on-primary', bg: 'action/primary-hover', need: 4.5, where: 'Primary button, hover' },
    { fg: 'text/inverse', bg: 'surface/inverse', need: 4.5, where: 'Dark neutral sections' },
    { fg: 'text/inverse', bg: 'surface/brand-dark', need: 4.5, where: 'Hero and footer text' },
    { fg: 'text/link-on-dark', bg: 'surface/brand-dark', need: 4.5, where: 'Links on dark' },
    { fg: 'text/on-action-on-dark', bg: 'action/primary-on-dark', need: 4.5, where: 'Primary button on dark' },
    { fg: 'border/control', bg: 'surface/page', need: 3, where: 'Field borders (non-text, 3:1)' },
    { fg: 'border/focus', bg: 'surface/page', need: 3, where: 'Focus ring (non-text, 3:1)' },
    { fg: 'border/focus-on-dark', bg: 'surface/brand-dark', need: 3, where: 'Focus ring on dark (3:1)' },
  ].filter((p) => x.semantic.some((s) => s.name === p.fg) && x.semantic.some((s) => s.name === p.bg));
  const sysPairs = (['danger', 'warning', 'success'] as const).map((k) => ({ fg: `status/${k}/text`, bg: `status/${k}/bg`, need: 4.5, where: `${k[0]?.toUpperCase()}${k.slice(1)} message` })).filter((p) => x.system.some((s) => s.name === p.fg));
  const ratioIn = (p: Pair, brand: string) => contrast(semHex(p.fg, brand), semHex(p.bg, brand));
  const pass = pairs.reduce((k, p) => k + x.brands.filter((b) => ratioIn(p, b.name) >= p.need).length, 0) + sysPairs.filter((p) => contrast(sysHex(p.fg), sysHex(p.bg)) >= p.need).length;
  const total = pairs.length * x.brands.length + sysPairs.length;
  const fgs = ['text/primary', 'text/muted', 'text/link', 'text/inverse', 'text/link-on-dark', 'action/on-primary'].filter((f) => x.semantic.some((s) => s.name === f));
  const bgs = ['surface/page', 'surface/subtle', 'fill/accent', 'action/primary', 'surface/inverse', 'surface/brand-dark'].filter((f) => x.semantic.some((s) => s.name === f));
  const mw = Math.floor((W - 200) / bgs.length);
  const contrastFrame: DocFrame = {
    name: `${prefix}C04 Contrast matrix`,
    kicker: 'Foundations / Color',
    title: 'Contrast matrix',
    intro: `${pass} of ${total} checks pass${pass === total ? '' : ': fix the failing pairs in the brand theme before approval'}. Text needs 4.5:1 (WCAG 1.4.3); borders and focus rings need 3:1 (1.4.11). Ratios are computed from the values in the library.`,
    sections: [
      {
        title: 'Pairs the components use',
        aside: 'Every brand',
        intro: 'The foreground and background each role pair is designed for, checked in every brand mode.',
        blocks: [{ k: 'table', columns: ['Foreground', 'Background', 'Where', ...x.brands.map((b) => b.name)], widths: [190, 190, 200, ...x.brands.map(() => Math.floor(540 / n))], rows: pairs.map((p) => [{ text: p.fg, swatch: semHex(p.fg), bind: { collection: 'Color', name: p.fg } }, { text: p.bg, swatch: semHex(p.bg), bind: { collection: 'Color', name: p.bg } }, p.where, ...x.brands.map((b) => verdict(ratioIn(p, b.name), p.need))]) }],
      },
      ...(sysPairs.length
        ? [{
            title: 'Status messages',
            aside: 'System · every brand',
            intro: 'Status text on its tint. The same in every brand.',
            blocks: [{ k: 'table', columns: ['Foreground', 'Background', 'Where', 'Ratio'], widths: [260, 260, 300, 300], rows: sysPairs.map((p) => [{ text: p.fg, swatch: sysHex(p.fg), bind: { collection: 'System', name: p.fg } }, { text: p.bg, swatch: sysHex(p.bg), bind: { collection: 'System', name: p.bg } }, p.where, verdict(contrast(sysHex(p.fg), sysHex(p.bg)), p.need)]) }],
          } satisfies DocSection]
        : []),
      ...x.brands.map((b): DocSection => ({
        title: `Matrix · ${b.name}`,
        aside: 'Every text role on every surface',
        intro: 'For checking new combinations. Most cells are not meant to be used; the pairs above are.',
        blocks: [{ k: 'table', columns: ['Text \\ surface', ...bgs], widths: [200, ...bgs.map(() => mw)], rows: fgs.map((f) => [{ text: f, swatch: semHex(f, b.name) }, ...bgs.map((g): Cell => verdict(contrast(semHex(f, b.name), semHex(g, b.name)), 4.5))]) }],
      })),
    ],
  };

  return { page: x.pages.color, prefix, band, accent, frames: [overview, brandPalettes, primitives, semantic, contrastFrame] };
}

// ---------------------------------------------------------------- typography
const SAMPLES: Record<string, string> = {
  display: 'Proven strength',
  'heading.1': 'Understanding treatment',
  'heading.2': 'Treatment options',
  'heading.3': 'Starting treatment',
  'heading.4': 'Dosing schedule',
  'body.large': 'Find out if treatment could be right for you.',
  body: 'Talk to your healthcare provider about your goals.',
  small: 'Actor portrayal. Individual results may vary.',
  legal: 'Please see full Prescribing Information.',
};
function typePage(x: FoundationCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Typography · ';
  const L = x.layouts;
  const web = L.filter((l) => l.id !== 'email');
  const desk = L[0]?.label ?? 'Desktop';
  const mob = (web.find((l) => l.id === 'mobile') ?? web[web.length - 1] ?? L[0])?.label ?? 'Mobile';
  const size = (t: FoundationCtx['type'][number], l: string) => t.by[l] ?? [0, 0];
  const minSize = Math.min(...x.type.flatMap((t) => web.map((l) => size(t, l.label)[0])));
  const body = x.type.find((t) => t.token === 'body');
  const bodyRatio = body ? size(body, desk)[1] / size(body, desk)[0] : 0;
  const display = x.type[0];

  // T00 · typefaces by brand: each card in its brand's modes, the specimen in its brand's family.
  const per = Math.min(3, x.brands.length) || 1;
  const cw = widthFor(per);
  const faces = grid(x.brands.map((b) => fr({ name: b.name, dir: 'V', w: cw, pad: 20, gap: 10, stroke: { ...LINE, weight: 1 }, radius: { collection: '', name: '', value: 12 }, modes: [{ collection: 'Color', mode: b.name }, { collection: 'Typography', mode: b.name }], children: [
    txt(b.name.toUpperCase(), 11, 700, MUTED),
    txt('Aa', 64, 700, c('action/primary'), { family: b.font, lh: 72 }),
    txt(b.font, 20, 700, INK, { family: b.font }),
    txt('Typography / font/body', 11, 400, MUTED, { mono: true }),
    txt('Talk to your healthcare provider about whether treatment is right for you.', 14, 400, INK, { family: b.font, w: cw - 40 }),
    fr({ dir: 'H', gap: 12, children: [400, 600, 700].map((wt) => txt(`${wt === 400 ? 'Regular' : wt === 600 ? 'Semi Bold' : 'Bold'} ${wt}`, 12, wt, INK, { family: b.font })) }),
  ] })), per);
  const principle = (title: string, text: string): NodeSpec => fr({ name: title, dir: 'V', w: widthFor(3), pad: 20, gap: 8, fill: SOFT, radius: { collection: '', name: '', value: 10 }, children: [txt(title, 16, 700, INK), txt(text, 13, 400, MUTED, { w: widthFor(3) - 40 })] });
  const overview: DocFrame = {
    name: `${prefix}T00 Overview & typefaces`,
    kicker: 'Foundations / Typography',
    title: 'Typography',
    intro: `One type scale for every brand and layout. Brands change the family; layouts change the size. ${x.type.length} steps, ${L.length} layouts, ${x.type.length * L.length} text styles.`,
    sections: [
      {
        title: 'Principles',
        blocks: [{ k: 'nodes', node: grid([
          principle('One scale, every brand', `The text styles are shared. Each brand sets its own family through Typography / font/body, so a brand is a mode, not another set of styles.`),
          principle('Sizes step down by layout', display ? `${display.style} is ${size(display, desk)[0]}px on ${desk} and ${size(display, mob)[0]}px on ${mob}. Body and labels barely move, so reading comfort holds.` : ''),
          principle(`Nothing below ${minSize}px`, `The smallest web size is ${minSize}px (legal text). Body line height is ${bodyRatio.toFixed(2)}× its size; WCAG 1.4.12 asks that text survive 1.5× spacing.`),
        ], 3) }],
      },
      { title: 'Typefaces by brand', aside: 'Each card in its brand’s Typography mode', intro: 'The family each brand’s sites use, found during discovery. A family the file does not have falls back to Inter in this specimen.', blocks: [{ k: 'nodes', node: faces }] },
      {
        title: 'Text styles in this file',
        intro: 'A set of styles per layout, named “Layout/Step”, e.g. Mobile/Heading 1. The same sizes are variables in the Responsive collection (one mode per layout) for components that switch layout.',
        blocks: [{ k: 'table', columns: ['Layout', 'Viewport', 'Styles', 'Family', 'Example'], widths: [160, 220, 120, 260, 360], rows: L.map((l) => [l.label, l.id === 'email' ? `${l.frame}px wide` : l.min ? `≥ ${l.min}px` : `< ${web.find((w) => w.min > 0 && w.min < 1000)?.min ?? 768}px`, String(x.type.length), l.id === 'email' ? 'Arial (email clients)' : x.coreFont, { text: `${l.label}/${x.type[1]?.style ?? 'Heading 1'}`, mono: true }]) }],
      },
    ],
  };

  // T01 · type scale: a column per layout, each sample in its text style.
  const colW = Math.floor((W - 16 * (L.length - 1)) / L.length);
  const columns = fr({ name: 'Layouts', dir: 'H', gap: 16, cross: 'MIN', children: L.map((l) => fr({ name: l.label, dir: 'V', w: colW, pad: 16, gap: 14, fill: SOFT, radius: { collection: '', name: '', value: 10 }, children: [
    txt(`${l.label} · ${l.id === 'email' ? `${l.frame}px` : l.min ? `≥${l.min}` : `<${web.find((w) => w.min > 0 && w.min < 1000)?.min ?? 768}`}`, 12, 700, INK),
    ...x.type.flatMap((t) => [txt(`${t.style} · ${size(t, l.label)[0]}/${size(t, l.label)[1]}`, 10, 400, MUTED), styled(SAMPLES[t.token] ?? t.style, `${l.label}/${t.style}`, c('text/primary'), colW - 32)]),
  ] })) });
  const barColors = [Pr('primary/700', x.prim['primary/700'] ?? '#1F5FA8'), Pr('primary/400', x.prim['primary/400'] ?? '#6E9BD0'), Pr('secondary/600', x.prim['secondary/600'] ?? '#00857C'), Pr('neutral/400', x.prim['neutral/400'] ?? '#858F9C')];
  const maxPx = Math.max(...x.type.flatMap((t) => L.map((l) => size(t, l.label)[0])));
  const k = Math.min(6, Math.floor((W - 140 - L.length * 40) / L.length / maxPx) || 1);
  const bars = fr({ name: 'Hierarchy', dir: 'V', gap: 6, children: [
    ...x.type.map((t) => fr({ name: t.style, dir: 'H', gap: 8, children: [txt(t.style, 12, 700, INK, { w: 120 }), ...L.map((l, i) => fr({ dir: 'H', w: maxPx * k + 32, gap: 6, children: [{ t: 'rect', w: size(t, l.label)[0] * k, h: 16, fill: barColors[i % barColors.length], radius: { collection: '', name: '', value: 2 } } as NodeSpec, txt(String(size(t, l.label)[0]), 11, 400, MUTED)] }))] })),
    fr({ name: 'Legend', dir: 'H', gap: 16, children: L.map((l, i) => fr({ dir: 'H', gap: 6, children: [{ t: 'rect', w: 12, h: 12, fill: barColors[i % barColors.length], radius: { collection: '', name: '', value: 2 } } as NodeSpec, txt(l.label, 11, 400, MUTED)] })) }),
  ] });
  const lw = Math.floor(420 / L.length);
  const tokenRows: Cell[][] = x.type.map((t) => {
    const [s, lh] = size(t, desk);
    const slug = t.token.replace(/\./g, '-');
    return [t.style, ...L.map((l): Cell => `${size(t, l.label)[0]} / ${size(t, l.label)[1]}`), (lh / s).toFixed(2), String(t.weight), { text: `font-size/${slug} · line-height/${slug}\n${cssVar('font-size', slug)}`, mono: true }];
  });
  // Fluid display type between the mobile and desktop viewports: clamp(min, intercept + slope·vw, max).
  const vMin = 375;
  const vMax = web.find((l) => l.id === 'desktop')?.min ?? 1200;
  const fluid = x.type.filter((t) => size(t, desk)[0] - size(t, mob)[0] >= 4).map((t) => {
    const lo = size(t, mob)[0];
    const hi = size(t, desk)[0];
    const slope = (hi - lo) / (vMax - vMin);
    const icpt = lo - slope * vMin;
    const rem = (px: number) => `${+(px / 16).toFixed(4)}rem`;
    return `.ds-${t.token.replace(/\./g, '-')} { font-size: clamp(${rem(lo)}, ${rem(icpt)} + ${+(slope * 100).toFixed(4)}vw, ${rem(hi)}); }`;
  });
  const scale: DocFrame = {
    name: `${prefix}T01 Type scale`,
    kicker: 'Foundations / Typography',
    title: 'Type scale',
    intro: `${x.type.length} steps across ${L.map((l) => l.label).join(', ')}. Each column uses that layout’s text styles; the steps and their names are the same everywhere, only the sizes change.`,
    sections: [
      { title: 'Same styles, every layout', blocks: [{ k: 'nodes', node: columns }] },
      { title: 'Heading hierarchy', intro: 'Bar length is the font size in each layout. Headings step down on smaller screens; body and labels hold their size.', blocks: [{ k: 'nodes', node: bars }] },
      { title: 'Typography tokens', intro: 'Size / line height in px. Variables live in the Responsive collection, one mode per layout.', blocks: [{ k: 'table', columns: ['Step', ...L.map((l) => l.label), 'Ratio', 'Weight', 'Variables · CSS'], widths: [130, ...L.map(() => lw), 70, 70, W - 130 - lw * L.length - 140], rows: tokenRows }] },
      ...(fluid.length
        ? [{ title: 'Fluid display type', intro: `On the web, the larger steps can scale smoothly between ${vMin}px and ${vMax}px instead of jumping at the breakpoints. Generated from the ${mob} and ${desk} sizes.`, blocks: [{ k: 'nodes', node: fr({ name: 'Code', dir: 'V', w: W, pad: 20, gap: 6, fill: plain('#17181C'), radius: { collection: '', name: '', value: 8 }, children: fluid.map((f) => txt(f, 12, 400, plain('#FFFFFF'), { mono: true, w: W - 40 })) }) }] } satisfies DocSection]
        : []),
    ],
  };

  // T02 · weight, leading, tracking and measure.
  const weights = [
    { w: 400, name: 'Regular', use: x.type.filter((t) => t.weight === 400).map((t) => t.style).join(', ') },
    { w: 600, name: 'Semi Bold', use: x.type.filter((t) => t.weight === 600).map((t) => t.style).join(', ') },
    { w: 700, name: 'Bold', use: 'Calls to action: buttons and text links (Typography / font-weight/cta)' },
  ];
  const lead = x.type.map((t): Cell[] => {
    const [s, lh] = size(t, desk);
    const r = lh / s;
    const isBody = t.weight === 400;
    const ok = isBody ? r >= 1.45 : r >= 1.15 && r <= 1.45;
    return [t.style, `${s} / ${lh}`, r.toFixed(2), isBody ? 'Body: 1.5 or more' : 'Headings: 1.15–1.4', { text: ok ? 'Within range' : 'Outside range', tone: ok ? 'ok' : 'warn' }, '0'];
  });
  const bodyStyle = `${desk}/${body?.style ?? 'Body'}`;
  const bodyPx = body ? size(body, desk)[0] : 14;
  const chars = (n: number) => Math.round(n * bodyPx * 0.5); // about half an em per character
  const para = 'Talk to your healthcare provider about the benefits and risks of treatment, and about any side effects that bother you or do not go away. Keep a list of the medicines you take, and bring it to every appointment so your care team can check for interactions.';
  const measureCard = (ok: boolean, title: string, note: string, width: number): NodeSpec =>
    fr({ name: title, dir: 'V', w: width + 40, pad: 20, gap: 10, fill: ok ? plain('#ECFDF3') : plain('#FEF3F2'), stroke: { ...plain(ok ? '#067647' : '#B42318'), weight: 3, side: 'top' }, radius: { collection: '', name: '', value: 8 }, children: [txt(`${ok ? '✓ Do' : '✕ Don’t'} · ${title}`, 13, 700, plain(ok ? '#067647' : '#B42318')), styled(para, bodyStyle, c('text/primary'), width), txt(note, 12, 400, MUTED, { w: width })] });
  const rhythm: DocFrame = {
    name: `${prefix}T02 Weight, leading, tracking & measure`,
    kicker: 'Foundations / Typography',
    title: 'Weight, leading, tracking & measure',
    intro: 'The rules that keep long safety and dosing copy readable on every brand.',
    sections: [
      { title: 'Weights', intro: 'Three weights, each with one job. Never fake bold or use weight for color contrast.', blocks: [{ k: 'nodes', node: fr({ name: 'Weights', dir: 'V', gap: 12, children: weights.map((w) => fr({ dir: 'H', gap: 24, children: [txt('Talk to your doctor', 28, w.w, INK, { family: x.coreFont, w: 360 }), fr({ dir: 'V', gap: 2, children: [txt(`${w.name} · ${w.w}`, 13, 700, INK), txt(w.use || '—', 12, 400, MUTED, { w: 680 })] })] })) }) }] },
      { title: 'Leading and tracking', intro: `Line height as a multiple of the size, on ${desk}. Tracking is 0 on every style: the families are drawn for text, and positive tracking hurts word shapes at body sizes.`, blocks: [{ k: 'table', columns: ['Step', 'Size / line height', 'Ratio', 'Rule', 'Check', 'Tracking'], widths: [180, 180, 120, 260, 230, 150], rows: lead }] },
      { title: 'Measure', intro: `Keep body text to about 45–75 characters a line. At ${bodyPx}px that is about ${chars(45)}–${chars(75)}px wide; use the grid to cap long copy, not smaller type.`, blocks: [{ k: 'nodes', node: fr({ name: 'Measure', dir: 'H', gap: 16, cross: 'MIN', children: [measureCard(true, `about 66 characters (${chars(66)}px)`, 'Comfortable: the eye finds the next line easily.', chars(66)), measureCard(false, `over 90 characters (${Math.min(chars(110), W - 16 - chars(66) - 80)}px)`, 'Long lines make readers lose their place, worst in dense safety text.', Math.min(chars(110), W - 16 - chars(66) - 80))] }) }] },
    ],
  };

  return { page: x.pages.type, prefix, band, accent, frames: [overview, scale, rhythm] };
}
