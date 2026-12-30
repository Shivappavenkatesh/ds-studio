/**
 * Overlays, wayfinding and video collections at the depth of the BDS reference library, after media (figmaMedia.ts):
 *
 *   Video Carousel       Video Carousel (+ private _Video Slide)
 *   Video Playlist       Video Playlist (+ private _Playlist Item)
 *   Modal                Modal, HCP Gate (+ private _Modal Close)
 *   Tooltip              Tooltip
 *   Pagination           Pagination (+ private _Pagination Item)
 *   Search               Search Bar, Search Results (+ private _Search Result)
 *   List                 List (+ private _List Item)
 *
 * The video collections reuse the Video page's building blocks (_Video Player, _Play Button, _Transcript) and the
 * Carousel's dots and controls; Search Results reuses Pagination. Breadcrumb and in-page navigation are on the Section
 * navigation page (figmaNavigation.ts). Modal and HCP Gate are what the sites' dialogs,
 * exit notices and HCP verification gates map onto (PATTERN_SET_KIND). Each page has its component tokens aliasing
 * the brand's semantic colors or the shared state colors (System), and a workbook. Pure, no DOM.
 */

import type { ColorRef, FrameSpec, NodeSpec, RadiusRef, TreeSet, VarRef } from './figmaComponents.ts';
import { COMPONENT_COLLECTION, TYPOGRAPHY_COLLECTION, buttonVariantName, contrast, iconName, type Cell, type RecipeVariable } from './figmaRecipes.ts';
import { familyTypeVariables, familyWorkbook, type FamilyPage } from './figmaFamilies.ts';

type Coll = 'Color' | 'System';
type Target = [Coll, string];
const C = (n: string): Target => ['Color', n];
const Sys = (n: string): Target => ['System', n];

/** Which discovered component kind each set stands for (review status, Figma edits). The others have none. */
export const PATTERN_SET_KIND: Record<string, string> = { Modal: 'modal', '_Modal Close': 'modal', 'HCP Gate': 'hcp-gate' };
/** The set each discovered kind is drawn as. */
const PATTERN_KIND_SET: Record<string, string> = { modal: 'Modal', 'hcp-gate': 'HCP Gate' };
export const patternSetFor = (kind: string): string | undefined => PATTERN_KIND_SET[kind];

export interface PatternCtx {
  brandModes: string[];
  cardRadius: number;
  fieldRadius: number;
  /** The first brand's name, for the exit notice. */
  brand: string;
  hex: (collection: Coll, name: string) => string;
  pages: { videoCarousel: string; playlist: string; modal: string; tooltip: string; pagination: string; search: string; list: string; video: string; carousel: string; icons: string; button: string };
  /** Button types that exist in the Button set (dialogs use Primary and Secondary when there). */
  buttonTypes: string[];
}

// ---------------------------------------------------------------- component tokens
const TOKENS: [string, Target][] = [
  ['video-carousel/bg-white', C('surface/page')],
  ['video-carousel/bg-dark', C('surface/brand-dark')],
  ['video-carousel/heading', C('text/primary')],
  ['video-carousel/text', C('text/primary')],
  ['video-carousel/meta', C('text/muted')],
  ['video-carousel/on-dark/heading', C('text/inverse')],
  ['video-carousel/on-dark/text', C('text/inverse')],
  ['video-carousel/on-dark/meta', C('text/inverse')],
  ['video-carousel/arrow-border', C('border/action')],
  ['video-carousel/arrow-icon', C('icon/action')],
  ['video-carousel/on-dark/arrow-border', C('border/action-on-dark')],
  ['video-carousel/on-dark/arrow-icon', C('icon/action-on-dark')],
  ['playlist/bg', C('surface/page')],
  ['playlist/heading', C('text/primary')],
  ['playlist/text', C('text/primary')],
  ['playlist/meta', C('text/muted')],
  ['playlist/item-bg', C('surface/page')],
  ['playlist/item-bg-hover', C('surface/neutral-hover')],
  ['playlist/item-bg-playing', C('surface/subtle')],
  ['playlist/indicator', C('action/primary')],
  ['playlist/item-title', C('text/primary')],
  ['playlist/item-meta', C('text/muted')],
  ['playlist/item-meta-tint', C('text/primary')],
  ['playlist/now-playing', C('text/link-hover')],
  ['playlist/thumb', C('surface/inverse')],
  ['playlist/focus-ring', C('border/focus')],
  ['modal/scrim', C('surface/inverse')],
  ['modal/bg', C('surface/page')],
  ['modal/heading', C('text/primary')],
  ['modal/text', C('text/primary')],
  ['modal/meta', C('text/muted')],
  ['modal/close-icon', C('icon/action')],
  ['modal/close-bg-hover', C('surface/neutral-hover')],
  ['modal/focus-ring', C('border/focus')],
  ['hcp-gate/bg', C('surface/page')],
  ['hcp-gate/eyebrow', C('text/link-hover')],
  ['hcp-gate/heading', C('text/primary')],
  ['hcp-gate/text', C('text/primary')],
  ['tooltip/dark/bg', C('surface/inverse')],
  ['tooltip/dark/text', C('text/inverse')],
  ['tooltip/light/bg', C('surface/page')],
  ['tooltip/light/border', C('border/default')],
  ['tooltip/light/text', C('text/primary')],
  ['pagination/bg', C('surface/page')],
  ['pagination/text', C('text/link')],
  ['pagination/icon', C('icon/action')],
  ['pagination/bg-hover', C('surface/neutral-hover')],
  ['pagination/text-hover', C('text/link-hover')],
  ['pagination/bg-current', C('action/primary')],
  ['pagination/text-current', C('action/on-primary')],
  ['pagination/text-disabled', Sys('state/disabled/text')],
  ['pagination/icon-disabled', Sys('state/disabled/icon')],
  ['pagination/focus-ring', C('border/focus')],
  ['pagination/status', C('text/primary')],
  ['search/bg', C('surface/page')],
  ['search/border', C('border/control')],
  ['search/border-hover', C('border/action')],
  ['search/focus-ring', C('border/focus')],
  ['search/placeholder', Sys('state/placeholder/text')],
  ['search/text', C('text/primary')],
  ['search/icon', C('icon/action')],
  ['search/heading', C('text/primary')],
  ['search/count', C('text/primary')],
  ['search/result-title', C('text/link')],
  ['search/result-text', C('text/primary')],
  ['search/result-url', C('text/muted')],
  ['search/divider', C('border/default')],
  ['list/bg-light', C('surface/page')],
  ['list/bg-dark', C('surface/brand-dark')],
  ['list/text', C('text/primary')],
  ['list/number', C('text/link-hover')],
  ['list/marker', C('action/primary')],
  ['list/icon', C('icon/action')],
  ['list/on-dark/text', C('text/inverse')],
  ['list/on-dark/number', C('text/inverse')],
  ['list/on-dark/marker', C('icon/default-on-dark')],
  ['list/on-dark/icon', C('icon/action-on-dark')],
];
const TARGET = new Map(TOKENS);
const scopesOf = (name: string) => {
  const leaf = name.split('/').slice(1).join('/');
  if (/(^|-|\/)(bg|scrim|thumb|marker|indicator)(-|$)/.test(leaf)) return ['FRAME_FILL', 'SHAPE_FILL'];
  if (/border|divider|ring/.test(leaf)) return ['STROKE_COLOR'];
  if (/icon|separator/.test(leaf)) return ['STROKE_COLOR', 'SHAPE_FILL'];
  return ['TEXT_FILL'];
};

