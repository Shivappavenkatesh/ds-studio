/**
 * Foundations documentation, slice 3: Grid & Layout (G00 grid and breakpoints, G01 containers, recipes and pharma
 * placement), Responsive (R00 tiers and breakpoints, R01 mode switching and content adaptation), Motion (M00
 * principles, duration and easing, M01 presets and components) and Iconography (I00 library and color, I01 sizes,
 * keylines and touch targets). Laid out like the other foundation pages and drawn by the same ensureDocPage op. Samples
 * are bound to what they document: grid frames to the layout variables and grid styles, the specimen's type and padding
 * to the Responsive modes, duration bars to the duration tokens, icon sizes to icon-size. Pure, no DOM.
 */

import type { ColorRef, FrameSpec, NodeSpec, RadiusRef, VarRef } from './figmaComponents.ts';
import type { Cell } from './figmaRecipes.ts';
import { INK, LINE, MUTED, SOFT, W, C, cssVar, fr, grid, plain, txt, widthFor, type DocFrame, type DocPage } from './figmaFoundationDocs.ts';

export interface LayoutCtx {
  /** Semantic colors by name, as resolved in the first brand. */
  color: Record<string, string>;
  layouts: { id: string; label: string; min: number; frame: number; columns: number; gutter: number; margin: number; maxWidth: number; section: number; grid: string; note: string }[];
  /** Containers and their width in each layout (by label); `token` is the variable, if there is one. */
  containers: { name: string; use: string; token: string; widths: Record<string, number> }[];
  recipes: { name: string; spans: number[]; offset?: number; tablet: string; mobile: string; use: string }[];
  /** Type steps: the Responsive variable slug and the size and line height per layout (by label). */
  type: { token: string; slug: string; by: Record<string, [number, number]> }[];
  /** Spacing roles in px per layout (by label), keyed `inset/lg`. */
  space: Record<string, Record<string, number>>;
  /** How each kind of component adapts, per layout (by label); '' where it cannot be built. */
  components: { name: string; by: Record<string, string> }[];
  motion: {
    durations: { name: string; ms: number; use: string }[];
    easing: { name: string; curve: [number, number, number, number]; css: string; use: string }[];
    presets: { name: string; duration: string; easing: string; moves: string; use: string; reduced: string }[];
    map: { component: string; trigger: string; preset: string }[];
  };
  icons: { page: string; groups: { name: string; icons: string[] }[]; sizes: { name: string; px: number; text: string; use: string }[] };
  pages: { grid: string; responsive: string; motion: string; icons: string };
}

export const sv = (name: string): VarRef => ({ collection: 'Scales', name });
const rv = (name: string): VarRef => ({ collection: 'Responsive', name });
export const lit = (value: number): RadiusRef => ({ collection: '', name: '', value });
export const mono = (text: string): Cell => ({ text, mono: true });
export const OK = '#067647';
export const BAD = '#B42318';
/** A titled card with optional note, like the job cards on the other pages. */
export const card = (title: string, w: number, children: NodeSpec[], note?: string): FrameSpec =>
  fr({ name: title, dir: 'V', w, pad: 20, gap: 12, stroke: { ...LINE, weight: 1 }, radius: lit(12), children: [txt(title, 16, 700, INK), ...children, ...(note ? [txt(note, 12, 400, MUTED, { w: w - 40 })] : [])] });
export const rule = (title: string, text: string, per = 3): NodeSpec => fr({ name: title, dir: 'V', w: widthFor(per), pad: 20, gap: 8, fill: SOFT, radius: lit(10), children: [txt(title, 16, 700, INK), txt(text, 13, 400, MUTED, { w: widthFor(per) - 40 })] });
export const rules = (items: [string, string][], per = 3) => grid(items.map(([t, x]) => rule(t, x, per)), per);
export const pair = (ok: boolean, title: string, demo: NodeSpec, text: string): NodeSpec => fr({ name: ok ? 'Do' : 'Don’t', dir: 'V', w: widthFor(2), pad: 20, gap: 12, fill: plain(ok ? '#ECFDF3' : '#FEF3F2'), stroke: { ...plain(ok ? OK : BAD), weight: 3, side: 'top' }, radius: lit(8), children: [txt(`${ok ? '✓ Do' : '✕ Don’t'} · ${title}`, 13, 700, plain(ok ? OK : BAD)), demo, txt(text, 12, 400, MUTED, { w: widthFor(2) - 40 })] });
export const code = (lines: string[]): FrameSpec => fr({ name: 'Code', dir: 'V', w: W, pad: 20, gap: 6, fill: plain('#17181C'), radius: lit(8), children: lines.map((l) => txt(l, 12, 400, plain('#FFFFFF'), { mono: true, w: W - 40 })) });
/** Blocks of `spans` columns (after `offset`) on a `cols`-column grid `w` wide. */
function spans(w: number, cols: number, gap: number, list: number[], offset: number, fill: ColorRef, ink: ColorRef, h = 44): FrameSpec {
  const cw = (w - gap * (cols - 1)) / cols;
  const width = (n: number) => Math.round(n * cw + (n - 1) * gap);
  return fr({ name: 'Spans', dir: 'H', w, gap, children: [
    ...(offset ? [fr({ name: `Offset ${offset}`, w: width(offset), h, children: [] })] : []),
    ...list.map((n, i) => fr({ name: `Span ${n}`, dir: 'H', w: width(n), h, main: 'CENTER', cross: 'CENTER', fill, radius: lit(4), children: [txt(i === 0 && list.length === 1 && offset ? `${n} columns, offset ${offset}` : `${n}`, 12, 700, ink)] })),
  ] });
}

