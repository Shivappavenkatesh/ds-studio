/**
 * The MVP journey (Phase 1): Intake → Discover → Consolidate → Foundations → Components → Brands
 * → Approve → Pilot → Deliver. Everything here is derived from the Discovery and the team's
 * decisions, so a real capture and the sample clients run through the same logic. Pure, no DOM.
 */

import { KIND_META, KINDS, PAGE_TYPES, SITE_TYPES, emailSite, hostOf, isEmailUrl, pagePath, sampleCapture, aggregate, siteLabel, type Discovery, type Kind, type Layer, type PageSum, type SampleSite, type SiteInput, type Variant } from './discovery.ts';

export type Step = 'intake' | 'discover' | 'consolidate' | 'foundations' | 'components' | 'brands' | 'approve' | 'pilot' | 'deliver';
export const STEPS: { id: Step; label: string }[] = [
  { id: 'intake', label: 'Intake' },
  { id: 'discover', label: 'Discover' },
  { id: 'consolidate', label: 'Consolidate' },
  { id: 'foundations', label: 'Foundations' },
  { id: 'components', label: 'Components' },
  { id: 'brands', label: 'Brands' },
  { id: 'approve', label: 'Approve' },
  { id: 'pilot', label: 'Pilot' },
  { id: 'deliver', label: 'Deliver' },
];
export type MvpRoute = 'overview' | 'intake' | 'discover' | 'consolidate' | 'system' | 'color' | 'type' | 'space' | 'components' | 'component' | 'brands' | 'approve' | 'pilot' | 'deliver';
export const MVP_ROUTES: MvpRoute[] = ['overview', 'intake', 'discover', 'consolidate', 'system', 'color', 'type', 'space', 'components', 'component', 'brands', 'approve', 'pilot', 'deliver'];
export const ROUTE_STEP: Record<MvpRoute, Step | null> = {
  overview: null,
  intake: 'intake',
  discover: 'discover',
  consolidate: 'consolidate',
  system: 'foundations',
  color: 'foundations',
  type: 'foundations',
  space: 'foundations',
  components: 'components',
  component: 'components',
  brands: 'brands',
  approve: 'approve',
  pilot: 'pilot',
  deliver: 'deliver',
};
export const STEP_ROUTE: Record<Step, MvpRoute> = { intake: 'intake', discover: 'discover', consolidate: 'consolidate', foundations: 'system', components: 'components', brands: 'brands', approve: 'approve', pilot: 'pilot', deliver: 'deliver' };

export interface Brand {
  id: string;
  name: string;
  area: string;
  hex: string;
}
export interface Reviewer {
  id: string;
  name: string;
  role: string;
  /** 'foundations' · 'components' · 'pharma' · 'brands' · 'pilot' · 'all', or a brand id. */
  scope: string[];
}
export interface Book {
  id: string;
  name: string;
  size: number;
  brand: string;
  pages?: number;
}
export type ItemStatus = 'draft' | 'review' | 'approved' | 'rejected';
export interface Comment {
  item: string;
  who: string;
  text: string;
}
export interface Pilot {
  page: string;
  built: boolean;
  checks: string[];
  signed: boolean;
}
/** Channels the system is built for. Web is always on; the others are Phase 2. */
export type Channel = 'web' | 'email';
export const CHANNELS: { id: Channel | 'app' | 'print' | 'clm'; label: string; desc: string; ready: boolean }[] = [
  { id: 'web', label: 'Web', desc: 'Responsive sites: desktop, tablet and mobile', ready: true },
  { id: 'email', label: 'Email', desc: 'HTML emails, including Veeva Approved Email templates', ready: true },
  { id: 'app', label: 'Mobile app', desc: 'iOS and Android apps', ready: false },
  { id: 'print', label: 'Print', desc: 'Leave-behinds, detail aids, CMYK', ready: false },
  { id: 'clm', label: 'Rep detail aid', desc: 'Veeva CLM iPad presentations', ready: false },
];
/** A folder, file or link of HTML email templates for one brand. */
export interface EmailSource {
  id: string;
  src: string;
  brand: string;
}
export interface FigmaSend {
  /** The project's pairing code: it stays the same across sends, and later sends reach the plugin as updates. */
  code: string;
  /** Which send under this code (1, 2, …), as the server counts them. */
  rev?: number;
  version: number;
  ops: number;
  sentAt: string;
  pulled?: boolean;
  report?: { file: string; done: number; skipped: number; failed: number; warnings: number; checked: number; mismatches: number; rev?: number; at: string };
  /** Component id → fingerprint of what this send drew. */
  sent?: Record<string, string>;
  /** Component id → fingerprint confirmed in Figma by the plugin's last report. */
  applied?: Record<string, string>;
  /** The Figma file the plugin last applied to. */
  file?: string;
  /** When the plugin last reported edits made in Figma (so each report is merged once). */
  changesAt?: string;
}
/**
 * Accepted edits, keyed like the plugin's baseline: `var:<Collection>/<name>@<mode>` → "#HEX", a number or
 * "→<Collection>/<name>" (an alias); `font:heading` → a family; `comp:<set>|<variant>|<path>|<field>` → a value.
 */
export type Edits = Record<string, string>;
export interface FigmaEdit {
  /** `${key}=${to}`: a new value for the same thing is a new edit. */
  id: string;
  key: string;
  kind: 'variable' | 'textStyle' | 'component';
  label: string;
  from: string;
  to: string;
  set?: string;
  variant?: string;
  /** The review item it belongs to (f-color, b-<brand>, c-<component>…), which goes back to review when it is accepted. */
  item: string;
  /** Regulated (safety colors and shapes, legal type, ISI/safety/reference components): it can only be reverted. */
  locked: boolean;
  /** A change to a component's layers: it cannot become a value, so accepting means keeping Figma's drawing. */
  structure: boolean;
  state: 'open' | 'accepted' | 'rejected';
  at: string;
  decidedAt?: string;
  file?: string;
}
const editNum = (e: Edits | undefined, key: string): number | undefined => {
  const v = e?.[key];
  return v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined;
};
const editHex = (e: Edits | undefined, key: string): string | undefined => {
  const v = e?.[key];
  return v && /^#[0-9A-F]{6}$/i.test(v) ? v.toUpperCase() : undefined;
};
export const typeSlug = (token: string) => token.replace(/\./g, '-'); // body.large → body-large

export interface CaptureRun {
  job: string;
  state: 'running' | 'failed';
  pages: number;
  /** Pages captured so far, by site host (or email://brand). */
  perSite: Record<string, number>;
  last: string;
  error?: string;
  startedAt: string;
  max: number;
}
/** What the capture tool is asked to do, from intake: the sites, the emails and the crawl settings. */
export function captureRequest(m: MvpState): { sites: SiteInput[]; emails: { src: string; brand: string }[]; max: number; robots: boolean; hcpGate: boolean } {
  return {
    sites: m.sites.map(({ url, type, brand }) => ({ url, type, brand })),
    emails: hasEmail(m) ? emailsOf(m).map(({ src, brand }) => ({ src, brand })) : [],
    max: m.crawlOpts.includes('links') ? 40 : 1,
    robots: m.crawlOpts.includes('robots'),
    hcpGate: m.crawlOpts.includes('hcp-gate'),
  };
}

export interface MvpState {
  industry: string;
  /** Missing in projects saved before channels existed: web only. */
  channels?: Channel[];
  emails?: EmailSource[];
  brands: Brand[];
  reviewers: Reviewer[];
  books: Book[];
  sites: SiteInput[];
  optional: { id: string; kind: 'uikit' | 'docs' | 'library'; name: string }[];
  inspiration: string[];
  crawlOpts: string[];
  /** Key into SAMPLES: this client's discovery is generated sample data. */
  sample?: string;
  /** 0–100 while the sample crawl runs. */
  crawl?: number;
  discovery?: Discovery;
  decisions: Record<string, 'keep' | 'merge'>;
  consolidated: boolean;
  status: Record<string, ItemStatus>;
  comments: Comment[];
  pilot?: Pilot;
  /** The last library sent to Figma, and what the plugin reported back. */
  figma?: FigmaSend;
  /** A capture running on the local DS Studio server (cleared once its results are imported). */
  capture?: CaptureRun;
  /** Edits made by hand in the paired Figma file, as the plugin reported them, and what the team decided. */
  figmaEdits?: FigmaEdit[];
  /** Accepted edits: they override the generated system everywhere (screens, deliverables, Figma). See Edits. */
  edits?: Edits;
  /** Component sets whose drawing the team chose to keep as edited in Figma: DS Studio no longer redraws them. */
  figmaOwned?: string[];
  delivered: boolean;
  log: { at: string; text: string }[];
}

export const INDUSTRIES = ['Pharma & life sciences', 'Medical devices', 'Consumer health', 'Other'];
export const INSPIRATION = ['Material Design', 'Carbon', 'Fluent', 'Polaris'];
export const CRAWL_OPTS: { id: string; label: string }[] = [
  { id: 'links', label: 'Follow links within each site' },
  { id: 'hcp-gate', label: 'Pass the “I am a healthcare professional” gate on HCP pages' },
  { id: 'robots', label: 'Respect robots.txt' },
  { id: 'pdfs', label: 'Include PDFs and downloadable PI' },
];

