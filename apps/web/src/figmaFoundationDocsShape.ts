/**
 * Foundations documentation, slice 2: Spacing (SP00 overview and scale, SP01 spacing roles), Shape (S00 radius,
 * S01 border widths and dividers) and Elevation (E00 levels and shadow scale, E01 levels by component). Laid out like
 * the Color and Typography pages (figmaFoundationDocs.ts) and drawn by the same ensureDocPage op. Every sample is
 * bound to what it documents: padding and gaps to the spacing roles, squares to the space scale, corners to the Shape
 * roles, stroke widths to border-width, and surfaces to the elevation effect styles. Pure, no DOM.
 */

import type { ColorRef, FrameSpec, NodeSpec, RadiusRef, VarRef } from './figmaComponents.ts';
import type { Cell } from './figmaRecipes.ts';
import type { ShadowLayer } from './mvp.ts';
import { C, INK, LINE, MUTED, SOFT, W, cssVar, fr, grid, plain, txt, widthFor, type DocFrame, type DocPage, type DocSection } from './figmaFoundationDocs.ts';

export interface ShapeCtx {
  /** Brand modes in order; the first is what Figma shows by default. */
  brands: { name: string }[];
  /** Semantic colors by name, as resolved in the first brand. */
  color: Record<string, string>;
  /** Scales `space/<n>`, 1-based. */
  space: number[];
  /** Responsive `space/<group>/<size>`: the scale step each layout takes. */
  roles: { group: string; size: string; use: string; step: Record<string, number> }[];
  layouts: { id: string; label: string; section: number }[];
  /** Shape roles and their value in each brand. */
  radii: { name: string; values: Record<string, number>; use: string; rule: string }[];
  /** Scales `border-width/<name>`. */
  borders: { name: string; px: number; use: string }[];
  elevation: { level: number; name: string; style: string; use: string; css: string; layers: { key: ShadowLayer; ambient: ShadowLayer } | null }[];
  pages: { spacing: string; shape: string; elevation: string };
}

const sv = (name: string): VarRef => ({ collection: 'Scales', name });
const rv = (name: string): VarRef => ({ collection: 'Responsive', name });
const lit = (value: number): RadiusRef => ({ collection: '', name: '', value });
const mono = (text: string): Cell => ({ text, mono: true });
const chain = (steps: { title: string; lines: NodeSpec[]; hi?: boolean }[], c: (n: string) => ColorRef): FrameSpec =>
  fr({ name: 'Layers', dir: 'H', gap: 12, cross: 'CENTER', children: steps.flatMap((s, i) => [
    ...(i ? [txt('→', 16, 400, MUTED)] : []),
    fr({ name: s.title, dir: 'V', w: 320, pad: 16, gap: 8, fill: s.hi ? c('fill/accent') : SOFT, stroke: s.hi ? { ...c('border/focus'), weight: 1 } : undefined, radius: lit(8), children: [txt(`${i + 1} · ${s.title}`.toUpperCase(), 10, 700, INK), ...s.lines] }),
  ]) });
const card = (title: string, w: number, children: NodeSpec[], note?: string): FrameSpec =>
  fr({ name: title, dir: 'V', w, pad: 20, gap: 12, stroke: { ...LINE, weight: 1 }, radius: lit(12), children: [txt(title, 16, 700, INK), ...children, ...(note ? [txt(note, 12, 400, MUTED, { w: w - 40 })] : [])] });

export function shapeDocs(x: ShapeCtx): DocPage[] {
  const c = (name: string) => C(name, x.color[name] ?? '#FF00FF');
  const band = c('surface/brand-dark');
  const accent = c('action/primary-hover-on-dark');
  return [spacingPage(x, c, band, accent), shapePage(x, c, band, accent), elevationPage(x, c, band, accent)];
}