export function layoutDocs(x: LayoutCtx): DocPage[] {
  const c = (name: string) => C(name, x.color[name] ?? '#FF00FF');
  const band = c('surface/brand-dark');
  const accent = c('action/primary-hover-on-dark');
  return [gridPage(x, c, band, accent), responsivePage(x, c, band, accent), motionPage(x, c, band, accent), iconPage(x, c, band, accent)];
}

// ---------------------------------------------------------------- grid & layout
function gridPage(x: LayoutCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Grid & Layout · ';
  const L = x.layouts;
  const desk = L.find((l) => l.id === 'desktop') ?? L[0]!;
  const s = W / desk.frame;
  const colFill = c('fill/accent');

  // G00 · anatomy: the desktop grid at doc scale.
  const anatomy = fr({ name: 'Anatomy', dir: 'V', gap: 12, children: [
    fr({ name: `${desk.label} grid · ${Math.round(s * 100)}%`, dir: 'H', w: W, h: 160, pad: [0, Math.round(desk.margin * s), 0, Math.round(desk.margin * s)], gap: Math.round(desk.gutter * s * 10) / 10, fill: SOFT, stroke: { ...LINE, weight: 1 }, radius: lit(8), children: Array.from({ length: desk.columns }, (_, i): NodeSpec => ({ t: 'rect', name: `Column ${i + 1}`, w: 10, h: 160, fillW: true, fill: colFill })) }),
    grid([
      card('Margin', widthFor(4), [txt(`${desk.margin}px on ${desk.label}`, 13, 700, c('text/primary'))], 'Space between the frame edge and the first column. Nothing but full-width backgrounds sits in it.'),
      card('Column', widthFor(4), [txt(`${desk.columns} on ${desk.label}`, 13, 700, c('text/primary'))], 'Fluid: columns stretch with the window. Content starts and ends on a column edge.'),
      card('Gutter', widthFor(4), [txt(`${desk.gutter}px on ${desk.label}`, 13, 700, c('text/primary'))], 'Fixed space between columns. It stays empty: never put content in a gutter.'),
      card('Max width', widthFor(4), [txt(`${desk.maxWidth}px`, 13, 700, c('text/primary'))], `Past ${desk.maxWidth + desk.margin * 2}px the grid stops growing and the margins take the extra width.`),
    ], 4),
  ] });

  // G00 · grids at true size: every layout narrower than the page card, in its own Responsive mode, with its grid style.
  const trueSize = (l: (typeof L)[number]): NodeSpec => fr({ name: l.label, dir: 'V', gap: 8, children: [
    txt(`${l.label} · ${l.frame} wide · ${l.columns} columns · gutter ${l.gutter} · margin ${l.margin}`, 11, 700, MUTED),
    fr({ name: `${l.label} grid`, dir: 'H', w: l.frame, h: 120, pad: [0, l.margin, 0, l.margin], gap: l.gutter, vars: { padX: rv('layout/margin'), gap: rv('layout/gutter') }, modes: [{ collection: 'Responsive', mode: l.label }], grid: l.grid, fill: SOFT, stroke: { ...LINE, weight: 1 }, children: Array.from({ length: l.columns }, (_, i): NodeSpec => ({ t: 'rect', name: `Column ${i + 1}`, w: 10, h: 120, fillW: true, fill: colFill })) }),
  ] });
  const fits = L.filter((l) => l.frame <= W).sort((a, b) => b.frame - a.frame);
  const rows: NodeSpec[][] = [];
  let used = W + 1;
  for (const l of fits) {
    if (used + 24 + l.frame > W) {
      rows.push([]);
      used = -24;
    }
    rows[rows.length - 1]!.push(trueSize(l));
    used += 24 + l.frame;
  }
  const trueGrids = fr({ name: 'Grids at true size', dir: 'V', gap: 24, children: rows.map((r) => fr({ dir: 'H', gap: 24, cross: 'MIN', children: r })) });
  const tierRows: Cell[][] = L.map((l) => [l.label, l.id === 'email' ? 'Fixed 600' : rangeOf(L, l), String(l.frame), String(l.columns), String(l.gutter), String(l.margin), String(l.maxWidth), String(l.section), mono(l.grid)]);
  const overview: DocFrame = {
    name: `${prefix}G00 Grid & breakpoints`,
    kicker: 'Foundations / Grid & Layout',
    title: 'Grid & breakpoints',
    intro: `One fluid column grid per layout: ${L.map((l) => `${l.columns} columns on ${l.label}`).join(', ')}. Columns stretch; gutters and margins are fixed per layout and live in the Responsive collection.`,
    sections: [
      { title: 'Anatomy', aside: `${desk.label}, shown at ${Math.round(s * 100)}%`, blocks: [{ k: 'nodes', node: anatomy }] },
      { title: 'Layouts', aside: 'Responsive collection · layout/*', intro: 'What each layout sets. Designs are drawn in the frame width; code switches at the range.', blocks: [{ k: 'table', columns: ['Layout', 'Range', 'Frame', 'Columns', 'Gutter', 'Margin', 'Max width', 'Section', 'Figma grid style'], widths: [110, 130, 80, 90, 80, 80, 100, 90, W - 760], rows: tierRows }] },
      { title: 'Grids at true size', aside: 'Each frame in its layout’s mode, with its grid style', intro: 'Margins and gutters are bound to layout/margin and layout/gutter, so the drawings follow the tokens. The grid style is the same grid for your own frames.', blocks: [{ k: 'nodes', node: trueGrids }] },
      { title: 'Rules', blocks: [{ k: 'nodes', node: rules([
        ['Start and end on a column', 'Text, images and cards align to column edges. Use the grid style on every page frame.'],
        ['Gutters stay empty', 'Spacing inside a component comes from the spacing roles, never from the gutter.'],
        ['Backgrounds may bleed', 'A section’s background can run full width; its content returns to the max width.'],
      ]) }] },
    ],
  };

  // G01 · containers.
  const containerBars = fr({ name: 'Containers', dir: 'V', gap: 14, children: x.containers.map((k) => {
    const w = Math.min(W - 200, Math.round((k.widths[desk.label] ?? desk.maxWidth) * s * ((W - 200) / W)));
    return fr({ name: k.name, dir: 'H', gap: 16, cross: 'CENTER', children: [
      fr({ dir: 'V', w: 184, gap: 2, children: [txt(k.name, 13, 700, INK), txt(k.token, 11, 400, MUTED, { mono: true })] }),
      fr({ name: 'Bar', dir: 'H', w, h: 36, pad: [0, 12, 0, 12], cross: 'CENTER', fill: colFill, radius: lit(4), children: [txt(`${k.widths[desk.label] ?? '—'}px`, 12, 700, c('text/primary'))] }),
    ] });
  }) });
  const lw = Math.min(100, Math.floor(400 / L.length));
  const containerRows: Cell[][] = x.containers.map((k) => [k.name, mono(k.token), ...L.map((l): Cell => String(k.widths[l.label] ?? '—')), k.use]);

  // G01 · recipes on the 12-column grid.
  const rw = W - 200 - 16;
  const recipes = fr({ name: 'Recipes', dir: 'V', gap: 12, children: x.recipes.map((r) => fr({ name: r.name, dir: 'H', gap: 16, cross: 'CENTER', children: [
    txt(r.name, 13, 700, INK, { w: 200 }),
    spans(rw, desk.columns, 8, r.spans, r.offset ?? 0, colFill, c('text/primary')),
  ] })) });

  // G01 · pharma placement: a page skeleton, each block in the container it uses.
  const sk = 520;
  const block = (name: string, note: string, width: 'full' | 'wide' | 'text' | 'narrow', fill: ColorRef, ink: ColorRef, h = 40): NodeSpec => {
    const frac = width === 'full' ? 1 : (x.containers.find((k) => k.name === width)?.widths[desk.label] ?? desk.maxWidth) / desk.frame;
    return fr({ name, dir: 'H', w: sk, main: 'CENTER', children: [fr({ dir: 'H', w: Math.round(sk * frac), h, pad: [0, 10, 0, 10], gap: 8, cross: 'CENTER', fill, radius: lit(width === 'full' ? 0 : 4), children: [txt(name, 11, 700, ink), txt(note, 10, 400, ink)] })] });
  };
  const skeleton = fr({ name: 'Page skeleton', dir: 'V', w: sk, gap: 6, pad: [12, 0, 12, 0], fill: SOFT, stroke: { ...LINE, weight: 1 }, radius: lit(8), children: [
    block('Audience bar', 'HCP / patient', 'full', c('surface/inverse'), plain('#FFFFFF'), 24),
    block('Header', 'full', 'full', c('surface/page'), c('text/primary')),
    block('Hero + indication', 'wide', 'full', band, plain('#FFFFFF'), 72),
    block('Content', 'wide', 'wide', colFill, c('text/primary'), 96),
    block('Full ISI', 'text', 'text', c('surface/page'), c('text/primary'), 72),
    block('References', 'text', 'text', c('surface/page'), c('text/primary')),
    block('Footer + job code', 'full', 'full', c('surface/inverse'), plain('#FFFFFF'), 48),
    block('ISI tray (pinned)', 'full, over the page', 'full', c('surface/page'), c('text/primary'), 36),
  ] });
  const PLACEMENT: Cell[][] = [
    ['Audience bar', 'full', 'Top of every page: who the site is for, and the switch to the other audience'],
    ['Indication statement', 'wide', 'In or right under the hero, before any benefit claim'],
    ['ISI tray', 'full', 'Pinned to the bottom on every layout; Expand opens it. It never covers the primary action'],
    ['Full ISI', 'text', 'In the page after the main content, always in full, never behind a tab or link'],
    ['References and footnotes', 'text', 'After the ISI, numbered in the order cited'],
    ['HCP gate, exit notice', 'narrow', 'Dialogs over a scrim (Elevation 3 Overlay); full screen on mobile'],
    ['Job code and date', 'full', 'In the footer on every page and in every email'],
  ];
  // G01 · do and don't.
  const lines = (w: number, n: number): NodeSpec => fr({ dir: 'V', w, gap: 6, children: Array.from({ length: n }, (_, i): NodeSpec => ({ t: 'rect', w: i === n - 1 ? Math.round(w * 0.6) : w, h: 6, fill: plain('#C9CDD4'), radius: lit(3) })) });
  const pw = widthFor(2) - 40;
  const containers: DocFrame = {
    name: `${prefix}G01 Containers, recipes & placement`,
    kicker: 'Foundations / Grid & Layout',
    title: 'Containers & layout recipes',
    intro: `${x.containers.length} widths hold every piece of content, and ${x.recipes.length} column recipes cover most sections. On smaller layouts the recipes collapse in a set order, so nothing is laid out by hand.`,
    sections: [
      { title: 'The four widths', aside: `${desk.label}, shown at ${Math.round(s * 100)}%`, intro: 'Full and wide come from the layout; text and narrow are Responsive variables, so they narrow by themselves.', blocks: [{ k: 'nodes', node: containerBars }, { k: 'table', columns: ['Container', 'Token', ...L.map((l) => l.label), 'Use'], widths: [100, 230, ...L.map(() => lw), W - 330 - lw * L.length], rows: containerRows }] },
      { title: 'Recipes', aside: `${desk.columns}-column ${desk.label} grid`, intro: 'Spans and offsets on the desktop grid, and what each becomes on smaller layouts.', blocks: [{ k: 'nodes', node: recipes }, { k: 'table', columns: ['Recipe', desk.label, 'Tablet', 'Mobile', 'Use'], widths: [180, 200, 200, 200, W - 780], rows: x.recipes.map((r) => [r.name, `${r.offset ? `offset ${r.offset} · ` : ''}${r.spans.join(' + ')}`, r.tablet, r.mobile, r.use]) }] },
      { title: 'Pharma & regulatory placement', intro: 'Where the required pieces sit, and the container each one uses.', blocks: [{ k: 'nodes', node: skeleton }, { k: 'table', columns: ['Element', 'Container', 'Rule'], widths: [240, 140, W - 380], rows: PLACEMENT.map((r) => [r[0]!, mono(String(r[1])), r[2]!]) }] },
      { title: 'Do & don’t', blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [
        pair(true, 'long text in the text container', fr({ dir: 'H', w: pw, pad: 16, main: 'CENTER', fill: plain('#FFFFFF'), radius: lit(6), children: [lines(Math.round(pw * 0.6), 5)] }), 'Lines of about 75 characters are easy to follow from end to start.'),
        pair(false, 'long text across the wide container', fr({ dir: 'H', w: pw, pad: 16, fill: plain('#FFFFFF'), radius: lit(6), children: [lines(pw - 32, 3)] }), 'At 1200px a line runs past 150 characters and readers lose their place.'),
      ] }) }] },
    ],
  };
  return { page: x.pages.grid, prefix, band, accent, frames: [overview, containers] };
}