export function newMvp(brands: Brand[], reviewers: Reviewer[], industry = INDUSTRIES[0] as string): MvpState {
  return { industry, brands, reviewers, books: [], sites: [], optional: [], inspiration: [], crawlOpts: ['links', 'hcp-gate', 'robots'], decisions: {}, consolidated: false, status: {}, comments: [], delivered: false, log: [] };
}
export function log(m: MvpState, text: string, at = new Date().toTimeString().slice(0, 5)): void {
  m.log = [{ at, text }, ...m.log].slice(0, 40);
}
export const brandName = (m: MvpState, id: string) => m.brands.find((b) => b.id === id)?.name ?? id;
export const channelsOf = (m: MvpState): Channel[] => ['web', ...(m.channels ?? []).filter((c) => c !== 'web')];
export const hasEmail = (m: MvpState) => channelsOf(m).includes('email');
export const emailsOf = (m: MvpState): EmailSource[] => m.emails ?? [];
export const intakeReady = (m: MvpState) => m.books.length > 0 && m.sites.length > 0;

// ---------------------------------------------------------------- consolidation
const ROLE_NAMES: Record<string, string> = {
  'button|filled': 'Primary button',
  'button|outline': 'Secondary button',
  'button|text': 'Tertiary button',
  'button|danger': 'Danger button',
  'card|feature': 'Feature card',
  'card|content': 'Content card',
  'card|reference': 'Reference card',
  'input|text': 'Text field',
  'input|search': 'Search field',
  'dropdown|select': 'Dropdown',
  'checkbox|checkbox': 'Checkbox',
  'checkbox|radio': 'Radio',
  'tabs|pill': 'Tabs · pill',
  'tabs|underline': 'Tabs · underline',
  'accordion|accordion': 'Accordion',
  'table|data': 'Data table',
  'table|comparison': 'Comparison table',
  'navigation|header': 'Global header',
  'navigation|portal-header': 'HCP portal header',
  'navigation|footer': 'Footer',
  'modal|dialog': 'Dialog',
  'modal|exit': 'Exit dialog',
  'isi|pinned': 'ISI · pinned tray',
  'isi|inline': 'ISI · inline section',
  'safety|boxed-warning': 'Boxed warning',
  'safety|callout': 'Safety callout',
  'references|list': 'Reference list',
  'hcp-gate|interstitial': 'HCP verification gate',
  'clinical|chart': 'Efficacy chart',
  'clinical|study-design': 'Study design',
  'clinical|endpoint-stat': 'Endpoint stat',
};
export const roleName = (kind: Kind, role: string) => ROLE_NAMES[`${kind}|${role}`] ?? `${KIND_META[kind].label.replace(/s$/, '')} · ${role}`;

export interface Group {
  id: string;
  kind: Kind;
  role: string;
  name: string;
  layer: Layer;
  variants: Variant[];
  pages: number;
  /** Rarely used: the team decides whether it stays its own component or merges into `into`. */
  decide?: { into: string; intoName: string };
}
/** Pages on which any of these variants appear. */
function pagesWith(d: Discovery, ids: Set<string>): PageSum[] {
  return d.pages.filter((p) => p.variants.some((v) => ids.has(v)));
}
export const TINY_PAGES = 3;

/** Variants grouped by what they are for (kind + role): the duplication map. */
export function groups(d: Discovery): Group[] {
  const by = new Map<string, Variant[]>();
  for (const v of d.variants) by.set(`${v.kind}|${v.role}`, [...(by.get(`${v.kind}|${v.role}`) ?? []), v]);
  const out: Group[] = [...by.entries()].map(([id, vs]) => {
    const v0 = vs[0] as Variant;
    return { id, kind: v0.kind, role: v0.role, name: roleName(v0.kind, v0.role), layer: KIND_META[v0.kind].layer, variants: vs, pages: pagesWith(d, new Set(vs.map((v) => v.id))).length };
  });
  for (const g of out) {
    const sib = out.filter((x) => x.kind === g.kind && x.id !== g.id).sort((a, b) => b.pages - a.pages)[0];
    if (sib && g.layer === 'core' && g.pages <= TINY_PAGES && sib.pages > g.pages) g.decide = { into: sib.id, intoName: sib.name };
  }
  return out.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || b.pages - a.pages);
}
export const undecided = (m: MvpState, d: Discovery) => groups(d).filter((g) => g.decide && !m.decisions[g.id]);

export interface Component {
  id: string;
  name: string;
  kind: Kind;
  role: string;
  layer: Layer;
  variants: Variant[];
  pages: number;
}
/** The proposed components once the team's keep/merge decisions are applied. */
export function components(m: MvpState, d: Discovery): Component[] {
  const gs = groups(d);
  const merged = gs.filter((g) => g.decide && m.decisions[g.id] === 'merge');
  return gs
    .filter((g) => !merged.includes(g))
    .map((g) => {
      const extra = merged.filter((x) => x.decide?.into === g.id).flatMap((x) => x.variants);
      const variants = [...g.variants, ...extra];
      return { id: g.id, name: g.name, kind: g.kind, role: g.role, layer: g.layer, variants, pages: extra.length ? pagesWith(d, new Set(variants.map((v) => v.id))).length : g.pages };
    });
}
/** Which component replaces a found variant. */
export function componentFor(m: MvpState, d: Discovery, variantId: string): Component | undefined {
  return components(m, d).find((c) => c.variants.some((v) => v.id === variantId));
}

// ---------------------------------------------------------------- foundations
export type Family = 'neutral' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple';
const FAMILY_LABEL: Record<Family, string> = { neutral: 'grey', red: 'red', orange: 'orange', yellow: 'yellow', green: 'green', teal: 'teal', blue: 'blue', purple: 'purple' };
export function hsl(hex: string): { h: number; s: number; l: number } {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const dd = max - min;
  if (!dd) return { h: 0, s: 0, l };
  const s = dd / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / dd) % 6 : max === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}