export function patternFamilies(ctx: PatternCtx): { variables: RecipeVariable[]; pages: FamilyPage[] } {
  const hexOf = (token: string) => {
    const t = TARGET.get(token);
    return t ? ctx.hex(t[0], t[1]) : '#FF00FF';
  };
  const ref = (token: string): ColorRef => ({ collection: COMPONENT_COLLECTION, name: token, hex: hexOf(token) });
  const variables: RecipeVariable[] = TOKENS.map(([name, [coll, target]]): RecipeVariable => ({ collection: COMPONENT_COLLECTION, name, type: 'COLOR', valuesByMode: { Value: { alias: { collection: coll, name: target } } }, scopes: scopesOf(name) }));

  // ---- building helpers (as in figmaMedia.ts)
  const tv = (name: string): VarRef => ({ collection: TYPOGRAPHY_COLLECTION, name });
  const bind = (size: 'default' | 'small', strong = false) => ({ fontSize: tv(`body/${size}/size`), lineHeight: tv(`body/${size}/line-height`), fontFamily: tv('font/body'), fontWeight: tv(strong ? 'font-weight/cta' : 'font-weight/regular') });
  type TextSpec = Extract<NodeSpec, { t: 'text' }>;
  type InstSpec = Extract<NodeSpec, { t: 'instance' }>;
  const text = (t: string, token: string, size: 'default' | 'small', o: Partial<TextSpec> & { strong?: boolean } = {}): NodeSpec => {
    const { strong, ...rest } = o;
    return { t: 'text', text: t, style: size === 'small' ? 'Desktop/Small' : 'Desktop/Body', fill: ref(token), bind: bind(size, strong), ...rest };
  };
  const styled = (t: string, step: string, token: string, device: string, o: Partial<TextSpec> = {}): NodeSpec => ({ t: 'text', text: t, style: `${device === 'Mobile' ? 'Mobile' : 'Desktop'}/${step}`, fill: ref(token), ...o });
  const F = (o: Omit<FrameSpec, 't'>): FrameSpec => ({ t: 'frame', ...o });
  const card: RadiusRef = { collection: 'Shape', name: 'radius/card', value: ctx.cardRadius };
  const field: RadiusRef = { collection: 'Shape', name: 'radius/field', value: ctx.fieldRadius };
  const lit = (value: number): RadiusRef => ({ collection: '', name: '', value });
  const icon = (id: string, token: string, size = 24, o: Partial<InstSpec> = {}): NodeSpec => ({ t: 'instance', name: 'Icon', page: ctx.pages.icons, component: iconName(id), ...(size !== 24 ? { size } : {}), vectorStroke: ref(token), ...o });
  const stroke = (token: string, weight = 1, side?: 'bottom' | 'top' | 'left') => ({ ...ref(token), weight, ...(side ? { side } : {}) });
  const inst = (page: string, set: string, variant: string, label?: string, o: Partial<InstSpec> = {}): NodeSpec => ({ t: 'instance', name: set.replace(/^_/, ''), page, set, variant, ...(label ? { text: label } : {}), ...o });
  const has = (t: string) => ctx.buttonTypes.includes(t);
  /** A Button instance when the type exists, otherwise its label in the link color. */
  const button = (type: 'Primary' | 'Secondary', label: string, device: string, o: Partial<InstSpec> = {}): NodeSpec =>
    has(type) ? inst(ctx.pages.button, 'Button', buttonVariantName(type, 'Default', 'None', 'Light', device === 'Mobile' ? 'Large' : 'Regular'), label, { name: type, ...o }) : text(label, 'modal/heading', 'default', { name: type, strong: true });
  const DEVICES = ['Desktop', 'Mobile'] as const;
  const frameOf = (device: string) => {
    const desk = device === 'Desktop';
    return { w: desk ? 1440 : 390, pad: (desk ? [48, 120, 48, 120] : [32, 24, 32, 24]) as [number, number, number, number] };
  };
  const darkBackdrop = (match: string) => ({ match, fill: { collection: 'Color', name: 'surface/brand-dark', hex: ctx.hex('Color', 'surface/brand-dark') } });

  // ---- state matrix with contrast, as in figmaMedia.ts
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

  // ================================================================ Video Carousel
  const VI = ctx.pages.video;
  const VC = ctx.pages.videoCarousel;
  const slide: TreeSet = {
    page: VC,
    name: '_Video Slide',
    description: 'Private building block of Video Carousel: one video with its title, a sentence and the running time. Desktop uses the Medium player, Mobile the Small one.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Theme', values: ['White', 'Dark'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['White', 'Dark'] as const).map((theme) => {
        const d = theme === 'Dark' ? 'video-carousel/on-dark/' : 'video-carousel/';
        return {
          name: `Device=${device}, Theme=${theme}`,
          root: F({
            dir: 'V',
            w: device === 'Desktop' ? 588 : 342,
            gap: 16,
            children: [
              inst(VI, '_Video Player', `Size=${device === 'Desktop' ? 'Medium' : 'Small'}`),
              F({ name: 'Content', dir: 'V', fillW: true, gap: 8, children: [styled('How treatment works', 'Heading 4', `${d}heading`, device, { name: 'Title', prop: 'Title', fillW: true }), text('Dr. Lee explains what to expect at your first appointment.', `${d}text`, 'default', { name: 'Description', fillW: true, visibleProp: 'Description' }), text('2 min 45 s · Captions available', `${d}meta`, 'small', { name: 'Meta', fillW: true })] }),
            ],
          }),
        };
      }),
    ),
    properties: [{ name: 'Title', type: 'TEXT', value: 'How treatment works' }, { name: 'Description', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };
  for (const [theme, d, bg] of [['White', 'video-carousel/', 'video-carousel/bg-white'], ['Dark', 'video-carousel/on-dark/', 'video-carousel/bg-dark']] as const)
    for (const part of ['heading', 'text', 'meta']) matrixRow('video-carousel', ['_Video Slide', `${theme} · ${part}`], { bg, text: `${d}${part}` });
  const arrow = (dir: 'left' | 'right', d: string): NodeSpec => F({ name: dir === 'left' ? 'Previous' : 'Next', dir: 'H', w: 48, h: 48, main: 'CENTER', cross: 'CENTER', radius: card, stroke: stroke(`${d}arrow-border`, 1), children: [icon(`arrow-${dir}`, `${d}arrow-icon`)] });
  const videoCarousel: TreeSet = {
    page: VC,
    name: 'Video Carousel',
    description: 'Several videos in the space of one: the current video with its title, moved with the arrows or dots. Desktop sets the arrows beside the video; Mobile puts the carousel controls under it. Videos never start on their own, and moving to another slide pauses the one playing.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Theme', values: ['White', 'Dark'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['White', 'Dark'] as const).map((theme) => {
        const desk = device === 'Desktop';
        const dark = theme === 'Dark';
        const d = dark ? 'video-carousel/on-dark/' : 'video-carousel/';
        const { w, pad } = frameOf(device);
        const current = inst(VC, '_Video Slide', `Device=${device}, Theme=${theme}`, undefined, desk ? {} : { fillW: true });
        const dots = F({ name: 'Dots', dir: 'H', cross: 'CENTER', children: [0, 1, 2, 3].map((i) => inst(ctx.pages.carousel, '_Carousel Dot', `State=${i ? 'Inactive' : 'Active'}, Theme=${dark ? 'Dark' : 'Light'}`)) });
        return {
          name: `Device=${device}, Theme=${theme}`,
          root: F({
            dir: 'V',
            w,
            pad,
            gap: 24,
            fill: ref(dark ? 'video-carousel/bg-dark' : 'video-carousel/bg-white'),
            children: [
              F({ name: 'Header', dir: 'V', fillW: true, gap: 8, children: [styled('Hear from the care team', 'Heading 2', `${d}heading`, device, { name: 'Heading', prop: 'Heading', fillW: true }), text('Four short videos about starting and staying on treatment.', `${d}text`, 'default', { name: 'Description', fillW: true, visibleProp: 'Description' })] }),
              desk ? F({ name: 'Video area', dir: 'H', fillW: true, gap: 24, main: 'CENTER', cross: 'CENTER', children: [arrow('left', d), current, arrow('right', d)] }) : current,
              F({ name: 'Controls', dir: 'H', fillW: true, main: 'CENTER', children: [desk ? dots : inst(ctx.pages.carousel, '_Carousel Controls', `Device=Mobile, Theme=${dark ? 'Dark' : 'Light'}`)] }),
            ],
          }),
        };
      }),
    ),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Hear from the care team' }, { name: 'Description', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };

  // ================================================================ Video Playlist
  const PL = ctx.pages.playlist;
  const PI_STATES = ['Default', 'Hover / Focus', 'Now playing'] as const;
  const PI_SIZES: [size: string, w: number, thumbW: number, thumbH: number, play: string][] = [
    ['Compact', 376, 160, 90, '36'],
    ['Large', 588, 280, 158, '48'],
  ];
  const itemBg = (state: string) => (state === 'Hover / Focus' ? 'playlist/item-bg-hover' : state === 'Now playing' ? 'playlist/item-bg-playing' : 'playlist/item-bg');
  const playlistItem: TreeSet = {
    page: PL,
    name: '_Playlist Item',
    description: 'Private building block of Video Playlist: one video in the list, with its thumbnail, title and running time. Now playing marks the video in the player, with a bar and a label so it does not rely on color. The whole item is one button.',
    props: [
      { name: 'State', values: [...PI_STATES] },
      { name: 'Size', values: PI_SIZES.map((s) => s[0]) },
    ],
    variants: PI_STATES.flatMap((state) =>
      PI_SIZES.map(([size, w, tw, th, play]) => {
        const playing = state === 'Now playing';
        const hover = state === 'Hover / Focus';
        const meta = state === 'Default' ? 'playlist/item-meta' : 'playlist/item-meta-tint';
        if (size === 'Compact') matrixRow('playlist', ['_Playlist Item', `${state} · title, time`], { bg: itemBg(state), text: meta, ...(hover ? { ring: 'playlist/focus-ring' } : {}) });
        if (size === 'Compact' && playing) matrixRow('playlist', ['_Playlist Item', 'Now playing · label'], { bg: itemBg(state), border: 'playlist/indicator', text: 'playlist/now-playing' });
        return {
          name: `State=${state}, Size=${size}`,
          root: F({
            dir: 'H',
            w,
            pad: playing ? [8, 8, 8, 12] : 8,
            gap: 12,
            cross: 'MIN',
            radius: card,
            fill: ref(itemBg(state)),
            ...(hover ? { stroke: stroke('playlist/focus-ring', 2) } : playing ? { stroke: stroke('playlist/indicator', 3, 'left') } : {}),
            children: [
              F({ name: 'Thumbnail', dir: 'H', w: tw, h: th, main: 'CENTER', cross: 'CENTER', radius: lit(4), fill: ref('playlist/thumb'), children: [inst(VI, '_Play Button', `Size=${play}`)] }),
              F({ name: 'Text', dir: 'V', fillW: true, gap: 4, children: [...(playing ? [text('Now playing', 'playlist/now-playing', 'small', { name: 'Status', strong: true })] : []), text('How treatment works', 'playlist/item-title', 'default', { name: 'Title', strong: true, prop: 'Title', fillW: true }), text('2:45', meta, 'small', { name: 'Meta', prop: 'Meta' })] }),
            ],
          }),
        };
      }),
    ),
    properties: [{ name: 'Title', type: 'TEXT', value: 'How treatment works' }, { name: 'Meta', type: 'TEXT', value: '2:45' }],
    grid: { cols: ['Size'] },
    captions: true,
  };
  const VIDEOS: [string, string][] = [
    ['How treatment works', '2:45'],
    ['Your first appointment', '3:10'],
    ['Taking your dose at home', '4:05'],
    ['Talking to your doctor', '1:58'],
  ];
  const items = (size: string, from: number, count: number, o: Partial<InstSpec> = {}): NodeSpec[] =>
    VIDEOS.slice(from, from + count).map(([title, time], i) => inst(PL, '_Playlist Item', `State=${from + i === 0 ? 'Now playing' : 'Default'}, Size=${size}`, undefined, { texts: { Title: title, Meta: time }, ...o }));
  const PL_LAYOUTS: Record<string, string[]> = { Desktop: ['70:30', 'Theatre'], Mobile: ['Stacked'] };
  const playlist: TreeSet = {
    page: PL,
    name: 'Video Playlist',
    description: 'A series of videos with one player: the list beside it (70:30), under it in two columns (Theatre, Desktop only) or below it on Mobile. The Videos slot takes _Playlist Item instances in viewing order; the first is Now playing. The transcript under the player belongs to the video playing.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Layout', values: ['70:30', 'Theatre', 'Stacked'] },
      { name: 'Transcript', values: ['Collapsed', 'Expanded'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (PL_LAYOUTS[device] ?? []).flatMap((layout) =>
        (['Collapsed', 'Expanded'] as const).map((tr) => {
          const { w, pad } = frameOf(device);
          const header = F({ name: 'Header', dir: 'V', fillW: true, gap: 8, children: [styled('Treatment videos', 'Heading 2', 'playlist/heading', device, { name: 'Heading', prop: 'Heading', fillW: true }), text('4 videos · 12 minutes', 'playlist/meta', 'small', { name: 'Count', fillW: true })] });
          const info = F({ name: 'Now playing', dir: 'V', fillW: true, gap: 8, children: [styled(VIDEOS[0]?.[0] ?? '', 'Heading 3', 'playlist/heading', device, { name: 'Title', fillW: true }), text('Dr. Lee explains what to expect at your first appointment.', 'playlist/text', 'default', { name: 'Description', fillW: true, visibleProp: 'Description' })] });
          const transcript = inst(VI, '_Transcript', `State=${tr === 'Expanded' ? 'Expanded' : 'Default'}, Device=${device === 'Desktop' ? 'Desktop' : 'Mobile'}`, undefined, { fillW: true });
          let body: NodeSpec[];
          if (layout === '70:30')
            body = [F({ name: 'Player and list', dir: 'H', fillW: true, gap: 24, cross: 'MIN', children: [F({ name: 'Player', dir: 'V', w: 800, gap: 16, children: [inst(VI, '_Video Player', 'Size=Wide'), info, transcript] }), F({ name: 'Videos', slot: 'Videos', dir: 'V', w: 376, gap: 8, children: items('Compact', 0, 4) })] })];
          else if (layout === 'Theatre') body = [inst(VI, '_Video Player', 'Size=Large'), info, transcript, styled('Up next', 'Heading 4', 'playlist/heading', device, { name: 'Up next' }), F({ name: 'Videos', slot: 'Videos', dir: 'H', fillW: true, gap: 24, children: items('Large', 0, 2) })];
          else body = [inst(VI, '_Video Player', 'Size=Small', undefined, { fillW: true }), info, transcript, F({ name: 'Videos', slot: 'Videos', dir: 'V', fillW: true, gap: 8, children: items('Compact', 0, 4, { fillW: true }) })];
          return { name: `Device=${device}, Layout=${layout}, Transcript=${tr}`, root: F({ dir: 'V', w, pad, gap: 24, fill: ref('playlist/bg'), children: [header, ...body] }) };
        }),
      ),
    ),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Treatment videos' }, { name: 'Description', type: 'BOOLEAN', value: true }, { name: 'Videos', type: 'SLOT', value: '', page: PL, preferred: ['_Playlist Item'] }],
    grid: { cols: ['Transcript'] },
    captions: true,
  };
  matrixRow('playlist', ['Video Playlist', 'Heading, text'], { bg: 'playlist/bg', text: 'playlist/text' });
  matrixRow('playlist', ['Video Playlist', 'Count'], { bg: 'playlist/bg', text: 'playlist/meta' });

  // ================================================================ Modal and HCP Gate
  const MO = ctx.pages.modal;
  const CLOSE_STATES = ['Default', 'Hover', 'Focus'] as const;
  const close: TreeSet = {
    page: MO,
    name: '_Modal Close',
    description: 'Private building block of Modal: the close button, a 48 px target named “Close”. Escape closes the modal too, and focus returns to what opened it.',
    props: [{ name: 'State', values: [...CLOSE_STATES] }],
    variants: CLOSE_STATES.map((state) => ({
      name: `State=${state}`,
      root: F({ dir: 'H', w: 48, h: 48, main: 'CENTER', cross: 'CENTER', radius: card, ...(state === 'Hover' ? { fill: ref('modal/close-bg-hover') } : {}), ...(state === 'Focus' ? { stroke: stroke('modal/focus-ring', 2) } : {}), children: [icon('close', 'modal/close-icon')] }),
    })),
    properties: [],
    grid: { cols: ['State'] },
    captions: true,
  };
  const scrim = { match: 'Device=', fill: ref('modal/scrim') };
  const MODAL_TYPES = ['Dialog', 'Exit'] as const;
  const COPY: Record<(typeof MODAL_TYPES)[number], [heading: string, body: string, cancel: string, ok: string]> = {
    Dialog: ['Request a representative', 'A representative will contact you within two business days to answer your questions about treatment.', 'Cancel', 'Send request'],
    Exit: ['You are leaving this site', `The site you are going to is not run by ${ctx.brand}. ${ctx.brand} is not responsible for its content or privacy practices.`, 'Stay on this site', 'Continue'],
  };
  /** Buttons of a dialog: side by side and right-aligned on Desktop (primary last), stacked full width on Mobile (primary first). */
  const actions = (device: string, primary: string, secondary: string, align: 'MIN' | 'MAX' = 'MAX'): NodeSpec => {
    const desk = device === 'Desktop';
    const p = button('Primary', primary, device, desk ? {} : { fillW: true });
    const s = button('Secondary', secondary, device, desk ? {} : { fillW: true });
    return F({ name: 'Buttons', dir: desk ? 'H' : 'V', fillW: true, gap: 16, ...(desk ? { main: align } : {}), children: desk ? (align === 'MAX' ? [s, p] : [p, s]) : [p, s] });
  };
  const modal: TreeSet = {
    page: MO,
    name: 'Modal',
    description: 'A dialog over the page that needs an answer before going on. Dialog asks for a short task (a representative request); Exit warns before a link leaves the site. The page behind is dimmed and inert, focus moves to the heading and stays inside until the modal closes.',
    props: [
      { name: 'Type', values: [...MODAL_TYPES] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: MODAL_TYPES.flatMap((type) =>
      DEVICES.map((device) => {
        const desk = device === 'Desktop';
        const [heading, body, cancel, ok] = COPY[type];
        return {
          name: `Type=${type}, Device=${device}`,
          root: F({
            dir: 'V',
            w: desk ? 768 : 342,
            pad: desk ? 40 : 24,
            gap: 16,
            radius: card,
            fill: ref('modal/bg'),
            children: [
              F({ name: 'Header', dir: 'H', fillW: true, gap: 16, cross: 'MIN', children: [styled(heading, 'Heading 3', 'modal/heading', device, { name: 'Heading', fillW: true }), inst(MO, '_Modal Close', 'State=Default')] }),
              text(body, 'modal/text', 'default', { name: 'Body', fillW: true }),
              ...(type === 'Exit' ? [text('You are going to: www.example-foundation.org', 'modal/meta', 'small', { name: 'Destination', fillW: true, visibleProp: 'Destination' })] : []),
              F({ name: 'Footer', dir: 'V', fillW: true, pad: [8, 0, 0, 0], children: [actions(device, ok, cancel)] }),
            ],
          }),
        };
      }),
    ),
    properties: [{ name: 'Destination', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Device'] },
    captions: true,
    backdrop: scrim,
  };
  matrixRow('modal', ['Modal', 'Heading, body'], { bg: 'modal/bg', text: 'modal/text' });
  matrixRow('modal', ['Modal', 'Destination'], { bg: 'modal/bg', text: 'modal/meta' });
  matrixRow('modal', ['_Modal Close', 'Hover'], { bg: 'modal/close-bg-hover', icon: 'modal/close-icon' });
  matrixRow('modal', ['_Modal Close', 'Focus'], { bg: 'modal/bg', icon: 'modal/close-icon', ring: 'modal/focus-ring' });
  const gate: TreeSet = {
    page: MO,
    name: 'HCP Gate',
    description: 'Asks visitors to confirm they are healthcare professionals before HCP content, once per session. It has no close button: the answer is the way out. Copy is set by the client’s compliance team.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => {
      const desk = device === 'Desktop';
      return {
        name: `Device=${device}`,
        root: F({
          dir: 'V',
          w: desk ? 768 : 342,
          pad: desk ? 40 : 24,
          gap: 16,
          radius: card,
          fill: ref('hcp-gate/bg'),
          children: [
            text('For healthcare professionals', 'hcp-gate/eyebrow', 'small', { name: 'Eyebrow', strong: true, fillW: true }),
            styled('This site is intended for US healthcare professionals', 'Heading 3', 'hcp-gate/heading', device, { name: 'Heading', fillW: true }),
            text('The information on this site is for healthcare professionals in the United States. Are you a healthcare professional?', 'hcp-gate/text', 'default', { name: 'Body', fillW: true }),
            F({ name: 'Footer', dir: 'V', fillW: true, pad: [8, 0, 0, 0], children: [actions(device, 'I am a healthcare professional', 'No, take me to the patient site', 'MIN')] }),
          ],
        }),
      };
    }),
    properties: [],
    grid: { cols: ['Device'] },
    captions: true,
    backdrop: scrim,
  };
  matrixRow('modal', ['HCP Gate', 'Eyebrow'], { bg: 'hcp-gate/bg', text: 'hcp-gate/eyebrow' });
  matrixRow('modal', ['HCP Gate', 'Heading, body'], { bg: 'hcp-gate/bg', text: 'hcp-gate/text' });

  // ================================================================ Tooltip
  const TT = ctx.pages.tooltip;
  const ARROWS: [name: string, top: boolean, align: 'MIN' | 'CENTER' | 'MAX'][] = [
    ['Top left', true, 'MIN'],
    ['Top center', true, 'CENTER'],
    ['Top right', true, 'MAX'],
    ['Bottom left', false, 'MIN'],
    ['Bottom center', false, 'CENTER'],
    ['Bottom right', false, 'MAX'],
  ];
  const tooltip: TreeSet = {
    page: TT,
    name: 'Tooltip',
    description: 'A short note about the control or term it points to, shown on hover and on keyboard focus. The arrow points at the trigger: pick the side with room. Multiple Line wraps at 260 px. Never put links, buttons or required information in a tooltip; Escape hides it.',
    props: [
      { name: 'Theme', values: ['Dark', 'Light'] },
      { name: 'Arrow', values: ARROWS.map((a) => a[0]) },
      { name: 'Lines', values: ['Single', 'Multiple'] },
    ],
    variants: (['Dark', 'Light'] as const).flatMap((theme) =>
      ARROWS.flatMap(([name, top, align]) =>
        (['Single', 'Multiple'] as const).map((lines) => {
          const p = `tooltip/${theme.toLowerCase()}/`;
          const multi = lines === 'Multiple';
          const bubble = F({ name: 'Bubble', dir: 'H', ...(multi ? { w: 260 } : {}), pad: [8, 12, 8, 12], radius: card, fill: ref(`${p}bg`), ...(theme === 'Light' ? { stroke: stroke(`${p}border`, 1) } : {}), children: [text(multi ? 'A short note that explains the term, in one or two sentences.' : 'Every four weeks', `${p}text`, 'small', { name: 'Text', ...(multi ? { fillW: true } : {}) })] });
          const tip = F({ name: 'Arrow', dir: 'H', fillW: true, h: 6, pad: [0, 12, 0, 12], main: align, children: [icon(top ? 'caret-up' : 'caret-down', theme === 'Light' ? `${p}border` : `${p}bg`, 24, { vectorFill: true })] });
          return { name: `Theme=${theme}, Arrow=${name}, Lines=${lines}`, root: F({ dir: 'V', children: top ? [tip, bubble] : [bubble, tip] }) };
        }),
      ),
    ),
    properties: [],
    grid: { cols: ['Lines'] },
    captions: true,
  };
  matrixRow('tooltip', ['Tooltip', 'Dark'], { bg: 'tooltip/dark/bg', text: 'tooltip/dark/text' });
  matrixRow('tooltip', ['Tooltip', 'Light'], { bg: 'tooltip/light/bg', border: 'tooltip/light/border', text: 'tooltip/light/text' });

  // ================================================================ Pagination
  const PG = ctx.pages.pagination;
  const PG_TYPES: [type: string, states: string[]][] = [
    ['Number', ['Default', 'Hover', 'Focus', 'Current']],
    ['Previous', ['Default', 'Hover', 'Focus', 'Disabled']],
    ['Next', ['Default', 'Hover', 'Focus', 'Disabled']],
    ['Previous (icon)', ['Default', 'Hover', 'Focus', 'Disabled']],
    ['Next (icon)', ['Default', 'Hover', 'Focus', 'Disabled']],
  ];
  const pageItem: TreeSet = {
    page: PG,
    name: '_Pagination Item',
    description: 'Private building block of Pagination: a page number, or the previous and next links with or without their label. Current is the page shown (aria-current="page") and is filled, so it does not rely on color alone. Disabled arrows mark the first and last page.',
    props: [
      { name: 'Type', values: PG_TYPES.map((t) => t[0]) },
      { name: 'State', values: ['Default', 'Hover', 'Focus', 'Current', 'Disabled'] },
    ],
    variants: PG_TYPES.flatMap(([type, states]) =>
      states.map((state) => {
        const off = state === 'Disabled';
        const look = state === 'Current' ? { bg: 'pagination/bg-current', text: 'pagination/text-current' } : state === 'Hover' ? { bg: 'pagination/bg-hover', text: 'pagination/text-hover' } : { bg: 'pagination/bg', text: off ? 'pagination/text-disabled' : 'pagination/text' };
        const frame = { radius: card, ...(state === 'Current' || state === 'Hover' ? { fill: ref(look.bg) } : {}), ...(state === 'Focus' ? { stroke: stroke('pagination/focus-ring', 2) } : {}) };
        if (type === 'Number') {
          matrixRow('pagination', ['Number', state], { bg: look.bg, text: look.text, ...(state === 'Focus' ? { ring: 'pagination/focus-ring' } : {}) });
          return { name: `Type=${type}, State=${state}`, root: F({ dir: 'H', w: 48, h: 48, main: 'CENTER', cross: 'CENTER', ...frame, children: [text('1', look.text, 'default', { name: 'Label', strong: true, prop: 'Label' })] }) };
        }
        const prev = type.startsWith('Previous');
        const label = !type.endsWith('(icon)');
        const glyph = icon(prev ? 'arrow-left' : 'arrow-right', off ? 'pagination/icon-disabled' : 'pagination/icon');
        if (type === 'Previous' && !off) matrixRow('pagination', ['Previous, Next', state], { bg: look.bg, text: look.text, icon: 'pagination/icon', ...(state === 'Focus' ? { ring: 'pagination/focus-ring' } : {}) });
        const words = text(prev ? 'Previous' : 'Next', look.text, 'default', { name: 'Label', strong: true });
        return { name: `Type=${type}, State=${state}`, root: F({ dir: 'H', ...(label ? { pad: 12 } : { w: 48 }), h: 48, gap: 8, main: 'CENTER', cross: 'CENTER', ...frame, children: label ? (prev ? [glyph, words] : [words, glyph]) : [glyph] }) };
      }),
    ),
    properties: [{ name: 'Label', type: 'TEXT', value: '1' }],
    grid: { cols: ['State'] },
    captions: true,
  };
  const pagination: TreeSet = {
    page: PG,
    name: 'Pagination',
    description: 'Moves through a long list split into pages: previous, the page numbers around the current one with the first and last, and next. Mobile shows “Page n of N” between the arrows. It is a nav landmark (“Pagination”); every page has its own URL.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => {
      const desk = device === 'Desktop';
      const num = (n: string, state = 'Default'): NodeSpec => inst(PG, '_Pagination Item', `Type=Number, State=${state}`, n, { name: `Page ${n}` });
      const gap = F({ name: 'Gap', dir: 'H', w: 48, h: 48, main: 'CENTER', cross: 'CENTER', children: [text('…', 'pagination/status', 'default', { name: 'Ellipsis' })] });
      return {
        name: `Device=${device}`,
        root: desk
          ? F({ dir: 'H', w: 1200, pad: [24, 0, 24, 0], gap: 32, main: 'CENTER', children: [inst(PG, '_Pagination Item', 'Type=Previous, State=Default'), F({ name: 'Pages', dir: 'H', gap: 8, children: [num('1'), num('2', 'Current'), num('3'), num('4'), gap, num('10')] }), inst(PG, '_Pagination Item', 'Type=Next, State=Default')] })
          : F({ dir: 'H', w: 342, pad: [16, 0, 16, 0], main: 'SPACE_BETWEEN', children: [inst(PG, '_Pagination Item', 'Type=Previous (icon), State=Default'), text('Page 2 of 10', 'pagination/status', 'default', { name: 'Status', strong: true }), inst(PG, '_Pagination Item', 'Type=Next (icon), State=Default')] }),
      };
    }),
    properties: [],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('pagination', ['Pagination', 'Page n of N, ellipsis'], { bg: 'pagination/bg', text: 'pagination/status' });

  // ================================================================ Search
  const SE = ctx.pages.search;
  const SB_STATES = ['Default', 'Hover', 'Focus', 'Filled'] as const;
  const searchBar: TreeSet = {
    page: SE,
    name: 'Search Bar',
    description: 'Searches the site. The field has an accessible name (“Search the site”) even without a visible label; the placeholder is an example, never the label. Filled adds a clear button; Enter or the search button submits.',
    props: [
      { name: 'State', values: [...SB_STATES] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: SB_STATES.flatMap((state) =>
      DEVICES.map((device) => {
        const filled = state === 'Filled';
        const border = state === 'Focus' ? stroke('search/focus-ring', 2) : stroke(state === 'Hover' ? 'search/border-hover' : 'search/border', 1);
        if (device === 'Desktop') matrixRow('search', ['Search Bar', state], { bg: 'search/bg', border: state === 'Focus' ? undefined : state === 'Hover' ? 'search/border-hover' : 'search/border', text: filled ? 'search/text' : 'search/placeholder', icon: 'search/icon', ...(state === 'Focus' ? { ring: 'search/focus-ring' } : {}) });
        return {
          name: `State=${state}, Device=${device}`,
          root: F({
            dir: 'H',
            w: device === 'Desktop' ? 588 : 342,
            h: 48,
            pad: [12, 16, 12, 16],
            gap: 12,
            radius: field,
            fill: ref('search/bg'),
            stroke: border,
            children: [text(filled ? 'dosing schedule' : 'Search, e.g. dosing', filled ? 'search/text' : 'search/placeholder', 'default', { name: 'Value', fillW: true }), ...(filled ? [icon('close', 'search/icon', 24, { name: 'Clear' })] : []), icon('search', 'search/icon', 24, { name: 'Submit' })],
          }),
        };
      }),
    ),
    properties: [],
    grid: { cols: ['Device'] },
    captions: true,
  };
  const HIT: [title: string, excerpt: string, url: string] = ['Dosing schedule', 'Treatment is one dose every four weeks, after two starting doses two weeks apart.', 'brand.com/treatment/dosing'];
  const HITS: [string, string, string][] = [
    HIT,
    ['Your first dose', 'What happens at the infusion center, how long it takes and what to bring.', 'brand.com/treatment/first-dose'],
    ['Missed a dose?', 'Call your doctor to reschedule; your dosing schedule restarts from the new date.', 'brand.com/treatment/missed-dose'],
  ];
  const hit: TreeSet = {
    page: SE,
    name: '_Search Result',
    description: 'Private building block of Search Results: one page that matches, with its title as the link, a sentence from the page and where it is.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => ({
      name: `Device=${device}`,
      root: F({ dir: 'V', w: device === 'Desktop' ? 792 : 342, pad: [24, 0, 24, 0], gap: 8, stroke: stroke('search/divider', 1, 'bottom'), children: [styled(HIT[0], 'Heading 4', 'search/result-title', device, { name: 'Title', prop: 'Title', underline: true, fillW: true }), text(HIT[1], 'search/result-text', 'default', { name: 'Excerpt', prop: 'Excerpt', fillW: true }), text(HIT[2], 'search/result-url', 'small', { name: 'URL', prop: 'URL', fillW: true })] }),
    })),
    properties: [{ name: 'Title', type: 'TEXT', value: HIT[0] }, { name: 'Excerpt', type: 'TEXT', value: HIT[1] }, { name: 'URL', type: 'TEXT', value: HIT[2] }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('search', ['_Search Result', 'Title'], { bg: 'search/bg', text: 'search/result-title' });
  matrixRow('search', ['_Search Result', 'Excerpt'], { bg: 'search/bg', border: 'search/divider', text: 'search/result-text' });
  matrixRow('search', ['_Search Result', 'URL'], { bg: 'search/bg', text: 'search/result-url' });
  const results: TreeSet = {
    page: SE,
    name: 'Search Results',
    description: 'The results page: the search as typed, how many pages match, the results (the Results slot takes _Search Result instances, best match first) and Pagination. With no results, say so and suggest other words or the main sections.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => {
      const desk = device === 'Desktop';
      const { w, pad } = frameOf(device);
      return {
        name: `Device=${device}`,
        root: F({
          dir: 'V',
          w,
          pad,
          gap: 24,
          fill: ref('search/bg'),
          children: [
            styled('Search results', 'Heading 1', 'search/heading', device, { name: 'Heading', prop: 'Heading', fillW: true }),
            inst(SE, 'Search Bar', `State=Filled, Device=${device}`, undefined, desk ? {} : { fillW: true }),
            text('12 results for “dosing schedule”', 'search/count', 'default', { name: 'Count', strong: true, fillW: true }),
            F({ name: 'Results', slot: 'Results', dir: 'V', ...(desk ? { w: 792 } : { fillW: true }), children: HITS.map(([t, e, u]) => inst(SE, '_Search Result', `Device=${device}`, undefined, { fillW: true, texts: { Title: t, Excerpt: e, URL: u } })) }),
            inst(PG, 'Pagination', `Device=${device}`, undefined, { fillW: true }),
          ],
        }),
      };
    }),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Search results' }, { name: 'Results', type: 'SLOT', value: '', page: SE, preferred: ['_Search Result'] }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('search', ['Search Results', 'Heading, count'], { bg: 'search/bg', text: 'search/count' });

  // ================================================================ List
  const LI = ctx.pages.list;
  const LI_TYPES = ['Bullet', 'Number', 'Check', 'Sub-item'] as const;
  const listItem: TreeSet = {
    page: LI,
    name: '_List Item',
    description: 'Private building block of List: one item with its marker. Bullet and Number are the usual lists; Check marks benefits or steps done; Sub-item nests one level under the item above, with a dash. Markers are decorative: the list semantics carry the structure.',
    props: [
      { name: 'Type', values: [...LI_TYPES] },
      { name: 'Theme', values: ['Light', 'Dark'] },
    ],
    variants: LI_TYPES.flatMap((type) =>
      (['Light', 'Dark'] as const).map((theme) => {
        const d = theme === 'Dark' ? 'list/on-dark/' : 'list/';
        const box = (child: NodeSpec): NodeSpec => F({ name: 'Marker', dir: 'H', w: 24, h: 24, main: 'CENTER', cross: 'CENTER', children: [child] });
        const marker =
          type === 'Bullet'
            ? box(F({ name: 'Dot', dir: 'H', w: 8, h: 8, radius: lit(4), fill: ref(`${d}marker`) }))
            : type === 'Number'
              ? F({ name: 'Marker', dir: 'H', w: 24, children: [text('1.', `${d}number`, 'default', { name: 'Number', strong: true })] })
              : type === 'Check'
                ? icon('check', `${d}icon`, 24, { name: 'Marker' })
                : box({ t: 'rect', name: 'Dash', w: 8, h: 2, fill: ref(`${d}marker`) });
        const bg = theme === 'Dark' ? 'list/bg-dark' : 'list/bg-light';
        if (type === 'Bullet') matrixRow('list', ['_List Item', `${theme} · text`], { bg, text: `${d}text`, icon: `${d}marker` });
        if (type === 'Number') matrixRow('list', ['_List Item', `${theme} · number`], { bg, text: `${d}number` });
        return { name: `Type=${type}, Theme=${theme}`, root: F({ dir: 'H', w: 588, gap: 12, cross: 'MIN', ...(type === 'Sub-item' ? { pad: [0, 0, 0, 36] as [number, number, number, number] } : {}), children: [marker, text('Take your dose at the same time of day.', `${d}text`, 'default', { name: 'Text', prop: 'Text', fillW: true })] }) };
      }),
    ),
    properties: [{ name: 'Text', type: 'TEXT', value: 'Take your dose at the same time of day.' }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };
  const STEPS = ['Take your dose at the same time of day.', 'Keep the pen in the refrigerator until 30 minutes before use.', 'Write down any side effects and tell your doctor.'];
  const LIST_TYPES = ['Bullet', 'Number', 'Check'] as const;
  const list: TreeSet = {
    page: LI,
    name: 'List',
    description: 'A list of items in the brand’s markers, 12 px apart. Use Number when the order matters, Check for benefits or a checklist, Bullet otherwise. The Items slot takes _List Item instances; keep items parallel and short.',
    props: [
      { name: 'Type', values: [...LIST_TYPES] },
      { name: 'Theme', values: ['Light', 'Dark'] },
    ],
    variants: LIST_TYPES.flatMap((type) =>
      (['Light', 'Dark'] as const).map((theme) => {
        const entries: NodeSpec[] = STEPS.map((s, i) => inst(LI, '_List Item', `Type=${type}, Theme=${theme}`, undefined, { name: `Item ${i + 1}`, texts: type === 'Number' ? { Number: `${i + 1}.`, Text: s } : { Text: s } }));
        if (type === 'Bullet') entries.splice(2, 0, inst(LI, '_List Item', `Type=Sub-item, Theme=${theme}`, undefined, { name: 'Sub-item', texts: { Text: 'Set a reminder on your phone.' } }));
        return { name: `Type=${type}, Theme=${theme}`, root: F({ dir: 'V', w: 588, gap: 12, fill: ref(theme === 'Dark' ? 'list/bg-dark' : 'list/bg-light'), children: [F({ name: 'Items', slot: 'Items', dir: 'V', fillW: true, gap: 12, children: entries })] }) };
      }),
    ),
    properties: [{ name: 'Items', type: 'SLOT', value: '', page: LI, preferred: ['_List Item'] }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop('Theme=Dark'),
  };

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
    wb('video-carousel', 'Video Carousel', VC, [slide, videoCarousel], ['video-carousel'], [
      ['Video Carousel', 'Section', 'Desktop 1440 px, 48 / 120 padding · Mobile 390 px, 32 / 24; 24 px gap', 'Mixed', 'Header, the video, the controls'],
      ['Video Carousel', 'Arrows', '48 px, 1 px border, 24 px from the video (Desktop)', m('Shape / radius/card'), 'Mobile: _Carousel Controls under the video'],
      ['_Video Slide', 'Video', 'Desktop: Medium player 588 × 331 · Mobile: Small 342 × 192; 16 px to the text', 'Instance', '_Video Player from the Video page'],
    ], [
      ['Motion', 'Slides never advance on their own; moving to another slide pauses the video playing.'],
      ['Keyboard', 'Arrows and dots are buttons; the region is labelled and announces “Video n of N”.'],
      ['Captions', 'Every video has captions and a transcript on its own page or under the player.'],
    ]),
    wb('playlist', 'Video Playlist', PL, [playlistItem, playlist], ['playlist'], [
      ['Video Playlist', '70:30', 'Player 800 × 450 (Wide) beside a 376 px list, 24 px apart', 'Mixed', 'Transcript under the player'],
      ['Video Playlist', 'Theatre', 'Large player 1200 × 675; “Up next” in two columns of 588 px', 'Literal', 'Desktop only'],
      ['_Playlist Item', 'Compact', '376 px; thumbnail 160 × 90, play 36 px', m('Shape / radius/card'), '8 px padding; Now playing 4 px bar on the left'],
      ['_Playlist Item', 'Large', '588 px; thumbnail 280 × 158, play 48 px', m('Shape / radius/card'), 'Hover / Focus 2 px ring'],
    ], [
      ['Now playing', 'The item playing is marked with a bar and the words “Now playing”, and is aria-current; the player’s title matches it.'],
      ['Autoplay', 'The next video never starts on its own unless the user turns autoplay on.'],
      slotNote('Videos takes _Playlist Item instances in viewing order.'),
    ]),
    wb('modal', 'Modal', MO, [close, modal, gate], ['modal', 'hcp-gate'], [
      ['Modal', 'Panel', 'Desktop 768 px, 40 px padding · Mobile 342 px, 24 px; 16 px gap', m('Shape / radius/card'), 'Centered on a scrim of modal/scrim at 60% opacity'],
      ['Modal', 'Buttons', 'Desktop: right-aligned, primary last · Mobile: stacked full width, primary first', 'Instance', 'Button Primary and Secondary'],
      ['_Modal Close', 'Target', '48 px; close icon 24 px', m('Shape / radius/card'), 'Top right, in line with the heading'],
      ['HCP Gate', 'Panel', 'As Modal, without the close button; answers left-aligned', 'Mixed', 'Shown once per session'],
    ], [
      ['Focus', 'Opening moves focus to the heading; Tab stays inside the modal; closing returns focus to what opened it. The page behind is inert.'],
      ['Exit', 'Every link to a site the brand does not run opens Exit first, naming the destination.'],
      ['HCP Gate', 'The gate’s copy and answers are set by the client’s compliance team and locked; “No” goes to the patient site, never back to the gate.'],
    ]),
    wb('tooltip', 'Tooltip', TT, [tooltip], ['tooltip'], [
      ['Tooltip', 'Bubble', 'Single line hugs its text; Multiple Line 260 px; 8 / 12 padding', m('Shape / radius/card'), 'Small text'],
      ['Tooltip', 'Arrow', '6 px, 12 px from the edge or centered', 'Icon', 'caret-up, caret-down'],
    ], [
      ['Trigger', 'Shows on hover and on keyboard focus of its trigger, hides on Escape, and stays while the pointer is over it (WCAG 1.4.13).'],
      ['Content', 'A few words only: no links, buttons or information the user needs to go on.'],
    ]),
    wb('pagination', 'Pagination', PG, [pageItem, pagination], ['pagination'], [
      ['_Pagination Item', 'Number', '48 × 48 px', m('Shape / radius/card'), 'Current filled; Focus 2 px ring'],
      ['_Pagination Item', 'Previous, Next', '48 px tall, 12 px padding, 8 px icon gap; icon only 48 × 48', 'Mixed', 'arrow-left, arrow-right'],
      ['Pagination', 'Row', 'Desktop: 32 px between the arrows and the pages, 8 px between pages · Mobile 342 px, arrows at the ends', 'Mixed', '“Page n of N” between'],
    ], [
      ['Landmark', 'A nav landmark labelled “Pagination”; the current page has aria-current="page".'],
      ['Disabled', 'Previous on the first page and Next on the last use the shared disabled colors and are not links; they are exempt from text contrast.'],
    ]),
    wb('search', 'Search', SE, [searchBar, hit, results], ['search'], [
      ['Search Bar', 'Field', 'Desktop 588 px, Mobile 342 px; 48 px tall, 12 / 16 padding', m('Shape / radius/field'), 'Focus: 2 px border/focus'],
      ['Search Results', 'Page', 'Desktop 1440 px, 48 / 120 padding; results 792 px · Mobile 390 px, 32 / 24', 'Mixed', 'Pagination instance at the end'],
      ['_Search Result', 'Item', '24 px padding top and bottom, 8 px gap, 1 px rule', 'Variables', 'Title in Heading 4, as a link'],
    ], [
      ['Label', 'The field’s accessible name is “Search the site”; the placeholder is an example, not the label.'],
      ['Results', 'The count is announced when results load; no results says so and suggests other words.'],
      slotNote('Results takes _Search Result instances, best match first.'),
    ]),
    wb('list', 'List', LI, [listItem, list], ['list'], [
      ['_List Item', 'Item', '588 px in the library; 24 px marker, 12 px to the text', 'Mixed', 'Sub-item indented 36 px'],
      ['_List Item', 'Markers', 'Bullet 8 px dot · Number strong text · Check icon · Sub-item 8 × 2 dash', 'Variables', 'list/marker, list/number, list/icon'],
      ['List', 'Items', '12 px between items', 'Variables', 'Items slot'],
    ], [
      ['Semantics', 'Lists are ul or ol in code; the markers are drawn, not typed, so screen readers announce the list and its count.'],
      slotNote('Items takes _List Item instances of one type, with Sub-items under an item.'),
    ]),
  ];
  return { variables, pages };
}

/** This file's Component variables: each name and the Color or System variable it aliases. The code export writes the same (componentColors.ts). */
export const PATTERN_COMPONENT_COLORS: readonly (readonly [string, readonly [string, string]])[] = TOKENS;