const rangeOf = (L: LayoutCtx['layouts'], l: LayoutCtx['layouts'][number]) => {
  const web = L.filter((k) => k.id !== 'email').sort((a, b) => a.min - b.min);
  const next = web[web.indexOf(l) + 1];
  return next ? `${l.min}–${next.min - 1}` : `${l.min} and up`;
};

// ---------------------------------------------------------------- responsive
function responsivePage(x: LayoutCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Responsive · ';
  const L = x.layouts;
  const web = L.filter((l) => l.id !== 'email').sort((a, b) => a.min - b.min);
  const email = L.find((l) => l.id === 'email');
  const top = 1600;
  const tones = [c('fill/accent'), c('surface/subtle'), c('surface/neutral-hover')];
  const range = fr({ name: 'Range', dir: 'V', gap: 8, children: [
    fr({ name: 'Tiers', dir: 'H', w: W, children: web.map((l, i) => {
      const end = web[i + 1]?.min ?? top;
      return fr({ name: l.label, dir: 'V', w: Math.round(((end - l.min) / top) * W), h: 72, pad: 12, gap: 4, fill: tones[i % tones.length], stroke: { ...LINE, weight: 1 }, children: [txt(l.label, 14, 700, c('text/primary')), txt(`${rangeOf(L, l)}px · ${l.columns} columns`, 11, 400, c('text/muted'))] });
    }) }),
    fr({ dir: 'H', w: W, main: 'SPACE_BETWEEN', children: [0, ...web.slice(1).map((l) => l.min), top].map((v, i, all) => txt(i === all.length - 1 ? `${v}+` : String(v), 10, 400, MUTED, { mono: true })) }),
    ...(email ? [txt(`${email.label} is not a range: one ${email.frame}px design whose ${email.columns} columns stack to one on phones.`, 12, 400, MUTED)] : []),
  ] });
  const t = (slug: string) => x.type.find((k) => k.slug === slug);
  const sw = (key: string, l: string) => x.space[key]?.[l];
  const SWITCH: [string, string, (l: (typeof L)[number]) => string][] = [
    ['Grid columns', 'layout/columns', (l) => String(l.columns)],
    ['Gutter · margin', 'layout/gutter · margin', (l) => `${l.gutter} · ${l.margin}`],
    ['Section spacing', 'layout/section', (l) => String(l.section)],
    ['Display type', 'font-size/display', (l) => String(t('display')?.by[l.label]?.[0] ?? '—')],
    ['Body type', 'font-size/body', (l) => String(t('body')?.by[l.label]?.[0] ?? '—')],
    ['Card padding', 'space/inset/lg', (l) => String(sw('inset/lg', l.label) ?? '—')],
    ['Text container', 'layout/container-text', (l) => String(x.containers.find((k) => k.name === 'text')?.widths[l.label] ?? '—')],
  ];
  const lw = Math.min(110, Math.floor(440 / L.length));
  const overview: DocFrame = {
    name: `${prefix}R00 Overview & breakpoints`,
    kicker: 'Foundations / Responsive',
    title: 'Responsive',
    intro: `How every foundation adapts. ${web.length} width tiers switch the grid, type, spacing and components through the Responsive collection’s modes${email ? `, and ${email.label} has its own mode` : ''}.`,
    sections: [
      { title: 'The tiers', aside: 'Range in px', intro: 'Code switches at the start of each range; designs are drawn at the frame width.', blocks: [{ k: 'nodes', node: range }, { k: 'table', columns: ['Layout', 'Range', 'Design frame', 'Media query', 'Note'], widths: [120, 150, 130, 260, W - 660], rows: L.map((l) => [l.label, l.id === 'email' ? 'Fixed' : rangeOf(L, l), String(l.frame), mono(l.id === 'email' ? 'email build' : l.min ? `@media (min-width: ${l.min}px)` : 'default (mobile first)'), l.note]) }] },
      { title: 'What switches', aside: 'One mode per layout', intro: 'Everything here is a Responsive variable. A frame set to a mode shows all of it at once.', blocks: [{ k: 'table', columns: ['What', 'Token', ...L.map((l) => l.label)], widths: [200, W - 200 - lw * L.length, ...L.map(() => lw)], rows: SWITCH.map(([what, token, f]) => [what, mono(token), ...L.map((l): Cell => f(l))]) }] },
      { title: 'Principles', blocks: [{ k: 'nodes', node: rules([
        ['Same content', 'Every layout carries the same message, safety information and references. Layouts change arrangement, not substance.'],
        ['Mobile first', 'Code starts from the smallest layout and adds columns as the window grows.'],
        ['Tokens, not tweaks', 'Sizes change through the Responsive modes. Never resize a component by hand for one layout.'],
        ['Input-aware', 'Touch layouts get 44px targets and native pickers; hover is never the only way to reveal something.'],
      ], 2) }] },
    ],
  };

  // R01 · one section in every layout's mode: type and padding bound, so only the mode changes.
  const cw = widthFor(L.length);
  const specimen = fr({ name: 'Specimen', dir: 'H', gap: 16, cross: 'MIN', children: L.map((l) => fr({ name: l.label, dir: 'V', w: cw, gap: 8, modes: [{ collection: 'Responsive', mode: l.label }], children: [
    txt(`${l.label} · heading-1 ${t('heading-1')?.by[l.label]?.[0] ?? '—'} · inset/xl ${sw('inset/xl', l.label) ?? '—'}`, 11, 700, MUTED),
    fr({ name: 'Section', dir: 'V', w: cw, pad: sw('inset/xl', l.label) ?? 24, gap: sw('stack/md', l.label) ?? 16, vars: { pad: rv('space/inset/xl'), gap: rv('space/stack/md') }, fill: c('fill/accent'), radius: lit(8), children: [
      txt('Treatment that fits your life', t('heading-1')?.by[l.label]?.[0] ?? 28, 700, c('text/primary'), { fillW: true, lh: t('heading-1')?.by[l.label]?.[1], bind: { fontSize: rv('font-size/heading-1'), lineHeight: rv('line-height/heading-1') } }),
      txt('Learn how treatment works and what to expect at each visit.', t('body')?.by[l.label]?.[0] ?? 14, 400, c('text/muted'), { fillW: true, lh: t('body')?.by[l.label]?.[1], bind: { fontSize: rv('font-size/body'), lineHeight: rv('line-height/body') } }),
      fr({ name: 'Button', dir: 'H', pad: [10, 16, 10, 16], fill: c('action/primary'), radius: { collection: 'Shape', name: 'radius/control', value: 4 }, children: [txt('Find a doctor', 13, 700, c('action/on-primary'))] }),
    ] }),
  ] })) });
  const kw = Math.floor((W - 200) / L.length);
  const adapt = (title: string, items: string[], ok: boolean): NodeSpec => fr({ name: title, dir: 'V', w: widthFor(2), pad: 20, gap: 10, fill: SOFT, stroke: { ...plain(ok ? OK : '#B54708'), weight: 3, side: 'top' }, radius: lit(8), children: [txt(title, 15, 700, INK), ...items.map((i) => txt(`•  ${i}`, 13, 400, INK, { w: widthFor(2) - 40 }))] });
  const switching: DocFrame = {
    name: `${prefix}R01 Mode switching & content adaptation`,
    kicker: 'Foundations / Responsive',
    title: 'Mode switching · Content adaptation',
    intro: 'One section, one frame per layout. Nothing below is resized by hand: each column is set to its layout’s Responsive mode, and the type and spacing are bound.',
    sections: [
      { title: 'Mode switching', aside: 'Each column in its layout’s mode', blocks: [{ k: 'nodes', node: specimen }] },
      { title: 'Components by layout', intro: 'What each component does on each layout. A dash means it is not built for that channel.', blocks: [{ k: 'table', columns: ['Component', ...L.map((l) => l.label)], widths: [200, ...L.map(() => kw)], rows: x.components.map((k) => [k.name, ...L.map((l): Cell => k.by[l.label] || '—')]) }] },
      { title: 'Content adaptation', blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [
        adapt('Never hide, on any layout', ['The indication statement', 'Important Safety Information, in full in the page', 'References and footnotes', 'Job code and date', 'Who the content is for (HCP or patient)'], true),
        adapt('May collapse on Tablet and Mobile', ['The header menu, behind a menu button', 'The right rail, below the main content', 'Tables, which scroll sideways', 'More than 4 tabs, which become an accordion', 'The ISI tray, collapsed with Expand'], false),
      ] }) }, { k: 'table', columns: ['Order', 'When columns stack'], widths: [120, W - 120], rows: [['1', 'Headline and indication'], ['2', 'Primary action'], ['3', 'Main content'], ['4', 'Sidebar and related links'], ['5', 'Full ISI, then references'], ['6', 'Footer with the job code']] }] },
    ],
  };
  return { page: x.pages.responsive, prefix, band, accent, frames: [overview, switching] };
}

