/**
 * Media and page-level components at the depth of the BDS reference library, after content (figmaContent.ts):
 *
 *   Media             Image
 *   Hero              Hero
 *   Banner            Internal Banner
 *   Carousel          Carousel (+ private _Carousel Dot, _Carousel Controls)
 *   Video             Video (+ private _Play Button, _Video Player, _Transcript)
 *   Location Finder   Location Finder (+ private _Location Result)
 *   Glossary          Glossary (+ private _Letter, _Glossary Term)
 *
 * As in BDS, sets are sparse where a layout only exists on one device (Image Right is Desktop only, Image Top is
 * Mobile only). The Carousel, Location Finder and Glossary hold their items in slots (Cards, results, terms). Each page
 * has its component tokens (`hero/on-dark/bg`, `carousel/dot-active`, `glossary/letter-bg-active`…) aliasing the
 * brand's semantic colors or the shared state colors (System), and a workbook. Pure, no DOM.
 */

import type { ColorRef, FrameSpec, NodeSpec, RadiusRef, SetProperty, TreeSet, VarRef } from './figmaComponents.ts';
import { COMPONENT_COLLECTION, TYPOGRAPHY_COLLECTION, buttonVariantName, contrast, iconName, type Cell, type RecipeVariable } from './figmaRecipes.ts';
import { familyTypeVariables, familyWorkbook, type FamilyPage } from './figmaFamilies.ts';

type Coll = 'Color' | 'System';
type Target = [Coll, string];
const C = (n: string): Target => ['Color', n];
const Sys = (n: string): Target => ['System', n];

export interface MediaCtx {
  brandModes: string[];
  cardRadius: number;
  hex: (collection: Coll, name: string) => string;
  pages: { media: string; hero: string; banner: string; carousel: string; video: string; locationFinder: string; glossary: string; icons: string; link: string; button: string; card: string; forms: string };
  /** Button types that exist in the Button set (heroes and the finder use Primary and Secondary when there). */
  buttonTypes: string[];
  /** Whether the Card set exists (Card carousels hold Card instances, otherwise image slides). */
  hasCard: boolean;
  /** Whether the Text Input and Dropdown sets exist (the finder's search uses them, otherwise drawn fields). */
  hasForms: boolean;
}

// ---------------------------------------------------------------- component tokens
/** Light and dark sides of the banner-like components: [side, bg, panel, eyebrow, heading/text, disclaimer]. */
const SIDES: [string, string, string, string, string, string][] = [
  ['on-light', 'fill/accent', 'surface/page', 'text/link-hover', 'text/primary', 'text/muted'],
  ['on-white', 'surface/page', 'surface/page', 'text/link-hover', 'text/primary', 'text/muted'],
  ['on-dark', 'surface/brand-dark', 'surface/brand-dark', 'text/inverse', 'text/inverse', 'text/inverse'],
];
const sideTokens = (prefix: string, sides: string[]): [string, Target][] =>
  SIDES.filter(([s]) => sides.includes(s)).flatMap(([s, bg, panel, eyebrow, text, disclaimer]): [string, Target][] => [
    [`${prefix}/${s}/bg`, C(bg)],
    [`${prefix}/${s}/panel`, C(panel)],
    [`${prefix}/${s}/eyebrow`, C(eyebrow)],
    [`${prefix}/${s}/heading`, C(text)],
    [`${prefix}/${s}/text`, C(text)],
    [`${prefix}/${s}/disclaimer`, C(disclaimer)],
  ]);
const TOKENS: [string, Target][] = [
  ['media/placeholder', C('border/default')],
  ['media/placeholder-icon', C('icon/default')],
  ['media/caption', C('text/muted')],
  ['media/on-dark/caption', C('text/inverse')],
  ...sideTokens('hero', ['on-light', 'on-dark']),
  ['hero/media', C('border/default')],
  ['hero/media-icon', C('icon/default')],
  ...sideTokens('banner', ['on-white', 'on-dark']),
  ['banner/media', C('border/default')],
  ['banner/media-icon', C('icon/default')],
  ['carousel/bg-white', C('surface/page')],
  ['carousel/bg-light', C('fill/accent')],
  ['carousel/bg-dark', C('surface/brand-dark')],
  ['carousel/heading', C('text/primary')],
  ['carousel/text', C('text/primary')],
  ['carousel/on-dark/heading', C('text/inverse')],
  ['carousel/on-dark/text', C('text/inverse')],
  ['carousel/arrow-border', C('border/action')],
  ['carousel/arrow-icon', C('icon/action')],
  ['carousel/on-dark/arrow-border', C('border/action-on-dark')],
  ['carousel/on-dark/arrow-icon', C('icon/action-on-dark')],
  ['carousel/dot', C('border/control')],
  ['carousel/dot-active', C('action/primary')],
  ['carousel/on-dark/dot', C('icon/default-on-dark')],
  ['carousel/on-dark/dot-active', C('icon/default-on-dark')],
  ['carousel/focus-ring', C('border/focus')],
  ['carousel/on-dark/focus-ring', C('border/focus-on-dark')],
  ['carousel/media', C('border/default')],
  ['carousel/media-icon', C('icon/default')],
  ['video/bg', C('surface/page')],
  ['video/poster', C('surface/inverse')],
  ['video/control-bg', C('surface/page')],
  ['video/control-icon', C('icon/action')],
  ['video/badge-bg', C('surface/page')],
  ['video/badge-text', C('text/primary')],
  ['video/heading', C('text/primary')],
  ['video/text', C('text/primary')],
  ['video/caption', C('text/muted')],
  ['video/transcript-bg', C('surface/subtle')],
  ['video/transcript-bg-hover', C('surface/neutral-hover')],
  ['video/transcript-text', C('text/primary')],
  ['video/transcript-icon', C('icon/action')],
  ['video/focus-ring', C('border/focus')],
  ['location/bg', C('surface/page')],
  ['location/heading', C('text/primary')],
  ['location/text', C('text/primary')],
  ['location/map', C('surface/subtle')],
  ['location/map-pin', C('icon/action')],
  ['location/result-name', C('text/primary')],
  ['location/result-text', C('text/muted')],
  ['location/result-icon', C('icon/default')],
  ['location/result-link', C('text/link')],
  ['location/divider', C('border/default')],
  ['glossary/bg', C('surface/page')],
  ['glossary/heading', C('text/primary')],
  ['glossary/section-letter', C('text/link-hover')],
  ['glossary/letter-bg', C('surface/page')],
  ['glossary/letter-border', C('border/default')],
  ['glossary/letter-text', C('text/link')],
  ['glossary/letter-bg-active', C('action/primary')],
  ['glossary/letter-text-active', C('action/on-primary')],
  ['glossary/letter-bg-disabled', Sys('state/disabled/bg')],
  ['glossary/letter-text-disabled', Sys('state/disabled/text')],
  ['glossary/focus-ring', C('border/focus')],
  ['glossary/term', C('text/primary')],
  ['glossary/definition', C('text/primary')],
  ['glossary/divider', C('border/default')],
];
const TARGET = new Map(TOKENS);
const scopesOf = (name: string) => {
  const leaf = name.split('/').slice(1).join('/');
  if (/(^|-|\/)(bg|panel)(-|$)/.test(leaf)) return ['FRAME_FILL', 'SHAPE_FILL'];
  if (/border|divider|ring/.test(leaf)) return ['STROKE_COLOR'];
  if (/icon|pin/.test(leaf)) return ['STROKE_COLOR', 'SHAPE_FILL'];
  if (/text|heading|caption|eyebrow|disclaimer|name|link|term|definition|letter/.test(leaf)) return ['TEXT_FILL'];
  return ['FRAME_FILL', 'SHAPE_FILL'];
};