// ---------------------------------------------------------------- spacing
function spacingPage(x: ShapeCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Spacing · ';
  const L = x.layouts;
  const first = L[0]?.label ?? 'Desktop';
  const narrow = (L.find((l) => l.id === 'mobile') ?? L[L.length - 1])?.label ?? first;
  const px = (n: number) => x.space[n - 1] ?? 0;
  const role = (group: string, size: string) => x.roles.find((r) => r.group === group && r.size === size);
  const at = (group: string, size: string, layout = first) => px(role(group, size)?.step[layout] ?? 1);

  // SP00 · four jobs: each sample bound to the role it shows.
  const jw = widthFor(4);
  const inner = jw - 40;
  const job = (title: string, token: string, text: string, demo: NodeSpec): NodeSpec => card(title, jw, [demo, txt(token, 11, 400, MUTED, { mono: true })], text);
  const block = (h: number, fill: ColorRef = c('surface/neutral-hover')): NodeSpec => ({ t: 'rect', h, w: 10, fillW: true, fill, radius: lit(4) });
  const chip = (label: string): NodeSpec => fr({ dir: 'H', pad: [4, 10, 4, 10], fill: c('fill/accent'), radius: lit(12), children: [txt(label, 11, 700, c('text/primary'))] });
  const jobs = grid([
    job('Inset', 'space/inset/*', 'Padding inside a surface: cards, alerts, fields, modals.', fr({ name: 'Inset sample', dir: 'V', w: inner, pad: at('inset', 'md'), vars: { pad: rv('space/inset/md') }, fill: c('fill/accent'), radius: lit(8), children: [fr({ dir: 'H', fillW: true, pad: 8, fill: c('surface/page'), radius: lit(4), children: [txt('Content', 12, 400, c('text/primary'))] })] })),
    job('Stack', 'space/stack/*', 'Vertical gaps between stacked items: label to field, paragraph to paragraph.', fr({ name: 'Stack sample', dir: 'V', w: inner, gap: at('stack', 'sm'), vars: { gap: rv('space/stack/sm') }, children: [block(14), block(14), block(14)] })),
    job('Inline', 'space/inline/*', 'Horizontal gaps between items in a row: icon to label, chips, buttons.', fr({ name: 'Inline sample', dir: 'H', gap: at('inline', 'sm'), vars: { gap: rv('space/inline/sm') }, children: [chip('Dosing'), chip('Safety'), chip('Cost')] })),
    job('Section', 'layout/section', 'Space between page sections. Set per layout in Responsive.', fr({ name: 'Section sample', dir: 'V', w: inner, gap: L[0]?.section ?? 96, vars: { gap: rv('layout/section') }, children: [block(16, c('surface/subtle')), block(16, c('surface/subtle'))] })),
  ], 4);

  // SP00 · the scale: true-size squares bound to the scale, and which roles use each step.
  const squares = fr({ name: 'Scale', dir: 'H', gap: 24, cross: 'MAX', children: x.space.map((v, i) => fr({ name: `space/${i + 1}`, dir: 'V', gap: 8, cross: 'CENTER', children: [
    { t: 'rect', name: 'Size', w: v, h: v, fill: c('action/primary'), radius: lit(2), vars: { w: sv(`space/${i + 1}`), h: sv(`space/${i + 1}`) } },
    txt(`space/${i + 1}`, 11, 700, INK, { mono: true }),
    txt(`${v}px`, 11, 400, MUTED),
  ] })) });
  const usedBy = (n: number) => x.roles.filter((r) => r.step[first] === n || r.step[narrow] === n).map((r) => `${r.group}/${r.size}`);
  const scaleRows: Cell[][] = x.space.map((v, i) => [mono(`space/${i + 1}`), `${v}px`, `${+(v / 16).toFixed(3)}rem`, mono(cssVar('space', String(i + 1))), usedBy(i + 1).join(', ') || '—']);
  const ex = role('inset', 'lg');
  const overview: DocFrame = {
    name: `${prefix}SP00 Overview & scale`,
    kicker: 'Foundations / Spacing',
    title: 'Spacing',
    intro: `${x.space.length} steps from ${x.space[0]} to ${x.space[x.space.length - 1]}px. Components never use a step directly: they use a role (inset, stack, inline or section), and each role picks a step per layout.`,
    sections: [
      {
        title: 'Three layers',
        intro: 'A step of the scale, a role that says what the space is for, and the component that uses the role. Change a step and every role on it follows.',
        blocks: [{ k: 'nodes', node: chain([
          { title: 'Scale', lines: [txt(`Scales / space/${ex?.step[first] ?? 5}`, 12, 400, INK, { mono: true }), txt(`${at('inset', 'lg')}px, the same everywhere`, 12, 400, MUTED)] },
          { title: 'Role', hi: true, lines: [txt('Responsive / space/inset/lg', 12, 400, INK, { mono: true }), txt(L.map((l) => `${l.label} ${at('inset', 'lg', l.label)}`).join(' · '), 12, 400, MUTED, { w: 288 })] },
          { title: 'Component', lines: [txt('Card padding', 12, 700, INK), txt('Bound to the role, so the card tightens on small screens by itself.', 12, 400, MUTED, { w: 288 })] },
        ], c) }],
      },
      { title: 'Four jobs', intro: 'Every space in a layout is one of four jobs. Each sample is bound to its token.', blocks: [{ k: 'nodes', node: jobs }] },
      { title: 'The scale', aside: 'Scales collection · shown at true size', intro: `Multiples of 4. The squares are bound to the scale, so they resize if a step changes.`, blocks: [{ k: 'nodes', node: squares }, { k: 'table', columns: ['Token', 'Value', 'rem', 'CSS', `Roles on this step (${first} or ${narrow})`], widths: [140, 100, 100, 200, 580], rows: scaleRows }] },
    ],
  };

  // SP01 · the roles, by group, and the inset role at work in every layout.
  const lw = Math.min(100, Math.floor(400 / L.length));
  const roleTable = (group: string): DocSection['blocks'][number] => ({
    k: 'table',
    columns: ['Token', ...L.map((l) => l.label), 'Alias', 'Use'],
    widths: [170, ...L.map(() => lw), 210, W - 170 - lw * L.length - 210],
    rows: x.roles.filter((r) => r.group === group).map((r) => {
      const steps = [...new Set(L.map((l) => r.step[l.label] ?? 0))];
      return [mono(`space/${group}/${r.size}`), ...L.map((l): Cell => String(px(r.step[l.label] ?? 1))), mono(steps.map((s) => `space/${s}`).join(' · ')), r.use];
    }),
  });
  const cw = widthFor(L.length);
  const inUse = fr({ name: 'Inset in every layout', dir: 'H', gap: 16, cross: 'MIN', children: L.map((l) => fr({ name: l.label, dir: 'V', w: cw, gap: 8, modes: [{ collection: 'Responsive', mode: l.label }], children: [
    txt(`${l.label} · inset/lg ${at('inset', 'lg', l.label)} · stack/sm ${at('stack', 'sm', l.label)}`, 11, 700, MUTED),
    fr({ name: 'Card', dir: 'V', w: cw, pad: at('inset', 'lg', l.label), gap: at('stack', 'sm', l.label), vars: { pad: rv('space/inset/lg'), gap: rv('space/stack/sm') }, fill: c('surface/page'), stroke: { ...c('border/default'), weight: 1 }, radius: { collection: 'Shape', name: 'radius/card', value: 8 }, children: [
      txt('Help paying for treatment', 15, 700, c('text/primary'), { fillW: true }),
      txt('Eligible patients may pay as little as $0 a month.', 12, 400, c('text/muted'), { fillW: true }),
      fr({ name: 'Actions', dir: 'H', gap: at('inline', 'md', l.label), vars: { gap: rv('space/inline/md') }, children: [chip('Enroll'), chip('Learn more')] }),
    ] }),
  ] })) });
  const roles: DocFrame = {
    name: `${prefix}SP01 Spacing roles`,
    kicker: 'Foundations / Spacing',
    title: 'Spacing roles',
    intro: `${x.roles.length} roles in the Responsive collection, each an alias of a scale step. ${first} and wider layouts take the larger step and ${narrow} the smaller, so components tighten on small screens without new tokens.`,
    sections: [
      { title: 'Inset', intro: 'Padding inside a surface, the same on all sides unless a component token says otherwise (buttons and chips are wider than tall).', blocks: [roleTable('inset')] },
      { title: 'Stack', intro: 'Vertical gaps between stacked items.', blocks: [roleTable('stack')] },
      { title: 'Inline', intro: 'Horizontal gaps between items in a row.', blocks: [roleTable('inline')] },
      { title: 'Section', intro: 'Space between page sections: one value per layout, not aliased, because sections follow the grid.', blocks: [{ k: 'table', columns: ['Token', ...L.map((l) => l.label), 'Use'], widths: [170, ...L.map(() => lw), W - 170 - lw * L.length], rows: [[mono('layout/section'), ...L.map((l) => String(l.section)), 'Padding above and below each page section']] }] },
      { title: 'Roles at work', aside: 'Each column in its layout’s Responsive mode', intro: 'The same card in every layout. Its padding, gaps and button spacing are bound to the roles, so only the mode changes.', blocks: [{ k: 'nodes', node: inUse }] },
    ],
  };
  return { page: x.pages.spacing, prefix, band, accent, frames: [overview, roles] };
}