// ---------------------------------------------------------------- motion
function motionPage(x: LayoutCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Motion · ';
  const M = x.motion;
  const dur = (n: string) => M.durations.find((d) => d.name === n);
  const longest = Math.max(...M.durations.map((d) => d.ms));
  const bars = fr({ name: 'Durations', dir: 'V', gap: 16, children: M.durations.map((d) => fr({ name: `duration/${d.name}`, dir: 'H', gap: 24, cross: 'CENTER', children: [
    txt(`duration/${d.name}`, 12, 700, INK, { mono: true, w: 160 }),
    txt(`${d.ms}ms`, 12, 400, MUTED, { w: 60 }),
    fr({ dir: 'H', w: longest + 8, children: [{ t: 'rect', name: 'Bar', w: d.ms, h: 16, fill: c('action/primary'), radius: lit(3), vars: { w: sv(`duration/${d.name}`) } }] }),
    txt(d.use, 12, 400, MUTED, { w: W - 160 - 60 - longest - 8 - 72 }),
  ] })) });
  const ew = widthFor(M.easing.length);
  const bw = ew - 40 - 24;
  const bh = 110;
  const curves = grid(M.easing.map((e) => {
    const [x1, y1, x2, y2] = e.curve;
    const d = e.name === 'linear' ? `M 0 ${bh} L ${bw} 0` : `M 0 ${bh} C ${+(x1 * bw).toFixed(2)} ${+(bh - y1 * bh).toFixed(2)} ${+(x2 * bw).toFixed(2)} ${+(bh - y2 * bh).toFixed(2)} ${bw} 0`;
    return card(e.name, ew, [
      fr({ name: 'Curve', dir: 'V', w: ew - 40, pad: 12, fill: SOFT, radius: lit(6), children: [{ t: 'path', name: e.name, d, w: bw, h: bh, stroke: { ...c('action/primary'), weight: 2 } }] }),
      txt(e.css, 11, 400, INK, { mono: true }),
    ], e.use);
  }), M.easing.length);
  const overview: DocFrame = {
    name: `${prefix}M00 Overview, duration & easing`,
    kicker: 'Foundations / Motion',
    title: 'Motion',
    intro: `Calm, quick and purposeful. Motion explains what changed; it never decorates. ${M.durations.length} durations, ${M.easing.length} curves and ${M.presets.length} presets cover every component.`,
    sections: [
      { title: 'Principles', blocks: [{ k: 'nodes', node: rules([
        ['Purposeful', 'Motion shows where something came from or went. If it explains nothing, leave it out.'],
        ['Quick', `Nothing takes longer than ${longest}ms. People are here for information, not to watch.`],
        ['Calm', 'Small distances and soft curves. No bounce, no spin, nothing that loops.'],
        ['Optional', 'With reduced motion on, movement becomes a fade or an instant change. Nothing depends on it.'],
      ], 2) }] },
      { title: 'Duration', aside: '1px per ms · bars bound to the tokens', intro: 'The bigger the change, the longer it takes, up to the slowest step.', blocks: [{ k: 'nodes', node: bars }, { k: 'table', columns: ['Token', 'Value', 'CSS', 'Use'], widths: [200, 120, 280, W - 600], rows: M.durations.map((d) => [mono(`duration/${d.name}`), `${d.ms}ms`, mono(cssVar('duration', d.name)), d.use]) }] },
      { title: 'Easing', aside: 'Scales · easing/* (string variables, for code)', intro: 'Time runs left to right, progress bottom to top.', blocks: [{ k: 'nodes', node: curves }, { k: 'table', columns: ['Token', 'Value', 'CSS', 'Use'], widths: [200, 280, 220, W - 700], rows: M.easing.map((e) => [mono(`easing/${e.name}`), mono(e.css), mono(cssVar('easing', e.name)), e.use]) }] },
      { title: 'In code', blocks: [{ k: 'nodes', node: code([':root {', ...M.durations.map((d) => `  ${cssVar('duration', d.name)}: ${d.ms}ms;`), ...M.easing.map((e) => `  ${cssVar('easing', e.name)}: ${e.css};`), '}']) }] },
    ],
  };

  // M01 · presets, pairing, components and reduced motion.
  const pairCard = (name: string, title: string, text: string): NodeSpec => {
    const p = M.presets.find((k) => k.name === name);
    const d = p ? dur(p.duration) : undefined;
    return card(title, widthFor(2), [
      fr({ dir: 'H', w: longest + 8, children: [{ t: 'rect', name: 'Bar', w: d?.ms ?? 100, h: 12, fill: c('action/primary'), radius: lit(3), vars: d ? { w: sv(`duration/${d.name}`) } : undefined }] }),
      txt(p ? `${name} · duration/${p.duration} (${d?.ms ?? '—'}ms) · easing/${p.easing}` : name, 12, 400, INK, { mono: true }),
    ], text);
  };
  const presetOf = (list: string) => list.split(' · ').map((n) => M.presets.find((p) => p.name === n)).filter((p): p is NonNullable<typeof p> => !!p);
  const presets: DocFrame = {
    name: `${prefix}M01 Presets & components`,
    kicker: 'Foundations / Motion',
    title: 'Presets · Components',
    intro: `The designer-facing motion API. ${M.presets.length} presets bundle a duration and a curve for one job; every component uses a preset, never its own numbers.`,
    sections: [
      { title: 'Presets', aside: 'Code: transition tokens', blocks: [{ k: 'table', columns: ['Preset', 'Duration', 'Easing', 'What moves', 'Use for', 'Reduced motion'], widths: [100, 140, 130, 260, 260, W - 890], rows: M.presets.map((p) => [mono(p.name), `${p.duration} · ${dur(p.duration)?.ms ?? '—'}ms`, p.easing, p.moves, p.use, p.reduced]) }] },
      { title: 'Pairing enter and exit', intro: 'Things leave faster than they arrive: the reader has already decided to move on.', blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [pairCard('enter', 'Enter', 'Decelerates into place, so the eye lands on it.'), pairCard('exit', 'Exit', 'Accelerates away and is gone before the next thing starts.')] }) }] },
      { title: 'Motion in components', blocks: [{ k: 'table', columns: ['Component', 'Trigger', 'Preset', 'Duration', 'Easing'], widths: [280, 320, 160, 180, W - 940], rows: M.map.map((m) => { const ps = presetOf(m.preset); return [m.component, m.trigger, mono(m.preset), ps.map((p) => `${dur(p.duration)?.ms ?? '—'}ms`).join(' · '), ps.map((p) => p.easing).join(' · ')]; }) }] },
      { title: 'Reduced motion', intro: 'When the system asks for less motion, movement goes and fades stay. Safety information never moves on its own.', blocks: [
        { k: 'nodes', node: rules([
          ['Fade, don’t move', 'Entering and leaving keep their opacity change and lose the slide and scale.'],
          ['Nothing advances by itself', 'Carousels and video carousels wait for the reader; autoplay video stays paused.'],
          ['The ISI never scrolls itself', 'No auto-scrolling safety text, on any setting. The tray opens only when asked.'],
        ]) },
        { k: 'nodes', node: code(['@media (prefers-reduced-motion: reduce) {', '  *, *::before, *::after {', '    transition-property: opacity, color, background-color, border-color !important;', `    transition-duration: var(${cssVar('duration', M.durations[0]?.name ?? 'fast')}) !important;`, '    animation: none !important;', '  }', '}']) },
      ] },
      { title: 'In code', blocks: [{ k: 'nodes', node: code([':root {', ...M.presets.map((p) => `  ${cssVar('transition', p.name)}: var(${cssVar('duration', p.duration)}) var(${cssVar('easing', p.easing)});`), '}']) }] },
    ],
  };
  return { page: x.pages.motion, prefix, band, accent, frames: [overview, presets] };
}

