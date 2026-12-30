/**
 * Navigation and the footer at the depth of the BDS reference library, after the other families (figmaFamilies.ts):
 *
 *   Header              Global Navigation, Meta Navigation, Hamburger Menu
 *                       (+ private _Logo, _Header Link, _Meta Nav Link, _Hamburger Link)
 *   Section navigation  Breadcrumb, Inpage Nav, Local Navigation
 *                       (+ private _Breadcrumb Link, _Inpage Nav Link, _Local Nav Link, _Local Nav Item)
 *   Right Rail          Right Rail (+ private _Right Rail Item)
 *   Footer              Footer (+ private _Category Menu, _Footer Links, _Social Icons)
 *
 * Local Navigation and Right Rail hold their links and teasers in slots (Figma SLOT properties), as BDS does: teams
 * drop in as many building blocks as the page needs instead of toggling a fixed number of them. Each page has its
 * component tokens (`global-nav/on-light/…`, `breadcrumb/on-dark/…`, `footer/sitemap-bg`, named as BDS names them)
 * aliasing the brand's semantic colors, and a workbook. Pure, no DOM.
 */

import type { ColorRef, FrameSpec, NodeSpec, RadiusRef, SetProperty, TreeSet, VarRef } from './figmaComponents.ts';
import { COMPONENT_COLLECTION, TYPOGRAPHY_COLLECTION, buttonVariantName, contrast, iconName, type Cell, type RecipeVariable } from './figmaRecipes.ts';
import { familyTypeVariables, familyWorkbook, type FamilyPage } from './figmaFamilies.ts';
import { SOCIAL_COLORS } from './tokenRoles.ts';

type Coll = 'Color' | 'System';
type Target = [Coll, string];
const C = (n: string): Target => ['Color', n];
const Sys = (n: string): Target => ['System', n];
type Side = 'light' | 'dark';

const HEADER_SETS = ['_Logo', '_Header Link', '_Meta Nav Link', '_Hamburger Link', 'Hamburger Menu', 'Global Navigation', 'Meta Navigation'];
const SECTION_SETS = ['_Breadcrumb Link', 'Breadcrumb', '_Inpage Nav Link', 'Inpage Nav', '_Local Nav Link', '_Local Nav Item', 'Local Navigation'];
const FOOTER_SETS = ['_Social Icons', '_Category Menu', '_Footer Links', 'Footer'];
/** Every set here stands for the navigation components found on the sites (review status, Figma edits). */
export const NAV_SET_KIND: Record<string, string> = Object.fromEntries([...HEADER_SETS, ...SECTION_SETS, '_Right Rail Item', 'Right Rail', ...FOOTER_SETS].map((n) => [n, 'navigation']));
/** The discovered navigation role each set is closest to: headers, portal (meta) bars, footers. */
export const NAV_SET_ROLE: Record<string, string> = { 'Meta Navigation': 'portal-header', '_Meta Nav Link': 'portal-header', ...Object.fromEntries(FOOTER_SETS.map((n) => [n, 'footer'])) };
/** The set each discovered navigation role is drawn as. */
export const NAV_ROLE_SET: Record<string, string> = { header: 'Global Navigation', 'portal-header': 'Meta Navigation', footer: 'Footer' };
export const NAV_TOKEN_KIND: Record<string, string> = Object.fromEntries(['nav-link', 'global-nav', 'meta-nav', 'hamburger-nav', 'hamburger-nav-links', 'breadcrumb', 'local-navigation', 'in-page-nav', 'right-rail', 'footer'].map((g) => [g, 'navigation']));

export interface NavCtx {
  brandModes: string[];
  /** Shown in the logo placeholder. */
  brand: string;
  fieldRadius: number;
  cardRadius: number;
  hex: (collection: Coll, name: string) => string;
  pages: { header: string; section: string; rightRail: string; footer: string; icons: string; link: string; button: string };
  /** The Button type used for header calls to action (null: no Button set, draw none). */
  buttonType: string | null;
}

// ---------------------------------------------------------------- component tokens, as BDS names them
const bySide = (f: (s: Side, d: string, dark: boolean) => [string, Target][]): [string, Target][] => (['light', 'dark'] as const).flatMap((s) => f(s, s === 'dark' ? '-on-dark' : '', s === 'dark'));
const TOKENS: [string, Target][] = [
  ...bySide((s, d, dark) => {
    const body = C(dark ? 'text/inverse' : 'text/primary');
    const surface = C(dark ? 'surface/brand-dark' : 'surface/page');
    const tinted = C(dark ? 'surface/brand-dark' : 'surface/subtle');
    const line = C(dark ? 'border/subtle-on-dark' : 'border/default');
    return [
      [`nav-link/on-${s}/text`, body],
      [`nav-link/on-${s}/icon`, C(`icon/default${d}`)],
      [`nav-link/on-${s}/underline`, C(`border/action${d}`)],
      [`nav-link/on-${s}/focus-ring`, C(`border/focus${d}`)],
      [`global-nav/on-${s}/bg`, surface],
      [`global-nav/on-${s}/icon`, C(`icon/default${d}`)],
      [`global-nav/on-${s}/border`, line],
      [`global-nav/on-${s}/logo`, C(dark ? 'text/inverse' : 'text/link')],
      [`global-nav/on-${s}/search-border`, C(dark ? 'border/action-on-dark' : 'border/control')],
      [`global-nav/on-${s}/search-text`, dark ? C('text/inverse') : Sys('state/placeholder/text')],
      [`meta-nav/on-${s}/bg`, tinted],
      [`meta-nav/on-${s}/text`, body],
      [`meta-nav/on-${s}/text-hover`, C(`text/link-hover${d}`)],
      [`meta-nav/on-${s}/icon`, C(`icon/default${d}`)],
      [`meta-nav/on-${s}/border`, line],
      [`meta-nav/on-${s}/focus-ring`, C(`border/focus${d}`)],
      [`hamburger-nav/on-${s}/bg`, surface],
      [`hamburger-nav/on-${s}/divider`, line],
      [`hamburger-nav-links/on-${s}/text`, body],
      [`hamburger-nav-links/on-${s}/text-hover`, C(`text/link-hover${d}`)],
      [`hamburger-nav-links/on-${s}/bg-hover`, C(dark ? 'surface/hover-on-dark' : 'surface/neutral-hover')],
      [`hamburger-nav-links/on-${s}/icon`, C(`icon/default${d}`)],
      [`hamburger-nav-links/on-${s}/focus-ring`, C(`border/focus${d}`)],
      [`breadcrumb/on-${s}/bg`, surface],
      [`breadcrumb/on-${s}/text`, body],
      [`breadcrumb/on-${s}/text-hover`, C(`text/link-hover${d}`)],
      [`breadcrumb/on-${s}/icon`, C(`icon/default${d}`)],
      [`breadcrumb/on-${s}/focus-ring`, C(`border/focus${d}`)],
      [`local-navigation/on-${s}/bg`, tinted],
      [`local-navigation/on-${s}/text`, body],
      [`local-navigation/on-${s}/icon`, C(`icon/default${d}`)],
      [`local-navigation/on-${s}/indicator`, C(`border/action${d}`)],
      [`local-navigation/on-${s}/focus-ring`, C(`border/focus${d}`)],
      [`footer/on-${s}/bg`, tinted],
      [`footer/on-${s}/text`, body],
      [`footer/on-${s}/divider`, line],
    ];
  }),
  ['local-navigation/panel-bg', C('surface/page')],
  ['local-navigation/item-text', C('text/primary')],
  ['local-navigation/item-icon', C('icon/default')],
  ['local-navigation/item-indicator', C('border/action')],
  ['in-page-nav/bg-white', C('surface/page')],
  ['in-page-nav/bg-light', C('surface/subtle')],
  ['in-page-nav/text', C('text/primary')],
  ['in-page-nav/text-active', C('text/link-hover')],
  ['in-page-nav/chip-bg-active', C('fill/accent')],
  ['in-page-nav/indicator', C('action/primary-hover')],
  ['in-page-nav/divider', C('border/default')],
  ['in-page-nav/focus-ring', C('border/focus')],
  ['right-rail/bg', C('surface/subtle')],
  ['right-rail/heading', C('text/primary')],
  ['right-rail/caption', C('text/link')],
  ['right-rail/text', C('text/primary')],
  ['right-rail/media', C('border/default')],
  ['right-rail/divider', C('border/default')],
  ['footer/sitemap-bg', C('surface/page')],
  ['footer/sitemap-border', C('border/default')],
  ['footer/on-light/social-facebook', C('social/facebook')],
  ['footer/on-light/social-x', C('social/x')],
  ['footer/on-light/social-youtube', C('social/youtube')],
  ['footer/on-light/social-instagram', C('social/instagram')],
  ['footer/on-light/social-glyph', C('text/inverse')],
  ['footer/on-dark/social', C('icon/default-on-dark')],
  ['footer/on-dark/social-glyph', C('surface/brand-dark')],
];
const TARGET = new Map(TOKENS);
const scopesOf = (name: string) => {
  const leaf = name.split('/').slice(1).join('/');
  if (/text|heading|caption|logo|glyph/.test(leaf)) return ['TEXT_FILL'];
  if (/border|ring|underline|indicator|divider/.test(leaf)) return ['STROKE_COLOR'];
  if (/icon/.test(leaf)) return ['STROKE_COLOR', 'SHAPE_FILL'];
  return ['FRAME_FILL', 'SHAPE_FILL'];
};
// Network colors are a color role (tokenRoles.ts), shared with the code tokens.
export { SOCIAL_COLORS };