// ---------------------------------------------------------------- shape: radius, borders, dividers
function shapePage(x: ShapeCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Shape · ';
  const first = x.brands[0]?.name ?? '';
  const shape = (name: string) => ({ collection: 'Shape', name, value: x.radii.find((r) => r.name === name)?.values[first] ?? 0 });
  const bw = (name: string) => x.borders.find((b) => b.name === name)?.px ?? 1;

  // S00 · three jobs.
  const jw = widthFor(3);
  const jobs = grid([
    card('Radius', jw, [fr({ dir: 'H', gap: 12, children: [0, 4, 8, 16].map((r) => ({ t: 'rect', w: 56, h: 56, fill: c('fill/accent'), stroke: { ...c('border/action'), weight: 1 }, radius: lit(r) }) as NodeSpec) })], 'Corners say what something is: square for safety information, soft for controls and cards.'),
    card('Border', jw, [fr({ dir: 'H', gap: 12, children: x.borders.map((b) => fr({ w: 72, h: 56, stroke: { ...c('border/control'), weight: b.px }, vars: { stroke: sv(`border-width/${b.name}`) }, radius: lit(6), children: [] })) })], 'Borders say where a surface ends. Three widths, each with a job.'),
    card('Divider', jw, [fr({ dir: 'V', w: jw - 40, children: ['Dosing', 'Side effects', 'Cost'].map((t) => fr({ dir: 'H', fillW: true, pad: [8, 0, 8, 0], stroke: { ...c('border/default'), weight: bw('sm'), side: 'bottom' }, vars: { stroke: sv('border-width/sm') }, children: [txt(t, 12, 400, c('text/primary'))] })) })], 'Dividers separate items inside a surface. They are borders on one side, not separate lines.'),
  ], 3);

  // S00 · the same four roles in every brand, each card in its brand's Shape mode.
  const per = Math.min(2, x.brands.length) || 1;
  const bwid = widthFor(per);
  const iw = Math.floor((bwid - 40 - 12 * 3) / 4);
  const sample = (label: string, node: NodeSpec, value: string): NodeSpec => fr({ dir: 'V', w: iw, gap: 6, children: [node, txt(label, 11, 700, INK), txt(value, 10, 400, MUTED, { mono: true })] });
  const value = (role: string, brand: string) => `${role} · ${x.radii.find((r) => r.name === role)?.values[brand] ?? 0}`;
  const brands = grid(x.brands.map((b) => fr({ name: b.name, dir: 'V', w: bwid, pad: 20, gap: 12, stroke: { ...LINE, weight: 1 }, radius: lit(12), modes: [{ collection: 'Color', mode: b.name }, { collection: 'Shape', mode: b.name }], children: [
    txt(b.name.toUpperCase(), 11, 700, MUTED),
    fr({ dir: 'H', gap: 12, cross: 'MIN', children: [
      sample('Button', fr({ name: 'Button', dir: 'H', pad: [8, 14, 8, 14], fill: c('action/primary'), radius: shape('radius/control'), children: [txt('Sign up', 12, 700, c('action/on-primary'))] }), value('radius/control', b.name)),
      sample('Field', fr({ name: 'Field', dir: 'H', w: iw, h: 36, pad: [0, 10, 0, 10], cross: 'CENTER', stroke: { ...c('border/control'), weight: 1 }, radius: shape('radius/field'), children: [txt('ZIP code', 12, 400, c('text/muted'))] }), value('radius/field', b.name)),
      sample('Card', fr({ name: 'Card', dir: 'V', w: iw, h: 64, pad: 10, fill: c('fill/accent'), radius: shape('radius/card'), children: [txt('Support', 12, 700, c('text/primary'))] }), value('radius/card', b.name)),
      sample('Safety', fr({ name: 'ISI', dir: 'V', w: iw, h: 64, pad: 10, stroke: { ...c('border/safety'), weight: 2 }, radius: shape('radius/safety'), children: [txt('IMPORTANT SAFETY INFORMATION', 8, 700, c('text/primary'), { w: iw - 20 })] }), value('radius/safety', b.name)),
    ] }),
  ] })), per);
  const nest = (ok: boolean): NodeSpec => fr({ name: ok ? 'Do' : 'Don’t', dir: 'V', w: widthFor(2), pad: 20, gap: 12, fill: ok ? plain('#ECFDF3') : plain('#FEF3F2'), stroke: { ...plain(ok ? '#067647' : '#B42318'), weight: 3, side: 'top' }, radius: lit(8), children: [
    txt(ok ? '✓ Do · inner 16 − 8 = 8' : '✕ Don’t · inner 16 inside 16', 13, 700, plain(ok ? '#067647' : '#B42318')),
    fr({ name: 'Outer · 16', dir: 'V', w: 320, pad: 8, fill: c('surface/page'), stroke: { ...c('border/default'), weight: 1 }, radius: lit(16), children: [fr({ name: `Inner · ${ok ? 8 : 16}`, dir: 'V', fillW: true, h: 80, pad: 12, fill: c('fill/accent'), radius: lit(ok ? 8 : 16), children: [txt('Image or panel', 12, 400, c('text/primary'))] })] }),
    txt(ok ? 'The gap between the curves stays even all the way round.' : 'The gap pinches at the corners, and the inner shape looks swollen.', 12, 400, MUTED, { w: widthFor(2) - 40 }),
  ] });
  const radius: DocFrame = {
    name: `${prefix}S00 Overview & radius`,
    kicker: 'Foundations / Shape',
    title: 'Radius, borders & dividers',
    intro: 'Corners say what something is, borders say where it ends, and dividers separate what is inside. Radius is set per brand; widths are the same everywhere.',
    sections: [
      { title: 'Three jobs', blocks: [{ k: 'nodes', node: jobs }] },
      {
        title: 'Radius roles',
        aside: 'Shape collection · one mode per brand',
        intro: 'Components use a role, never a number. A brand changes a role’s value; safety blocks stay square in every brand.',
        blocks: [{ k: 'table', columns: ['Role', ...x.brands.map((b) => b.name), 'Used by', 'Rule'], widths: [150, ...x.brands.map(() => 90), 300, W - 150 - 90 * x.brands.length - 300], rows: x.radii.map((r) => [mono(r.name), ...x.brands.map((b) => String(r.values[b.name] ?? 0)), r.use, r.rule]) }],
      },
      { title: 'Roles by brand', aside: 'Each card in its brand’s Shape mode', intro: 'The same four samples, bound to the roles. Only the mode changes.', blocks: [{ k: 'nodes', node: brands }] },
      { title: 'Nesting', intro: 'Inside a rounded surface, inner radius = outer radius − padding. If that is 0 or less, make the inner corner square.', blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [nest(true), nest(false)] }) }] },
    ],
  };

  // S01 · border widths and dividers.
  const widths = fr({ name: 'Widths', dir: 'V', gap: 20, children: x.borders.map((b) => fr({ name: `border-width/${b.name}`, dir: 'H', gap: 24, cross: 'CENTER', children: [
    txt(`border-width/${b.name}`, 12, 700, INK, { mono: true, w: 180 }),
    txt(`${b.px}px`, 12, 400, MUTED, { w: 48 }),
    { t: 'rect', name: 'Line', w: 320, h: b.px, fill: c('text/primary'), vars: { h: sv(`border-width/${b.name}`) } },
    fr({ name: 'Box', w: 160, h: 44, stroke: { ...c('border/control'), weight: b.px }, vars: { stroke: sv(`border-width/${b.name}`) }, radius: lit(6), children: [] }),
    txt(b.use, 12, 400, MUTED, { w: 300 }),
  ] })) });
  const COLORS: Record<string, string> = { sm: 'border/default, border/control, border/safety', md: 'border/focus, border/action, border/focus-on-dark', lg: 'Component indicator tokens (navigation, in-page links)' };
  const list = (dark: boolean): NodeSpec => fr({ name: dark ? 'On dark' : 'On light', dir: 'V', w: widthFor(2), pad: [8, 20, 8, 20], fill: dark ? c('surface/brand-dark') : c('surface/page'), stroke: dark ? undefined : { ...c('border/default'), weight: 1 }, radius: lit(8), children: ['Dosing', 'Side effects', 'Cost and coverage', 'Talk to a nurse'].map((t, i, all) => fr({ name: 'Item', dir: 'H', fillW: true, pad: [14, 0, 14, 0], ...(i < all.length - 1 ? { stroke: { ...c(dark ? 'border/subtle-on-dark' : 'border/default'), weight: bw('sm'), side: 'bottom' as const }, vars: { stroke: sv('border-width/sm') } } : {}), children: [txt(t, 13, 400, c(dark ? 'text/inverse' : 'text/primary'))] })) });
  const borders: DocFrame = {
    name: `${prefix}S01 Border widths & dividers`,
    kicker: 'Foundations / Shape',
    title: 'Border widths & dividers',
    intro: `${x.borders.length} widths (${x.borders.map((b) => `${b.px}px`).join(', ')}), the same in every brand. Strokes sit inside the edge, so a thicker border never changes a component’s size.`,
    sections: [
      { title: 'The widths', aside: 'Scales collection', intro: 'The lines and boxes are bound to the width tokens.', blocks: [{ k: 'nodes', node: widths }] },
      { title: 'Roles', intro: 'Which colors each width pairs with. Control borders and focus rings need 3:1 against the page (WCAG 1.4.11): see the contrast matrix on Foundations / Color.', blocks: [{ k: 'table', columns: ['Width', 'Value', 'Colors', 'Used for'], widths: [180, 100, 400, W - 680], rows: x.borders.map((b) => [mono(`border-width/${b.name}`), `${b.px}px`, mono(COLORS[b.name] ?? '—'), b.use]) }] },
      { title: 'Dividers', intro: `A divider is the bottom border of an item, ${bw('sm')}px, never under the last item. On dark surfaces use border/subtle-on-dark.`, blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [list(false), list(true)] }) }, { k: 'table', columns: ['Divider', 'Color', 'Width', 'Use'], widths: [220, 260, 180, W - 660], rows: [
        ['Between items', mono('border/default'), mono('border-width/sm'), 'Lists, accordion items, table rows, footer links'],
        ['On dark surfaces', mono('border/subtle-on-dark'), mono('border-width/sm'), 'Footers, dark heroes and banners'],
        ['Current item', mono('component indicator'), mono('border-width/lg'), 'The selected tab or page in navigation: a thicker line on one side'],
      ] }] },
    ],
  };
  return { page: x.pages.shape, prefix, band, accent, frames: [radius, borders] };
}