export function family(hex: string): Family {
  const { h, s, l } = hsl(hex);
  if (s < 0.18 || l > 0.96 || l < 0.2) return 'neutral';
  if (h < 15 || h >= 345) return 'red';
  if (h < 45) return 'orange';
  if (h < 65) return 'yellow';
  if (h < 160) return 'green';
  if (h < 195) return 'teal';
  if (h < 255) return 'blue';
  return 'purple';
}
export function mix(hex: string, t: number, to: number): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${c.map((v) => Math.round(v + (to - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
export const RAMP_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
/** Ten steps with the brand color kept exactly at 600. */
export function ramp(hex: string): string[] {
  return ([[0.92, 255], [0.8, 255], [0.62, 255], [0.44, 255], [0.24, 255], [0.1, 255], [0, 0], [0.18, 0], [0.36, 0], [0.54, 0]] as const).map(([t, to]) => mix(hex, t, to));
}

export interface Ramp {
  id: 'primary' | 'secondary' | 'neutral' | 'danger' | 'warning' | 'success';
  name: string;
  base: string;
  steps: string[];
  found: string[];
  pages: number;
}
export interface ColorPlan {
  found: number;
  ramps: Ramp[];
  removed: { hex: string; pages: number }[];
  /** Further brand colors: they become brand themes, not core ramps. */
  brandOnly: { hex: string; pages: number }[];
}
const STATUS_DEFAULT = { danger: '#B42318', warning: '#B54708', success: '#067647', neutral: '#5E6B7D' };
/** `prefer`: the corporate brand color, so the core primary follows the master brand. */
export function colorPlan(d: Discovery, prefer?: string, edits?: Edits): ColorPlan {
  const total = Math.max(1, d.pages.length);
  const removed = d.colors.filter((c) => c.pages <= 2);
  const kept = d.colors.filter((c) => c.pages > 2);
  const fams = new Map<Family, typeof kept>();
  for (const c of kept) fams.set(family(c.hex), [...(fams.get(family(c.hex)) ?? []), c]);
  const uses = (f: Family) => (fams.get(f) ?? []).reduce((n, c) => n + c.uses, 0);
  const pagesOf = (f: Family) => Math.max(0, ...(fams.get(f) ?? []).map((c) => c.pages));
  const pf = prefer ? family(prefer) : undefined;
  const brandFams = ([...fams.keys()].filter((f) => f !== 'neutral' && pagesOf(f) >= total * 0.1) as Family[]).sort((a, b) => (b === pf ? 1 : 0) - (a === pf ? 1 : 0) || uses(b) - uses(a));
  const top = (f: Family) => (fams.get(f) ?? []).slice().sort((a, b) => b.uses - a.uses)[0];
  const mk = (id: Ramp['id'], name: string, f: Family | undefined, fallback: string): Ramp => {
    const list = f ? (fams.get(f) ?? []) : [];
    const base = f ? (top(f)?.hex ?? fallback) : fallback;
    return { id, name, base, steps: ramp(base), found: list.map((c) => c.hex), pages: f ? pagesOf(f) : 0 };
  };
  const [p1, p2, ...more] = brandFams;
  const status = (f: Family) => (fams.has(f) && !brandFams.includes(f) ? f : undefined);
  const ramps = [
    mk('primary', 'Primary', p1, '#1F5FA8'),
    mk('secondary', 'Secondary', p2, p1 ? (top(p1)?.hex ?? '#1F5FA8') : '#1F5FA8'),
    mk('neutral', 'Neutral', 'neutral', STATUS_DEFAULT.neutral),
    mk('danger', 'Danger', status('red'), STATUS_DEFAULT.danger),
    mk('warning', 'Warning', status('orange') ?? status('yellow'), STATUS_DEFAULT.warning),
    mk('success', 'Success', status('green'), STATUS_DEFAULT.success),
  ];
  // Neutral ramp: anchor on a mid grey rather than white.
  const neutral = ramps[2] as Ramp;
  const mid = (fams.get('neutral') ?? []).filter((c) => hsl(c.hex).l > 0.25 && hsl(c.hex).l < 0.6).sort((a, b) => b.uses - a.uses)[0];
  neutral.base = mid?.hex ?? STATUS_DEFAULT.neutral;
  neutral.steps = ramp(neutral.base);
  // Steps edited in Figma and accepted: the edited step wins; an edited 600 is the ramp's new base.
  for (const r of ramps) {
    r.steps = r.steps.map((h, i) => editHex(edits, `var:Primitives/${r.id}/${RAMP_STEPS[i]}@Value`) ?? h);
    r.base = editHex(edits, `var:Primitives/${r.id}/600@Value`) ?? r.base;
  }
  return { found: d.colors.length, ramps, removed: removed.map((c) => ({ hex: c.hex, pages: c.pages })), brandOnly: more.map((f) => ({ hex: top(f)?.hex ?? '', pages: pagesOf(f) })) };
}
export const familyLabel = (hexes: string[]) => {
  const fs = [...new Set(hexes.map(family))].map((f) => FAMILY_LABEL[f]);
  return fs.join(' and ');
};

/**
 * Layouts: the three web breakpoints, plus email when that channel is on. Every responsive token
 * (type sizes, grid, section spacing) has one value per layout, and becomes one Figma variable mode.
 */
export type LayoutId = 'desktop' | 'tablet' | 'mobile' | 'email';
export interface Layout {
  id: LayoutId;
  label: string;
  /** Viewport this layout starts at, in px. */
  min: number;
  /** Width of the Figma frame that shows it. */
  frame: number;
  columns: number;
  gutter: number;
  margin: number;
  maxWidth: number;
  /** Space between page sections. */
  section: number;
  note: string;
}
export const LAYOUTS: Layout[] = [
  { id: 'desktop', label: 'Desktop', min: 1200, frame: 1440, columns: 12, gutter: 24, margin: 120, maxWidth: 1200, section: 96, note: '≥ 1200 · 12 columns · 1200 max' },
  { id: 'tablet', label: 'Tablet', min: 768, frame: 768, columns: 8, gutter: 24, margin: 32, maxWidth: 704, section: 64, note: '768–1199 · 8 columns' },
  { id: 'mobile', label: 'Mobile', min: 0, frame: 375, columns: 4, gutter: 16, margin: 16, maxWidth: 343, section: 48, note: '< 768 · 4 columns' },
  { id: 'email', label: 'Email', min: 0, frame: 600, columns: 2, gutter: 20, margin: 24, maxWidth: 552, section: 32, note: '600 wide · 2 columns that stack on phones' },
];
export const layoutsOf = (m: MvpState): Layout[] =>
  LAYOUTS.filter((l) => l.id !== 'email' || hasEmail(m)).map((l) => {
    const e = (f: string) => editNum(m.edits, `var:Responsive/layout/${f}@${l.label}`);
    return { ...l, columns: e('columns') ?? l.columns, gutter: e('gutter') ?? l.gutter, margin: e('margin') ?? l.margin, maxWidth: e('max-width') ?? l.maxWidth, section: e('section') ?? l.section };
  });

type Size = [px: number, lh: number];
export const TYPE_STEPS: { token: string; px: number; lh: number; weight: 'Semi Bold' | 'Regular'; by: Record<LayoutId, Size> }[] = [
  { token: 'display', px: 40, lh: 48, weight: 'Semi Bold', by: { desktop: [40, 48], tablet: [36, 44], mobile: [32, 40], email: [32, 40] } },
  { token: 'heading.1', px: 32, lh: 40, weight: 'Semi Bold', by: { desktop: [32, 40], tablet: [28, 36], mobile: [26, 34], email: [26, 34] } },
  { token: 'heading.2', px: 26, lh: 34, weight: 'Semi Bold', by: { desktop: [26, 34], tablet: [24, 32], mobile: [22, 30], email: [22, 30] } },
  { token: 'heading.3', px: 21, lh: 28, weight: 'Semi Bold', by: { desktop: [21, 28], tablet: [20, 28], mobile: [19, 26], email: [20, 26] } },
  { token: 'heading.4', px: 17, lh: 24, weight: 'Semi Bold', by: { desktop: [17, 24], tablet: [17, 24], mobile: [17, 24], email: [18, 24] } },
  { token: 'body.large', px: 16, lh: 26, weight: 'Regular', by: { desktop: [16, 26], tablet: [16, 26], mobile: [16, 26], email: [17, 26] } },
  { token: 'body', px: 14, lh: 22, weight: 'Regular', by: { desktop: [14, 22], tablet: [14, 22], mobile: [15, 24], email: [16, 24] } },
  { token: 'small', px: 12, lh: 18, weight: 'Regular', by: { desktop: [12, 18], tablet: [12, 18], mobile: [13, 18], email: [14, 20] } },
  { token: 'legal', px: 11, lh: 16, weight: 'Regular', by: { desktop: [11, 16], tablet: [11, 16], mobile: [12, 16], email: [13, 18] } },
];
/** Email clients: web fonts fall back, and iOS Mail enlarges text under 13px. */
export const EMAIL_RULES = [
  'Max width 600px; two columns stack to one on phones.',
  'Web fonts fall back to Arial in Outlook and Gmail, so email text styles use Arial.',
  'Legal text is 13px minimum: iOS Mail enlarges anything smaller and breaks the layout.',
  'Buttons are “bulletproof”: a table cell with a link, at least 44px tall. Outlook squares the corners.',
  'The full ISI sits in the body after the main message, with a short safety summary above the fold.',
];
const nearest = (v: number, list: number[]) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), list[0] as number);
/** The type scale, with accepted Figma edits to sizes and line heights per layout. */
export function typeSteps(edits?: Edits): typeof TYPE_STEPS {
  if (!edits) return TYPE_STEPS;
  const label = (id: LayoutId) => LAYOUTS.find((l) => l.id === id)?.label ?? id;
  return TYPE_STEPS.map((t) => {
    const by = Object.fromEntries(
      (Object.keys(t.by) as LayoutId[]).map((id) => {
        const [px, lh] = t.by[id];
        return [id, [editNum(edits, `var:Responsive/font-size/${typeSlug(t.token)}@${label(id)}`) ?? px, editNum(edits, `var:Responsive/line-height/${typeSlug(t.token)}@${label(id)}`) ?? lh]];
      }),
    ) as Record<LayoutId, Size>;
    return { ...t, by, px: by.desktop[0], lh: by.desktop[1] };
  });
}
export function typePlan(d: Discovery, edits?: Edits) {
  const scale = typeSteps(edits);
  const steps = scale.map((s, i) => ({ ...s, replaces: d.sizes.filter((x) => nearest(x.px, TYPE_STEPS.map((t) => t.px)) === TYPE_STEPS[i]?.px).length }));
  return { found: d.sizes.length, fonts: d.fonts, steps, belowLegal: d.sizes.filter((s) => s.px < 11).map((s) => s.px), heading: edits?.['font:heading'] || (d.fonts[0]?.family ?? 'Inter') };
}
export const SPACE_STEPS = [4, 8, 12, 16, 24, 32, 48, 64];
export const spaceSteps = (edits?: Edits): number[] => SPACE_STEPS.map((px, i) => editNum(edits, `var:Scales/space/${i + 1}@Value`) ?? px);
export function spacePlan(d: Discovery, edits?: Edits) {
  return { found: d.spacing, steps: spaceSteps(edits).map((px, i) => ({ token: `space.${i + 1}`, px, replaces: d.spacing.filter((s) => nearest(s.px, SPACE_STEPS) === SPACE_STEPS[i]).length })) };
}

/**
 * Spacing by job: padding inside a surface (inset), gaps between stacked items (stack) and between items in a row
 * (inline). Each value is a step of the space scale (1-based), [wide, narrow]: Desktop and Tablet take the first,
 * Mobile and Email the second. Page sections use layout/section, which is set per layout.
 */
export type SpaceGroup = 'inset' | 'stack' | 'inline';
export const SPACE_ROLES: { group: SpaceGroup; size: string; steps: [number, number]; use: string }[] = [
  { group: 'inset', size: 'xs', steps: [1, 1], use: 'Tags and badges' },
  { group: 'inset', size: 'sm', steps: [2, 2], use: 'Inputs, small buttons, chips' },
  { group: 'inset', size: 'md', steps: [4, 4], use: 'Alerts, list items, table cells' },
  { group: 'inset', size: 'lg', steps: [5, 4], use: 'Cards' },
  { group: 'inset', size: 'xl', steps: [6, 5], use: 'Large cards, accordion panels' },
  { group: 'inset', size: '2xl', steps: [7, 6], use: 'Modals, hero panels, the HCP gate' },
  { group: 'stack', size: 'xs', steps: [1, 1], use: 'Label to field, icon to text' },
  { group: 'stack', size: 'sm', steps: [2, 2], use: 'Related items in a group' },
  { group: 'stack', size: 'md', steps: [4, 4], use: 'Paragraphs, form rows' },
  { group: 'stack', size: 'lg', steps: [5, 4], use: 'Heading to content' },
  { group: 'stack', size: 'xl', steps: [6, 5], use: 'Between content blocks' },
  { group: 'stack', size: '2xl', steps: [7, 6], use: 'Between sub-sections' },
  { group: 'stack', size: '3xl', steps: [8, 7], use: 'Between major blocks inside a section' },
  { group: 'inline', size: 'xs', steps: [1, 1], use: 'Icon to label' },
  { group: 'inline', size: 'sm', steps: [2, 2], use: 'Chips and tags in a row' },
  { group: 'inline', size: 'md', steps: [3, 3], use: 'Buttons in a group' },
  { group: 'inline', size: 'lg', steps: [4, 4], use: 'Navigation items' },
  { group: 'inline', size: 'xl', steps: [5, 4], use: 'Card grid gap' },
  { group: 'inline', size: '2xl', steps: [6, 5], use: 'Between unrelated groups in a row' },
];
/** Which of a role's two steps a layout takes. */
export const spaceStepFor = (layout: LayoutId, steps: [number, number]) => (layout === 'mobile' || layout === 'email' ? steps[1] : steps[0]);

/** Stroke widths. Every component stroke uses one of these, bound to its variable in Figma. */
export const BORDER_WIDTHS: { name: string; px: number; use: string }[] = [
  { name: 'sm', px: 1, use: 'Card and table outlines, dividers, field borders at rest' },
  { name: 'md', px: 2, use: 'Focus rings, selected and active outlines, secondary buttons' },
  { name: 'lg', px: 3, use: 'Current-item indicators: navigation, in-page links' },
];

/** Elevation: how far a surface sits above the page. Each raised level is a soft key shadow plus a tight ambient one, in black. */
export interface ShadowLayer {
  x: number;
  y: number;
  blur: number;
  spread: number;
  opacity: number;
}
export const ELEVATION: { level: number; name: string; use: string; layers: { key: ShadowLayer; ambient: ShadowLayer } | null }[] = [
  { level: 0, name: 'Flat', use: 'Page content, inline cards, fields, table cells: separated by a border, not a shadow', layers: null },
  { level: 1, name: 'Raised', use: 'Card on hover, the header once the page scrolls, the pinned ISI tray', layers: { key: { x: 0, y: 2, blur: 6, spread: 0, opacity: 0.1 }, ambient: { x: 0, y: 1, blur: 2, spread: 0, opacity: 0.06 } } },
  { level: 2, name: 'Floating', use: 'Menus, dropdowns, search suggestions, tooltips', layers: { key: { x: 0, y: 6, blur: 16, spread: 0, opacity: 0.12 }, ambient: { x: 0, y: 2, blur: 4, spread: 0, opacity: 0.06 } } },
  { level: 3, name: 'Overlay', use: 'Modals, the exit notice and the HCP gate, over a scrim', layers: { key: { x: 0, y: 16, blur: 40, spread: 0, opacity: 0.18 }, ambient: { x: 0, y: 4, blur: 12, spread: 0, opacity: 0.08 } } },
];
export const elevationStyle = (e: { level: number; name: string }) => `Elevation/${e.level} ${e.name}`;
export const boxShadow = (e: (typeof ELEVATION)[number]) => (e.layers ? [e.layers.key, e.layers.ambient].map((l) => `${l.x}px ${l.y}px ${l.blur}px ${l.spread}px rgba(0, 0, 0, ${l.opacity})`).join(', ') : 'none');

export const MOTION_PLAN = [
  { token: 'duration.fast', ms: 120, use: 'Hover, focus, small state changes' },
  { token: 'duration.base', ms: 200, use: 'Accordions, tabs, ISI tray expand' },
  { token: 'duration.slow', ms: 320, use: 'Dialogs, page-level transitions' },
];
export const motionPlan = (edits?: Edits) => MOTION_PLAN.map((x) => ({ ...x, ms: editNum(edits, `var:Scales/${x.token.replace('.', '/')}@Value`) ?? x.ms }));

/** Easing curves: Scales `easing/<name>` (string variables, for code) and DTCG cubicBezier tokens. */
export const EASING: { name: string; curve: [number, number, number, number]; use: string }[] = [
  { name: 'standard', curve: [0.2, 0, 0, 1], use: 'Things that move or change size while staying on screen' },
  { name: 'enter', curve: [0, 0, 0, 1], use: 'Things arriving: they start fast and settle (decelerate)' },
  { name: 'exit', curve: [0.3, 0, 1, 1], use: 'Things leaving: they start slow and speed away (accelerate)' },
  { name: 'linear', curve: [0, 0, 1, 1], use: 'Opacity and color alone, progress indicators' },
];
export const cubicBezier = (c: readonly number[]) => `cubic-bezier(${c.join(', ')})`;
/** Presets: a duration and an easing bundled for one job. Code gets them as DTCG transition tokens. */
export const MOTION_PRESETS: { name: string; duration: string; easing: string; moves: string; use: string; reduced: string }[] = [
  { name: 'micro', duration: 'fast', easing: 'standard', moves: 'Color, background, border, opacity', use: 'Hover, focus, press, toggles, checkboxes', reduced: 'Unchanged: color changes are not motion' },
  { name: 'expand', duration: 'base', easing: 'standard', moves: 'Height; the chevron turns 180°', use: 'Accordions, the ISI tray, read more', reduced: 'Opens at once' },
  { name: 'enter', duration: 'base', easing: 'enter', moves: 'Opacity 0 → 1, moves up 8px', use: 'Menus, dropdowns, tooltips, search suggestions', reduced: 'Fade only' },
  { name: 'exit', duration: 'fast', easing: 'exit', moves: 'Opacity 1 → 0, moves down 4px', use: 'Anything leaving the screen', reduced: 'Fade only' },
  { name: 'dialog', duration: 'slow', easing: 'enter', moves: 'Opacity 0 → 1, scale 0.96 → 1; the scrim fades in', use: 'Modals, the exit notice, the HCP gate', reduced: 'Fade only' },
  { name: 'slide', duration: 'slow', easing: 'standard', moves: 'Moves sideways by one slide', use: 'Carousels, the video carousel', reduced: 'Crossfade; never advances by itself' },
];
/** Which preset each component uses, on which trigger. */
export const MOTION_MAP: { component: string; trigger: string; preset: string }[] = [
  { component: 'Button, link, icon button', trigger: 'Hover, focus, press', preset: 'micro' },
  { component: 'Checkbox, radio, toggle', trigger: 'Select', preset: 'micro' },
  { component: 'Tabs', trigger: 'Select a tab: the indicator moves', preset: 'micro' },
  { component: 'Accordion, ISI tray', trigger: 'Open and close', preset: 'expand' },
  { component: 'Dropdown, search suggestions', trigger: 'Open · close', preset: 'enter · exit' },
  { component: 'Tooltip', trigger: 'Show after 300ms · hide', preset: 'enter · exit' },
  { component: 'Modal, exit notice, HCP gate', trigger: 'Open · close', preset: 'dialog · exit' },
  { component: 'Header', trigger: 'Page scrolls: the shadow appears', preset: 'micro' },
  { component: 'Carousel, video carousel', trigger: 'Next, previous, dots', preset: 'slide' },
];

/** Icon sizes: Scales `icon-size/<name>`. Each pairs with the type step it sits beside. */
export const ICON_SIZES: { name: string; px: number; text: string; use: string }[] = [
  { name: 'sm', px: 16, text: 'small', use: 'Beside small text: table cells, captions, tags' },
  { name: 'md', px: 20, text: 'body', use: 'Beside body text: links, list items, form helpers' },
  { name: 'lg', px: 24, text: 'body.large', use: 'The default: buttons, navigation, fields, accordion chevrons' },
  { name: 'xl', px: 32, text: 'heading.3', use: 'Feature lists, callouts, empty states' },
];
/** Icon groups for the library page. Icons not listed fall in Other. */
export const ICON_GROUPS: { name: string; icons: string[] }[] = [
  { name: 'Navigation', icons: ['arrow-right', 'arrow-left', 'chevron-down', 'chevron-up', 'chevron-right', 'chevron-left', 'caret-down', 'caret-up', 'home', 'menu', 'external-link'] },
  { name: 'Actions', icons: ['plus', 'minus', 'close', 'check', 'download', 'search', 'play'] },
  { name: 'Status & feedback', icons: ['info', 'alert', 'error', 'success'] },
  { name: 'Contact & content', icons: ['mail', 'phone', 'location', 'calendar', 'image'] },
];

/** Image ratios: Scales `ratio/<name>` (string variables holding the CSS aspect-ratio, for code) and number tokens. */
export const IMAGE_RATIOS: { name: string; w: number; h: number; use: string }[] = [
  { name: '16-9', w: 16, h: 9, use: 'Video, wide heroes and banners, image beside text on Desktop' },
  { name: '3-2', w: 3, h: 2, use: 'Photography in articles and carousels' },
  { name: '4-3', w: 4, h: 3, use: 'Card and list images, image beside text on Tablet' },
  { name: '1-1', w: 1, h: 1, use: 'Thumbnails, playlist items, people and avatars' },
  { name: '4-5', w: 4, h: 5, use: 'Portrait photography: people in Mobile heroes' },
];
export const ratioLabel = (r: { w: number; h: number }) => `${r.w}:${r.h}`;
export const ratioCss = (r: { w: number; h: number }) => `${r.w} / ${r.h}`;

/** Containers: how wide content runs inside the grid. Full and wide come from the layout; text and narrow are Responsive variables. */
export const CONTAINERS: { name: string; use: string; by?: Record<LayoutId, number> }[] = [
  { name: 'full', use: 'Edge to edge: heroes, banners, footers, the ISI tray. What sits inside them returns to wide.' },
  { name: 'wide', use: 'The default: the grid’s max width (layout/max-width).' },
  { name: 'text', use: 'Long reading: articles, full ISI, references. About 75 characters a line.', by: { desktop: 720, tablet: 640, mobile: 343, email: 552 } },
  { name: 'narrow', use: 'Forms and gates: sign-up, the HCP gate, confirmations.', by: { desktop: 480, tablet: 480, mobile: 343, email: 552 } },
];
/** A container's width in a layout: never wider than the grid. */
export const containerWidth = (c: (typeof CONTAINERS)[number], l: Pick<Layout, 'id' | 'maxWidth' | 'frame'>) => (c.name === 'full' ? l.frame : c.by ? Math.min(c.by[l.id], l.maxWidth) : l.maxWidth);
/** Layout recipes on the 12-column desktop grid, and how each collapses. */
export const LAYOUT_RECIPES: { name: string; spans: number[]; offset?: number; tablet: string; mobile: string; use: string }[] = [
  { name: 'Full width', spans: [12], tablet: '8 columns', mobile: '4 columns', use: 'Hero copy, ISI, references' },
  { name: 'Main + sidebar', spans: [8, 4], tablet: 'Sidebar below main', mobile: 'Stacked', use: 'Articles with a right rail' },
  { name: 'Halves', spans: [6, 6], tablet: '4 + 4', mobile: 'Stacked', use: 'Image and text, two options' },
  { name: 'Thirds', spans: [4, 4, 4], tablet: '2 across, then 1', mobile: 'Stacked', use: 'Card rows, features' },
  { name: 'Quarters', spans: [3, 3, 3, 3], tablet: '2 across', mobile: '2 across', use: 'Stats, short facts' },
  { name: 'Centered text', spans: [8], offset: 2, tablet: '8 columns', mobile: '4 columns', use: 'Reading pages (the text container)' },
  { name: 'Centered form', spans: [6], offset: 3, tablet: '6 columns, centered', mobile: '4 columns', use: 'Sign-up, HCP gate (the narrow container)' },
];
/** Figma grid style per layout: columns that stretch inside the margins. */
export const gridStyle = (l: Pick<Layout, 'label' | 'columns'>) => `Grid/${l.label} · ${l.columns} columns`;

// ---------------------------------------------------------------- channels per component
/** Kinds that can be built in an HTML email. Forms, tabs, dialogs and gates need a browser. */
export const EMAIL_KINDS: Kind[] = ['button', 'card', 'table', 'navigation', 'isi', 'safety', 'references', 'clinical'];
export function componentChannels(m: MvpState, c: Pick<Component, 'kind'>): Channel[] {
  return channelsOf(m).filter((ch) => ch === 'web' || EMAIL_KINDS.includes(c.kind));
}
/** How each kind adapts per layout. Email is only listed for kinds that can be built in email. */
export const RESPONSIVE: Record<Kind, Record<LayoutId, string>> = {
  button: { desktop: 'Hugs its label, 40px tall', tablet: 'Hugs its label, 40px tall', mobile: 'Full width in forms and stacked actions, 48px tall', email: 'Bulletproof table cell, 44px tall, square in Outlook' },
  card: { desktop: '3 across', tablet: '2 across', mobile: '1 across, full width', email: '2 across, stacking to 1 on phones' },
  input: { desktop: 'Fixed width in a 2-column form', tablet: 'Full column width', mobile: 'Full width, 16px text so iOS does not zoom', email: '' },
  dropdown: { desktop: 'Custom list', tablet: 'Custom list', mobile: 'Native picker', email: '' },
  checkbox: { desktop: '20px box', tablet: '20px box', mobile: '44px touch target', email: '' },
  tabs: { desktop: 'All tabs visible', tablet: 'All tabs visible', mobile: 'Scrolls sideways; more than 4 tabs become an accordion', email: '' },
  accordion: { desktop: 'Full width of its column', tablet: 'Full width', mobile: 'Full width, 48px headers', email: '' },
  table: { desktop: 'All columns', tablet: 'All columns, tighter padding', mobile: 'First column fixed, the rest scroll sideways', email: '3 columns at most' },
  navigation: { desktop: 'Full menu in the header', tablet: 'Condensed menu', mobile: 'Menu button opens a full-screen menu', email: 'Logo bar only; footer keeps unsubscribe and legal links' },
  modal: { desktop: 'Centred, 560px', tablet: 'Centred, 560px', mobile: 'Full-screen sheet', email: '' },
  isi: { desktop: 'Pinned tray, 25% of the viewport', tablet: 'Pinned tray, 25% of the viewport', mobile: 'Collapsed tray with Expand; full text stays in the page', email: 'Full ISI in the body after the message; summary above the fold' },
  safety: { desktop: 'Same structure on every layout', tablet: 'Same structure', mobile: 'Same structure, full width', email: 'Same structure, full width' },
  references: { desktop: 'Legal size, numbered', tablet: 'Legal size, numbered', mobile: 'Legal size, numbered', email: '13px, numbered' },
  'hcp-gate': { desktop: 'Centred dialog', tablet: 'Centred dialog', mobile: 'Full screen', email: '' },
  clinical: { desktop: 'Chart with legend beside it', tablet: 'Legend below', mobile: 'Simplified chart, legend and footnotes below', email: 'Static image with alt text; footnotes as text' },
};

// ---------------------------------------------------------------- brand themes
export interface Theme {
  brand: Brand;
  primary: string;
  heading: string;
  radius: number;
  hasBook: boolean;
  sites: string[];
  pages: number;
}
const mode = (xs: number[]) => {
  const c = new Map<number, number>();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};
export function coreTheme(d: Discovery, prefer?: string, edits?: Edits) {
  const cp = colorPlan(d, prefer, edits);
  return { primary: cp.ramps[0]?.base ?? '#1F5FA8', heading: edits?.['font:heading'] || (d.fonts[0]?.family ?? 'Inter'), radius: mode(d.variants.filter((v) => v.kind === 'button' && v.role === 'filled').flatMap((v) => Array(v.pages).fill(v.radius ?? 6) as number[])) ?? 6 };
}
export function themes(m: MvpState, d: Discovery): Theme[] {
  return m.brands.map((brand) => {
    const sites = [...new Set([...m.sites.filter((s) => s.brand === brand.id).map((s) => s.url), ...d.sites.filter((s) => s.brand === brand.id).map((s) => s.url)])];
    const on = (xs: string[]) => xs.some((x) => sites.includes(x));
    const color = d.colors.filter((c) => on(c.sites) && family(c.hex) !== 'neutral').sort((a, b) => b.uses - a.uses)[0];
    const font = d.fonts.filter((f) => on(f.sites)).sort((a, b) => b.uses - a.uses)[0];
    const btns = d.variants.filter((v) => v.kind === 'button' && v.role === 'filled' && on(v.sites));
    const radius = mode(btns.flatMap((v) => Array(v.pages).fill(v.radius ?? 6) as number[]));
    const e = m.edits;
    return { brand, primary: editHex(e, `var:Primitives/brand/${brand.id}/600@Value`) ?? color?.hex ?? brand.hex, heading: font?.family ?? 'Inter', radius: editNum(e, `var:Shape/radius/control@${brand.name}`) ?? radius ?? 6, hasBook: m.books.some((b) => b.brand === brand.id), sites, pages: d.pages.filter((p) => sites.includes(p.site)).length };
  });
}

// ---------------------------------------------------------------- review
export interface Item {
  id: string;
  area: 'foundations' | 'components' | 'brands';
  name: string;
  layer?: Layer;
  reviewer?: Reviewer;
}
export const FOUNDATION_ITEMS: { id: string; name: string; route: MvpRoute }[] = [
  { id: 'f-color', name: 'Color', route: 'color' },
  { id: 'f-type', name: 'Typography', route: 'type' },
  { id: 'f-space', name: 'Spacing, grid + motion', route: 'space' },
];
function reviewerFor(m: MvpState, keys: string[]): Reviewer | undefined {
  for (const k of keys) {
    const r = m.reviewers.find((x) => x.scope.includes(k));
    if (r) return r;
  }
  return m.reviewers.find((x) => x.scope.includes('all')) ?? m.reviewers[0];
}
export function items(m: MvpState): Item[] {
  const d = m.discovery;
  if (!d || !m.consolidated) return [];
  return [
    ...FOUNDATION_ITEMS.map((f) => ({ id: f.id, area: 'foundations' as const, name: f.name, reviewer: reviewerFor(m, ['foundations']) })),
    ...components(m, d).map((c) => ({ id: `c-${c.id}`, area: 'components' as const, name: c.name, layer: c.layer, reviewer: reviewerFor(m, c.layer === 'pharma' ? ['pharma', 'components'] : ['components']) })),
    ...m.brands.map((b) => ({ id: `b-${b.id}`, area: 'brands' as const, name: `${b.name} theme`, reviewer: reviewerFor(m, [b.id, 'brands']) })),
  ];
}
export const statusOf = (m: MvpState, id: string): ItemStatus => m.status[id] ?? 'draft';
export function counts(m: MvpState, area?: Item['area']) {
  const xs = items(m).filter((i) => !area || i.area === area);
  const c = { total: xs.length, draft: 0, review: 0, approved: 0, rejected: 0 };
  for (const i of xs) c[statusOf(m, i.id)] += 1;
  return c;
}
/** Draft or revised items go to the reviewers. Returns how many were sent. */
export function sendForReview(m: MvpState, ids: string[]): number {
  let n = 0;
  for (const id of ids) {
    if (statusOf(m, id) === 'draft') {
      m.status[id] = 'review';
      n++;
    }
  }
  return n;
}
export function decide(m: MvpState, id: string, ok: boolean, who: string, text?: string): void {
  if (statusOf(m, id) !== 'review') return;
  m.status[id] = ok ? 'approved' : 'rejected';
  if (text) m.comments.push({ item: id, who, text });
}
/** A rejected item goes back to draft for revision. */
export function revise(m: MvpState, id: string): void {
  if (statusOf(m, id) === 'rejected') m.status[id] = 'draft';
}
export const allApproved = (m: MvpState) => {
  const c = counts(m);
  return c.total > 0 && c.approved === c.total;
};

// ---------------------------------------------------------------- pilot
export const PILOT_CHECKS: { id: string; label: string }[] = [
  { id: 'diff', label: 'Visual diff reviewed against the live page' },
  { id: 'layout', label: 'Layout checked at desktop, tablet and mobile' },
  { id: 'tokens', label: 'Only tokens used in mapped elements' },
  { id: 'theme', label: 'Brand theme matches the brand book' },
  { id: 'content', label: 'ISI and safety text unchanged from the live page' },
  { id: 'signoff', label: 'Brand lead and UX Director signed off' },
];
export function candidates(d: Discovery): { page: PageSum; types: number; pharma: number }[] {
  const scored = d.pages
    .filter((page) => page.type !== 'email')
    .map((page) => ({ page, types: page.kinds.length, pharma: page.kinds.filter((k) => KIND_META[k].layer === 'pharma').length }))
    .sort((a, b) => b.types + b.pharma - (a.types + a.pharma));
  const out: typeof scored = [];
  for (const s of scored) {
    if (out.length < 3 && !out.some((o) => o.page.type === s.page.type)) out.push(s);
  }
  return out;
}
export function pilotRows(m: MvpState, d: Discovery, url: string) {
  const page = d.pages.find((p) => p.url === url);
  const rows = (page?.variants ?? []).map((id) => {
    const v = d.variants.find((x) => x.id === id) as Variant;
    return { variant: v, component: componentFor(m, d, id) };
  }).filter((r) => r.variant);
  const mapped = rows.filter((r) => r.component).length;
  return { page, rows, mapped, coverage: rows.length ? Math.round((mapped / rows.length) * 100) : 0, before: page?.values ?? 0 };
}

// ---------------------------------------------------------------- journey state
export function stepDone(m: MvpState, s: Step): boolean {
  const sent = (area: Item['area']) => {
    const c = counts(m, area);
    return c.total > 0 && c.draft === 0;
  };
  switch (s) {
    case 'intake': return m.crawl !== undefined || !!m.discovery;
    case 'discover': return !!m.discovery;
    case 'consolidate': return m.consolidated;
    case 'foundations': return sent('foundations');
    case 'components': return sent('components');
    case 'brands': return sent('brands');
    case 'approve': return allApproved(m);
    case 'pilot': return !!m.pilot?.signed;
    case 'deliver': return m.delivered;
  }
}
export function canOpen(m: MvpState, s: Step): boolean {
  switch (s) {
    case 'intake': return true;
    case 'discover': return m.crawl !== undefined || !!m.discovery;
    case 'consolidate': return !!m.discovery;
    case 'foundations':
    case 'components':
    case 'brands':
    case 'approve': return m.consolidated;
    case 'pilot': return allApproved(m);
    case 'deliver': return !!m.pilot?.signed;
  }
}
export function resume(m: MvpState): MvpRoute {
  if (m.pilot?.signed) return 'deliver';
  if (allApproved(m)) return 'pilot';
  if (m.consolidated) {
    const c = counts(m);
    if (c.review || c.rejected || (c.draft === 0 && c.total)) return 'approve';
    if (counts(m, 'foundations').draft) return 'system';
    if (counts(m, 'components').draft) return 'components';
    return 'brands';
  }
  if (m.discovery) return 'consolidate';
  if (m.crawl !== undefined) return 'discover';
  return 'intake';
}
export function currentStep(m: MvpState): Step {
  return STEPS.find((s) => !stepDone(m, s.id))?.id ?? 'deliver';
}
export type Level = 'M0' | 'M1' | 'M2' | 'M3';
export const LEVELS: { id: Level | 'M4' | 'M5'; name: string; desc: string }[] = [
  { id: 'M0', name: 'Fragmented', desc: 'No formal system, many agencies, inconsistent patterns' },
  { id: 'M1', name: 'Discovery', desc: 'Ecosystem analysed, inventory established' },
  { id: 'M2', name: 'Rationalized', desc: 'Duplicates found, shared foundations proposed' },
  { id: 'M3', name: 'Defined', desc: 'Foundations, components, brands and governance approved' },
  { id: 'M4', name: 'Adoption', desc: 'Pilots done, teams consuming components' },
  { id: 'M5', name: 'DesignOps platform', desc: 'Lifecycle, governance workflows, continuous evolution' },
];
export function maturity(m: MvpState): { level: Level; label: string; next?: Level } {
  if (allApproved(m)) return { level: 'M3', label: 'M3 Defined' };
  if (m.consolidated) return { level: 'M2', label: 'M2 Rationalized', next: 'M3' };
  if (m.discovery) return { level: 'M1', label: 'M1 Discovery', next: 'M2' };
  return { level: 'M0', label: m.crawl !== undefined ? 'M0 → M1' : 'M0 Fragmented', next: 'M1' };
}

// ---------------------------------------------------------------- exports
const mdTable = (head: string[], rows: (string | number)[][]) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
export function discoveryReport(client: string, m: MvpState, d: Discovery): string {
  const byType = PAGE_TYPES.map((t) => [t.label, d.pages.filter((p) => p.type === t.id).length] as [string, number]).filter(([, n]) => n);
  return [
    `# ${client} — Discovery report`,
    `${d.source === 'sample' ? 'Sample data (fictional). ' : ''}Captured ${d.capturedAt.slice(0, 10)} · ${d.pages.length} pages · ${d.sites.length} sites`,
    `Channels: ${channelsOf(m).map((c) => CHANNELS.find((x) => x.id === c)?.label ?? c).join(', ')}`,
    '## Sites',
    mdTable(['Site', 'Type', 'Brand', 'Pages'], d.sites.map((s) => [siteLabel(s.url), SITE_TYPES.find((t) => t.id === s.type)?.label ?? s.type, brandName(m, s.brand), s.pages])),
    '## Page inventory',
    mdTable(['Page type', 'Pages'], byType),
    '## Foundations found',
    `- ${d.colors.length} colors, ${d.fonts.length} font families, ${d.sizes.length} type sizes, ${d.spacing.length} spacing values, ${d.grids.length} grids`,
    '## Components found',
    mdTable(['Element', 'Layer', 'Variants', 'Pages'], KINDS.filter((k) => d.variants.some((v) => v.kind === k)).map((k) => [KIND_META[k].label, KIND_META[k].layer, d.variants.filter((v) => v.kind === k).length, new Set(d.pages.filter((p) => p.kinds.includes(k)).map((p) => p.url)).size])),
  ].join('\n\n');
}
export function inventoryCsv(d: Discovery): string {
  const q = (s: string | number | undefined) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  return [['id', 'kind', 'role', 'fill', 'border', 'radius', 'size', 'pages', 'uses', 'sites', 'example'].join(','), ...d.variants.map((v) => [v.id, v.kind, v.role, v.fill, v.border, v.radius, v.size, v.pages, v.uses, v.sites.join(' '), v.example].map(q).join(','))].join('\n');
}
export function rationalizationReport(client: string, m: MvpState, d: Discovery): string {
  const cs = components(m, d);
  return [
    `# ${client} — Rationalization report`,
    `${d.variants.length} variants → ${cs.length} proposed components`,
    mdTable(['Component', 'Layer', 'Replaces variants', 'Pages'], cs.map((c) => [c.name, c.layer, c.variants.length, c.pages])),
    '## Decisions',
    ...groups(d).filter((g) => g.decide).map((g) => `- ${g.name}: ${m.decisions[g.id] === 'merge' ? `merged into ${g.decide?.intoName}` : m.decisions[g.id] === 'keep' ? 'kept as its own component' : 'not decided'}`),
  ].join('\n\n');
}
export function tokens(m: MvpState, d: Discovery): Record<string, unknown> {
  const cp = colorPlan(d, m.brands[0]?.hex, m.edits);
  const TYPE_STEPS = typeSteps(m.edits);
  const SPACE_STEPS = spaceSteps(m.edits);
  const MOTION_PLAN = motionPlan(m.edits);
  const core: Record<string, unknown> = { color: Object.fromEntries(cp.ramps.map((r) => [r.id, Object.fromEntries(r.steps.map((h, i) => [RAMP_STEPS[i], { $type: 'color', $value: h }]))])) };
  core.font = { size: Object.fromEntries(TYPE_STEPS.map((t) => [t.token, { $type: 'dimension', $value: `${t.px}px` }])), family: { base: { $type: 'fontFamily', $value: m.edits?.['font:heading'] || (d.fonts[0]?.family ?? 'Inter') } } };
  core.space = Object.fromEntries(SPACE_STEPS.map((px, i) => [String(i + 1), { $type: 'dimension', $value: `${px}px` }]));
  core.duration = Object.fromEntries(MOTION_PLAN.map((x) => [x.token.split('.')[1], { $type: 'duration', $value: `${x.ms}ms` }]));
  core.borderWidth = Object.fromEntries(BORDER_WIDTHS.map((b) => [b.name, { $type: 'dimension', $value: `${b.px}px`, $description: b.use }]));
  core.shadow = Object.fromEntries(
    ELEVATION.map((e) => [
      String(e.level),
      { $type: 'shadow', $description: `${e.name}: ${e.use}`, $value: e.layers ? [e.layers.key, e.layers.ambient].map((l) => ({ color: `rgba(0, 0, 0, ${l.opacity})`, offsetX: `${l.x}px`, offsetY: `${l.y}px`, blur: `${l.blur}px`, spread: `${l.spread}px` })) : [] },
    ]),
  );
  core.easing = Object.fromEntries(EASING.map((e) => [e.name, { $type: 'cubicBezier', $value: e.curve, $description: e.use }]));
  // Presets alias the duration and easing tokens, so a change to either flows through.
  core.transition = Object.fromEntries(MOTION_PRESETS.map((p) => [p.name, { $type: 'transition', $description: `${p.use}. Moves: ${p.moves}. Reduced motion: ${p.reduced}`, $value: { duration: `{duration.${p.duration}}`, delay: '0ms', timingFunction: `{easing.${p.easing}}` } }]));
  core.iconSize = Object.fromEntries(ICON_SIZES.map((x) => [x.name, { $type: 'dimension', $value: `${x.px}px`, $description: x.use }]));
  core.aspectRatio = Object.fromEntries(IMAGE_RATIOS.map((r) => [r.name, { $type: 'number', $value: Math.round((r.w / r.h) * 10000) / 10000, $description: `${ratioLabel(r)} (CSS aspect-ratio: ${ratioCss(r)}). ${r.use}` }]));
  // One set per layout: the same token names, so code switches them with a media query (or the email build).
  const responsive = Object.fromEntries(
    layoutsOf(m).map((l) => [
      l.id,
      {
        $description: l.note,
        font: { size: Object.fromEntries(TYPE_STEPS.map((t) => [t.token, { $type: 'dimension', $value: `${t.by[l.id][0]}px` }])), lineHeight: Object.fromEntries(TYPE_STEPS.map((t) => [t.token, { $type: 'dimension', $value: `${t.by[l.id][1]}px` }])), ...(l.id === 'email' ? { family: { base: { $type: 'fontFamily', $value: ['Arial', 'Helvetica', 'sans-serif'] } } } : {}) },
        // Spacing roles alias the space scale, so a scale change flows through.
        space: Object.fromEntries((['inset', 'stack', 'inline'] as const).map((g) => [g, Object.fromEntries(SPACE_ROLES.filter((r) => r.group === g).map((r) => [r.size, { $type: 'dimension', $value: `{space.${spaceStepFor(l.id, r.steps)}}`, $description: r.use }]))])),
        layout: { columns: { $type: 'number', $value: l.columns }, gutter: { $type: 'dimension', $value: `${l.gutter}px` }, margin: { $type: 'dimension', $value: `${l.margin}px` }, maxWidth: { $type: 'dimension', $value: `${l.maxWidth}px` }, containerText: { $type: 'dimension', $value: `${containerWidth(CONTAINERS[2]!, l)}px` }, containerNarrow: { $type: 'dimension', $value: `${containerWidth(CONTAINERS[3]!, l)}px` }, section: { $type: 'dimension', $value: `${l.section}px` }, ...(l.id === 'email' ? {} : { minViewport: { $type: 'dimension', $value: `${l.min}px` } }) },
      },
    ]),
  );
  const semantic = {
    action: { primary: { $value: '{color.primary.600}' }, secondary: { $value: '{color.secondary.600}' }, danger: { $value: '{color.danger.600}' } },
    text: { default: { $value: '{color.neutral.900}' }, muted: { $value: '{color.neutral.600}' }, inverse: { $value: '{color.neutral.50}' } },
    surface: { default: { $value: '#FFFFFF' }, subtle: { $value: '{color.neutral.50}' } },
    border: { default: { $value: '{color.neutral.200}' }, safety: { $value: '{color.neutral.900}', $description: 'Locked in every brand' } },
    status: { warning: { $value: '{color.warning.600}' }, success: { $value: '{color.success.600}' } },
  };
  const ct = coreTheme(d, m.brands[0]?.hex, m.edits);
  const component = Object.fromEntries(components(m, d).map((c) => [c.id.replace('|', '.'), { radius: { $value: `${c.kind === 'button' ? ct.radius : c.kind === 'isi' || c.kind === 'safety' ? 0 : 8}px` } }]));
  const themesOut = Object.fromEntries(themes(m, d).map((t) => [t.brand.id, { 'color.brand.primary': t.primary, 'font.family.heading': t.heading, 'radius.button': `${t.radius}px` }]));
  return { channels: channelsOf(m), core, semantic, responsive, component, themes: themesOut };
}
export function countTokens(t: unknown): number {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return 0;
  if ('$value' in (t as object)) return 1;
  return Object.values(t as object).reduce((n: number, v) => n + countTokens(v), 0);
}
export function architectureReport(client: string, m: MvpState, d: Discovery): string {
  const ct = coreTheme(d, m.brands[0]?.hex, m.edits);
  return [
    `# ${client} — Multi-brand architecture`,
    'Enterprise Core → brand themes. Themes override color, type and shape only; ISI and safety structure is locked in every brand.',
    mdTable(['Theme', 'Primary', 'Heading font', 'Button radius', 'Brand book'], themes(m, d).map((t) => [t.brand.name, t.primary, t.heading, t.radius, t.hasBook ? 'yes' : 'no — derived from site'])),
    `Core: primary ${ct.primary}, heading ${ct.heading}, button radius ${ct.radius}`,
    '## Reviewers',
    ...m.reviewers.map((r) => `- ${r.name}, ${r.role}: ${r.scope.map((s) => brandName(m, s)).join(', ')}`),
  ].join('\n\n');
}
export function pilotReport(client: string, m: MvpState, d: Discovery): string {
  const pl = m.pilot;
  if (!pl) return `# ${client} — Pilot\n\nNo pilot yet.`;
  const r = pilotRows(m, d, pl.page);
  return [
    `# ${client} — Pilot adoption report`,
    `Page: ${pl.page}`,
    `System coverage: ${r.coverage}% (${r.mapped} of ${r.rows.length} elements). Hard-coded values: ${r.before} → 0 in mapped elements.`,
    mdTable(['Found', 'System component'], r.rows.map((x) => [`${roleName(x.variant.kind, x.variant.role)} (${x.variant.id})`, x.component?.name ?? 'kept custom'])),
    '## Verified',
    ...PILOT_CHECKS.map((c) => `- [${pl.checks.includes(c.id) ? 'x' : ' '}] ${c.label}`),
  ].join('\n\n');
}

// ---------------------------------------------------------------- samples
export interface Sample {
  client: string;
  industry: string;
  brands: Brand[];
  reviewers: Reviewer[];
  books: Book[];
  /** Websites and, with type 'email', email template sets (url email://<brand>). */
  sites: SampleSite[];
  channels?: Channel[];
}
const site = (url: string, type: SampleSite['type'], brand: string, pages: number, hex: string, font: string, radius: number, columns: number): SampleSite => ({ url, type, brand, pages, hex, font, radius, columns });
export const SAMPLES: Record<string, Sample> = {
  acme: {
    client: 'Acme Health',
    industry: 'Pharma & life sciences',
    brands: [
      { id: 'corporate', name: 'Acme Health', area: 'Corporate', hex: '#1F5FA8' },
      { id: 'zentavi', name: 'Zentavi', area: 'Oncology · HCP and patient', hex: '#6B2C91' },
      { id: 'orvessa', name: 'Orvessa', area: 'Immunology · patient site', hex: '#00857C' },
      { id: 'calibrin', name: 'Calibrin', area: 'Patient support program', hex: '#C2410C' },
    ],
    reviewers: [
      { id: 'r1', name: 'Priya Nair', role: 'UX Director', scope: ['foundations', 'components', 'pilot'] },
      { id: 'r2', name: 'Daniel Kim', role: 'Digital transformation lead', scope: ['all', 'pharma'] },
      { id: 'r3', name: 'Tom Reyes', role: 'Brand team · Corporate', scope: ['corporate', 'calibrin'] },
      { id: 'r4', name: 'Mei Lin', role: 'Brand lead · Zentavi', scope: ['zentavi', 'pilot'] },
      { id: 'r5', name: 'Sara Bello', role: 'Brand lead · Orvessa', scope: ['orvessa'] },
    ],
    books: [
      { id: 'bk1', name: 'Acme Health Corporate Brand Guidelines 2025.pdf', size: 18_400_000, brand: 'corporate', pages: 84 },
      { id: 'bk2', name: 'Zentavi Brand Book v3.pdf', size: 9_100_000, brand: 'zentavi', pages: 46 },
    ],
    sites: [
      site('https://acmehealth.com', 'corporate', 'corporate', 22, '#1F5FA8', 'Inter', 6, 12),
      site('https://hcp.zentavi.com', 'hcp', 'zentavi', 38, '#6B2C91', 'Inter', 4, 12),
      site('https://orvessa.com', 'patient', 'orvessa', 51, '#00857C', 'Nunito Sans', 12, 10),
      site('https://calibrin-support.com', 'support', 'calibrin', 35, '#C2410C', 'Inter', 8, 8),
      site(emailSite('zentavi'), 'email', 'zentavi', 10, '#6B2C91', 'Inter', 4, 2),
      site(emailSite('orvessa'), 'email', 'orvessa', 8, '#00857C', 'Nunito Sans', 4, 2),
    ],
    channels: ['web', 'email'],
  },
  northwind: {
    client: 'Northwind Therapeutics',
    industry: 'Pharma & life sciences',
    brands: [
      { id: 'corporate', name: 'Northwind Therapeutics', area: 'Corporate', hex: '#0E5A8A' },
      { id: 'velora', name: 'Velora', area: 'Cardiology · HCP and patient', hex: '#7A3E9D' },
    ],
    reviewers: [
      { id: 'r1', name: 'Lena Ortiz', role: 'Design Director', scope: ['foundations', 'components', 'pilot'] },
      { id: 'r2', name: 'Arjun Mehta', role: 'Digital transformation lead', scope: ['all', 'pharma'] },
      { id: 'r3', name: 'Chris Park', role: 'Brand lead · Velora', scope: ['velora', 'corporate'] },
    ],
    books: [{ id: 'bk1', name: 'Northwind Brand Guidelines.pdf', size: 12_000_000, brand: 'corporate', pages: 60 }],
    sites: [
      site('https://northwindtx.com', 'corporate', 'corporate', 20, '#0E5A8A', 'Inter', 4, 12),
      site('https://hcp.velora.com', 'hcp', 'velora', 38, '#7A3E9D', 'Inter', 6, 12),
      site('https://velora.com', 'patient', 'velora', 40, '#7A3E9D', 'Lato', 16, 12),
    ],
  },
  lumen: {
    client: 'Lumen Biosciences',
    industry: 'Pharma & life sciences',
    brands: [
      { id: 'corporate', name: 'Lumen Biosciences', area: 'Corporate', hex: '#0F766E' },
      { id: 'serinta', name: 'Serinta', area: 'Dermatology', hex: '#B4235A' },
      { id: 'arvio', name: 'Arvio', area: 'Rare disease', hex: '#2F5BD3' },
    ],
    reviewers: [
      { id: 'r1', name: 'Noor Haddad', role: 'UX Director', scope: ['foundations', 'components', 'pilot'] },
      { id: 'r2', name: 'Ben Okafor', role: 'Digital transformation lead', scope: ['all', 'pharma'] },
      { id: 'r3', name: 'Elena Rossi', role: 'Brand lead · Serinta', scope: ['serinta', 'corporate'] },
      { id: 'r4', name: 'Kai Tanaka', role: 'Brand lead · Arvio', scope: ['arvio'] },
    ],
    books: [
      { id: 'bk1', name: 'Lumen Brand Book 2026.pdf', size: 15_000_000, brand: 'corporate', pages: 72 },
      { id: 'bk2', name: 'Serinta Brand Guidelines.pdf', size: 8_000_000, brand: 'serinta', pages: 38 },
      { id: 'bk3', name: 'Arvio Brand Toolkit.pdf', size: 6_000_000, brand: 'arvio', pages: 30 },
    ],
    sites: [
      site('https://lumenbio.com', 'corporate', 'corporate', 22, '#0F766E', 'Inter', 8, 12),
      site('https://hcp.serinta.com', 'hcp', 'serinta', 37, '#B4235A', 'Inter', 4, 12),
      site('https://serinta.com', 'patient', 'serinta', 50, '#B4235A', 'Inter', 12, 12),
      site('https://arvio.com', 'patient', 'arvio', 49, '#2F5BD3', 'Inter', 8, 10),
      site('https://arvio-support.com', 'support', 'arvio', 35, '#2F5BD3', 'Inter', 8, 8),
    ],
  },
  kestrel: {
    client: 'Kestrel Labs',
    industry: 'Medical devices',
    brands: [{ id: 'corporate', name: 'Kestrel Labs', area: 'Corporate and devices', hex: '#0F6E4F' }],
    reviewers: [
      { id: 'r1', name: 'Hana Weiss', role: 'UX Director', scope: ['foundations', 'components', 'pilot', 'corporate'] },
      { id: 'r2', name: 'Omar Said', role: 'Digital lead', scope: ['all', 'pharma'] },
    ],
    books: [{ id: 'bk1', name: 'Kestrel Brand Guidelines.pdf', size: 7_000_000, brand: 'corporate', pages: 40 }],
    sites: [
      site('https://kestrellabs.com', 'corporate', 'corporate', 22, '#0F6E4F', 'Inter', 6, 12),
      site('https://hcp.kestrellabs.com', 'hcp', 'corporate', 30, '#0F6E4F', 'Inter', 6, 12),
    ],
  },
};
export const sampleDiscovery = (key: string): Discovery | undefined => {
  const s = SAMPLES[key];
  return s ? aggregate(sampleCapture(s.sites, key.length * 31 + 7), 'sample') : undefined;
};
export function sampleState(key: string): MvpState {
  const s = SAMPLES[key] as Sample;
  const m = newMvp(structuredClone(s.brands), structuredClone(s.reviewers), s.industry);
  m.books = structuredClone(s.books);
  m.sites = s.sites.filter((x) => x.type !== 'email').map(({ url, type, brand }) => ({ url, type, brand }));
  m.channels = s.channels ?? ['web'];
  m.emails = s.sites.filter((x) => x.type === 'email').map((x, i) => ({ id: `em${i + 1}`, src: `emails/${x.brand}/`, brand: x.brand }));
  m.sample = key;
  if (key === 'acme') m.inspiration = ['Carbon'];
  return m;
}
/** Imported discovery: its sites take the brands the project assigned to the same hosts. */
export function adoptDiscovery(m: MvpState, d: Discovery): Discovery {
  const sites = d.sites.map((s) => ({ ...s, brand: isEmailUrl(s.url) ? s.brand : (m.sites.find((x) => hostOf(x.url) === hostOf(s.url))?.brand ?? m.brands[0]?.id ?? s.brand) }));
  return { ...d, sites };
}
export const shortPath = (url: string) => (isEmailUrl(url) ? `Email · ${pagePath(url).slice(1)}` : `${hostOf(url)}${pagePath(url) === '/' ? '/' : pagePath(url)}`);