export function navigationFamilies(ctx: NavCtx): { variables: RecipeVariable[]; pages: FamilyPage[] } {
  const hexOf = (token: string) => {
    const t = TARGET.get(token);
    return t ? ctx.hex(t[0], t[1]) : '#FF00FF';
  };
  const ref = (token: string): ColorRef => ({ collection: COMPONENT_COLLECTION, name: token, hex: hexOf(token) });
  const variables: RecipeVariable[] = TOKENS.map(([name, [coll, target]]): RecipeVariable => ({ collection: COMPONENT_COLLECTION, name, type: 'COLOR', valuesByMode: { Value: { alias: { collection: coll, name: target } } }, scopes: scopesOf(name) }));

  // ---- building helpers (as in figmaFamilies.ts)
  const tv = (name: string): VarRef => ({ collection: TYPOGRAPHY_COLLECTION, name });
  const bind = (size: 'default' | 'small', strong = false) => ({ fontSize: tv(`body/${size}/size`), lineHeight: tv(`body/${size}/line-height`), fontFamily: tv('font/body'), fontWeight: tv(strong ? 'font-weight/cta' : 'font-weight/regular') });
  type TextSpec = Extract<NodeSpec, { t: 'text' }>;
  const text = (t: string, token: string, size: 'default' | 'small', o: Partial<TextSpec> & { strong?: boolean } = {}): NodeSpec => {
    const { strong, ...rest } = o;
    return { t: 'text', text: t, style: size === 'small' ? 'Desktop/Small' : 'Desktop/Body', fill: ref(token), bind: bind(size, strong), ...rest };
  };
  const F = (o: Omit<FrameSpec, 't'>): FrameSpec => ({ t: 'frame', ...o });
  const field: RadiusRef = { collection: 'Shape', name: 'radius/field', value: ctx.fieldRadius };
  const card: RadiusRef = { collection: 'Shape', name: 'radius/card', value: ctx.cardRadius };
  const lit = (value: number): RadiusRef => ({ collection: '', name: '', value });
  const icon = (id: string, token: string, size = 24, visibleProp?: string): NodeSpec => ({ t: 'instance', name: visibleProp ?? 'Icon', page: ctx.pages.icons, component: iconName(id), ...(size !== 24 ? { size } : {}), vectorStroke: ref(token), ...(visibleProp ? { visibleProp } : {}) });
  const ring = (token: string, offset: number, radius: number, align: 'OUTSIDE' | 'INSIDE' = 'OUTSIDE'): NodeSpec => ({ t: 'rect', name: 'Focus ring', w: 10, h: 10, radius: lit(radius), stroke: { ...ref(token), weight: 2, align }, ring: { offset } });
  const stroke = (token: string, weight = 1, side?: 'bottom' | 'top' | 'left') => ({ ...ref(token), weight, ...(side ? { side } : {}) });
  const divider = (token: string): NodeSpec => ({ t: 'rect', name: 'Divider', w: 10, h: 1, fill: ref(token), fillW: true });
  const inst = (page: string, set: string, variant: string, label?: string, o: Partial<Extract<NodeSpec, { t: 'instance' }>> = {}): NodeSpec => ({ t: 'instance', name: set.replace(/^_/, ''), page, set, variant, ...(label ? { text: label } : {}), ...o });
  const textLink = (theme: string, label: string): NodeSpec => inst(ctx.pages.link, 'Text Link', `Theme=${theme}, Size=Small, State=Default, Icon position=None`, label, { name: 'Link' });
  const cta = (theme: string, o: Partial<Extract<NodeSpec, { t: 'instance' }>> = {}): NodeSpec[] => (ctx.buttonType ? [inst(ctx.pages.button, 'Button', buttonVariantName(ctx.buttonType, 'Default', 'None', theme), 'Find a doctor', { visibleProp: 'Button', ...o })] : []);
  const darkBackdrop = { match: 'Theme=Dark', fill: { collection: 'Color', name: 'surface/brand-dark', hex: ctx.hex('Color', 'surface/brand-dark') } };
  const THEMES = ['Light', 'Dark'] as const;
  const side = (theme: string): Side => (theme === 'Dark' ? 'dark' : 'light');

  // ---- state matrix with contrast, as in figmaFamilies.ts
  const page = { light: ctx.hex('Color', 'surface/page'), dark: ctx.hex('Color', 'surface/brand-dark') };
  const rows: Record<string, Cell[][]> = {};
  const checks: Record<string, { pass: number; checked: number }> = {};
  const mono = (t?: string): Cell => ({ text: t ?? '—', mono: true });
  const matrixRow = (key: string, labels: string[], p: { bg?: string; border?: string; text?: string; icon?: string; ring?: string }, surface: Side, exempt = false) => {
    const list = (rows[key] ??= []);
    const c = (checks[key] ??= { pass: 0, checked: 0 });
    const ratio = p.text ? contrast(hexOf(p.text), p.bg ? hexOf(p.bg) : page[surface]) : 0;
    let cell: Cell = mono();
    if (p.text && exempt) cell = { text: `${ratio}:1 · exempt (logo)`, tone: 'warn' };
    else if (p.text) {
      c.checked++;
      if (ratio >= 4.5) c.pass++;
      cell = { text: `${ratio}:1 · ${ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'fails AA'}`, tone: ratio >= 4.5 ? 'ok' : 'bad' };
    }
    list.push([String(list.length + 1), ...labels, mono(p.bg), mono(p.border), mono(p.text), mono(p.icon), mono(p.ring), cell, mono()]);
  };

  const H = ctx.pages.header;
  const S = ctx.pages.section;
  const NAV_ITEMS = ['Condition', 'How it works', 'Results', 'Safety', 'Dosing', 'Savings', 'Resources'];
  const META = ['Prescribing Information', 'Medication Guide', 'For healthcare professionals', 'Visit patient site'];

  // ================================================================ Header
  const logo: TreeSet = {
    page: H,
    name: '_Logo',
    description: 'Private placeholder for the brand’s logo. Replace its content once (keep the frame size) and every header and footer follows. Large in desktop headers and footers, Small on mobile.',
    props: [
      { name: 'Size', values: ['Large', 'Small'] },
      { name: 'Theme', values: [...THEMES] },
    ],
    variants: (['Large', 'Small'] as const).flatMap((size) => THEMES.map((theme) => ({ name: `Size=${size}, Theme=${theme}`, root: F({ dir: 'H', w: size === 'Large' ? 200 : 140, h: size === 'Large' ? 56 : 40, cross: 'CENTER', children: [{ t: 'text', name: 'Logo', text: ctx.brand, style: size === 'Large' ? 'Desktop/Heading 3' : 'Desktop/Heading 4', fill: ref(`global-nav/on-${side(theme)}/logo`), prop: 'Brand' }] }) }))),
    properties: [{ name: 'Brand', type: 'TEXT', value: ctx.brand }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop,
  };
  for (const theme of THEMES) matrixRow('header', ['_Logo', theme], { bg: `global-nav/on-${side(theme)}/bg`, text: `global-nav/on-${side(theme)}/logo` }, side(theme), true);

  const HL_STATES = ['Default', 'Hover / Active', 'Focus'] as const;
  const headerLink: TreeSet = {
    page: H,
    name: '_Header Link',
    description: 'Private building block of Global Navigation: a top-level menu item. Hover / Active draws a 3px underline (also the current section). The chevron says it opens a menu; turn it off for plain links.',
    props: [
      { name: 'Theme', values: [...THEMES] },
      { name: 'State', values: [...HL_STATES] },
    ],
    variants: THEMES.flatMap((theme) =>
      HL_STATES.map((state) => {
        const s = side(theme);
        const hover = state === 'Hover / Active';
        matrixRow('header', ['_Header Link', theme, state], { bg: `global-nav/on-${s}/bg`, ...(hover ? { border: `nav-link/on-${s}/underline` } : {}), text: `nav-link/on-${s}/text`, icon: `nav-link/on-${s}/icon`, ...(state === 'Focus' ? { ring: `nav-link/on-${s}/focus-ring` } : {}) }, s);
        return { name: `Theme=${theme}, State=${state}`, root: F({ dir: 'H', pad: [12, 0, 12, 0], gap: 8, cross: 'CENTER', ...(hover ? { stroke: stroke(`nav-link/on-${s}/underline`, 3, 'bottom') } : {}), children: [text('Link', `nav-link/on-${s}/text`, 'default', { name: 'Label', strong: true, prop: 'Label' }), icon('chevron-down', `nav-link/on-${s}/icon`, 24, 'Chevron'), ...(state === 'Focus' ? [ring(`nav-link/on-${s}/focus-ring`, 2, 4)] : [])] }) };
      }),
    ),
    properties: [{ name: 'Label', type: 'TEXT', value: 'Link' }, { name: 'Chevron', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop: darkBackdrop,
  };

  const ML_STATES = ['Default', 'Hover', 'Focus'] as const;
  const metaLink: TreeSet = {
    page: H,
    name: '_Meta Nav Link',
    description: 'Private building block of Meta Navigation and the Hamburger Menu: utility links (Prescribing Information, the HCP site). Turn on External for links that leave the site.',
    props: [
      { name: 'Theme', values: [...THEMES] },
      { name: 'State', values: [...ML_STATES] },
    ],
    variants: THEMES.flatMap((theme) =>
      ML_STATES.map((state) => {
        const s = side(theme);
        const hover = state === 'Hover';
        const tok = `meta-nav/on-${s}/${hover ? 'text-hover' : 'text'}`;
        matrixRow('header', ['_Meta Nav Link', theme, state], { bg: `meta-nav/on-${s}/bg`, text: tok, icon: `meta-nav/on-${s}/icon`, ...(state === 'Focus' ? { ring: `meta-nav/on-${s}/focus-ring` } : {}) }, s);
        return { name: `Theme=${theme}, State=${state}`, root: F({ dir: 'H', pad: [12, 0, 12, 0], gap: 4, cross: 'CENTER', children: [text('Link', tok, 'small', { name: 'Label', prop: 'Label', ...(hover ? { underline: true } : {}) }), icon('external-link', `meta-nav/on-${s}/icon`, 16, 'External'), ...(state === 'Focus' ? [ring(`meta-nav/on-${s}/focus-ring`, 2, 4)] : [])] }) };
      }),
    ),
    properties: [{ name: 'Label', type: 'TEXT', value: 'Link' }, { name: 'External', type: 'BOOLEAN', value: false }],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop: darkBackdrop,
  };

  const hamburgerLink: TreeSet = {
    page: H,
    name: '_Hamburger Link',
    description: 'Private building block of the Hamburger Menu: a full-width menu row, 48px tall. Hover fills the row; Focus draws the ring inside it.',
    props: [
      { name: 'Theme', values: [...THEMES] },
      { name: 'State', values: [...ML_STATES] },
    ],
    variants: THEMES.flatMap((theme) =>
      ML_STATES.map((state) => {
        const s = side(theme);
        const hover = state === 'Hover';
        const tok = `hamburger-nav-links/on-${s}/${hover ? 'text-hover' : 'text'}`;
        const bg = hover ? `hamburger-nav-links/on-${s}/bg-hover` : `hamburger-nav/on-${s}/bg`;
        matrixRow('header', ['_Hamburger Link', theme, state], { bg, text: tok, icon: `hamburger-nav-links/on-${s}/icon`, ...(state === 'Focus' ? { ring: `hamburger-nav-links/on-${s}/focus-ring` } : {}) }, s);
        return { name: `Theme=${theme}, State=${state}`, root: F({ dir: 'H', w: 390, pad: [12, 24, 12, 24], gap: 8, cross: 'CENTER', ...(hover ? { fill: ref(bg) } : {}), children: [text('Link', tok, 'default', { name: 'Label', strong: true, fillW: true, prop: 'Label' }), icon('chevron-right', `hamburger-nav-links/on-${s}/icon`, 24, 'Chevron'), ...(state === 'Focus' ? [ring(`hamburger-nav-links/on-${s}/focus-ring`, 0, 0, 'INSIDE')] : [])] }) };
      }),
    ),
    properties: [{ name: 'Label', type: 'TEXT', value: 'Link' }, { name: 'Chevron', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop: darkBackdrop,
  };

  const searchField = (s: Side): NodeSpec => F({ name: 'Search field', dir: 'H', fillW: true, h: 48, pad: [12, 16, 12, 16], gap: 12, cross: 'CENTER', stroke: stroke(`global-nav/on-${s}/search-border`, 2), radius: field, children: [icon('search', `global-nav/on-${s}/icon`), text('Search', `global-nav/on-${s}/search-text`, 'default', { name: 'Placeholder', fillW: true })] });
  const hamburger: TreeSet = {
    page: H,
    name: 'Hamburger Menu',
    description: 'The mobile menu Global Navigation opens: search, the main links, the call to action, then the utility links. Full width, below the bar; the page behind does not scroll.',
    props: [{ name: 'Theme', values: [...THEMES] }],
    variants: THEMES.map((theme) => {
      const s = side(theme);
      matrixRow('header', ['Hamburger Menu', theme, 'Search'], { bg: `hamburger-nav/on-${s}/bg`, border: `global-nav/on-${s}/search-border`, text: `global-nav/on-${s}/search-text`, icon: `global-nav/on-${s}/icon` }, s);
      return {
        name: `Theme=${theme}`,
        root: F({
          dir: 'V',
          w: 390,
          fill: ref(`hamburger-nav/on-${s}/bg`),
          children: [
            F({ name: 'Search', dir: 'V', fillW: true, pad: 24, visibleProp: 'Search', children: [searchField(s)] }),
            F({ name: 'Menu links', dir: 'V', fillW: true, children: NAV_ITEMS.map((t) => inst(H, '_Hamburger Link', `Theme=${theme}, State=Default`, t, { fillW: true })) }),
            ...(ctx.buttonType ? [F({ name: 'Button area', dir: 'V', fillW: true, pad: [16, 24, 16, 24], gap: 16, children: [divider(`hamburger-nav/on-${s}/divider`), ...cta(theme, { fillW: true }), divider(`hamburger-nav/on-${s}/divider`)] })] : []),
            F({ name: 'Meta links', dir: 'V', fillW: true, pad: [0, 24, 24, 24], children: META.slice(0, 3).map((t) => inst(H, '_Meta Nav Link', `Theme=${theme}, State=Default`, t)) }),
          ],
        }),
      };
    }),
    properties: [{ name: 'Search', type: 'BOOLEAN', value: true }, ...(ctx.buttonType ? [{ name: 'Button', type: 'BOOLEAN' as const, value: true }] : [])],
    grid: { cols: ['Theme'] },
    captions: true,
  };

  const globalNav: TreeSet = {
    page: H,
    name: 'Global Navigation',
    description: 'The site header. Desktop: the logo bar (logo, search, call to action) over the menu bar of _Header Link items. Mobile: logo, search and the menu button; Open shows the Hamburger Menu. Seven links at most; turn off Link 5 to Link 7 when there are fewer.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'State', values: ['Default', 'Open'] },
      { name: 'Theme', values: [...THEMES] },
    ],
    variants: [
      ...THEMES.map((theme) => {
        const s = side(theme);
        const bg = ref(`global-nav/on-${s}/bg`);
        return {
          name: `Device=Desktop, State=Default, Theme=${theme}`,
          root: F({
            dir: 'V',
            w: 1440,
            children: [
              F({ name: 'Logo bar', dir: 'H', fillW: true, pad: [16, 120, 16, 120], main: 'SPACE_BETWEEN', cross: 'CENTER', fill: bg, children: [inst(H, '_Logo', `Size=Large, Theme=${theme}`), F({ name: 'Search + CTA', dir: 'H', gap: 24, cross: 'CENTER', children: [icon('search', `global-nav/on-${s}/icon`, 24, 'Search'), ...cta(theme)] })] }),
              F({ name: 'Menu bar', dir: 'H', fillW: true, pad: [0, 120, 0, 120], gap: 32, fill: bg, stroke: stroke(`global-nav/on-${s}/border`, 1, 'bottom'), children: NAV_ITEMS.map((t, i) => inst(H, '_Header Link', `Theme=${theme}, State=${i === 1 ? 'Hover / Active' : 'Default'}`, t, i >= 4 ? { visibleProp: `Link ${i + 1}` } : {})) }),
            ],
          }),
        };
      }),
      ...(['Default', 'Open'] as const).flatMap((state) =>
        THEMES.map((theme) => {
          const s = side(theme);
          const open = state === 'Open';
          const bar = F({ name: 'Bar', dir: 'H', w: 390, h: 64, pad: [8, 24, 8, 24], main: 'SPACE_BETWEEN', cross: 'CENTER', fill: ref(`global-nav/on-${s}/bg`), stroke: stroke(`global-nav/on-${s}/border`, 1, 'bottom'), children: [inst(H, '_Logo', `Size=Small, Theme=${theme}`), F({ name: 'Actions', dir: 'H', gap: 16, cross: 'CENTER', children: [icon('search', `global-nav/on-${s}/icon`, 24, 'Search'), icon(open ? 'close' : 'menu', `global-nav/on-${s}/icon`)] })] });
          return { name: `Device=Mobile, State=${state}, Theme=${theme}`, root: open ? F({ dir: 'V', w: 390, children: [bar, inst(H, 'Hamburger Menu', `Theme=${theme}`, undefined, { fillW: true })] }) : bar };
        }),
      ),
    ],
    properties: [...[5, 6, 7].map((n): SetProperty => ({ name: `Link ${n}`, type: 'BOOLEAN', value: true })), { name: 'Search', type: 'BOOLEAN', value: true }, ...(ctx.buttonType ? [{ name: 'Button', type: 'BOOLEAN' as const, value: true }] : [])],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop,
  };

  const metaNav: TreeSet = {
    page: H,
    name: 'Meta Navigation',
    description: 'The utility bar above Global Navigation: who the site is for, then Prescribing Information, the Medication Guide and the other audience’s site. Mobile keeps the first two links; the rest move into the Hamburger Menu.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'Theme', values: [...THEMES] },
    ],
    variants: (['Desktop', 'Mobile'] as const).flatMap((device) =>
      THEMES.map((theme) => {
        const s = side(theme);
        const desk = device === 'Desktop';
        const audience = text('For US residents only', `meta-nav/on-${s}/text`, 'small', { name: 'Audience', prop: 'Audience' });
        const links = F({ name: 'Links', dir: 'H', gap: desk ? 24 : 16, cross: 'CENTER', children: META.slice(0, desk ? 4 : 2).map((t, i) => inst(H, '_Meta Nav Link', `Theme=${theme}, State=Default`, t, i >= 2 ? { visibleProp: `Link ${i + 1}` } : {})) });
        if (desk) matrixRow('header', ['Meta Navigation', theme, 'Audience'], { bg: `meta-nav/on-${s}/bg`, border: `meta-nav/on-${s}/border`, text: `meta-nav/on-${s}/text` }, s);
        return { name: `Device=${device}, Theme=${theme}`, root: F({ dir: desk ? 'H' : 'V', w: desk ? 1440 : 390, pad: desk ? [0, 120, 0, 120] : [8, 24, 0, 24], main: desk ? 'SPACE_BETWEEN' : 'MIN', cross: desk ? 'CENTER' : 'MIN', fill: ref(`meta-nav/on-${s}/bg`), stroke: stroke(`meta-nav/on-${s}/border`, 1, 'bottom'), children: [audience, links] }) };
      }),
    ),
    properties: [{ name: 'Audience', type: 'TEXT', value: 'For US residents only' }, { name: 'Link 3', type: 'BOOLEAN', value: true }, { name: 'Link 4', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop,
  };

  // ================================================================ Section navigation
  const BC_STATES = ['Default', 'Hover', 'Focus', 'Current'] as const;
  const breadcrumbLink: TreeSet = {
    page: S,
    name: '_Breadcrumb Link',
    description: 'Private building block of Breadcrumb: one level, followed by a “/” separator. Current is the page you are on: bold, not a link, no separator.',
    props: [
      { name: 'Theme', values: [...THEMES] },
      { name: 'State', values: [...BC_STATES] },
    ],
    variants: THEMES.flatMap((theme) =>
      BC_STATES.map((state) => {
        const s = side(theme);
        const current = state === 'Current';
        const tok = `breadcrumb/on-${s}/${state === 'Hover' ? 'text-hover' : 'text'}`;
        matrixRow('section', ['_Breadcrumb Link', theme, state], { bg: `breadcrumb/on-${s}/bg`, text: tok, ...(current ? {} : { icon: `breadcrumb/on-${s}/icon` }), ...(state === 'Focus' ? { ring: `breadcrumb/on-${s}/focus-ring` } : {}) }, s);
        return { name: `Theme=${theme}, State=${state}`, root: F({ dir: 'H', pad: [3, 0, 3, 0], gap: 8, cross: 'CENTER', children: [text('Breadcrumb', tok, 'small', { name: 'Label', prop: 'Label', strong: current, ...(current ? {} : { underline: true }) }), ...(current ? [] : [text('/', `breadcrumb/on-${s}/icon`, 'small', { name: 'Separator', visibleProp: 'Separator' })]), ...(state === 'Focus' ? [ring(`breadcrumb/on-${s}/focus-ring`, 2, 4)] : [])] }) };
      }),
    ),
    properties: [{ name: 'Label', type: 'TEXT', value: 'Breadcrumb' }, { name: 'Separator', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop: darkBackdrop,
  };
  const breadcrumb: TreeSet = {
    page: S,
    name: 'Breadcrumb',
    description: 'Where the page sits: Home, the section, then the current page. Desktop shows the path; Mobile shows one link back to the parent. Turn off Level 3 for pages two levels deep.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'Theme', values: [...THEMES] },
    ],
    variants: (['Desktop', 'Mobile'] as const).flatMap((device) =>
      THEMES.map((theme) => {
        const s = side(theme);
        const bl = (state: string, label: string, o = {}) => inst(S, '_Breadcrumb Link', `Theme=${theme}, State=${state}`, label, o);
        const root =
          device === 'Desktop'
            ? F({ dir: 'H', w: 1440, pad: [4, 120, 4, 120], gap: 8, cross: 'CENTER', fill: ref(`breadcrumb/on-${s}/bg`), children: [bl('Default', 'Home'), bl('Default', 'Treatment'), bl('Default', 'Dosing', { visibleProp: 'Level 3' }), bl('Current', 'Taking your first dose')] })
            : F({ dir: 'H', w: 390, pad: [8, 24, 8, 24], gap: 4, cross: 'CENTER', fill: ref(`breadcrumb/on-${s}/bg`), children: [icon('arrow-left', `breadcrumb/on-${s}/icon`, 16), text('Dosing', `breadcrumb/on-${s}/text`, 'small', { name: 'Parent', underline: true, prop: 'Parent' })] });
        return { name: `Device=${device}, Theme=${theme}`, root };
      }),
    ),
    properties: [{ name: 'Level 3', type: 'BOOLEAN', value: true }, { name: 'Parent', type: 'TEXT', value: 'Dosing' }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop,
  };

  const IP_STATES = ['Default', 'Hover / Active', 'Focus'] as const;
  const inpageLink: TreeSet = {
    page: S,
    name: '_Inpage Nav Link',
    description: 'Private building block of Inpage Nav: an anchor to a section of the page. Hover / Active is also the section in view: the selected background, a bold label and a 3px indicator.',
    props: [{ name: 'State', values: [...IP_STATES] }],
    variants: IP_STATES.map((state) => {
      const active = state === 'Hover / Active';
      const tok = active ? 'in-page-nav/text-active' : 'in-page-nav/text';
      matrixRow('section', ['_Inpage Nav Link', state], { bg: active ? 'in-page-nav/chip-bg-active' : 'in-page-nav/bg-white', ...(active ? { border: 'in-page-nav/indicator' } : {}), text: tok, ...(state === 'Focus' ? { ring: 'in-page-nav/focus-ring' } : {}) }, 'light');
      return { name: `State=${state}`, root: F({ dir: 'H', pad: 12, gap: 8, cross: 'CENTER', ...(active ? { fill: ref('in-page-nav/chip-bg-active'), stroke: stroke('in-page-nav/indicator', 3, 'bottom') } : {}), children: [text('Link label', tok, 'default', { name: 'Label', prop: 'Label', strong: active }), ...(state === 'Focus' ? [ring('in-page-nav/focus-ring', 0, 0, 'INSIDE')] : [])] }) };
    }),
    properties: [{ name: 'Label', type: 'TEXT', value: 'Link label' }],
    grid: { cols: ['State'] },
    captions: true,
  };
  const SECTIONS = ['Overview', 'How it works', 'Results', 'Side effects', 'Dosing', 'FAQs'];
  const inpage: TreeSet = {
    page: S,
    name: 'Inpage Nav',
    description: 'Jump links to the sections of a long page; sticks under the header while scrolling and marks the section in view. Two to six links; turn off Link 3 to Link 6. Mobile scrolls sideways.',
    props: [
      { name: 'Layout', values: ['Desktop', 'Mobile'] },
      { name: 'Theme', values: ['White', 'Light'] },
    ],
    variants: (['Desktop', 'Mobile'] as const).flatMap((layout) =>
      (['White', 'Light'] as const).map((theme) => {
        const desk = layout === 'Desktop';
        const bg = theme === 'White' ? 'in-page-nav/bg-white' : 'in-page-nav/bg-light';
        if (desk) matrixRow('section', ['Inpage Nav', theme, 'Link'], { bg, border: 'in-page-nav/divider', text: 'in-page-nav/text' }, 'light');
        return { name: `Layout=${layout}, Theme=${theme}`, root: F({ dir: 'H', w: desk ? 1440 : 390, pad: desk ? [0, 120, 0, 120] : [0, 24, 0, 24], gap: desk ? 8 : 4, fill: ref(bg), stroke: stroke('in-page-nav/divider', 1, 'bottom'), children: SECTIONS.slice(0, desk ? 6 : 3).map((t, i) => inst(S, '_Inpage Nav Link', `State=${i === 0 ? 'Hover / Active' : 'Default'}`, t, i >= 2 ? { visibleProp: `Link ${i + 1}` } : {})) }) };
      }),
    ),
    properties: [3, 4, 5, 6].map((n): SetProperty => ({ name: `Link ${n}`, type: 'BOOLEAN', value: true })),
    grid: { cols: ['Theme'] },
    captions: true,
  };

  const LN_STATES = ['Default', 'Hover', 'Focus', 'Current'] as const;
  const localLink: TreeSet = {
    page: S,
    name: '_Local Nav Link',
    description: 'Private building block of Local Navigation (Desktop): a page in this section. Current is bold with a 3px indicator; Hover underlines.',
    props: [
      { name: 'Theme', values: [...THEMES] },
      { name: 'State', values: [...LN_STATES] },
    ],
    variants: THEMES.flatMap((theme) =>
      LN_STATES.map((state) => {
        const s = side(theme);
        const current = state === 'Current';
        matrixRow('section', ['_Local Nav Link', theme, state], { bg: `local-navigation/on-${s}/bg`, ...(current ? { border: `local-navigation/on-${s}/indicator` } : {}), text: `local-navigation/on-${s}/text`, ...(state === 'Focus' ? { ring: `local-navigation/on-${s}/focus-ring` } : {}) }, s);
        return { name: `Theme=${theme}, State=${state}`, root: F({ dir: 'H', pad: [12, 0, 12, 0], gap: 8, cross: 'CENTER', ...(current ? { stroke: stroke(`local-navigation/on-${s}/indicator`, 3, 'bottom') } : {}), children: [text('Page', `local-navigation/on-${s}/text`, 'default', { name: 'Label', prop: 'Label', strong: current, ...(state === 'Hover' ? { underline: true } : {}) }), ...(state === 'Focus' ? [ring(`local-navigation/on-${s}/focus-ring`, 2, 4)] : [])] }) };
      }),
    ),
    properties: [{ name: 'Label', type: 'TEXT', value: 'Page' }],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop: darkBackdrop,
  };
  const LI_STATES = ['Default', 'Current', 'Focus'] as const;
  const localItem: TreeSet = {
    page: S,
    name: '_Local Nav Item',
    description: 'Private building block of Local Navigation (Mobile): a row in the open panel, which is white in both themes. Current is bold with a 3px indicator on the left.',
    props: [{ name: 'State', values: [...LI_STATES] }],
    variants: LI_STATES.map((state) => {
      const current = state === 'Current';
      matrixRow('section', ['_Local Nav Item', state], { bg: 'local-navigation/panel-bg', ...(current ? { border: 'local-navigation/item-indicator' } : {}), text: 'local-navigation/item-text', icon: 'local-navigation/item-icon', ...(state === 'Focus' ? { ring: 'local-navigation/on-light/focus-ring' } : {}) }, 'light');
      return { name: `State=${state}`, root: F({ dir: 'H', w: 342, pad: [12, 0, 12, current ? 12 : 0], gap: 8, cross: 'CENTER', ...(current ? { stroke: stroke('local-navigation/item-indicator', 3, 'left') } : {}), children: [text('Page', 'local-navigation/item-text', 'default', { name: 'Label', prop: 'Label', fillW: true, strong: current }), icon('chevron-right', 'local-navigation/item-icon'), ...(state === 'Focus' ? [ring('local-navigation/on-light/focus-ring', 0, 0, 'INSIDE')] : [])] }) };
    }),
    properties: [{ name: 'Label', type: 'TEXT', value: 'Page' }],
    grid: { cols: ['State'] },
    captions: true,
  };
  const LOCAL = ['Overview', 'Dosing', 'Side effects', 'Storage', 'Travel'];
  const localNav: TreeSet = {
    page: S,
    name: 'Local Navigation',
    description: 'The pages of the current section. Its links sit in a slot: drop in as many _Local Nav Link (Desktop) or _Local Nav Item (Mobile) instances as the section has, and mark the current one. Mobile collapses to the section name and opens a panel.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'Theme', values: [...THEMES] },
      { name: 'State', values: ['Open', 'Collapsed'] },
    ],
    variants: [
      ...THEMES.map((theme) => {
        const s = side(theme);
        return {
          name: `Device=Desktop, Theme=${theme}, State=Open`,
          root: F({ dir: 'H', w: 1440, pad: [0, 120, 0, 120], gap: 32, cross: 'CENTER', fill: ref(`local-navigation/on-${s}/bg`), children: [text('Treatment', `local-navigation/on-${s}/text`, 'default', { name: 'Section', prop: 'Section', strong: true }), F({ name: 'Links', slot: 'Links', dir: 'H', gap: 24, cross: 'CENTER', children: LOCAL.map((t, i) => inst(S, '_Local Nav Link', `Theme=${theme}, State=${i === 1 ? 'Current' : 'Default'}`, t)) })] }),
        };
      }),
      ...THEMES.flatMap((theme) =>
        (['Open', 'Collapsed'] as const).map((state) => {
          const s = side(theme);
          const open = state === 'Open';
          const bar = F({ name: 'Bar', dir: 'H', fillW: true, pad: [12, 24, 12, 24], gap: 8, cross: 'CENTER', fill: ref(`local-navigation/on-${s}/bg`), children: [text('Treatment', `local-navigation/on-${s}/text`, 'default', { name: 'Section', prop: 'Section', strong: true, fillW: true }), icon(open ? 'chevron-up' : 'chevron-down', `local-navigation/on-${s}/icon`)] });
          if (!open) matrixRow('section', ['Local Navigation', theme, 'Mobile bar'], { bg: `local-navigation/on-${s}/bg`, text: `local-navigation/on-${s}/text`, icon: `local-navigation/on-${s}/icon` }, s);
          return { name: `Device=Mobile, Theme=${theme}, State=${state}`, root: F({ dir: 'V', w: 390, children: [bar, ...(open ? [F({ name: 'Panel', dir: 'V', fillW: true, pad: [8, 24, 16, 24], fill: ref('local-navigation/panel-bg'), stroke: stroke(`local-navigation/on-${s}/indicator`, 1, 'bottom'), children: [F({ name: 'Mobile links', slot: 'Mobile links', dir: 'V', fillW: true, children: LOCAL.map((t, i) => inst(S, '_Local Nav Item', `State=${i === 1 ? 'Current' : 'Default'}`, t, { fillW: true })) })] })] : [])] }) };
        }),
      ),
    ],
    properties: [{ name: 'Section', type: 'TEXT', value: 'Treatment' }, { name: 'Links', type: 'SLOT', value: '', page: S, preferred: ['_Local Nav Link'] }, { name: 'Mobile links', type: 'SLOT', value: '', page: S, preferred: ['_Local Nav Item'] }],
    grid: { cols: ['Theme', 'State'] },
    captions: true,
    backdrop: darkBackdrop,
  };

  // ================================================================ Right Rail
  const R = ctx.pages.rightRail;
  const railItem: TreeSet = {
    page: R,
    name: '_Right Rail Item',
    description: 'Private building block of Right Rail: a related article or resource with an image, a caption, a heading, a short summary and a link, closed by a divider.',
    props: [{ name: 'Device', values: ['Desktop', 'Mobile'] }],
    variants: (['Desktop', 'Mobile'] as const).map((device) => {
      const w = device === 'Desktop' ? 416 : 342;
      return {
        name: `Device=${device}`,
        root: F({
          dir: 'V',
          w,
          gap: 16,
          children: [
            F({ name: 'Image', dir: 'V', fillW: true, h: device === 'Desktop' ? 234 : 192, fill: ref('right-rail/media'), radius: card, visibleProp: 'Image' }),
            F({ name: 'Content', dir: 'V', fillW: true, gap: 8, children: [text('ARTICLE', 'right-rail/caption', 'small', { name: 'Caption', strong: true, visibleProp: 'Caption' }), { t: 'text', name: 'Heading', text: 'Managing side effects at home', style: 'Desktop/Heading 4', fill: ref('right-rail/heading'), fillW: true, prop: 'Heading' }, text('Simple steps that help, and when to call your doctor.', 'right-rail/text', 'default', { name: 'Body', fillW: true }), inst(ctx.pages.link, 'Link', 'Theme=Light, Size=Regular, State=Default, Icon position=Trailing', 'Read the article')] }),
            divider('right-rail/divider'),
          ],
        }),
      };
    }),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Managing side effects at home' }, { name: 'Image', type: 'BOOLEAN', value: true }, { name: 'Caption', type: 'BOOLEAN', value: true }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('rail', ['_Right Rail Item', 'Caption'], { bg: 'right-rail/bg', text: 'right-rail/caption' }, 'light');
  matrixRow('rail', ['_Right Rail Item', 'Heading'], { bg: 'right-rail/bg', text: 'right-rail/heading' }, 'light');
  matrixRow('rail', ['_Right Rail Item', 'Body'], { bg: 'right-rail/bg', border: 'right-rail/divider', text: 'right-rail/text' }, 'light');
  const rail: TreeSet = {
    page: R,
    name: 'Right Rail',
    description: 'Related content beside the main column (Desktop) or after it (Mobile): a heading and a slot of _Right Rail Item instances. Two or three items; put the most useful first.',
    props: [{ name: 'Device', values: ['Desktop', 'Mobile'] }],
    variants: (['Desktop', 'Mobile'] as const).map((device) => {
      const desk = device === 'Desktop';
      const slot = desk ? 'Desktop content' : 'Mobile content';
      return { name: `Device=${device}`, root: F({ dir: 'V', w: desk ? 464 : 390, pad: desk ? [48, 24, 48, 24] : [32, 24, 32, 24], gap: 16, fill: ref('right-rail/bg'), children: [{ t: 'text', name: 'Section heading', text: 'Related articles', style: 'Desktop/Heading 3', fill: ref('right-rail/heading'), fillW: true, prop: 'Heading' }, F({ name: slot, slot, dir: 'V', fillW: true, gap: 24, children: [1, 2].map(() => inst(R, '_Right Rail Item', `Device=${device}`, undefined, { fillW: true })) })] }) };
    }),
    properties: [{ name: 'Heading', type: 'TEXT', value: 'Related articles' }, { name: 'Desktop content', type: 'SLOT', value: '', page: R, preferred: ['_Right Rail Item'] }, { name: 'Mobile content', type: 'SLOT', value: '', page: R, preferred: ['_Right Rail Item'] }],
    grid: { cols: ['Device'] },
    captions: true,
  };
  matrixRow('rail', ['Right Rail', 'Heading'], { bg: 'right-rail/bg', text: 'right-rail/heading' }, 'light');

  // ================================================================ Footer
  const FT = ctx.pages.footer;
  const SOCIAL: [string, string, string][] = [
    ['facebook', 'Facebook', 'f'],
    ['x', 'X', 'X'],
    ['youtube', 'YouTube', 'YT'],
    ['instagram', 'Instagram', 'IG'],
  ];
  const social: TreeSet = {
    page: FT,
    name: '_Social Icons',
    description: 'Private building block of Footer: the brand’s social accounts, 32px each. The glyphs are placeholders: replace them with each network’s official logo. Light uses the networks’ colors; Dark is single-color.',
    props: [{ name: 'Theme', values: [...THEMES] }],
    variants: THEMES.map((theme) => {
      const dark = theme === 'Dark';
      return { name: `Theme=${theme}`, root: F({ dir: 'H', gap: 24, cross: 'CENTER', children: SOCIAL.map(([id, name, glyph]) => F({ name, dir: 'H', w: 32, h: 32, main: 'CENTER', cross: 'CENTER', radius: lit(16), fill: ref(dark ? 'footer/on-dark/social' : `footer/on-light/social-${id}`), children: [text(glyph, dark ? 'footer/on-dark/social-glyph' : 'footer/on-light/social-glyph', 'small', { name: 'Glyph', strong: true })] })) }) };
    }),
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop,
  };
  for (const [id, name] of SOCIAL) matrixRow('footer', ['_Social Icons', `Light · ${name}`], { bg: `footer/on-light/social-${id}`, text: 'footer/on-light/social-glyph' }, 'light', true);
  matrixRow('footer', ['_Social Icons', 'Dark'], { bg: 'footer/on-dark/social', text: 'footer/on-dark/social-glyph' }, 'dark', true);

  const CATS: [string, string[]][] = [
    ['About the condition', ['What it is', 'Symptoms', 'Diagnosis', 'Living with it']],
    ['Treatment', ['How it works', 'Results', 'Side effects', 'Dosing']],
    ['Savings & support', ['Savings card', 'Nurse support', 'Insurance help', 'Refills']],
    ['Resources', ['Downloads', 'Videos', 'FAQs', 'Find a doctor']],
    ['About us', ['Our company', 'Careers', 'News', 'Contact']],
  ];
  const category: TreeSet = {
    page: FT,
    name: '_Category Menu',
    description: 'Private building block of the Footer site map: a category and its pages (Text Link instances). Parent shows the category alone (Mobile, or a category with no pages).',
    props: [
      { name: 'Type', values: ['Parent with Children', 'Parent'] },
      { name: 'Theme', values: [...THEMES] },
    ],
    variants: (['Parent with Children', 'Parent'] as const).flatMap((type) =>
      THEMES.map((theme) => {
        const s = side(theme);
        return { name: `Type=${type}, Theme=${theme}`, root: F({ dir: 'V', w: 178, gap: 16, children: [text('Category', `footer/on-${s}/text`, 'default', { name: 'Category', prop: 'Category', strong: true, fillW: true }), ...(type === 'Parent with Children' ? (CATS[1]?.[1] ?? []).map((t) => textLink(theme, t)) : [])] }) };
      }),
    ),
    properties: [{ name: 'Category', type: 'TEXT', value: 'Category' }],
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop,
  };
  const LEGAL = ['Privacy policy', 'Terms of use', 'Cookie settings', 'Contact us', 'Report an adverse event'];
  const footerLinks: TreeSet = {
    page: FT,
    name: '_Footer Links',
    description: 'Private building block of Footer: the legal and contact links every page carries (Text Link instances). Desktop in a row, Mobile stacked.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'Theme', values: [...THEMES] },
    ],
    variants: (['Desktop', 'Mobile'] as const).flatMap((device) => THEMES.map((theme) => ({ name: `Device=${device}, Theme=${theme}`, root: F({ dir: device === 'Desktop' ? 'H' : 'V', gap: device === 'Desktop' ? 32 : 16, children: LEGAL.map((t) => textLink(theme, t)) }) }))),
    grid: { cols: ['Theme'] },
    captions: true,
    backdrop: darkBackdrop,
  };
  const footer: TreeSet = {
    page: FT,
    name: 'Footer',
    description: 'Every page ends here. Extended adds the site map above the footer; Condensed is for short flows (sign-up, HCP gate). The legal line and job code are required; the social icons are optional.',
    props: [
      { name: 'Device', values: ['Desktop', 'Mobile'] },
      { name: 'Theme', values: [...THEMES] },
      { name: 'Layout', values: ['Extended', 'Condensed'] },
    ],
    variants: (['Desktop', 'Mobile'] as const).flatMap((device) =>
      THEMES.flatMap((theme) =>
        (['Extended', 'Condensed'] as const).map((layout) => {
          const s = side(theme);
          const desk = device === 'Desktop';
          const pad: [number, number, number, number] = desk ? [48, 120, 48, 120] : [32, 24, 32, 24];
          const sitemap = F({ name: 'Site map', dir: desk ? 'H' : 'V', fillW: true, pad, gap: desk ? 32 : 24, fill: ref(s === 'light' ? 'footer/sitemap-bg' : 'footer/on-dark/bg'), stroke: stroke(s === 'light' ? 'footer/sitemap-border' : 'footer/on-dark/divider', 1, 'bottom'), children: CATS.map(([c]) => inst(FT, '_Category Menu', `Type=${desk ? 'Parent with Children' : 'Parent'}, Theme=${theme}`, c)) });
          const elements = F({
            name: 'Footer elements',
            dir: 'V',
            fillW: true,
            pad,
            gap: 24,
            fill: ref(`footer/on-${s}/bg`),
            children: [
              F({ name: 'Logo bar', dir: desk ? 'H' : 'V', fillW: true, gap: 24, main: desk ? 'SPACE_BETWEEN' : 'MIN', cross: desk ? 'CENTER' : 'MIN', children: [inst(H, '_Logo', `Size=${desk ? 'Large' : 'Small'}, Theme=${theme}`), inst(FT, '_Social Icons', `Theme=${theme}`, undefined, { visibleProp: 'Social' })] }),
              divider(`footer/on-${s}/divider`),
              inst(FT, '_Footer Links', `Device=${device}, Theme=${theme}`),
              F({ name: 'Small print', dir: 'V', fillW: true, gap: 8, children: [text(`This site is intended for US residents only. © ${ctx.brand}. All rights reserved.`, `footer/on-${s}/text`, 'small', { name: 'Legal', fillW: true }), text('US-XXXX-0000 12/26', `footer/on-${s}/text`, 'small', { name: 'Job code', prop: 'Job code' })] }),
            ],
          });
          if (desk && layout === 'Extended') {
            matrixRow('footer', ['Footer', theme, 'Site map'], { bg: s === 'light' ? 'footer/sitemap-bg' : 'footer/on-dark/bg', border: s === 'light' ? 'footer/sitemap-border' : 'footer/on-dark/divider', text: `footer/on-${s}/text` }, s);
            matrixRow('footer', ['Footer', theme, 'Small print'], { bg: `footer/on-${s}/bg`, border: `footer/on-${s}/divider`, text: `footer/on-${s}/text` }, s);
          }
          return { name: `Device=${device}, Theme=${theme}, Layout=${layout}`, root: F({ dir: 'V', w: desk ? 1440 : 390, children: [...(layout === 'Extended' ? [sitemap] : []), elements] }) };
        }),
      ),
    ),
    properties: [{ name: 'Social', type: 'BOOLEAN', value: true }, { name: 'Job code', type: 'TEXT', value: 'US-XXXX-0000 12/26' }],
    grid: { cols: ['Theme', 'Layout'] },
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
        audit: [...audit, ['Contrast', `${c.pass} of ${c.checked} text/background pairs meet WCAG AA (4.5:1). ${c.pass === c.checked ? 'All pass.' : 'Fix the failing pairs in the brand theme before approval.'} Logos are exempt (WCAG 1.4.3).`], ['Mode resolution', `Component has one mode; it aliases Color, which has one mode per brand (${ctx.brandModes.join(', ')}). Set the brand on a frame and the component follows.`]],
        hexOf: (v) => {
          const val = Object.values(v.valuesByMode)[0];
          if (v.type !== 'COLOR' || !val || !('alias' in val)) return null;
          return ctx.hex(val.alias.collection as Coll, val.alias.name);
        },
      }),
    };
  };
  const slotNote: [string, string] = ['Slots', 'Slot properties hold building blocks instead of a fixed number of toggled copies: select the slot in an instance and add, remove or reorder its items. The preferred items are listed on the property.'];
  const pages: FamilyPage[] = [
    wb(
      'header',
      'Header',
      H,
      [logo, headerLink, metaLink, hamburgerLink, hamburger, globalNav, metaNav],
      ['nav-link', 'global-nav', 'meta-nav', 'hamburger-nav', 'hamburger-nav-links'],
      [
        ['Global Navigation', 'Desktop', '1440 px; logo bar 16 / 120 padding, menu bar 0 / 120, links 32 px apart', 'Mixed', 'Content width 1200 px, as the Desktop grid'],
        ['Global Navigation', 'Mobile', '390 × 64 px bar, 8 / 24 padding; Open adds the Hamburger Menu', 'Mixed', 'Search and menu icons 24 px, 16 px apart'],
        ['_Header Link', 'Label / underline', mono('Typography / body/default · font-weight/cta'), 'Variables', '16 / 24 bold; 3 px underline on hover and for the current section'],
        ['_Meta Nav Link', 'Label', mono('Typography / body/small'), 'Variables', '14 / 22; external icon 16 px'],
        ['_Hamburger Link', 'Row', '390 × 48 px, 12 / 24 padding', 'Mixed', 'Chevron 24 px; focus ring inside'],
        ['_Logo', 'Placeholder', 'Large 200 × 56 · Small 140 × 40', 'Literal', 'Replace the content once; keep the frame'],
      ],
      [
        ['Order', 'Meta Navigation sits above Global Navigation. Prescribing Information and the Medication Guide stay one click away on every page.'],
        ['Keyboard', 'Menus open on Enter or Space, not on hover alone; Escape closes them and returns focus to the item.'],
        ['Mobile', 'The menu button has an accessible name (“Menu”) and aria-expanded; the menu traps focus while open.'],
      ],
    ),
    wb(
      'section',
      'Section navigation',
      S,
      [breadcrumbLink, breadcrumb, inpageLink, inpage, localLink, localItem, localNav],
      ['breadcrumb', 'in-page-nav', 'local-navigation'],
      [
        ['Breadcrumb', 'Bar', 'Desktop 1440 px, 4 / 120 padding · Mobile 390 px, one link back', 'Mixed', 'Links 8 px apart'],
        ['_Breadcrumb Link', 'Label', mono('Typography / body/small'), 'Variables', 'Underlined links; Current is bold, not a link'],
        ['Inpage Nav', 'Bar', '1440 px, links 8 px apart; Mobile 390 px, scrolls sideways', 'Mixed', '1 px divider under the bar'],
        ['_Inpage Nav Link', 'Link', '12 px padding; active 3 px indicator', 'Variables', 'Label 16 / 24'],
        ['Local Navigation', 'Desktop', '1440 px, 0 / 120 padding, section name then the Links slot (24 px gap)', 'Slot', 'Mobile: bar 12 / 24, panel with the Mobile links slot'],
        ['_Local Nav Item', 'Row', '342 px, 12 px vertical padding, chevron 24 px', 'Mixed', 'Current: 3 px indicator on the left'],
      ],
      [
        ['Which one', 'Breadcrumb shows where the page sits; Local Navigation lists the pages of a section; Inpage Nav jumps within one long page.'],
        ['Current page', 'Mark it with aria-current="page" (Breadcrumb, Local Navigation) or "location" (Inpage Nav), not by color alone: it is also bold.'],
        slotNote,
      ],
    ),
    wb(
      'rail',
      'Right Rail',
      R,
      [railItem, rail],
      ['right-rail'],
      [
        ['Right Rail', 'Container', 'Desktop 464 px, 48 / 24 padding · Mobile 390 px, 32 / 24', 'Mixed', 'Heading 3, then the slot (items 24 px apart)'],
        ['_Right Rail Item', 'Item', 'Desktop 416 px · Mobile 342 px; image 234 / 192 px', 'Literal', 'Caption, Heading 4, body, Link, divider'],
        ['_Right Rail Item', 'Image radius', mono('Shape / radius/card'), 'Variable', 'Image placeholder bound to right-rail/media'],
      ],
      [['Placement', 'Desktop: beside the main column. Mobile: after the main content, never before it.'], slotNote],
    ),
    wb(
      'footer',
      'Footer',
      FT,
      [social, category, footerLinks, footer],
      ['footer'],
      [
        ['Footer', 'Site map', 'Desktop 48 / 120 padding, categories 178 px, 32 px apart · Mobile stacked', 'Mixed', 'Extended layout only'],
        ['Footer', 'Footer elements', 'Desktop 48 / 120 padding, 24 px gap · Mobile 32 / 24', 'Mixed', 'Logo bar, divider, links, small print'],
        ['_Category Menu', 'Type', mono('Typography / body/default · font-weight/cta'), 'Variables', 'Pages are Text Link (Small) instances, 16 px apart'],
        ['_Social Icons', 'Icons', '32 px, 24 px apart', 'Variables', 'Placeholder glyphs: use the networks’ official logos'],
      ],
      [
        ['Required', 'The legal line and the job code appear on every page, in every layout; do not hide them to save space.'],
        ['Adverse events', 'Keep “Report an adverse event” in the footer links on every brand site.'],
      ],
    ),
  ];
  return { variables, pages };
}

/** This file's Component variables: each name and the Color or System variable it aliases. The code export writes the same (componentColors.ts). */
export const NAVIGATION_COMPONENT_COLORS: readonly (readonly [string, readonly [string, string]])[] = TOKENS;