// ---------------------------------------------------------------- elevation
function elevationPage(x: ShapeCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Elevation · ';
  const style = (level: number) => x.elevation.find((e) => e.level === level)?.style;
  const cw = Math.floor((W - 80 - 32 * (x.elevation.length - 1)) / x.elevation.length);
  const levels = fr({ name: 'Levels', dir: 'H', w: W, pad: 40, gap: 32, cross: 'MIN', fill: c('surface/subtle'), radius: lit(12), children: x.elevation.map((e) => fr({
    name: e.style,
    dir: 'V',
    w: cw,
    h: 150,
    pad: 20,
    gap: 8,
    fill: c('surface/page'),
    radius: lit(8),
    effect: e.style,
    ...(e.layers ? {} : { stroke: { ...c('border/default'), weight: 1 } }),
    children: [txt(`${e.level} · ${e.name}`, 16, 700, c('text/primary')), txt(e.style, 11, 400, c('text/muted'), { mono: true }), txt(e.use, 12, 400, c('text/muted'), { w: cw - 40 })],
  })) });
  const layerRows: Cell[][] = x.elevation.flatMap((e): Cell[][] => (e.layers
    ? (['key', 'ambient'] as const).map((k, i) => { const l = e.layers![k]; return [i ? '' : `${e.level} ${e.name}`, k === 'key' ? 'Key' : 'Ambient', String(l.x), String(l.y), String(l.blur), String(l.spread), `${Math.round(l.opacity * 100)}%`]; })
    : [[`${e.level} ${e.name}`, '—', '0', '0', '0', '0', '0%']]));
  const rule = (title: string, text: string): NodeSpec => fr({ name: title, dir: 'V', w: widthFor(3), pad: 20, gap: 8, fill: SOFT, radius: lit(10), children: [txt(title, 16, 700, INK), txt(text, 13, 400, MUTED, { w: widthFor(3) - 40 })] });
  const overview: DocFrame = {
    name: `${prefix}E00 Overview & shadow scale`,
    kicker: 'Foundations / Elevation',
    title: 'Elevation',
    intro: `${x.elevation.length} levels say how far a surface sits above the page. The higher it is, the more it interrupts, so most of a page stays flat.`,
    sections: [
      { title: 'Levels', aside: 'Each card has its effect style applied', blocks: [{ k: 'nodes', node: levels }] },
      { title: 'What each level is for', blocks: [{ k: 'table', columns: ['Level', 'Effect style', 'Use for'], widths: [160, 280, W - 440], rows: x.elevation.map((e) => [`${e.level} ${e.name}`, mono(e.style), e.use]) }] },
      {
        title: 'Shadow scale',
        intro: 'Each raised level is two shadows in black: a soft key shadow for distance and a tight ambient shadow that grounds the edge.',
        blocks: [
          { k: 'table', columns: ['Level', 'Layer', 'X', 'Y', 'Blur', 'Spread', 'Opacity'], widths: [200, 200, 120, 120, 160, 160, 160], rows: layerRows },
          { k: 'nodes', node: fr({ name: 'CSS', dir: 'V', w: W, pad: 20, gap: 6, fill: plain('#17181C'), radius: lit(8), children: x.elevation.map((e) => txt(`--ds-shadow-${e.level}: ${e.css};`, 12, 400, plain('#FFFFFF'), { mono: true, w: W - 40 })) }) },
        ],
      },
      { title: 'Rules', blocks: [{ k: 'nodes', node: grid([
        rule('Borders before shadows', 'Level 0 surfaces are separated by border/default. Reach for a shadow only when a surface moves or covers something.'),
        rule('One step at a time', 'On interaction a surface rises one level at most (a card goes from 0 to 1 on hover). Never stack shadows.'),
        rule('Shadows don’t read on dark', 'On surface/brand-dark, lift a surface with surface/hover-on-dark instead of a shadow.'),
      ], 3) }] },
    ],
  };

  // E01 · levels by component.
  const gw = widthFor(3);
  const stage = (title: string, node: NodeSpec, dark = false): NodeSpec => fr({ name: title, dir: 'V', w: gw, h: 260, pad: 24, gap: 12, fill: c(dark ? 'surface/inverse' : 'surface/subtle'), radius: lit(12), children: [txt(title, 12, 700, dark ? plain('#FFFFFF') : INK), node] });
  const s1 = style(1), s2 = style(2), s3 = style(3);
  const gallery = fr({ name: 'Gallery', dir: 'H', gap: 16, cross: 'MIN', children: [
    stage('Card · hover · 1 Raised', fr({ name: 'Card', dir: 'V', w: gw - 48, pad: 20, gap: 8, fill: c('surface/page'), radius: { collection: 'Shape', name: 'radius/card', value: 8 }, ...(s1 ? { effect: s1 } : {}), children: [txt('Help paying for treatment', 15, 700, c('text/primary'), { fillW: true }), txt('Eligible patients may pay as little as $0.', 12, 400, c('text/muted'), { fillW: true }), txt('Learn more →', 12, 700, c('text/link'), { underline: true })] })),
    stage('Dropdown · open · 2 Floating', fr({ dir: 'V', w: gw - 48, gap: 4, children: [
      fr({ name: 'Field', dir: 'H', fillW: true, h: 40, pad: [0, 12, 0, 12], cross: 'CENTER', fill: c('surface/page'), stroke: { ...c('border/focus'), weight: 2 }, radius: { collection: 'Shape', name: 'radius/field', value: 8 }, children: [txt('Select a state', 13, 400, c('text/primary'))] }),
      fr({ name: 'Menu', dir: 'V', fillW: true, pad: [6, 0, 6, 0], fill: c('surface/page'), radius: lit(8), ...(s2 ? { effect: s2 } : {}), children: ['Alabama', 'Alaska', 'Arizona'].map((t, i) => fr({ dir: 'H', fillW: true, pad: [8, 12, 8, 12], ...(i === 0 ? { fill: c('surface/neutral-hover') } : {}), children: [txt(t, 13, 400, c('text/primary'))] })) }),
    ] })),
    stage('Modal · 3 Overlay over the scrim', fr({ name: 'Dialog', dir: 'V', w: gw - 48, pad: 20, gap: 10, fill: c('surface/page'), radius: { collection: 'Shape', name: 'radius/card', value: 8 }, ...(s3 ? { effect: s3 } : {}), children: [txt('You are leaving this site', 15, 700, c('text/primary'), { fillW: true }), txt('The site you are going to is not run by us.', 12, 400, c('text/muted'), { fillW: true }), fr({ dir: 'H', pad: [8, 14, 8, 14], fill: c('action/primary'), radius: { collection: 'Shape', name: 'radius/control', value: 4 }, children: [txt('Continue', 12, 700, c('action/on-primary'))] })] }), true),
  ] });
  const MAP: Cell[][] = [
    ['Card', '0 Flat · border', '1 Raised on hover', 'Clickable cards only; static cards stay flat'],
    ['Header', '0 Flat', '1 Raised once the page scrolls', 'The shadow tells the reader content runs under it'],
    ['ISI tray (pinned)', '1 Raised', '—', 'Sits over the page bottom on every layout'],
    ['Dropdown, search suggestions', '2 Floating', '—', 'Attached to the field that opened it'],
    ['Tooltip', '2 Floating', '—', 'Attached to its trigger'],
    ['Modal, exit notice, HCP gate', '3 Overlay', '—', 'Over a scrim (modal/scrim); the page behind cannot be used'],
  ];
  const byComponent: DocFrame = {
    name: `${prefix}E01 Levels by component`,
    kicker: 'Foundations / Elevation',
    title: 'Levels by component',
    intro: 'Each component has one level at rest and, at most, one more on interaction.',
    sections: [
      { title: 'Component map', blocks: [{ k: 'table', columns: ['Component', 'At rest', 'On interaction', 'Notes'], widths: [260, 180, 260, W - 700], rows: MAP }] },
      { title: 'Gallery', aside: 'Effect styles applied', blocks: [{ k: 'nodes', node: gallery }] },
    ],
  };
  return { page: x.pages.elevation, prefix, band, accent, frames: [overview, byComponent] };
}