// ---------------------------------------------------------------- iconography
function iconPage(x: LayoutCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Iconography · ';
  const I = x.icons;
  const count = I.groups.reduce((n, g) => n + g.icons.length, 0);
  const icon = (id: string, color: ColorRef, size?: number, sizeVar?: VarRef): NodeSpec => ({ t: 'instance', name: id, page: I.page, component: `Icon/${id}`, vectorStroke: color, ...(size ? { size } : {}), ...(sizeVar ? { sizeVar } : {}) });
  const per = 8;
  const tw = widthFor(per, 12);
  const tile = (id: string): NodeSpec => fr({ name: id, dir: 'V', w: tw, pad: [16, 8, 12, 8], gap: 10, cross: 'CENTER', stroke: { ...LINE, weight: 1 }, radius: lit(8), children: [icon(id, c('icon/default')), txt(id, 10, 400, MUTED, { mono: true })] });
  const library = I.groups.map((g): { k: 'nodes'; node: FrameSpec } => ({ k: 'nodes', node: fr({ name: g.name, dir: 'V', gap: 10, children: [txt(`${g.name} · ${g.icons.length}`, 13, 700, INK), grid(g.icons.map(tile), per, 12)] }) }));
  const swatchRow = (dark: boolean): NodeSpec => fr({ name: dark ? 'On dark' : 'On light', dir: 'V', w: widthFor(2), pad: 20, gap: 14, fill: dark ? band : c('surface/page'), stroke: dark ? undefined : { ...LINE, weight: 1 }, radius: lit(8), children: (dark ? ['icon/default-on-dark', 'icon/action-on-dark', 'icon/action-hover-on-dark'] : ['icon/default', 'icon/action', 'icon/action-hover']).map((tok) => fr({ dir: 'H', gap: 12, cross: 'CENTER', children: [icon('info', c(tok)), icon('chevron-right', c(tok)), icon('download', c(tok)), txt(tok, 12, 400, dark ? plain('#FFFFFF') : INK, { mono: true })] })) });
  const overview: DocFrame = {
    name: `${prefix}I00 Overview & library`,
    kicker: 'Foundations / Iconography',
    title: 'Iconography',
    intro: `One family of ${count} line icons, drawn on a 24px grid with a 2px round stroke, in ${I.sizes.length} sizes. Icons are components on the ${I.page} page; their color comes from the component they sit in.`,
    sections: [
      { title: 'Principles', blocks: [{ k: 'nodes', node: rules([
        ['One family', 'Every icon shares the grid, the stroke and the round caps, so they sit together in any brand.'],
        ['Color follows the text', 'An icon takes the icon/* role of what it sits beside: default with text, action when it acts.'],
        ['Never the only label', 'An icon-only button has an accessible name, and a tooltip on hover and focus.'],
      ]) }] },
      { title: 'Library', aside: `${count} icons · instances of Icon/*`, blocks: library },
      { title: 'Color', aside: 'Color collection · icon/*', intro: 'The same three roles on light and dark surfaces. Interactive icons need 3:1 against their surface (WCAG 1.4.11).', blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [swatchRow(false), swatchRow(true)] }) }] },
    ],
  };

  // I01 · sizes, keylines, touch targets.
  const sizes = fr({ name: 'Sizes', dir: 'V', gap: 20, children: I.sizes.map((z) => {
    const step = x.type.find((t) => t.token === z.text);
    const first = x.layouts[0]?.label ?? '';
    const [px, lh] = step?.by[first] ?? [14, 20];
    return fr({ name: `icon-size/${z.name}`, dir: 'H', gap: 24, cross: 'CENTER', children: [
      txt(`icon-size/${z.name}`, 12, 700, INK, { mono: true, w: 160 }),
      txt(`${z.px}px`, 12, 400, MUTED, { w: 48 }),
      fr({ dir: 'H', w: 48, main: 'CENTER', children: [icon('calendar', c('icon/default'), z.px, sv(`icon-size/${z.name}`))] }),
      fr({ name: 'With text', dir: 'H', w: 300, gap: Math.max(4, Math.round(z.px / 3)), cross: 'CENTER', children: [icon('calendar', c('icon/default'), z.px, sv(`icon-size/${z.name}`)), txt('Dosing schedule', px, z.px >= 32 ? 700 : 400, c('text/primary'), { lh })] }),
      txt(`${z.text} · ${z.use}`, 12, 400, MUTED, { w: W - 160 - 48 - 48 - 300 - 96 }),
    ] });
  }) });
  const k = 8;
  const kw = widthFor(5);
  const keyline = (name: string, w: number, h: number, r: number, note: string): NodeSpec => card(name, kw, [
    fr({ name: 'Grid', dir: 'H', w: 24 * k, h: 24 * k, main: 'CENTER', cross: 'CENTER', fill: SOFT, stroke: { ...LINE, weight: 1 }, children: [
      { t: 'rect', name: 'Keyline', w: w * k, h: h * k, fill: c('fill/accent'), stroke: { ...c('action/primary'), weight: 1 }, radius: lit(r * k) },
    ] }),
  ], note);
  const target = (ok: boolean): NodeSpec => pair(ok, ok ? '44 × 44 hit area' : '24 × 24 hit area', fr({ dir: 'H', gap: 16, cross: 'CENTER', children: [
    fr({ name: 'Hit area', dir: 'H', w: ok ? 44 : 24, h: ok ? 44 : 24, main: 'CENTER', cross: 'CENTER', stroke: { ...c('border/focus'), weight: 1 }, radius: lit(ok ? 8 : 0), children: [icon('close', c('icon/action'))] }),
    txt(ok ? 'The icon stays 24px; the button around it is 44px.' : 'The button is only as big as the icon.', 12, 400, INK),
  ] }), ok ? 'WCAG 2.5.8 asks for 24px at least; we use 44px so touch layouts are comfortable.' : 'Small targets are hard to hit on touch screens and for people with tremors.');
  const sizing: DocFrame = {
    name: `${prefix}I01 Sizes, keylines & touch targets`,
    kicker: 'Foundations / Iconography',
    title: 'Sizes & keylines',
    intro: `${I.sizes.length} sizes, each paired with a type step so icons sit on the text’s line. The stroke stays 2px at every size.`,
    sections: [
      { title: 'Sizes and the text they sit with', aside: 'Scales · icon-size/* · instances bound', blocks: [{ k: 'nodes', node: sizes }, { k: 'table', columns: ['Token', 'Size', 'Type step', 'CSS', 'Use'], widths: [180, 90, 150, 240, W - 660], rows: I.sizes.map((z) => [mono(`icon-size/${z.name}`), `${z.px}px`, z.text, mono(cssVar('icon-size', z.name)), z.use]) }] },
      { title: 'Keylines', aside: `24px grid at ${k}×`, intro: 'Shapes fill the 20px live area by their kind, so a circle and a square look the same size. 2px of padding stays clear on every side.', blocks: [{ k: 'nodes', node: grid([
        keyline('Live area', 20, 20, 0, '20 × 20 inside 2px padding'),
        keyline('Circle', 20, 20, 10, '20px across'),
        keyline('Square', 18, 18, 2, '18 × 18'),
        keyline('Portrait', 16, 20, 2, '16 wide, 20 tall'),
        keyline('Landscape', 20, 16, 2, '20 wide, 16 tall'),
      ], 5) }] },
      { title: 'Touch targets', blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [target(true), target(false)] }) }] },
    ],
  };
  return { page: x.pages.icons, prefix, band, accent, frames: [overview, sizing] };
}