export function mediaFamilies(ctx: MediaCtx): { variables: RecipeVariable[]; pages: FamilyPage[] } {
  const hexOf = (token: string) => {
    const t = TARGET.get(token);
    return t ? ctx.hex(t[0], t[1]) : '#FF00FF';
  };
  const ref = (token: string): ColorRef => ({ collection: COMPONENT_COLLECTION, name: token, hex: hexOf(token) });
  const variables: RecipeVariable[] = TOKENS.map(([name, [coll, target]]): RecipeVariable => ({ collection: COMPONENT_COLLECTION, name, type: 'COLOR', valuesByMode: { Value: { alias: { collection: coll, name: target } } }, scopes: scopesOf(name) }));

  // ---- building helpers (as in figmaContent.ts)
  const tv = (name: string): VarRef => ({ collection: TYPOGRAPHY_COLLECTION, name });
  const bind = (size: 'default' | 'small', strong = false) => ({ fontSize: tv(`body/${size}/size`), lineHeight: tv(`body/${size}/line-height`), fontFamily: tv('font/body'), fontWeight: tv(strong ? 'font-weight/cta' : 'font-weight/regular') });
  type TextSpec = Extract<NodeSpec, { t: 'text' }>;
  type InstSpec = Extract<NodeSpec, { t: 'instance' }>;
  const text = (t: string, token: string, size: 'default' | 'small', o: Partial<TextSpec> & { strong?: boolean } = {}): NodeSpec => {
    const { strong, ...rest } = o;
    return { t: 'text', text: t, style: size === 'small' ? 'Desktop/Small' : 'Desktop/Body', fill: ref(token), bind: bind(size, strong), ...rest };
  };
  /** A text style step for the device: Mobile/Display on Mobile, Desktop/Display on Desktop. */
  const styled = (t: string, step: string, token: string, device: string, o: Partial<TextSpec> = {}): NodeSpec => ({ t: 'text', text: t, style: `${device === 'Mobile' ? 'Mobile' : 'Desktop'}/${step}`, fill: ref(token), ...o });
  const F = (o: Omit<FrameSpec, 't'>): FrameSpec => ({ t: 'frame', ...o });
  const card: RadiusRef = { collection: 'Shape', name: 'radius/card', value: ctx.cardRadius };
  const lit = (value: number): RadiusRef => ({ collection: '', name: '', value });
  const icon = (id: string, token: string, size = 24, o: Partial<InstSpec> = {}): NodeSpec => ({ t: 'instance', name: 'Icon', page: ctx.pages.icons, component: iconName(id), ...(size !== 24 ? { size } : {}), vectorStroke: ref(token), ...o });
  const stroke = (token: string, weight = 1, side?: 'bottom' | 'top' | 'left') => ({ ...ref(token), weight, ...(side ? { side } : {}) });
  const inst = (page: string, set: string, variant: string, label?: string, o: Partial<InstSpec> = {}): NodeSpec => ({ t: 'instance', name: set.replace(/^_/, ''), page, set, variant, ...(label ? { text: label } : {}), ...o });
  const link = (theme: 'Light' | 'Dark', label: string, o: Partial<InstSpec> = {}): NodeSpec => inst(ctx.pages.link, 'Link', `Theme=${theme}, Size=Regular, State=Default, Icon position=Trailing`, label, { name: 'Link', ...o });
  const media = (token: string, iconToken: string, size: { w?: number; h: number }, glyph = 'image', name = 'Image'): FrameSpec => F({ name, dir: 'H', ...(size.w ? { w: size.w } : { fillW: true }), h: size.h, main: 'CENTER', cross: 'CENTER', fill: ref(token), children: [icon(glyph, iconToken, 32)] });
  const ctas = ['Primary', 'Secondary'].filter((t) => ctx.buttonTypes.includes(t));
  const buttons = (theme: 'Light' | 'Dark', device: string, labels = ['Get started', 'Learn more']): NodeSpec[] =>
    ctas.length ? [F({ name: 'Buttons', dir: device === 'Desktop' ? 'H' : 'V', gap: 16, ...(device === 'Desktop' ? {} : { fillW: true }), visibleProp: 'Buttons', children: ctas.map((t, i) => inst(ctx.pages.button, 'Button', buttonVariantName(t, 'Default', 'None', theme, device === 'Mobile' ? 'Large' : 'Regular'), labels[i], device === 'Desktop' ? {} : { fillW: true })) })] : [];
  const DEVICES = ['Desktop', 'Mobile'] as const;
  const frameOf = (device: string) => {
    const desk = device === 'Desktop';
    return { w: desk ? 1440 : 390, pad: (desk ? [48, 120, 48, 120] : [32, 24, 32, 24]) as [number, number, number, number] };
  };
  const darkBackdrop = (match: string) => ({ match, fill: { collection: 'Color', name: 'surface/brand-dark', hex: ctx.hex('Color', 'surface/brand-dark') } });

  // ---- state matrix with contrast, as in figmaContent.ts
  const rows: Record<string, Cell[][]> = {};
  const checks: Record<string, { pass: number; checked: number }> = {};
  const mono = (t?: string): Cell => ({ text: t ?? '—', mono: true });
  const matrixRow = (key: string, labels: string[], p: { bg: string; border?: string; text?: string; icon?: string; ring?: string }) => {
    const list = (rows[key] ??= []);
    const c = (checks[key] ??= { pass: 0, checked: 0 });
    let cell: Cell = mono();
    if (p.text) {
      const ratio = contrast(hexOf(p.text), hexOf(p.bg));
      c.checked++;
      if (ratio >= 4.5) c.pass++;
      cell = { text: `${ratio}:1 · ${ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'fails AA'}`, tone: ratio >= 4.5 ? 'ok' : 'bad' };
    }
    list.push([String(list.length + 1), ...labels, mono(p.bg), mono(p.border), mono(p.text), mono(p.icon), mono(p.ring), cell, mono()]);
  };

  // ================================================================ Image
  const MD = ctx.pages.media;
  const RATIOS: [string, number][] = [
    ['16:9', 216],
    ['4:3', 288],
    ['1:1', 384],
  ];
  const image: TreeSet = {
    page: MD,
    name: 'Image',
    description: 'A photo or illustration with its caption. Pick the ratio the layout needs; the image fills the column it sits in. Light captions sit on white or tinted sections, Dark ones on dark sections. Every image needs alternative text; decorative ones are marked as such.',
    props: [
      { name: 'Ratio', values: RATIOS.map((r) => r[0]) },
      { name: 'Theme', values: ['Light', 'Dark'] },
    ],
    variants: RATIOS.flatMap(([ratio, h]) =>
      (['Light', 'Dark'] as const).map((theme) => ({
        name: `Ratio=${ratio}, Theme=${theme}`,
        root: F({ dir: 'V', w: 384, gap: 12, children: [F({ ...media('media/placeholder', 'media/placeholder-icon', { h }), radius: card }), text('Caption: what the image shows. Actor portrayal.', theme === 'Dark' ? 'media/on-dark/caption' : 'media/caption', 'small', { name: 'Caption', fillW: true, visibleProp: 'Caption' })] }),
      })),
    ),
    properties: [{ name: 'Caption', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };
  matrixRow('media', ['Image', 'Light · caption'], { bg: 'carousel/bg-white', text: 'media/caption' });
  matrixRow('media', ['Image', 'Light · caption on tint'], { bg: 'carousel/bg-light', text: 'media/caption' });
  matrixRow('media', ['Image', 'Dark · caption'], { bg: 'carousel/bg-dark', text: 'media/on-dark/caption' });

  // ================================================================ Hero and Internal Banner (one builder, two scales)
  type Level = 'hero' | 'banner';
  const block = (level: Level, side: string, device: string, panel: boolean): FrameSpec => {
    const desk = device === 'Desktop';
    const dark = side === 'on-dark';
    const p = `${level}/${side}`;
    const hero = level === 'hero';
    return F({
      name: 'Content',
      dir: 'V',
      ...(desk ? { w: 588 } : { fillW: true }),
      gap: 16,
      ...(panel ? { pad: desk ? 40 : 24, radius: card, fill: ref(`${p}/panel`) } : {}),
      children: [
        text(hero ? 'Treatment for adults with the condition' : 'Treatment', `${p}/eyebrow`, 'small', { name: 'Eyebrow', strong: true, visibleProp: 'Eyebrow', fillW: true }),
        styled(hero ? 'Take back more of your day' : 'How treatment works', hero ? 'Display' : 'Heading 1', `${p}/heading`, device, { name: 'Heading', prop: 'Heading', fillW: true }),
        text(hero ? 'One dose every four weeks, with nurse support from the start.' : 'What to expect before, during and after your first dose.', `${p}/text`, 'default', { name: 'Description', fillW: true, visibleProp: 'Description' }),
        ...buttons(dark ? 'Dark' : 'Light', device),
        text(hero ? 'Actor portrayal.' : 'Individual results may vary.', `${p}/disclaimer`, 'small', { name: 'Disclaimer', fillW: true, visibleProp: 'Disclaimer' }),
      ],
    });
  };
  /** One banner variant: Full Width puts the content on a panel over the image; the others set image and content side by side or stacked. */
  const bannerRoot = (level: Level, layout: string, side: string, device: string): FrameSpec => {
    const desk = device === 'Desktop';
    const hero = level === 'hero';
    const p = `${level}/${side}`;
    const imgH = desk ? (hero ? 560 : 400) : 240;
    const v = hero ? (desk ? 96 : 32) : desk ? 64 : 32;
    const pic = (o: { w?: number; h: number }) => media(`${level}/media`, `${level}/media-icon`, o);
    if (layout === 'Full Width Image') return F({ dir: 'V', w: desk ? 1440 : 390, pad: desk ? [v, 120, v, 120] : [hero ? 200 : 160, 24, 24, 24], fill: ref(`${level}/media`), children: [block(level, side, device, true)] });
    if (layout === 'Color Background') return F({ dir: 'V', w: desk ? 1440 : 390, pad: desk ? [v, 120, v, 120] : [v, 24, v, 24], fill: ref(`${p}/bg`), children: [block(level, side, device, false)] });
    if (layout === 'Image Top') return F({ dir: 'V', w: 390, fill: ref(`${p}/bg`), children: [pic({ h: imgH }), F({ name: 'Body', dir: 'V', fillW: true, pad: [v, 24, v, 24], children: [block(level, side, device, false)] })] });
    const left = layout === 'Image Left';
    return F({ dir: 'H', w: 1440, h: imgH, pad: left ? [0, 120, 0, 0] : [0, 0, 0, 120], gap: 48, cross: 'CENTER', fill: ref(`${p}/bg`), children: left ? [pic({ w: 684, h: imgH }), block(level, side, device, false)] : [block(level, side, device, false), pic({ w: 684, h: imgH })] });
  };
  const bannerProps = (hero: boolean): SetProperty[] => [
    { name: 'Heading', type: 'TEXT', value: hero ? 'Take back more of your day' : 'How treatment works' },
    { name: 'Eyebrow', type: 'BOOLEAN', value: true },
    { name: 'Description', type: 'BOOLEAN', value: true },
    ...(ctas.length ? [{ name: 'Buttons', type: 'BOOLEAN' as const, value: hero }] : []),
    { name: 'Disclaimer', type: 'BOOLEAN', value: hero },
  ];
  const HE = ctx.pages.hero;
  const HERO_LAYOUTS: Record<string, string[]> = { Desktop: ['Full Width Image', 'Image Right', 'Image Left'], Mobile: ['Full Width Image', 'Image Top'] };
  const heroSet: TreeSet = {
    page: HE,
    name: 'Hero',
    description: 'The first section of a landing page: eyebrow, the page’s one Display heading, a sentence and up to two buttons, with the key image. Full Width sets the content on a panel over the image; Image Right and Left split the section on Desktop; Mobile stacks the image on top. Use one hero per page; inner pages use Internal Banner.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Layout', values: ['Full Width Image', 'Image Right', 'Image Left', 'Image Top'] },
      { name: 'Theme', values: ['Light', 'Dark'] },
    ],
    variants: DEVICES.flatMap((device) => (HERO_LAYOUTS[device] ?? []).flatMap((layout) => (['Light', 'Dark'] as const).map((theme) => ({ name: `Device=${device}, Layout=${layout}, Theme=${theme}`, root: bannerRoot('hero', layout, theme === 'Dark' ? 'on-dark' : 'on-light', device) })))),
    properties: bannerProps(true),
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };
  for (const [side, label] of [['on-light', 'Light'], ['on-dark', 'Dark']] as const)
    for (const part of ['eyebrow', 'heading', 'text', 'disclaimer']) {
      matrixRow('hero', ['Hero', `${label} · ${part}`], { bg: `hero/${side}/bg`, text: `hero/${side}/${part}` });
      if (side === 'on-light' && part !== 'eyebrow') matrixRow('hero', ['Hero', `${label} panel · ${part}`], { bg: `hero/${side}/panel`, text: `hero/${side}/${part}` });
    }
  const BN = ctx.pages.banner;
  const BANNER_LAYOUTS: Record<string, string[]> = { Desktop: ['Color Background', 'Full Width Image', 'Image Right'], Mobile: ['Color Background', 'Full Width Image', 'Image Top'] };
  const bannerSet: TreeSet = {
    page: BN,
    name: 'Internal Banner',
    description: 'The top of an inner page: a shorter banner with the page’s Heading 1, an eyebrow for the section and an optional sentence and button. Color Background has no image; Full Width sets the content on a panel over the image; Image Right is Desktop only, Image Top Mobile only.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Layout', values: ['Color Background', 'Full Width Image', 'Image Right', 'Image Top'] },
      { name: 'Theme', values: ['White', 'Dark'] },
    ],
    variants: DEVICES.flatMap((device) => (BANNER_LAYOUTS[device] ?? []).flatMap((layout) => (['White', 'Dark'] as const).map((theme) => ({ name: `Device=${device}, Layout=${layout}, Theme=${theme}`, root: bannerRoot('banner', layout, theme === 'Dark' ? 'on-dark' : 'on-white', device) })))),
    properties: bannerProps(false),
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };
  for (const [side, label] of [['on-white', 'White'], ['on-dark', 'Dark']] as const) for (const part of ['eyebrow', 'heading', 'text', 'disclaimer']) matrixRow('banner', ['Internal Banner', `${label} · ${part}`], { bg: `banner/${side}/bg`, text: `banner/${side}/${part}` });

  // ================================================================ Carousel
  const CA = ctx.pages.carousel;
  const DOT_STATES = ['Inactive', 'Active', 'Focus'] as const;
  const dot: TreeSet = {
    page: CA,
    name: '_Carousel Dot',
    description: 'Private building block of Carousel: one slide’s dot, inside a 44 px target. Inactive is an outline and Active is filled, so the current slide does not rely on color alone. Each dot is a button named “Slide n of N”.',
    props: [
      { name: 'State', values: [...DOT_STATES] },
      { name: 'Theme', values: ['Light', 'Dark'] },
    ],
    variants: DOT_STATES.flatMap((state) =>
      (['Light', 'Dark'] as const).map((theme) => {
        const d = theme === 'Dark' ? 'carousel/on-dark/' : 'carousel/';
        const on = state !== 'Inactive';
        const mark = F({ name: 'Dot', dir: 'H', w: 12, h: 12, radius: lit(6), ...(on ? { fill: ref(`${d}dot-active`) } : { stroke: stroke(`${d}dot`, 2) }) });
        return { name: `State=${state}, Theme=${theme}`, root: F({ dir: 'H', w: 44, h: 44, main: 'CENTER', cross: 'CENTER', radius: lit(22), ...(state === 'Focus' ? { stroke: stroke(`${d}focus-ring`, 2) } : {}), children: [mark] }) };
      }),
    ),
    properties: [],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };
  const arrow = (dir: 'left' | 'right', d: string, size: number): NodeSpec => F({ name: dir === 'left' ? 'Previous' : 'Next', dir: 'H', w: size, h: size, main: 'CENTER', cross: 'CENTER', radius: card, stroke: stroke(`${d}arrow-border`, 1), children: [icon(`arrow-${dir}`, `${d}arrow-icon`)] });
  const controls: TreeSet = {
    page: CA,
    name: '_Carousel Controls',
    description: 'Private building block of Carousel: previous and next buttons around one dot per slide. The arrows have accessible names (“Previous slide”, “Next slide”); slides never advance on their own.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Theme', values: ['Light', 'Dark'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['Light', 'Dark'] as const).map((theme) => {
        const d = theme === 'Dark' ? 'carousel/on-dark/' : 'carousel/';
        const size = device === 'Desktop' ? 48 : 44;
        return { name: `Device=${device}, Theme=${theme}`, root: F({ dir: 'H', gap: 8, cross: 'CENTER', children: [arrow('left', d, size), F({ name: 'Dots', dir: 'H', cross: 'CENTER', children: [0, 1, 2, 3, 4].map((i) => inst(CA, '_Carousel Dot', `State=${i ? 'Inactive' : 'Active'}, Theme=${theme}`)) }), arrow('right', d, size)] }) };
      }),
    ),
    properties: [],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };
  const CA_TYPES = ['Card', 'Simple', 'Split'] as const;
  const CA_THEMES = ['White', 'Light', 'Dark'] as const;
  const carousel: TreeSet = {
    page: CA,
    name: 'Carousel',
    description: 'Several items in the space of one, moved with the arrows or dots. Card shows three cards at a time on Desktop and one on Mobile; Simple shows one image with its caption; Split sets an image beside its text. The Slides slot takes the items. Use it only when the items are of equal weight; never hide required information in a later slide.',
    props: [
      { name: 'Type', values: [...CA_TYPES] },
      { name: 'Theme', values: [...CA_THEMES] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: CA_TYPES.flatMap((type) =>
      CA_THEMES.flatMap((theme) =>
        DEVICES.map((device) => {
          const desk = device === 'Desktop';
          const dark = theme === 'Dark';
          const { w, pad } = frameOf(device);
          const d = dark ? 'carousel/on-dark/' : 'carousel/';
          const bg = `carousel/bg-${theme.toLowerCase()}`;
          if (desk && type === 'Split') {
            matrixRow('carousel', ['Carousel', `${theme} · heading`], { bg, text: `${d}heading` });
            matrixRow('carousel', ['Carousel', `${theme} · text`], { bg, text: `${d}text` });
          }
          let slide: NodeSpec[];
          if (type === 'Card') slide = ctx.hasCard ? (desk ? [0, 1, 2] : [0]).map(() => inst(ctx.pages.card, 'Card', `Device=${device}, Variant=With Image, Align=Left`, undefined, desk ? {} : { fillW: true })) : [F({ ...media('carousel/media', 'carousel/media-icon', { h: 240 }), radius: card })];
          else if (type === 'Simple') slide = [F({ name: 'Slide', dir: 'V', fillW: true, gap: 12, children: [F({ ...media('carousel/media', 'carousel/media-icon', { h: desk ? 560 : 192 }), radius: card }), text('Slide caption: what this image shows.', `${d}text`, 'small', { name: 'Caption', fillW: true, align: 'CENTER' })] })];
          else slide = [F({ name: 'Slide', dir: desk ? 'H' : 'V', fillW: true, gap: desk ? 48 : 24, cross: desk ? 'CENTER' : 'MIN', children: [F({ ...media('carousel/media', 'carousel/media-icon', desk ? { w: 588, h: 400 } : { h: 192 }), radius: card }), F({ name: 'Text', dir: 'V', fillW: true, gap: 16, children: [styled('Starting treatment', 'Heading 3', `${d}heading`, device, { name: 'Slide heading', fillW: true }), text('What happens at your first appointment, and how your nurse helps after that.', `${d}text`, 'default', { name: 'Slide text', fillW: true }), link(dark ? 'Dark' : 'Light', 'Learn more')] })] })];
          return {
            name: `Type=${type}, Theme=${theme}, Device=${device}`,
            root: F({
              dir: 'V',
              w,
              pad,
              gap: 24,
              fill: ref(bg),
              children: [
                F({ name: 'Header', dir: 'V', fillW: true, gap: 8, children: [styled('Your treatment journey', 'Heading 2', `${d}heading`, device, { name: 'Heading', prop: 'Heading', fillW: true }), text('Five steps, from diagnosis to your first dose.', `${d}text`, 'default', { name: 'Description', fillW: true, visibleProp: 'Description' })] }),
                F({ name: 'Slides', slot: 'Slides', dir: 'H', fillW: true, gap: 24, children: slide }),
                F({ name: 'Controls', dir: 'H', fillW: true, main: 'CENTER', children: [inst(CA, '_Carousel Controls', `Device=${device}, Theme=${dark ? 'Dark' : 'Light'}`)] }),
              ],
            }),
          };
        }),
      ),
    ),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Your treatment journey' }, { name: 'Description', type: 'BOOLEAN', value: true }, { name: 'Slides', type: 'SLOT', value: '', page: CA, preferred: ctx.hasCard ? ['Card', 'Image'] : ['Image'] }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };

  // ================================================================ Video
  const VI = ctx.pages.video;
  const PLAY_SIZES: [string, number, number][] = [
    ['72', 72, 32],
    ['48', 48, 24],
    ['36', 36, 16],
  ];
  const play: TreeSet = {
    page: VI,
    name: '_Play Button',
    description: 'Private building block of Video: the play control centered on the poster. 72 px on large players, 48 on medium, 36 in thumbnails. Its accessible name includes the video title.',
    props: [{ name: 'Size', values: PLAY_SIZES.map((s) => s[0]) }],
    variants: PLAY_SIZES.map(([name, size, glyph]) => ({ name: `Size=${name}`, root: F({ dir: 'H', w: size, h: size, main: 'CENTER', cross: 'CENTER', radius: lit(size / 2), fill: ref('video/control-bg'), children: [icon('play', 'video/control-icon', glyph)] }) })),
    properties: [],
    grid: { cols: ['Size'] },
    captions: true,
  };
  const PLAYERS: [string, number, number, string][] = [
    ['Large', 1200, 675, '72'],
    ['Wide', 800, 450, '72'],
    ['Medium', 588, 331, '72'],
    ['Small', 342, 192, '48'],
  ];
  const player: TreeSet = {
    page: VI,
    name: '_Video Player',
    description: 'Private building block of Video: the 16:9 poster with the play button and the running time. Large spans the content width, Wide leads a playlist, Medium sits beside text, Small is the Mobile player. The poster is replaced by the video’s still.',
    props: [{ name: 'Size', values: PLAYERS.map((p) => p[0]) }],
    variants: PLAYERS.map(([name, w, h, ps]) => ({
      name: `Size=${name}`,
      root: F({
        dir: 'V',
        w,
        h,
        pad: 16,
        main: 'SPACE_BETWEEN',
        radius: lit(4),
        fill: ref('video/poster'),
        children: [
          F({ name: 'Top', dir: 'H', fillW: true, h: 28 }),
          F({ name: 'Center', dir: 'H', fillW: true, main: 'CENTER', children: [inst(VI, '_Play Button', `Size=${ps}`)] }),
          F({ name: 'Bottom', dir: 'H', fillW: true, main: 'MAX', children: [F({ name: 'Duration', dir: 'H', pad: [4, 8, 4, 8], radius: lit(4), fill: ref('video/badge-bg'), visibleProp: 'Duration', children: [text('2:45', 'video/badge-text', 'small', { name: 'Time', strong: true, prop: 'Time' })] })] }),
        ],
      }),
    })),
    properties: [{ name: 'Time', type: 'TEXT', value: '2:45' }, { name: 'Duration', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Size'] },
    captions: true,
  };
  matrixRow('video', ['_Video Player', 'Duration'], { bg: 'video/badge-bg', text: 'video/badge-text' });
  const TR_STATES = ['Default', 'Hover / Focus', 'Expanded'] as const;
  const TRANSCRIPT = 'Dr. Lee: When you start treatment, your nurse will walk you through your first dose. After that, you can take it at home every four weeks.';
  const transcript: TreeSet = {
    page: VI,
    name: '_Transcript',
    description: 'Private building block of Video: the full transcript, collapsed under the player. The bar is one button with aria-expanded; the text is the approved transcript, word for word, with speakers named.',
    props: [
      { name: 'State', values: [...TR_STATES] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: TR_STATES.flatMap((state) =>
      DEVICES.map((device) => {
        const open = state === 'Expanded';
        const hover = state === 'Hover / Focus';
        const bar = F({ name: 'Bar', dir: 'H', fillW: true, pad: [12, 16, 12, 16], gap: 12, cross: 'CENTER', children: [text('Video transcript', 'video/transcript-text', 'default', { name: 'Label', strong: true, fillW: true }), icon(open ? 'chevron-up' : 'chevron-down', 'video/transcript-icon')] });
        const body = text(TRANSCRIPT, 'video/transcript-text', 'small', { name: 'Transcript', fillW: true, prop: 'Transcript' });
        if (device === 'Desktop') matrixRow('video', ['_Transcript', state], { bg: hover ? 'video/transcript-bg-hover' : 'video/transcript-bg', text: 'video/transcript-text', icon: 'video/transcript-icon', ...(hover ? { ring: 'video/focus-ring' } : {}) });
        return { name: `State=${state}, Device=${device}`, root: F({ dir: 'V', w: device === 'Desktop' ? 588 : 342, radius: lit(4), fill: ref(hover ? 'video/transcript-bg-hover' : 'video/transcript-bg'), ...(hover ? { stroke: stroke('video/focus-ring', 2) } : {}), children: open ? [bar, F({ name: 'Panel', dir: 'V', fillW: true, pad: [0, 16, 16, 16], children: [body] })] : [bar] }) };
      }),
    ),
    properties: [{ name: 'Transcript', type: 'TEXT', value: TRANSCRIPT }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  const VIDEO_LAYOUTS: Record<string, string[]> = { Desktop: ['Heading Bottom', 'Heading Right'], Mobile: ['Heading Bottom'] };
  const video: TreeSet = {
    page: VI,
    name: 'Video',
    description: 'A video with its title, a sentence about it, the running time and the transcript. Heading Bottom puts the text under a full-width player; Heading Right sets it beside a medium player (Desktop only). Captions are on the video itself; the transcript stays on the page.',
    props: [
      { name: 'Layout', values: ['Heading Bottom', 'Heading Right'] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: DEVICES.flatMap((device) =>
      (VIDEO_LAYOUTS[device] ?? []).map((layout) => {
        const desk = device === 'Desktop';
        const { w, pad } = frameOf(device);
        const right = layout === 'Heading Right';
        const content = F({ name: 'Content', dir: 'V', fillW: true, gap: 12, children: [styled('How treatment works', 'Heading 3', 'video/heading', device, { name: 'Heading', prop: 'Heading', fillW: true }), text('Dr. Lee explains what to expect at your first appointment.', 'video/text', 'default', { name: 'Description', fillW: true, visibleProp: 'Description' }), text('2 min 45 s · Captions available', 'video/caption', 'small', { name: 'Meta', fillW: true })] });
        const tr = inst(VI, '_Transcript', `State=Default, Device=${device}`, undefined, { visibleProp: 'Transcript', ...(right ? {} : { fillW: true }) });
        const pl = inst(VI, '_Video Player', `Size=${desk ? (right ? 'Medium' : 'Large') : 'Small'}`);
        const children: NodeSpec[] = right ? [F({ name: 'Video', dir: 'H', fillW: true, gap: 48, cross: 'CENTER', children: [pl, content] }), tr] : [pl, content, tr];
        return { name: `Layout=${layout}, Device=${device}`, root: F({ dir: 'V', w, pad, gap: 24, fill: ref('video/bg'), children }) };
      }),
    ),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'How treatment works' }, { name: 'Description', type: 'BOOLEAN', value: true }, { name: 'Transcript', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Layout'] },
    captions: true,
  };
  matrixRow('video', ['Video', 'Heading, text'], { bg: 'video/bg', text: 'video/text' });
  matrixRow('video', ['Video', 'Meta'], { bg: 'video/bg', text: 'video/caption' });

  // ================================================================ Location Finder
  const LF = ctx.pages.locationFinder;
  const FIRST: [name: string, address: string, distance: string] = ['Riverside Infusion Center', '1200 Main Street, Suite 300, Springfield', '1.2 mi'];
  const PLACES: [string, string, string][] = [
    FIRST,
    ['Lakeview Medical Group', '48 Harbor Road, Springfield', '3.8 mi'],
    ['North Hills Clinic', '915 Elm Avenue, Fairview', '7.5 mi'],
  ];
  const result: TreeSet = {
    page: LF,
    name: '_Location Result',
    description: 'Private building block of Location Finder: one place, with its distance, address, phone and directions. Results are listed nearest first and match the pins on the map.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => ({
      name: `Device=${device}`,
      root: F({
        dir: 'V',
        w: device === 'Desktop' ? 464 : 342,
        pad: [16, 0, 16, 0],
        gap: 8,
        stroke: stroke('location/divider', 1, 'bottom'),
        children: [
          F({ name: 'Title', dir: 'H', fillW: true, gap: 12, children: [styled(FIRST[0], 'Heading 4', 'location/result-name', device, { name: 'Name', prop: 'Name', fillW: true }), text(FIRST[2], 'location/result-text', 'small', { name: 'Distance', prop: 'Distance' })] }),
          F({ name: 'Address', dir: 'H', fillW: true, gap: 8, children: [icon('location', 'location/result-icon', 20), text(FIRST[1], 'location/result-text', 'small', { name: 'Address', prop: 'Address', fillW: true })] }),
          F({ name: 'Phone', dir: 'H', fillW: true, gap: 8, visibleProp: 'Phone', children: [icon('phone', 'location/result-icon', 20), text('(555) 010-0199', 'location/result-link', 'small', { name: 'Number', underline: true })] }),
          link('Light', 'Get directions', { visibleProp: 'Directions' }),
        ],
      }),
    })),
    properties: [{ name: 'Name', type: 'TEXT', value: FIRST[0] }, { name: 'Distance', type: 'TEXT', value: FIRST[2] }, { name: 'Address', type: 'TEXT', value: FIRST[1] }, { name: 'Phone', type: 'BOOLEAN', value: true }, { name: 'Directions', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('location', ['_Location Result', 'Name'], { bg: 'location/bg', text: 'location/result-name' });
  matrixRow('location', ['_Location Result', 'Address, distance'], { bg: 'location/bg', border: 'location/divider', text: 'location/result-text', icon: 'location/result-icon' });
  matrixRow('location', ['_Location Result', 'Phone'], { bg: 'location/bg', text: 'location/result-link' });
  /** A Text Input or Dropdown with its own label, placeholder and helper; drawn as a plain field when the forms family is absent. */
  const FIELDS: Record<string, [set: string, variant: string, value: string, helper: string]> = {
    'ZIP code or city': ['Text Input', 'State=Default, Type=Default', 'e.g. 12345 or Springfield', 'We use this only to find centers near you.'],
    Distance: ['Dropdown', 'State=Default', 'Within 25 miles', 'How far you can travel.'],
    'Jump to letter': ['Dropdown', 'State=Default', 'A', 'Letters with no terms are not listed.'],
  };
  const formField = (label: string, o: Partial<InstSpec> = {}): NodeSpec => {
    const [set, variant, value, helper] = FIELDS[label] ?? ['Text Input', 'State=Default, Type=Default', '', ''];
    return inst(ctx.pages.forms, set, variant, undefined, { name: label, texts: { Label: label, Value: value, 'Supporting text': helper }, ...o });
  };
  const field = (label: string, desk: boolean, w?: number): NodeSpec =>
    ctx.hasForms
      ? formField(label, desk && w ? {} : { fillW: true })
      : F({ name: label, dir: 'H', ...(w ? { w } : { fillW: true }), h: 48, pad: [12, 16, 12, 16], radius: card, stroke: stroke('location/divider', 1), children: [text(label, 'location/result-text', 'default', { name: 'Placeholder' })] });
  const searchBtn = (device: string): NodeSpec[] => (ctx.buttonTypes.includes('Primary') ? [inst(ctx.pages.button, 'Button', buttonVariantName('Primary', 'Default', 'None', 'Light', device === 'Mobile' ? 'Large' : 'Regular'), 'Search', device === 'Desktop' ? {} : { fillW: true })] : []);
  const finder: TreeSet = {
    page: LF,
    name: 'Location Finder',
    description: 'Find a treatment center, specialist or pharmacy near you: a ZIP code or city, a distance and Search. With results lists the places (the Results slot takes _Location Result instances) beside the map on Desktop and under it on Mobile. The list is the accessible version of the map; the map is never the only way to see a place.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Variant', values: ['Without results', 'With results'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['Without results', 'With results'] as const).map((variant) => {
        const desk = device === 'Desktop';
        const { w, pad } = frameOf(device);
        const map = F({ ...media('location/map', 'location/map-pin', desk ? { h: 560 } : { h: 240 }, 'location', 'Map'), radius: card });
        const list = F({ name: 'Results', dir: 'V', ...(desk ? { w: 464 } : { fillW: true }), gap: 8, children: [text('3 centers within 25 miles of 12345', 'location/text', 'small', { name: 'Count', strong: true, fillW: true }), F({ name: 'Results', slot: 'Results', dir: 'V', fillW: true, children: PLACES.map(([name, address, dist]) => inst(LF, '_Location Result', `Device=${device}`, undefined, { fillW: true, texts: { Name: name, Address: address, Distance: dist } })) })] });
        const found = variant === 'With results';
        return {
          name: `Device=${device}, Variant=${variant}`,
          root: F({
            dir: 'V',
            w,
            pad,
            gap: 24,
            fill: ref('location/bg'),
            children: [
              F({ name: 'Header', dir: 'V', ...(desk ? { w: 952 } : { fillW: true }), gap: 8, children: [styled('Find a treatment center', 'Heading 2', 'location/heading', device, { name: 'Heading', prop: 'Heading', fillW: true }), text('Enter your ZIP code or city to see infusion centers near you.', 'location/text', 'default', { name: 'Description', fillW: true, visibleProp: 'Description' })] }),
              F({ name: 'Search', dir: desk ? 'H' : 'V', ...(desk ? { w: 952 } : { fillW: true }), gap: desk ? 24 : 16, cross: desk ? 'CENTER' : 'MIN', children: [field('ZIP code or city', desk), field('Distance', desk, 282), ...searchBtn(device)] }),
              found ? (desk ? F({ name: 'Results and map', dir: 'H', fillW: true, gap: 24, children: [list, map] }) : F({ name: 'Results and map', dir: 'V', fillW: true, gap: 24, children: [map, list] })) : map,
            ],
          }),
        };
      }),
    ),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Find a treatment center' }, { name: 'Description', type: 'BOOLEAN', value: true }, { name: 'Results', type: 'SLOT', value: '', page: LF, preferred: ['_Location Result'] }],
    grid: { cols: ['Variant'] },
    captions: true,
  };
  matrixRow('location', ['Location Finder', 'Heading, text'], { bg: 'location/bg', text: 'location/text' });

  // ================================================================ Glossary
  const GL = ctx.pages.glossary;
  const L_STATES = ['Default', 'Hover / Active', 'Focus', 'Disabled'] as const;
  const letterLook = (state: string) => (state === 'Hover / Active' ? { bg: 'glossary/letter-bg-active', text: 'glossary/letter-text-active' } : state === 'Disabled' ? { bg: 'glossary/letter-bg-disabled', text: 'glossary/letter-text-disabled' } : { bg: 'glossary/letter-bg', text: 'glossary/letter-text' });
  const letter: TreeSet = {
    page: GL,
    name: '_Letter',
    description: 'Private building block of Glossary: one letter of the index, a 48 px link to its section. Hover / Active marks the section in view; Disabled letters have no terms and are not focusable.',
    props: [{ name: 'State', values: [...L_STATES] }],
    variants: L_STATES.map((state) => {
      const look = letterLook(state);
      if (state !== 'Disabled') matrixRow('glossary', ['_Letter', state], { bg: look.bg, ...(state === 'Default' || state === 'Focus' ? { border: 'glossary/letter-border' } : {}), text: look.text, ...(state === 'Focus' ? { ring: 'glossary/focus-ring' } : {}) });
      return { name: `State=${state}`, root: F({ dir: 'H', w: 48, h: 48, main: 'CENTER', cross: 'CENTER', radius: card, fill: ref(look.bg), ...(state === 'Focus' ? { stroke: stroke('glossary/focus-ring', 2) } : state === 'Default' ? { stroke: stroke('glossary/letter-border', 1) } : {}), children: [text('A', look.text, 'default', { name: 'Letter', strong: true, prop: 'Letter' })] }) };
    }),
    properties: [{ name: 'Letter', type: 'TEXT', value: 'A' }],
    grid: { cols: ['State'] },
    captions: true,
  };
  const TERM: [term: string, definition: string] = ['Adverse reaction', 'An unwanted effect of a medicine. Tell your doctor about any side effect that bothers you or does not go away.'];
  const TERMS: [string, string][] = [
    TERM,
    ['Antibody', 'A protein the immune system makes to recognize and attach to a specific target.'],
    ['Autoimmune', 'When the immune system attacks the body’s own healthy cells by mistake.'],
  ];
  const term: TreeSet = {
    page: GL,
    name: '_Glossary Term',
    description: 'Private building block of Glossary: one term and its plain-language definition. Terms are in alphabetical order within their letter.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => ({
      name: `Device=${device}`,
      root: F({ dir: 'V', w: device === 'Desktop' ? 952 : 342, pad: [24, 0, 24, 0], gap: 8, stroke: stroke('glossary/divider', 1, 'bottom'), children: [styled(TERM[0], 'Heading 4', 'glossary/term', device, { name: 'Term', prop: 'Term', fillW: true }), text(TERM[1], 'glossary/definition', 'default', { name: 'Definition', prop: 'Definition', fillW: true })] }),
    })),
    properties: [{ name: 'Term', type: 'TEXT', value: TERM[0] }, { name: 'Definition', type: 'TEXT', value: TERM[1] }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('glossary', ['_Glossary Term', 'Term, definition'], { bg: 'glossary/bg', border: 'glossary/divider', text: 'glossary/definition' });
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const EMPTY = new Set(['Q', 'X', 'Y', 'Z']);
  const letterInst = (l: string): NodeSpec => inst(GL, '_Letter', `State=${l === 'A' ? 'Hover / Active' : EMPTY.has(l) ? 'Disabled' : 'Default'}`, l, { name: `Letter ${l}` });
  const glossary: TreeSet = {
    page: GL,
    name: 'Glossary',
    description: 'Plain-language definitions of the medical terms used on the site. Desktop shows the A–Z index; Mobile jumps to a letter from a dropdown. Each letter’s section has its terms in the Terms slot (_Glossary Term). Letters with no terms are disabled, not hidden.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => {
      const desk = device === 'Desktop';
      const { w, pad } = frameOf(device);
      const index: NodeSpec = desk
        ? F({ name: 'Index', dir: 'V', fillW: true, gap: 8, children: [ALPHABET.slice(0, 21), ALPHABET.slice(21)].map((row, i) => F({ name: `Row ${i + 1}`, dir: 'H', gap: 8, children: row.map(letterInst) })) })
        : ctx.hasForms
          ? formField('Jump to letter', { name: 'Index', fillW: true })
          : F({ name: 'Index', dir: 'H', gap: 8, children: ALPHABET.slice(0, 6).map(letterInst) });
      return {
        name: `Device=${device}`,
        root: F({
          dir: 'V',
          w,
          pad,
          gap: 32,
          fill: ref('glossary/bg'),
          children: [
            F({ name: 'Header', dir: 'V', fillW: true, gap: 8, children: [styled('Glossary', 'Heading 1', 'glossary/heading', device, { name: 'Heading', prop: 'Heading' }), text('Words you may hear from your care team, in plain language.', 'glossary/definition', 'default', { name: 'Description', fillW: true, visibleProp: 'Description' })] }),
            index,
            F({ name: 'Section A', dir: 'V', ...(desk ? { w: 952 } : { fillW: true }), gap: 8, children: [styled('A', 'Heading 2', 'glossary/section-letter', device, { name: 'Section letter' }), F({ name: 'Terms', slot: 'Terms', dir: 'V', fillW: true, children: TERMS.map(([t, d]) => inst(GL, '_Glossary Term', `Device=${device}`, undefined, { fillW: true, texts: { Term: t, Definition: d } })) })] }),
          ],
        }),
      };
    }),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Glossary' }, { name: 'Description', type: 'BOOLEAN', value: true }, { name: 'Terms', type: 'SLOT', value: '', page: GL, preferred: ['_Glossary Term'] }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('glossary', ['Glossary', 'Section letter'], { bg: 'glossary/bg', text: 'glossary/section-letter' });

  // ================================================================ workbooks
  const docVars = familyTypeVariables(ctx.brandModes);
  const wb = (key: string, title: string, pageName: string, sets: TreeSet[], prefixes: string[], layout: Cell[][], audit: [string, string][]): FamilyPage => {
    const vars = [...variables.filter((v) => prefixes.some((p) => v.name.startsWith(`${p}/`))), ...docVars];
    const c = checks[key] ?? { pass: 0, checked: 0 };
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
        audit: [...audit, ['Contrast', `${c.pass} of ${c.checked} text/background pairs meet WCAG AA (4.5:1). ${c.pass === c.checked ? 'All pass.' : 'Fix the failing pairs in the brand theme before approval.'}`], ['Mode resolution', `Component has one mode; it aliases Color (one mode per brand: ${ctx.brandModes.join(', ')}) or the shared state colors in System. Set the brand on a frame and the component follows.`]],
        hexOf: (v) => {
          const val = Object.values(v.valuesByMode)[0];
          if (v.type !== 'COLOR' || !val || !('alias' in val)) return null;
          return ctx.hex(val.alias.collection as Coll, val.alias.name);
        },
      }),
    };
  };
  const slotNote = (what: string): [string, string] => ['Slots', `${what} Select the slot in an instance to add, remove or reorder its items; the preferred building blocks are listed on the property.`];
  const m = (t: string): Cell => mono(t);
  const pages: FamilyPage[] = [
    wb('media', 'Image', MD, [image], ['media'], [
      ['Image', 'Width', '384 px in the library; fills its column in use', 'Mixed', 'Ratios 16:9, 4:3 and 1:1; 12 px to the caption'],
      ['Image', 'Corner radius', m('Shape / radius/card'), 'Variable', 'The caption is not clipped'],
      ['Image', 'Caption', m('Typography / body/small'), 'Variables', 'media/caption on light, media/on-dark/caption on dark'],
    ], [
      ['Alt text', 'Every image has alternative text that says what it shows and why it is there; decorative images have empty alt text.'],
      ['Portrayal', 'People who are not real patients or doctors are labelled “Actor portrayal” in the caption or disclaimer.'],
    ]),
    wb('hero', 'Hero', HE, [heroSet], ['hero'], [
      ['Hero', 'Section', 'Desktop 1440 px, 96 / 120 padding; image 684 × 560 px · Mobile 390 px, image 240 px', 'Mixed', 'Image Right and Left touch the page edge on the image side'],
      ['Hero', 'Content', 'Desktop 588 px, 16 px gap; Full Width panel 40 px padding (Mobile 24)', m('Shape / radius/card'), 'Panel color hero/*/panel'],
      ['Hero', 'Heading', 'Desktop/Display · Mobile/Display', 'Text styles', 'One per page: the page’s h1'],
      ['Hero', 'Buttons', 'Primary and Secondary Button instances; Mobile Large, full width', 'Instance', 'Dark theme uses the on-dark buttons'],
    ], [
      ['One h1', 'The hero heading is the page’s only h1; the eyebrow is not a heading.'],
      ['Text on images', 'Text never sits on the photo itself: Full Width uses the panel, so contrast does not depend on the image.'],
      ['Disclaimer', 'Turn on Disclaimer for actor portrayals and when results are described.'],
    ]),
    wb('banner', 'Internal Banner', BN, [bannerSet], ['banner'], [
      ['Internal Banner', 'Section', 'Desktop 1440 px, 64 / 120 padding; image 684 × 400 px · Mobile 390 px, 32 / 24, image 240 px', 'Mixed', 'Shorter than the hero'],
      ['Internal Banner', 'Heading', 'Desktop/Heading 1 · Mobile/Heading 1', 'Text styles', 'The page’s h1'],
      ['Internal Banner', 'Content', 'Desktop 588 px, 16 px gap', 'Mixed', 'Buttons off by default'],
    ], [
      ['Use', 'Every inner page starts with an Internal Banner (landing pages with a Hero). Keep the eyebrow to the section name.'],
      ['Text on images', 'As in the hero, Full Width sets the text on the panel, never on the photo.'],
    ]),
    wb('carousel', 'Carousel', CA, [dot, controls, carousel], ['carousel'], [
      ['Carousel', 'Section', 'Desktop 1440 px, 48 / 120 padding · Mobile 390 px, 32 / 24; 24 px gap', 'Mixed', 'Header, the Slides slot, the controls'],
      ['Carousel', 'Slides', 'Card: three 384 px cards, 24 px apart (one on Mobile) · Simple: 560 px image (192 Mobile) · Split: 588 × 400 image beside the text', 'Mixed', 'Card uses Card instances'],
      ['_Carousel Controls', 'Arrows', 'Desktop 48 px, Mobile 44 px; 1 px border', m('Shape / radius/card'), 'arrow-left, arrow-right icons'],
      ['_Carousel Dot', 'Dot', '12 px inside a 44 px target; Inactive 2 px outline, Active filled', 'Mixed', 'Focus: 2 px ring on the target'],
    ], [
      ['Motion', 'Slides never advance on their own. Moving between slides respects reduced motion.'],
      ['Keyboard', 'Arrows and dots are buttons in tab order; the region is labelled (“Treatment journey, carousel”) and announces “Slide n of N”.'],
      slotNote('Slides takes Card or Image instances, all of the same kind.'),
    ]),
    wb('video', 'Video', VI, [play, player, transcript, video], ['video'], [
      ['Video', 'Section', 'Desktop 1440 px, 48 / 120 padding · Mobile 390 px, 32 / 24', 'Mixed', 'Heading Right: Medium player beside the text, 48 px gap'],
      ['_Video Player', 'Sizes', 'Large 1200 × 675 · Wide 800 × 450 · Medium 588 × 331 · Small 342 × 192 (16:9)', 'Literal', 'Play button 72 px (48 on Small); duration badge bottom right'],
      ['_Transcript', 'Bar', '12 / 16 padding; Desktop 588 px, Mobile 342 px; fills the width under a Large player', m('Typography / body'), 'Chevron 24 px'],
    ], [
      ['Captions', 'Every video has closed captions and a transcript on the page; videos with information only in pictures also need audio description.'],
      ['Autoplay', 'Videos never play on their own and never play sound without the user starting them.'],
      ['Claims', 'The transcript is the approved text, word for word, including the ISI read in the video.'],
    ]),
    wb('location', 'Location Finder', LF, [result, finder], ['location'], [
      ['Location Finder', 'Section', 'Desktop 1440 px, 48 / 120 padding; search row 952 px · Mobile 390 px, 32 / 24', 'Mixed', 'Text Input (fills the row), Dropdown (342 px) and Search button, centered on the fields'],
      ['Location Finder', 'Results', 'Desktop: list 464 px beside the map (560 px tall) · Mobile: map 240 px, then the list', 'Literal', 'Results slot'],
      ['_Location Result', 'Item', '16 px padding top and bottom, 8 px gap, 1 px rule', m('Typography / body/small'), 'Name in Heading 4; location and phone icons 20 px'],
    ], [
      ['Accessible', 'The list is the accessible version of the map: every pin is a result in the list, in the same order.'],
      ['Location', 'Ask for the browser’s location only after the user chooses “Use my location”; ZIP code always works without it.'],
      slotNote('Results takes _Location Result instances, nearest first.'),
    ]),
    wb('glossary', 'Glossary', GL, [letter, term, glossary], ['glossary'], [
      ['Glossary', 'Section', 'Desktop 1440 px, 48 / 120 padding; terms 952 px · Mobile 390 px, 32 / 24', 'Mixed', 'Header, index, sections'],
      ['_Letter', 'Index', '48 px squares, 8 px apart; 21 a row on Desktop', m('Shape / radius/card'), 'Mobile: Dropdown “Jump to letter”'],
      ['_Glossary Term', 'Item', '24 px padding top and bottom, 8 px gap, 1 px rule', 'Variables', 'Term in Heading 4, definition in body'],
    ], [
      ['Index', 'The index is a nav landmark (“Glossary index”); each letter links to its section heading.'],
      ['Disabled', 'Letters with no terms use the shared disabled colors and are not links; they are exempt from text contrast.'],
      slotNote('Terms takes _Glossary Term instances, alphabetical.'),
    ]),
  ];
  return { variables, pages };
}

/** This file's Component variables: each name and the Color or System variable it aliases. The code export writes the same (componentColors.ts). */
export const MEDIA_COMPONENT_COLORS: readonly (readonly [string, readonly [string, string]])[] = TOKENS;
