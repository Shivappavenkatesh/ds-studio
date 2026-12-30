/**
 * Content components at the depth of the BDS reference library, after navigation (figmaNavigation.ts):
 *
 *   ISI                  ISI (the tray and the on-page block), Boxed Warning (+ private _ISI Header)
 *   Alerts               Alert
 *   References           References, Footnote (+ private _Reference Item, _Footnote Item)
 *   Data Callout         Data Callout (+ private _Data Callout Item)
 *   Highlight            Highlight
 *   Table                Table (+ private _Table Cell)
 *   Data Visualization   Data Visualization (+ private _Chart)
 *   Quote                Quote (+ private _Quote Card)
 *
 * The ISI, References, Footnote, Data Callout and Quote hold their content in slots, as BDS does: the approved ISI
 * text, the reference list or the statistics are dropped in as building blocks. Each page has its component tokens
 * (`isi/header-bg`, `alert/warning/bg`, `data-viz/series-1`…) aliasing the brand's semantic colors or the shared
 * status colors (System), and a workbook. Pure, no DOM.
 */

import type { ColorRef, FrameSpec, NodeSpec, RadiusRef, SetProperty, TreeSet, VarRef } from './figmaComponents.ts';
import { COMPONENT_COLLECTION, TYPOGRAPHY_COLLECTION, buttonVariantName, contrast, iconName, type Cell, type RecipeVariable } from './figmaRecipes.ts';
import { familyTypeVariables, familyWorkbook, type FamilyPage } from './figmaFamilies.ts';

type Coll = 'Color' | 'System';
type Target = [Coll, string];
const C = (n: string): Target => ['Color', n];
const Sys = (n: string): Target => ['System', n];

const kinds = (sets: string[], kind: string) => sets.map((n) => [n, kind] as const);
/** Which discovered component kind each set stands for (review status, Figma edits). Alerts, Highlight and Quote have none. */
export const CONTENT_SET_KIND: Record<string, string> = Object.fromEntries([
  ...kinds(['ISI', '_ISI Header'], 'isi'),
  ...kinds(['Boxed Warning'], 'safety'),
  ...kinds(['References', '_Reference Item', 'Footnote', '_Footnote Item'], 'references'),
  ...kinds(['Data Callout', '_Data Callout Item', 'Data Visualization', '_Chart'], 'clinical'),
  ...kinds(['Table', '_Table Cell'], 'table'),
]);
/** The discovered role a set is closest to, where its kind has several. */
export const CONTENT_SET_ROLE: Record<string, string> = { 'Data Callout': 'endpoint-stat', '_Data Callout Item': 'endpoint-stat', 'Data Visualization': 'chart', _Chart: 'chart', 'Boxed Warning': 'boxed-warning' };
/** The set each discovered component (kind|role, or kind) is drawn as. */
export const CONTENT_ROLE_SET: Record<string, string> = {
  isi: 'ISI',
  safety: 'Boxed Warning',
  references: 'References',
  clinical: 'Data Visualization',
  'clinical|endpoint-stat': 'Data Callout',
  'clinical|study-design': 'Data Callout',
  table: 'Table',
};
export const contentSetFor = (kind: string, role: string): string | undefined => CONTENT_ROLE_SET[`${kind}|${role}`] ?? CONTENT_ROLE_SET[kind];
export const CONTENT_TOKEN_KIND: Record<string, string> = { isi: 'isi', 'boxed-warning': 'safety', references: 'references', footnote: 'references', 'data-callout': 'clinical', 'data-viz': 'clinical', table: 'table' };

export interface ContentCtx {
  brandModes: string[];
  cardRadius: number;
  hex: (collection: Coll, name: string) => string;
  pages: { isi: string; alerts: string; references: string; dataCallout: string; highlight: string; table: string; dataViz: string; quote: string; icons: string; link: string; button: string };
  /** Button types that exist in the Button set (Highlight uses Primary and Secondary when there). */
  buttonTypes: string[];
}

// ---------------------------------------------------------------- component tokens, as BDS names them
const ALERTS: [type: string, id: string, icon: string, bg: Target, border: Target, iconT: Target, heading: Target][] = [
  ['Info', 'info', 'info', C('fill/accent'), C('border/action'), C('icon/action'), C('text/link-hover')],
  ['Warning', 'warning', 'alert', Sys('status/warning/bg'), Sys('status/warning/border'), Sys('status/warning/icon'), Sys('status/warning/text')],
  ['Error', 'error', 'error', Sys('status/danger/bg'), Sys('status/danger/border'), Sys('status/danger/icon'), Sys('status/danger/text')],
  ['Success', 'success', 'success', Sys('status/success/bg'), Sys('status/success/border'), Sys('status/success/icon'), Sys('status/success/text')],
];
const HL_THEMES = ['Dark', 'Light', 'White'] as const;
const hlSide = (t: string) => (t === 'Dark' ? 'on-dark' : t === 'Light' ? 'on-light' : 'on-white');
const TOKENS: [string, Target][] = [
  ['isi/header-bg', C('surface/brand-dark')],
  ['isi/header-text', C('text/inverse')],
  ['isi/header-icon', C('icon/default-on-dark')],
  ['isi/bg', C('surface/page')],
  ['isi/heading', C('text/primary')],
  ['isi/text', C('text/primary')],
  ['isi/link', C('text/link')],
  ['isi/scrollbar', C('border/control')],
  ['boxed-warning/bg', C('surface/page')],
  ['boxed-warning/border', C('border/safety')],
  ['boxed-warning/heading', C('text/primary')],
  ['boxed-warning/text', C('text/primary')],
  ...ALERTS.flatMap(([, id, , bg, border, icon, heading]): [string, Target][] => [
    [`alert/${id}/bg`, bg],
    [`alert/${id}/border`, border],
    [`alert/${id}/icon`, icon],
    [`alert/${id}/heading`, heading],
  ]),
  ['alert/text', C('text/primary')],
  ['alert/close', C('icon/default')],
  ['references/bg', C('surface/page')],
  ['references/heading', C('text/primary')],
  ['references/text', C('text/muted')],
  ['footnote/text', C('text/muted')],
  ['footnote/divider', C('border/default')],
  ['data-callout/bg-light', C('fill/accent')],
  ['data-callout/bg-white', C('surface/page')],
  ['data-callout/heading', C('text/primary')],
  ['data-callout/stat', C('text/link-hover')],
  ['data-callout/text', C('text/primary')],
  ['data-callout/footnote', C('text/muted')],
  ['data-callout/icon-bg', C('surface/brand-dark')],
  ['data-callout/icon-text', C('text/inverse')],
  ['data-callout/media', C('border/default')],
  ['data-callout/media-icon', C('icon/default')],
  ...HL_THEMES.flatMap((t): [string, Target][] => {
    const s = hlSide(t);
    const dark = t === 'Dark';
    return [
      [`highlight/${s}/bg`, C(dark ? 'surface/brand-dark' : t === 'Light' ? 'fill/accent' : 'surface/page')],
      [`highlight/${s}/heading`, C(dark ? 'text/inverse' : 'text/primary')],
      [`highlight/${s}/text`, C(dark ? 'text/inverse' : 'text/primary')],
    ];
  }),
  ['highlight/media', C('border/default')],
  ['highlight/media-icon', C('icon/default')],
  ['table/caption', C('text/muted')],
  ['table/heading-bg', C('fill/accent')],
  ['table/heading-text', C('text/primary')],
  ['table/body-bg', C('surface/page')],
  ['table/body-bg-alt', C('surface/subtle')],
  ['table/text', C('text/primary')],
  ['table/border', C('border/default')],
  ['table/footnote', C('text/muted')],
  ['data-viz/bg-light', C('fill/accent')],
  ['data-viz/bg-white', C('surface/page')],
  ['data-viz/heading', C('text/primary')],
  ['data-viz/text', C('text/primary')],
  ['data-viz/stat', C('text/link-hover')],
  ['data-viz/series-1', C('action/primary')],
  ['data-viz/series-2', C('surface/control')],
  ['data-viz/axis', C('border/control')],
  ['data-viz/label', C('text/primary')],
  ['data-viz/footnote', C('text/muted')],
  ['quote/bg-default', C('fill/accent')],
  ['quote/bg-light', C('surface/subtle')],
  ['quote/bg-white', C('surface/page')],
  ['quote/card-bg-white', C('surface/page')],
  ['quote/card-bg-light', C('surface/subtle')],
  ['quote/mark', C('text/link')],
  ['quote/text', C('text/primary')],
  ['quote/name', C('text/primary')],
  ['quote/caption', C('text/muted')],
  ['quote/divider', C('border/default')],
  ['quote/avatar', C('border/default')],
];
const TARGET = new Map(TOKENS);
const scopesOf = (name: string) => {
  const leaf = name.split('/').slice(1).join('/');
  if (/(^|-|\/)bg(-|$)/.test(leaf)) return ['FRAME_FILL', 'SHAPE_FILL'];
  if (/text|heading|caption|link|stat|mark|name|footnote|label/.test(leaf)) return ['TEXT_FILL'];
  if (/border|divider|axis/.test(leaf)) return ['STROKE_COLOR'];
  if (/icon|close/.test(leaf)) return ['STROKE_COLOR', 'SHAPE_FILL'];
  return ['FRAME_FILL', 'SHAPE_FILL'];
};

export function contentFamilies(ctx: ContentCtx): { variables: RecipeVariable[]; pages: FamilyPage[] } {
  const hexOf = (token: string) => {
    const t = TARGET.get(token);
    return t ? ctx.hex(t[0], t[1]) : '#FF00FF';
  };
  const ref = (token: string): ColorRef => ({ collection: COMPONENT_COLLECTION, name: token, hex: hexOf(token) });
  const variables: RecipeVariable[] = TOKENS.map(([name, [coll, target]]): RecipeVariable => ({ collection: COMPONENT_COLLECTION, name, type: 'COLOR', valuesByMode: { Value: { alias: { collection: coll, name: target } } }, scopes: scopesOf(name) }));

  // ---- building helpers (as in figmaNavigation.ts)
  const tv = (name: string): VarRef => ({ collection: TYPOGRAPHY_COLLECTION, name });
  const bind = (size: 'default' | 'small', strong = false) => ({ fontSize: tv(`body/${size}/size`), lineHeight: tv(`body/${size}/line-height`), fontFamily: tv('font/body'), fontWeight: tv(strong ? 'font-weight/cta' : 'font-weight/regular') });
  type TextSpec = Extract<NodeSpec, { t: 'text' }>;
  const text = (t: string, token: string, size: 'default' | 'small', o: Partial<TextSpec> & { strong?: boolean } = {}): NodeSpec => {
    const { strong, ...rest } = o;
    return { t: 'text', text: t, style: size === 'small' ? 'Desktop/Small' : 'Desktop/Body', fill: ref(token), bind: bind(size, strong), ...rest };
  };
  const styled = (t: string, style: string, token: string, o: Partial<TextSpec> = {}): NodeSpec => ({ t: 'text', text: t, style: `Desktop/${style}`, fill: ref(token), ...o });
  const F = (o: Omit<FrameSpec, 't'>): FrameSpec => ({ t: 'frame', ...o });
  const card: RadiusRef = { collection: 'Shape', name: 'radius/card', value: ctx.cardRadius };
  const safety: RadiusRef = { collection: 'Shape', name: 'radius/safety', value: 0 };
  const lit = (value: number): RadiusRef => ({ collection: '', name: '', value });
  const icon = (id: string, token: string, size = 24, visibleProp?: string): NodeSpec => ({ t: 'instance', name: visibleProp ?? 'Icon', page: ctx.pages.icons, component: iconName(id), ...(size !== 24 ? { size } : {}), vectorStroke: ref(token), ...(visibleProp ? { visibleProp } : {}) });
  const stroke = (token: string, weight = 1, side?: 'bottom' | 'top' | 'left') => ({ ...ref(token), weight, ...(side ? { side } : {}) });
  const divider = (token: string): NodeSpec => ({ t: 'rect', name: 'Divider', w: 10, h: 1, fill: ref(token), fillW: true });
  const inst = (page: string, set: string, variant: string, label?: string, o: Partial<Extract<NodeSpec, { t: 'instance' }>> = {}): NodeSpec => ({ t: 'instance', name: set.replace(/^_/, ''), page, set, variant, ...(label ? { text: label } : {}), ...o });
  const link = (theme: 'Light' | 'Dark', label: string, o: Partial<Extract<NodeSpec, { t: 'instance' }>> = {}): NodeSpec => inst(ctx.pages.link, 'Link', `Theme=${theme}, Size=Regular, State=Default, Icon position=Trailing`, label, { name: 'Link', ...o });
  const media = (token: string, iconToken: string, size: { w?: number; h: number }): NodeSpec => F({ name: 'Image', dir: 'H', ...(size.w ? { w: size.w } : { fillW: true }), h: size.h, main: 'CENTER', cross: 'CENTER', fill: ref(token), radius: card, children: [icon('image', iconToken, 32)] });
  const DEVICES = ['Desktop', 'Mobile'] as const;
  const frameOf = (device: string, pad: 'section' | 'band' = 'section') => {
    const desk = device === 'Desktop';
    return { w: desk ? 1440 : 390, pad: (desk ? (pad === 'section' ? [48, 120, 48, 120] : [24, 120, 24, 120]) : pad === 'section' ? [32, 24, 32, 24] : [24, 24, 24, 24]) as [number, number, number, number] };
  };

  // ---- state matrix with contrast, as in figmaNavigation.ts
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

  // ================================================================ ISI
  const I = ctx.pages.isi;
  const ISI_TITLE = 'Indication and Important Safety Information';
  const isiHeader: TreeSet = {
    page: I,
    name: '_ISI Header',
    description: 'Private building block of the ISI tray: the dark bar with the title and the controls. Desktop has Expand and Collapse (Both, while peeking); Mobile has one chevron.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Action', values: ['Both', 'Expand', 'Collapse'] },
    ],
    variants: [
      ...(['Both', 'Expand', 'Collapse'] as const).map((action) => {
        const acts = action === 'Both' ? ['Collapse', 'Expand'] : [action];
        return {
          name: `Device=Desktop, Action=${action}`,
          root: F({ dir: 'H', w: 1440, pad: [16, 120, 16, 120], main: 'SPACE_BETWEEN', cross: 'CENTER', fill: ref('isi/header-bg'), children: [text(ISI_TITLE, 'isi/header-text', 'default', { name: 'Title', strong: true, prop: 'Title' }), F({ name: 'Actions', dir: 'H', gap: 24, cross: 'CENTER', children: acts.map((a) => F({ name: a, dir: 'H', gap: 8, cross: 'CENTER', children: [text(a, 'isi/header-text', 'small', { name: 'Label' }), icon(a === 'Expand' ? 'chevron-up' : 'chevron-down', 'isi/header-icon', 16)] })) })] }),
        };
      }),
      ...(['Expand', 'Collapse'] as const).map((action) => ({ name: `Device=Mobile, Action=${action}`, root: F({ dir: 'H', w: 390, pad: [12, 24, 12, 24], gap: 16, cross: 'CENTER', fill: ref('isi/header-bg'), children: [text(ISI_TITLE, 'isi/header-text', 'small', { name: 'Title', strong: true, prop: 'Title', fillW: true }), icon(action === 'Expand' ? 'chevron-up' : 'chevron-down', 'isi/header-icon')] }) })),
    ],
    properties: [{ name: 'Title', type: 'TEXT', value: ISI_TITLE }],
    grid: { cols: ['Action'] },
    captions: true,
  };
  matrixRow('isi', ['_ISI Header', 'Title'], { bg: 'isi/header-bg', text: 'isi/header-text', icon: 'isi/header-icon' });

  const boxed: TreeSet = {
    page: I,
    name: 'Boxed Warning',
    description: 'The boxed warning from the label, and the shorter safety callout. Placed word for word; the border, weight and square corners are locked in every brand. Goes inside the ISI, or on its own on safety pages.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Type', values: ['Boxed warning', 'Callout'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['Boxed warning', 'Callout'] as const).map((type) => {
        const box = type === 'Boxed warning';
        return {
          name: `Device=${device}, Type=${type}`,
          root: F({
            dir: 'V',
            w: device === 'Desktop' ? 952 : 342,
            pad: 16,
            gap: 12,
            fill: ref('boxed-warning/bg'),
            stroke: stroke('boxed-warning/border', box ? 2 : 1),
            radius: safety,
            children: box
              ? [styled('WARNING: SERIOUS INFECTIONS AND MALIGNANCY', 'Heading 4', 'boxed-warning/heading', { name: 'Heading', fillW: true }), text('Sample text: the boxed warning from the approved label is placed here word for word.', 'boxed-warning/text', 'small', { name: 'Text', strong: true, fillW: true }), text('Patients treated are at increased risk for serious infections that may lead to hospitalization or death.', 'boxed-warning/text', 'small', { name: 'Text', strong: true, fillW: true })]
              : [text('Important', 'boxed-warning/heading', 'small', { name: 'Heading', strong: true }), text('Tell your doctor about any infection before you start treatment.', 'boxed-warning/text', 'small', { name: 'Text', fillW: true })],
          }),
        };
      }),
    ),
    grid: { cols: ['Type'] },
    captions: true,
  };
  matrixRow('isi', ['Boxed Warning', 'Boxed warning'], { bg: 'boxed-warning/bg', border: 'boxed-warning/border', text: 'boxed-warning/text' });

  const ISI_VARIANTS = ['On-page', 'Default', 'Expanded', 'Collapsed'] as const;
  const isiHeading = (t: string): NodeSpec => styled(t, 'Heading 4', 'isi/heading', { name: 'Heading', fillW: true });
  const isiText = (t: string, o: Partial<TextSpec> & { strong?: boolean } = {}): NodeSpec => text(t, 'isi/text', 'small', { name: 'Text', fillW: true, ...o });
  const isiContent = (device: string): NodeSpec[] => [
    F({ name: 'Indication', slot: 'Indication', dir: 'V', fillW: true, gap: 12, children: [isiHeading('INDICATION'), isiText('Sample text: the approved indication is placed here word for word. DS Studio never edits it.')] }),
    F({
      name: 'Safety information',
      slot: 'Safety information',
      dir: 'V',
      fillW: true,
      gap: 12,
      children: [
        isiHeading('IMPORTANT SAFETY INFORMATION'),
        isiText('Sample text: the approved Important Safety Information is placed here word for word, in the order of the label.'),
        inst(I, 'Boxed Warning', `Device=${device}, Type=Boxed warning`, undefined, { fillW: true }),
        isiText('Do not take it if you are allergic to any of its ingredients.'),
        isiText('•  Serious infections. Tell your doctor if you have a fever, sweats or chills.'),
        isiText('•  Allergic reactions. Get emergency help right away if you have trouble breathing.'),
        text('Please see full Prescribing Information, including Boxed Warning, and Medication Guide.', 'isi/link', 'small', { name: 'Prescribing Information', strong: true, underline: true, fillW: true }),
      ],
    }),
  ];
  const isi: TreeSet = {
    page: I,
    name: 'ISI',
    description: 'Important Safety Information. On-page sits at the end of the page; the tray stays docked at the bottom of the screen: Default peeks, Expanded scrolls inside the tray, Collapsed is the bar only. The Indication and Safety information slots take the approved text word for word: text, lists and the Boxed Warning.',
    props: [
      { name: 'Variant', values: [...ISI_VARIANTS] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: ISI_VARIANTS.flatMap((variant) =>
      DEVICES.map((device) => {
        const desk = device === 'Desktop';
        const { w, pad } = frameOf(device);
        const column = F({ name: 'Content', dir: 'V', ...(desk ? { w: 952 } : { fillW: true }), gap: 24, children: isiContent(device) });
        const header = (action: string) => inst(I, '_ISI Header', `Device=${device}, Action=${action}`, undefined, { fillW: true });
        let root: FrameSpec;
        if (variant === 'On-page') root = F({ dir: 'V', w, pad, fill: ref('isi/bg'), children: [column] });
        else if (variant === 'Collapsed') root = F({ dir: 'V', w, children: [header('Expand')] });
        else {
          const open = variant === 'Expanded';
          const tray = F({ name: 'Tray', dir: 'H', fillW: true, h: open ? (desk ? 520 : 600) : desk ? 184 : 260, pad: desk ? [24, 120, 0, 120] : [16, 16, 0, 24], gap: 16, main: 'SPACE_BETWEEN', cross: 'MIN', fill: ref('isi/bg'), children: [column, ...(open ? [{ t: 'rect', name: 'Scrollbar', w: 8, h: 160, fill: ref('isi/scrollbar'), radius: lit(4) } as NodeSpec] : [])] });
          root = F({ dir: 'V', w, children: [header(open ? 'Collapse' : desk ? 'Both' : 'Expand'), tray] });
        }
        return { name: `Variant=${variant}, Device=${device}`, root };
      }),
    ),
    properties: [
      { name: 'Indication', type: 'SLOT', value: '', page: I, preferred: ['Boxed Warning'] },
      { name: 'Safety information', type: 'SLOT', value: '', page: I, preferred: ['Boxed Warning'] },
    ],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('isi', ['ISI', 'Heading'], { bg: 'isi/bg', text: 'isi/heading' });
  matrixRow('isi', ['ISI', 'Text'], { bg: 'isi/bg', text: 'isi/text' });
  matrixRow('isi', ['ISI', 'Prescribing Information link'], { bg: 'isi/bg', text: 'isi/link' });
  matrixRow('isi', ['ISI', 'Expanded · scrollbar'], { bg: 'isi/bg', icon: 'isi/scrollbar' });

  // ================================================================ Alerts
  const A = ctx.pages.alerts;
  const alert: TreeSet = {
    page: A,
    name: 'Alert',
    description: 'A message across the top of the page or a section: Info, Warning, Error and Success. Color is never the only signal: each type has its own icon and a heading that says what happened. Turn off Dismiss for messages that must stay.',
    props: [
      { name: 'Type', values: ALERTS.map((a) => a[0]) },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: ALERTS.flatMap(([type, id, ic]) =>
      DEVICES.map((device) => {
        const desk = device === 'Desktop';
        return {
          name: `Type=${type}, Device=${device}`,
          root: F({ dir: 'H', w: desk ? 1440 : 390, pad: desk ? [16, 120, 16, 120] : [16, 24, 16, 24], gap: 12, fill: ref(`alert/${id}/bg`), stroke: stroke(`alert/${id}/border`, 1, 'bottom'), children: [icon(ic, `alert/${id}/icon`), F({ name: 'Content', dir: 'V', fillW: true, gap: 4, children: [text('Alert message', `alert/${id}/heading`, 'small', { name: 'Heading', strong: true, prop: 'Heading', fillW: true }), text('Short explanation of what happened and what to do next.', 'alert/text', 'small', { name: 'Message', prop: 'Message', fillW: true })] }), icon('close', 'alert/close', 24, 'Dismiss')] }),
        };
      }),
    ),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Alert message' }, { name: 'Message', type: 'TEXT', value: 'Short explanation of what happened and what to do next.' }, { name: 'Dismiss', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  for (const [type, id] of ALERTS) {
    matrixRow('alerts', ['Alert', `${type} · heading`], { bg: `alert/${id}/bg`, border: `alert/${id}/border`, text: `alert/${id}/heading`, icon: `alert/${id}/icon` });
    matrixRow('alerts', ['Alert', `${type} · message`], { bg: `alert/${id}/bg`, text: 'alert/text', icon: 'alert/close' });
  }

  // ================================================================ References and footnotes
  const RF = ctx.pages.references;
  const REFS = ['1. Author A, Author B, et al. Phase 3 results of the treatment. J Clin Med. 2025;14:120–131.', '2. Author C, et al. Long-term safety through 5 years. Lancet. 2024;402:88–97.', '3. Prescribing Information. Brand Inc; 2025.', '4. Data on file. Brand Inc; 2025.'];
  const refItem: TreeSet = {
    page: RF,
    name: '_Reference Item',
    description: 'Private building block of References: one numbered citation, in the order it is cited on the page.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => ({ name: `Device=${device}`, root: F({ dir: 'H', w: device === 'Desktop' ? 952 : 342, children: [text(REFS[0] as string, 'references/text', 'small', { name: 'Citation', prop: 'Citation', fillW: true })] }) })),
    properties: [{ name: 'Citation', type: 'TEXT', value: REFS[0] as string }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  const references: TreeSet = {
    page: RF,
    name: 'References',
    description: 'The sources cited on the page, numbered in the order they are cited. Its References slot takes _Reference Item instances; the numbering style and legal size are locked.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => {
      const desk = device === 'Desktop';
      const { w, pad } = frameOf(device, 'band');
      return { name: `Device=${device}`, root: F({ dir: 'V', w, pad, gap: 16, fill: ref('references/bg'), children: [styled('References', 'Heading 4', 'references/heading', { name: 'Heading', visibleProp: 'Heading' }), F({ name: 'References', slot: 'References', dir: 'V', ...(desk ? { w: 952 } : { fillW: true }), gap: 8, children: REFS.map((r) => inst(RF, '_Reference Item', `Device=${device}`, r, { fillW: true })) })] }) };
    }),
    properties: [{ name: 'Heading', type: 'BOOLEAN', value: true }, { name: 'References', type: 'SLOT', value: '', page: RF, preferred: ['_Reference Item'] }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('references', ['References', 'Heading'], { bg: 'references/bg', text: 'references/heading' });
  matrixRow('references', ['_Reference Item', 'Citation'], { bg: 'references/bg', text: 'references/text' });
  const NOTES = ['* Statistically significant vs placebo (p<0.001).', '† Patients who completed 24 weeks of treatment.', '‡ Sample text: footnotes are placed word for word.'];
  const noteItem: TreeSet = {
    page: RF,
    name: '_Footnote Item',
    description: 'Private building block of Footnote: one note, led by its symbol (*, †, ‡) as it is marked in the content above.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => ({ name: `Device=${device}`, root: F({ dir: 'H', w: device === 'Desktop' ? 952 : 342, children: [text(NOTES[0] as string, 'footnote/text', 'small', { name: 'Note', prop: 'Note', fillW: true })] }) })),
    properties: [{ name: 'Note', type: 'TEXT', value: NOTES[0] as string }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  const footnote: TreeSet = {
    page: RF,
    name: 'Footnote',
    description: 'Notes for the content above: Full width closes a section; Inside component sits under a table, chart or callout. Its Footnotes slot takes _Footnote Item instances.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Variant', values: ['Full width', 'Inside component'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['Full width', 'Inside component'] as const).map((variant) => {
        const desk = device === 'Desktop';
        const full = variant === 'Full width';
        const { w, pad } = frameOf(device, 'band');
        const slot = F({ name: 'Footnotes', slot: 'Footnotes', dir: 'V', ...(desk && full ? { w: 952 } : { fillW: true }), gap: 8, children: NOTES.map((n) => inst(RF, '_Footnote Item', `Device=${device}`, n, { fillW: true })) });
        return { name: `Device=${device}, Variant=${variant}`, root: full ? F({ dir: 'V', w, pad, stroke: stroke('footnote/divider', 1, 'top'), children: [slot] }) : F({ dir: 'V', w: desk ? 952 : 342, pad: [16, 0, 0, 0], stroke: stroke('footnote/divider', 1, 'top'), children: [slot] }) };
      }),
    ),
    properties: [{ name: 'Footnotes', type: 'SLOT', value: '', page: RF, preferred: ['_Footnote Item'] }],
    grid: { cols: ['Variant'] },
    captions: true,
  };
  matrixRow('references', ['Footnote', 'Note'], { bg: 'references/bg', border: 'footnote/divider', text: 'footnote/text' });

  // ================================================================ Data Callout
  const DC = ctx.pages.dataCallout;
  const DC_VARIANTS = ['Number', 'Icon', 'Image'] as const;
  const STATS = ['62%', '3 in 4', '24 wks'];
  const dcItem: TreeSet = {
    page: DC,
    name: '_Data Callout Item',
    description: 'Private building block of Data Callout: one result. Number leads with the statistic, Icon with a numbered step, Image with a picture. Every statistic needs its footnote or reference.',
    props: [
      { name: 'Variant', values: [...DC_VARIANTS] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: DC_VARIANTS.flatMap((variant) =>
      DEVICES.map((device) => {
        const desk = device === 'Desktop';
        const lead: NodeSpec =
          variant === 'Number'
            ? F({ name: 'Statistic', dir: 'H', gap: 8, cross: 'MAX', children: [styled('62%', 'Display', 'data-callout/stat', { name: 'Stat', prop: 'Stat' }), text('of patients', 'data-callout/text', 'small', { name: 'Unit', strong: true, prop: 'Unit' })] })
            : variant === 'Icon'
              ? F({ name: 'Step', dir: 'H', w: 48, h: 48, main: 'CENTER', cross: 'CENTER', radius: lit(24), fill: ref('data-callout/icon-bg'), children: [text('1', 'data-callout/icon-text', 'default', { name: 'Number', strong: true, prop: 'Step' })] })
              : media('data-callout/media', 'data-callout/media-icon', { h: desk ? 160 : 192 });
        return { name: `Variant=${variant}, Device=${device}`, root: F({ dir: 'V', w: desk ? 282 : 342, gap: 12, children: [lead, styled('Primary endpoint met', 'Heading 4', 'data-callout/heading', { name: 'Heading', prop: 'Heading', fillW: true }), text('Reached clear or almost clear skin at week 24, vs 28% with placebo.', 'data-callout/text', 'small', { name: 'Description', fillW: true, visibleProp: 'Description' }), link('Light', 'See the data', { visibleProp: 'Link' })] }) };
      }),
    ),
    properties: [
      { name: 'Stat', type: 'TEXT', value: '62%' },
      { name: 'Unit', type: 'TEXT', value: 'of patients' },
      { name: 'Step', type: 'TEXT', value: '1' },
      { name: 'Heading', type: 'TEXT', value: 'Primary endpoint met' },
      { name: 'Description', type: 'BOOLEAN', value: true },
      { name: 'Link', type: 'BOOLEAN', value: false },
    ],
    grid: { cols: ['Device'] },
    captions: true,
  };
  const dataCallout: TreeSet = {
    page: DC,
    name: 'Data Callout',
    description: 'Key results at a glance: a heading, then the Items slot of _Data Callout Item instances (one to four, side by side on Desktop, stacked on Mobile) and the footnote. Use the same variant for every item in a row.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Theme', values: ['Light', 'White'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['Light', 'White'] as const).map((theme) => {
        const desk = device === 'Desktop';
        const { w, pad } = frameOf(device);
        const bg = theme === 'Light' ? 'data-callout/bg-light' : 'data-callout/bg-white';
        if (desk) {
          matrixRow('callout', ['Data Callout', `${theme} · stat`], { bg, text: 'data-callout/stat' });
          matrixRow('callout', ['Data Callout', `${theme} · text`], { bg, text: 'data-callout/text' });
          matrixRow('callout', ['Data Callout', `${theme} · footnote`], { bg, text: 'data-callout/footnote' });
        }
        return { name: `Device=${device}, Theme=${theme}`, root: F({ dir: 'V', w, pad, gap: 24, fill: ref(bg), children: [styled('Results at week 24', 'Heading 3', 'data-callout/heading', { name: 'Heading', prop: 'Heading' }), F({ name: 'Items', slot: 'Items', dir: desk ? 'H' : 'V', fillW: true, gap: desk ? 24 : 32, children: STATS.map((s) => inst(DC, '_Data Callout Item', `Variant=Number, Device=${device}`, s)) }), text('Sample data. n=412; p<0.001 vs placebo.', 'data-callout/footnote', 'small', { name: 'Footnote', fillW: true, visibleProp: 'Footnote' })] }) };
      }),
    ),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Results at week 24' }, { name: 'Footnote', type: 'BOOLEAN', value: true }, { name: 'Items', type: 'SLOT', value: '', page: DC, preferred: ['_Data Callout Item'] }],
    grid: { cols: ['Theme'] },
    captions: true,
  };
  matrixRow('callout', ['_Data Callout Item', 'Icon · step'], { bg: 'data-callout/icon-bg', text: 'data-callout/icon-text' });

  // ================================================================ Highlight
  const HL = ctx.pages.highlight;
  const ctas = ['Primary', 'Secondary'].filter((t) => ctx.buttonTypes.includes(t));
  const buttons = (theme: 'Light' | 'Dark'): NodeSpec[] => (ctas.length ? [F({ name: 'Buttons', dir: 'H', gap: 16, visibleProp: 'Buttons', children: ctas.map((t, i) => inst(ctx.pages.button, 'Button', buttonVariantName(t, 'Default', 'None', theme), i ? 'Learn more' : 'Get started')) })] : []);
  const highlight: TreeSet = {
    page: HL,
    name: 'Highlight',
    description: 'A short message that stands out between sections: a heading, one or two sentences and up to two buttons. Text centers the message; Image puts a picture beside it. Dark is for the one message that matters most on the page.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Variant', values: ['Text', 'Image'] },
      { name: 'Theme', values: [...HL_THEMES] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['Text', 'Image'] as const).flatMap((variant) =>
        HL_THEMES.map((theme) => {
          const desk = device === 'Desktop';
          const s = hlSide(theme);
          const { w, pad } = frameOf(device);
          const centered = variant === 'Text';
          const heading = styled('Support at every step', 'Heading 2', `highlight/${s}/heading`, { name: 'Heading', prop: 'Heading', ...(centered ? { align: 'CENTER' as const } : { fillW: true }) });
          const body = text('Nurse support, savings and refill reminders, from your first dose on.', `highlight/${s}/text`, 'default', { name: 'Body', ...(centered ? (desk ? { w: 800, align: 'CENTER' as const } : { fillW: true, align: 'CENTER' as const }) : { fillW: true }) });
          const btn = buttons(theme === 'Dark' ? 'Dark' : 'Light');
          if (desk && variant === 'Text') matrixRow('highlight', ['Highlight', theme], { bg: `highlight/${s}/bg`, text: `highlight/${s}/text` });
          const root = centered
            ? F({ dir: 'V', w, pad, gap: 24, cross: 'CENTER', fill: ref(`highlight/${s}/bg`), children: [heading, body, ...btn] })
            : F({ dir: desk ? 'H' : 'V', w, pad, gap: desk ? 48 : 24, cross: desk ? 'CENTER' : 'MIN', fill: ref(`highlight/${s}/bg`), children: [media('highlight/media', 'highlight/media-icon', desk ? { w: 576, h: 324 } : { h: 192 }), F({ name: 'Content', dir: 'V', fillW: true, gap: 24, children: [heading, body, ...btn] })] });
          return { name: `Device=${device}, Variant=${variant}, Theme=${theme}`, root };
        }),
      ),
    ),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Support at every step' }, ...(ctas.length ? [{ name: 'Buttons', type: 'BOOLEAN' as const, value: true }] : [])],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: { match: 'Theme=Dark', fill: { collection: 'Color', name: 'surface/brand-dark', hex: ctx.hex('Color', 'surface/brand-dark') } },
  };

  // ================================================================ Table
  const T = ctx.pages.table;
  const CELL = ['Heading', 'Body', 'Body alt'] as const;
  const tableCell: TreeSet = {
    page: T,
    name: '_Table Cell',
    description: 'Private building block of Table: a heading cell or a body cell (Body alt for striped rows). Cells fill their row equally; the rule under each cell draws the row lines.',
    props: [
      { name: 'Variant', values: [...CELL] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: CELL.flatMap((variant) =>
      DEVICES.map((device) => {
        const head = variant === 'Heading';
        const bg = head ? 'table/heading-bg' : variant === 'Body alt' ? 'table/body-bg-alt' : 'table/body-bg';
        const tok = head ? 'table/heading-text' : 'table/text';
        if (device === 'Desktop') matrixRow('table', ['_Table Cell', variant], { bg, border: 'table/border', text: tok });
        return { name: `Variant=${variant}, Device=${device}`, root: F({ dir: 'H', w: device === 'Desktop' ? 238 : 171, pad: device === 'Desktop' ? [16, 24, 16, 24] : [12, 16, 12, 16], fill: ref(bg), stroke: stroke('table/border', 1, 'bottom'), children: [text('Cell', tok, 'small', { name: 'Text', prop: 'Text', strong: head, fillW: true })] }) };
      }),
    ),
    properties: [{ name: 'Text', type: 'TEXT', value: 'Cell' }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  const COLS = ['Outcome at week 24', 'Treatment (n=412)', 'Placebo (n=206)', 'Difference'];
  const ROWS = [
    ['Response rate', '62%', '28%', '34%*'],
    ['Remission', '41%', '12%', '29%*'],
    ['Serious infections', '2.1%', '1.8%', '0.3%'],
  ];
  const table: TreeSet = {
    page: T,
    name: 'Table',
    description: 'Data in rows and columns: a caption, the header row and body rows of _Table Cell instances, and the footnote. Striped helps long tables. Mobile keeps the first two columns; wider tables scroll sideways. Data is never restyled to change emphasis.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Style', values: ['Default', 'Striped'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['Default', 'Striped'] as const).map((style) => {
        const desk = device === 'Desktop';
        const n = desk ? 4 : 2;
        const row = (cells: string[], v: string) => F({ name: 'Row', dir: 'H', fillW: true, children: cells.slice(0, n).map((c) => inst(T, '_Table Cell', `Variant=${v}, Device=${device}`, c, { fillW: true, fillH: true })) });
        return {
          name: `Device=${device}, Style=${style}`,
          root: F({ dir: 'V', w: desk ? 952 : 342, gap: 16, children: [styled('Efficacy at week 24', 'Heading 4', 'table/caption', { name: 'Caption', prop: 'Caption' }), F({ name: 'Table', dir: 'V', fillW: true, stroke: stroke('table/border', 1), children: [row(COLS, 'Heading'), ...ROWS.map((r, i) => row(r, style === 'Striped' && i % 2 ? 'Body alt' : 'Body'))] }), text('* p<0.001 vs placebo. Sample data.', 'table/footnote', 'small', { name: 'Footnote', fillW: true, visibleProp: 'Footnote' })] }),
        };
      }),
    ),
    properties: [{ name: 'Caption', type: 'TEXT', value: 'Efficacy at week 24' }, { name: 'Footnote', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Style'] },
    captions: true,
  };
  matrixRow('table', ['Table', 'Caption'], { bg: 'table/body-bg', text: 'table/caption' });
  matrixRow('table', ['Table', 'Footnote'], { bg: 'table/body-bg', text: 'table/footnote' });

  // ================================================================ Data Visualization
  const DV = ctx.pages.dataViz;
  const GROUPS: [string, number, number][] = [
    ['Week 4', 38, 20],
    ['Week 12', 54, 24],
    ['Week 24', 62, 28],
  ];
  const chart: TreeSet = {
    page: DV,
    name: '_Chart',
    description: 'Private building block of Data Visualization: a bar chart placeholder with its legend, axis and category labels. Replace the bars with the approved chart; keep the axis, the values on the bars and the legend.',
    props: [{ name: 'Device', values: [...DEVICES] }],
    variants: DEVICES.map((device) => {
      const desk = device === 'Desktop';
      const bw = desk ? 48 : 32;
      const k = desk ? 3 : 2.5;
      const bar = (v: number, token: string): NodeSpec => F({ name: `${v}%`, dir: 'V', gap: 4, cross: 'CENTER', children: [text(`${v}%`, 'data-viz/label', 'small', { name: 'Value', strong: true }), { t: 'rect', name: 'Bar', w: bw, h: Math.round(v * k), fill: ref(token) }] });
      return {
        name: `Device=${device}`,
        root: F({
          dir: 'V',
          w: desk ? 576 : 342,
          gap: 12,
          children: [
            F({ name: 'Legend', dir: 'H', gap: 16, visibleProp: 'Legend', children: ([['Treatment', 'data-viz/series-1'], ['Placebo', 'data-viz/series-2']] as const).map(([l, t]) => F({ name: l, dir: 'H', gap: 8, cross: 'CENTER', children: [{ t: 'rect', name: 'Swatch', w: 12, h: 12, fill: ref(t), radius: lit(2) }, text(l, 'data-viz/label', 'small', { name: 'Label' })] })) }),
            F({ name: 'Plot', dir: 'H', fillW: true, h: desk ? 240 : 200, pad: [0, 24, 0, 24], main: 'SPACE_BETWEEN', cross: 'MAX', stroke: stroke('data-viz/axis', 1, 'bottom'), children: GROUPS.map(([g, a, b]) => F({ name: g, dir: 'H', gap: 8, cross: 'MAX', children: [bar(a, 'data-viz/series-1'), bar(b, 'data-viz/series-2')] })) }),
            F({ name: 'Categories', dir: 'H', fillW: true, pad: [0, 24, 0, 24], main: 'SPACE_BETWEEN', children: GROUPS.map(([g]) => text(g, 'data-viz/label', 'small', { name: 'Category', w: bw * 2 + 8, align: 'CENTER' })) }),
          ],
        }),
      };
    }),
    properties: [{ name: 'Legend', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  const DV_VARIANTS = ['Centered focus', '50/50', '50/50 With Context'] as const;
  const dataViz: TreeSet = {
    page: DV,
    name: 'Data Visualization',
    description: 'A chart with its story. Centered focus puts the chart under the heading; 50/50 sets it beside the text; With Context adds the key finding and a link to the full results. The footnote (population, p-values) is required with clinical data.',
    props: [
      { name: 'Variant', values: [...DV_VARIANTS] },
      { name: 'Theme', values: ['Light', 'White'] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: DV_VARIANTS.flatMap((variant) =>
      (['Light', 'White'] as const).flatMap((theme) =>
        DEVICES.map((device) => {
          const desk = device === 'Desktop';
          const { w, pad } = frameOf(device);
          const bg = theme === 'Light' ? 'data-viz/bg-light' : 'data-viz/bg-white';
          const centered = variant === 'Centered focus';
          const a = centered ? { align: 'CENTER' as const } : {};
          const heading = styled('Response rates through week 24', 'Heading 3', 'data-viz/heading', { name: 'Heading', prop: 'Heading', ...(centered ? a : { fillW: true }) });
          const body = text('More patients responded with treatment than with placebo at every visit.', 'data-viz/text', 'default', { name: 'Body', ...(centered && desk ? { w: 800, ...a } : { fillW: true, ...a }) });
          const foot = text('Sample data. n=618; p<0.001 vs placebo at week 24.', 'data-viz/footnote', 'small', { name: 'Footnote', visibleProp: 'Footnote', ...(centered && desk ? { w: 800, ...a } : { fillW: true, ...a }) });
          const plot = inst(DV, '_Chart', `Device=${device}`);
          if (desk && variant === '50/50 With Context') {
            matrixRow('dataviz', ['Data Visualization', `${theme} · text`], { bg, text: 'data-viz/text' });
            matrixRow('dataviz', ['Data Visualization', `${theme} · stat`], { bg, text: 'data-viz/stat' });
            matrixRow('dataviz', ['Data Visualization', `${theme} · footnote`], { bg, text: 'data-viz/footnote' });
          }
          const context: NodeSpec[] = variant === '50/50 With Context' ? [F({ name: 'Key finding', dir: 'H', fillW: true, gap: 12, cross: 'CENTER', children: [styled('62%', 'Display', 'data-viz/stat', { name: 'Stat' }), text('of patients responded at week 24, vs 28% with placebo.', 'data-viz/text', 'small', { name: 'Finding', fillW: true })] }), link('Light', 'See the full results', { visibleProp: 'Link' })] : [];
          const root = centered
            ? F({ dir: 'V', w, pad, gap: 24, cross: 'CENTER', fill: ref(bg), children: [heading, body, plot, foot] })
            : F({ dir: desk ? 'H' : 'V', w, pad, gap: desk ? 48 : 24, cross: desk ? 'CENTER' : 'MIN', fill: ref(bg), children: [plot, F({ name: 'Content', dir: 'V', fillW: true, gap: 16, children: [heading, body, ...context, foot] })] });
          return { name: `Variant=${variant}, Theme=${theme}, Device=${device}`, root };
        }),
      ),
    ),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Response rates through week 24' }, { name: 'Footnote', type: 'BOOLEAN', value: true }, { name: 'Link', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Theme'] },
    captions: true,
  };
  matrixRow('dataviz', ['_Chart', 'Labels'], { bg: 'data-viz/bg-white', border: 'data-viz/axis', text: 'data-viz/label' });

  // ================================================================ Quote
  const Q = ctx.pages.quote;
  const QUOTE = 'I finally feel like I can plan my week again, not around my symptoms.';
  const person = (): NodeSpec => F({ name: 'Person', dir: 'V', fillW: true, gap: 4, children: [text('Maria, 54', 'quote/name', 'small', { name: 'Name', strong: true, prop: 'Name' }), text('Living with the condition since 2019', 'quote/caption', 'small', { name: 'Caption', fillW: true })] });
  const disclaimer = (): NodeSpec => text('Individual results may vary. Maria was compensated for her time.', 'quote/caption', 'small', { name: 'Disclaimer', fillW: true, visibleProp: 'Disclaimer' });
  const mark = (): NodeSpec => styled('“', 'Display', 'quote/mark', { name: 'Mark' });
  const avatar = (size: number): NodeSpec => F({ name: 'Avatar', dir: 'H', w: size, h: size, radius: lit(size / 2), fill: ref('quote/avatar'), visibleProp: 'Avatar' });
  const qProps: SetProperty[] = [{ name: 'Name', type: 'TEXT', value: 'Maria, 54' }, { name: 'Avatar', type: 'BOOLEAN', value: true }, { name: 'Link', type: 'BOOLEAN', value: true }, { name: 'Disclaimer', type: 'BOOLEAN', value: true }];
  const quoteCard: TreeSet = {
    page: Q,
    name: '_Quote Card',
    description: 'Private building block of Quote (Cards): one person’s words, who they are and the disclaimer. White cards sit on tinted sections; Light cards on white ones.',
    props: [
      { name: 'Device', values: [...DEVICES] },
      { name: 'Theme', values: ['White', 'Light'] },
    ],
    variants: DEVICES.flatMap((device) =>
      (['White', 'Light'] as const).map((theme) => {
        const desk = device === 'Desktop';
        const bg = `quote/card-bg-${theme.toLowerCase()}`;
        if (desk) {
          matrixRow('quote', ['_Quote Card', `${theme} · quote`], { bg, text: 'quote/text' });
          matrixRow('quote', ['_Quote Card', `${theme} · caption`], { bg, text: 'quote/caption' });
        }
        return { name: `Device=${device}, Theme=${theme}`, root: F({ dir: 'V', w: desk ? 588 : 342, pad: desk ? 32 : 24, gap: 16, radius: card, fill: ref(bg), children: [mark(), text(QUOTE, 'quote/text', 'default', { name: 'Quote', prop: 'Quote', fillW: true }), F({ name: 'Attribution', dir: 'H', fillW: true, gap: 16, cross: 'CENTER', children: [avatar(64), person()] }), link('Light', 'Read Maria’s story', { visibleProp: 'Link' }), disclaimer()] }) };
      }),
    ),
    properties: [{ name: 'Quote', type: 'TEXT', value: QUOTE }, ...qProps],
    grid: { cols: ['Theme'] },
    captions: true,
  };
  const Q_THEMES = ['Default', 'White', 'Light'] as const;
  const quote: TreeSet = {
    page: Q,
    name: 'Quote',
    description: 'A patient’s or doctor’s own words. Full bleed gives one quote the whole section; Cards sets several side by side in the Quotes slot (_Quote Card). Real people only, with consent; the disclaimer stays when results are described.',
    props: [
      { name: 'Layout', values: ['Full bleed', 'Cards'] },
      { name: 'Theme', values: [...Q_THEMES] },
      { name: 'Device', values: [...DEVICES] },
    ],
    variants: (['Full bleed', 'Cards'] as const).flatMap((layout) =>
      Q_THEMES.flatMap((theme) =>
        DEVICES.map((device) => {
          const desk = device === 'Desktop';
          const { w, pad } = frameOf(device);
          const bg = `quote/bg-${theme.toLowerCase()}`;
          let root: FrameSpec;
          if (layout === 'Full bleed') {
            if (desk) {
              matrixRow('quote', ['Quote', `${theme} · quote`], { bg, text: 'quote/text' });
              matrixRow('quote', ['Quote', `${theme} · caption`], { bg, border: 'quote/divider', text: 'quote/caption' });
            }
            root = F({ dir: desk ? 'H' : 'V', w, pad, gap: desk ? 48 : 24, fill: ref(bg), children: [avatar(desk ? 192 : 96), F({ name: 'Content', dir: 'V', fillW: true, gap: 24, children: [mark(), styled(QUOTE, 'Heading 3', 'quote/text', { name: 'Quote', prop: 'Quote', fillW: true }), divider('quote/divider'), person(), link('Light', 'Read Maria’s story', { visibleProp: 'Link' }), disclaimer()] })] });
          } else {
            const cardTheme = theme === 'White' ? 'Light' : 'White';
            root = F({ dir: 'V', w, pad, gap: 24, fill: ref(bg), children: [styled('In their words', 'Heading 3', 'quote/text', { name: 'Heading', prop: 'Heading' }), F({ name: 'Quotes', slot: 'Quotes', dir: desk ? 'H' : 'V', fillW: true, gap: 24, children: (desk ? [0, 1] : [0]).map(() => inst(Q, '_Quote Card', `Device=${device}, Theme=${cardTheme}`)) })] });
          }
          return { name: `Layout=${layout}, Theme=${theme}, Device=${device}`, root };
        }),
      ),
    ),
    properties: [{ name: 'Quote', type: 'TEXT', value: QUOTE }, { name: 'Heading', type: 'TEXT', value: 'In their words' }, ...qProps, { name: 'Quotes', type: 'SLOT', value: '', page: Q, preferred: ['_Quote Card'] }],
    grid: { cols: ['Theme'] },
    captions: true,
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
        audit: [...audit, ['Contrast', `${c.pass} of ${c.checked} text/background pairs meet WCAG AA (4.5:1). ${c.pass === c.checked ? 'All pass.' : 'Fix the failing pairs in the brand theme before approval.'}`], ['Mode resolution', `Component has one mode; it aliases Color (one mode per brand: ${ctx.brandModes.join(', ')}) or the shared status colors in System. Set the brand on a frame and the component follows.`]],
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
    wb(
      'isi',
      'ISI',
      I,
      [isiHeader, boxed, isi],
      ['isi', 'boxed-warning'],
      [
        ['ISI', 'On-page', 'Desktop 1440 px, 48 / 120 padding, content 952 px · Mobile 390 px, 32 / 24', 'Mixed', 'Indication, then Important Safety Information'],
        ['ISI', 'Tray', 'Default peeks 184 px (Mobile 260); Expanded 520 px (Mobile 600) and scrolls', 'Literal', 'Docked to the bottom of the screen; content clips inside the tray'],
        ['_ISI Header', 'Bar', 'Desktop 16 / 120 padding · Mobile 12 / 24; chevrons 16 / 24 px', 'Variables', 'Title bold body; Expand and Collapse labels small'],
        ['ISI text', 'Type', m('Typography / body/small'), 'Variables', 'Headings use Desktop/Heading 4; the legal minimum applies'],
        ['Boxed Warning', 'Border', '2 px (Boxed warning), 1 px (Callout); 16 px padding', 'Variables', m('Shape / radius/safety: 0, locked')],
      ],
      [
        ['Locked', 'The ISI and the Boxed Warning are placed word for word, in the label’s order. Text, size, border and placement are the same in every brand; Figma edits to them are reverted.'],
        ['Visibility', 'The tray is visible on load on every page and never covers the main call to action. The full ISI is also on the page (On-page) for search and print.'],
        slotNote('Indication and Safety information hold the approved text: headings, paragraphs, lists and the Boxed Warning.'),
      ],
    ),
    wb(
      'alerts',
      'Alerts',
      A,
      [alert],
      ['alert'],
      [
        ['Alert', 'Bar', 'Desktop 1440 px, 16 / 120 padding · Mobile 390 px, 16 / 24; 12 px gap', 'Mixed', '1 px rule at the bottom in the type’s border color'],
        ['Alert', 'Icon', '24 px; info, alert, error or success', 'Variables', 'Each type has its own icon, so color is not the only signal'],
        ['Alert', 'Type', m('Typography / body/small'), 'Variables', 'Heading bold, message regular'],
      ],
      [
        ['Announce', 'Error and Warning use role="alert"; Info and Success use role="status", so screen readers announce them without moving focus.'],
        ['Dismiss', 'The close button has an accessible name (“Dismiss alert”) and returns focus to where the user was.'],
        ['Status colors', 'Warning, Error and Success alias the shared status colors in System, the same in every brand; Info follows the brand.'],
      ],
    ),
    wb(
      'references',
      'References & footnotes',
      RF,
      [refItem, references, noteItem, footnote],
      ['references', 'footnote'],
      [
        ['References', 'Section', 'Desktop 1440 px, 24 / 120 padding, list 952 px · Mobile 390 px, 24 / 24', 'Mixed', 'Heading 4, then the slot (8 px apart)'],
        ['Footnote', 'Full width', 'Same padding; 1 px rule on top', 'Variables', 'Inside component: 16 px above, no side padding'],
        ['Citations, notes', 'Type', m('Typography / body/small'), 'Variables', 'Locked legal size'],
      ],
      [
        ['Locked', 'Numbering follows the order of citation on the page; the style and size are the same in every brand.'],
        ['Marks', 'Footnote symbols (*, †, ‡) and reference numbers in the content are superscript and link to their note.'],
        slotNote('References and Footnotes take one item per citation or note.'),
      ],
    ),
    wb(
      'callout',
      'Data Callout',
      DC,
      [dcItem, dataCallout],
      ['data-callout'],
      [
        ['Data Callout', 'Section', 'Desktop 1440 px, 48 / 120 padding · Mobile 390 px, 32 / 24; 24 px gap', 'Mixed', 'Heading 3, the Items slot, the footnote'],
        ['_Data Callout Item', 'Item', 'Desktop 282 px (four fit in 1200) · Mobile 342 px; 12 px gap', 'Mixed', 'Statistic in Desktop/Display; step 48 px circle; image 160 / 192 px'],
        ['_Data Callout Item', 'Type', m('Typography / body/small'), 'Variables', 'Heading in Desktop/Heading 4'],
      ],
      [
        ['Claims', 'Every statistic carries its footnote or reference; the numbers are placed as approved and never rounded or restyled to change emphasis.'],
        slotNote('Items takes one to four _Data Callout Item instances, all of the same variant.'),
      ],
    ),
    wb(
      'highlight',
      'Highlight',
      HL,
      [highlight],
      ['highlight'],
      [
        ['Highlight', 'Section', 'Desktop 1440 px, 48 / 120 padding · Mobile 390 px, 32 / 24', 'Mixed', 'Text: centered, body 800 px wide; Image: picture 576 × 324 px, 48 px gap'],
        ['Highlight', 'Type', 'Heading in Desktop/Heading 2; body in body/default', 'Styles and variables', 'Buttons are Button instances (Light, or Dark on the dark theme)'],
      ],
      [['Use', 'One Highlight per page at most, and one Dark one per site section: it loses its weight when repeated.']],
    ),
    wb(
      'table',
      'Table',
      T,
      [tableCell, table],
      ['table'],
      [
        ['Table', 'Width', 'Desktop 952 px, four columns · Mobile 342 px, two columns', 'Mixed', 'Cells fill the row equally; 1 px outer border'],
        ['_Table Cell', 'Padding', 'Desktop 16 / 24 · Mobile 12 / 16', 'Variables', '1 px rule under each cell'],
        ['_Table Cell', 'Type', m('Typography / body/small'), 'Variables', 'Heading cells bold'],
      ],
      [
        ['Markup', 'Use a real table: a caption, th with scope for the header row, and the footnote linked to the marked cells.'],
        ['Data', 'Data is never restyled to change emphasis; highlight a row only when the approved material does.'],
      ],
    ),
    wb(
      'dataviz',
      'Data Visualization',
      DV,
      [chart, dataViz],
      ['data-viz'],
      [
        ['Data Visualization', 'Section', 'Desktop 1440 px, 48 / 120 padding · Mobile 390 px, 32 / 24', 'Mixed', '50/50: chart 576 px beside the text, 48 px gap'],
        ['_Chart', 'Plot', 'Desktop 240 px tall, bars 48 px · Mobile 200 px, bars 32 px', 'Literal', 'Axis 1 px; values above the bars; legend above'],
        ['_Chart', 'Series', m('data-viz/series-1 · data-viz/series-2'), 'Variables', 'Treatment in the brand color, comparator in neutral'],
      ],
      [
        ['Required', 'Axis, baseline at zero, the values and the footnote (population, p-values) are required with clinical data.'],
        ['Accessible', 'Give every chart a text alternative: the key finding in the text beside it, or a data table.'],
      ],
    ),
    wb(
      'quote',
      'Quote',
      Q,
      [quoteCard, quote],
      ['quote'],
      [
        ['Quote', 'Full bleed', 'Desktop 1440 px, 48 / 120 padding, avatar 192 px · Mobile avatar 96 px', 'Mixed', 'Quote in Desktop/Heading 3'],
        ['_Quote Card', 'Card', 'Desktop 588 px, 32 px padding · Mobile 342 px, 24 px', m('Shape / radius/card'), 'Avatar 64 px'],
        ['Quote', 'Mark', 'Desktop/Display, quote/mark', 'Variable', 'Decorative: hidden from screen readers'],
      ],
      [
        ['People', 'Real patients or doctors only, with consent on file. Keep the disclaimer when results are described; say when someone was compensated.'],
        ['Carousel', 'More than three quotes: use a carousel of Cards rather than a longer row.'],
        slotNote('Quotes takes _Quote Card instances: two on Desktop, one per row on Mobile.'),
      ],
    ),
  ];
  return { variables, pages };
}

/** This file's Component variables: each name and the Color or System variable it aliases. The code export writes the same (componentColors.ts). */
export const CONTENT_COMPONENT_COLORS: readonly (readonly [string, readonly [string, string]])[] = TOKENS;
