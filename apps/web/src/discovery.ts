/**
 * Discovery: what a crawl of a client's websites found. The capture tool (apps/capture) writes a
 * CaptureFile of raw per-page observations; `aggregate` turns it into the Discovery the app shows.
 * The sample clients use `sampleCapture`, a deterministic generator that produces the same raw shape,
 * so sample and real captures go through exactly the same code. Pure functions, no DOM.
 */

/** 'email': a set of HTML email templates, captured as pages of the site `email://<brand>`. */
export type SiteType = 'corporate' | 'hcp' | 'patient' | 'support' | 'email';
export type PageType = 'home' | 'corporate' | 'product' | 'hcp' | 'patient' | 'support' | 'email';
export type Kind = 'button' | 'hero' | 'link' | 'card' | 'input' | 'dropdown' | 'checkbox' | 'tabs' | 'accordion' | 'table' | 'navigation' | 'modal' | 'alert' | 'isi' | 'safety' | 'references' | 'hcp-gate' | 'clinical';
export type Layer = 'core' | 'pharma';

export const KIND_META: Record<Kind, { label: string; layer: Layer }> = {
  button: { label: 'Buttons', layer: 'core' },
  hero: { label: 'Heroes', layer: 'core' },
  link: { label: 'Links', layer: 'core' },
  card: { label: 'Cards', layer: 'core' },
  input: { label: 'Inputs', layer: 'core' },
  dropdown: { label: 'Dropdowns', layer: 'core' },
  checkbox: { label: 'Checkboxes', layer: 'core' },
  tabs: { label: 'Tabs', layer: 'core' },
  accordion: { label: 'Accordions', layer: 'core' },
  table: { label: 'Tables', layer: 'core' },
  navigation: { label: 'Navigation', layer: 'core' },
  modal: { label: 'Modals', layer: 'core' },
  alert: { label: 'Alerts', layer: 'core' },
  isi: { label: 'ISI modules', layer: 'pharma' },
  safety: { label: 'Safety blocks', layer: 'pharma' },
  references: { label: 'References', layer: 'pharma' },
  'hcp-gate': { label: 'HCP verification', layer: 'pharma' },
  clinical: { label: 'Clinical content', layer: 'pharma' },
};
export const KINDS = Object.keys(KIND_META) as Kind[];

export const SITE_TYPES: { id: SiteType; label: string }[] = [
  { id: 'corporate', label: 'Corporate' },
  { id: 'hcp', label: 'HCP portal' },
  { id: 'patient', label: 'Patient site' },
  { id: 'support', label: 'Support program' },
  { id: 'email', label: 'Email templates' },
];
/** Site types a user can add as a website (emails are added as email sources). */
export const WEB_SITE_TYPES = SITE_TYPES.filter((t) => t.id !== 'email');
export const PAGE_TYPES: { id: PageType; label: string }[] = [
  { id: 'home', label: 'Home pages' },
  { id: 'corporate', label: 'Corporate pages' },
  { id: 'product', label: 'Product pages' },
  { id: 'hcp', label: 'HCP portal pages' },
  { id: 'patient', label: 'Patient site pages' },
  { id: 'support', label: 'Support program pages' },
  { id: 'email', label: 'Email templates' },
];

/** Pictures of one captured instance, as JPEG data URLs. */
export interface Shots {
  /** The component itself, cropped. */
  default?: string;
  /** Its place on the page, outlined. */
  context?: string;
  hover?: string;
  focus?: string;
  /** Opened (an accordion panel, a disclosure). */
  open?: string;
  /** The same component at mobile width (375px). */
  mobile?: string;
}
export type ShotState = 'hover' | 'focus' | 'open' | 'mobile';
/** What the capture records about one instance, so a person can judge it and the app can rebuild it. */
export interface ElementDetail {
  /** Accessible name, as a screen reader would announce it. */
  name?: string;
  /** HTML structure, as a short outline: `button > (span, svg)`. */
  html?: string;
  /** Computed styles that define its look. */
  styles?: Record<string, string>;
  shots?: Shots;
  /** States that apply to it. One without a picture was not captured, and shows as such. */
  states?: ShotState[];
  /** Closed on the page: the capture opened it (a dialog) to take its pictures. */
  opened?: boolean;
}
/** One element the capture recognised on a page, with the styles that make it a distinct variant. */
export interface RawElement extends ElementDetail {
  kind: Kind;
  role: string;
  fill?: string;
  border?: string;
  radius?: number;
  size?: number;
}
export interface RawPage {
  url: string;
  title?: string;
  /** Computed-style value → how many elements use it. */
  colors: Record<string, number>;
  fonts: Record<string, number>;
  sizes: Record<string, number>;
  spacing: Record<string, number>;
  columns?: number;
  elements: RawElement[];
  /** Small JPEG data URL of the page, when the capture kept one. */
  thumb?: string;
}
export interface SiteInput {
  url: string;
  type: SiteType;
  brand: string;
}
export interface CaptureFile {
  format: 'ds-studio-capture@1';
  capturedAt: string;
  sites: SiteInput[];
  pages: RawPage[];
}

/** Detail and pictures come from the first instance the capture photographed. */
export interface Variant extends ElementDetail {
  id: string;
  kind: Kind;
  role: string;
  fill?: string;
  border?: string;
  radius?: number;
  size?: number;
  pages: number;
  uses: number;
  sites: string[];
  example: string;
  /** Added by a designer instead of found by the capture: a screenshot they uploaded, or a library preset they picked. */
  origin?: 'upload' | 'preset';
  /** Who added it, and when (manual variants). */
  addedBy?: string;
  addedAt?: string;
  /** What the designer wrote about it (uploads). */
  note?: string;
}
/** A variant a designer added (screenshot or library preset) rather than one the capture found. */
export const isManual = (v: Pick<Variant, 'origin'>) => !!v.origin;
export interface PageSum {
  url: string;
  site: string;
  type: PageType;
  kinds: Kind[];
  variants: string[];
  /** Distinct hard-coded colors, sizes and spacings on the page. */
  values: number;
  thumb?: string;
}
export interface Counted {
  uses: number;
  pages: number;
  sites: string[];
}
export interface Discovery {
  /** 'manual': no capture; built only from the designer's screenshots and library presets. */
  source: 'sample' | 'capture' | 'manual';
  capturedAt: string;
  sites: (SiteInput & { pages: number })[];
  pages: PageSum[];
  colors: ({ hex: string } & Counted)[];
  fonts: ({ family: string } & Counted)[];
  sizes: { px: number; uses: number }[];
  spacing: { px: number; uses: number }[];
  grids: { columns: number; pages: number }[];
  variants: Variant[];
}

// ---------------------------------------------------------------- helpers
export const hostOf = (url: string): string => {
  try {
    return new URL(url.includes('://') ? url : `https://${url}`).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};
const pathOf = (url: string): string => {
  try {
    return new URL(url.includes('://') ? url : `https://${url}`).pathname.replace(/\/+$/, '') || '/';
  } catch {
    return '/';
  }
};
export const pagePath = pathOf;
export const isEmailUrl = (url: string) => url.startsWith('email://');
/** The site URL that holds a brand's captured email templates. */
export const emailSite = (brand: string) => `email://${brand}`;
/** A site as people read it: the host, or "Emails · brand" for an email set. */
export const siteLabel = (url: string) => (isEmailUrl(url) ? `Emails · ${hostOf(url)}` : hostOf(url));
export const normHex = (v: string): string | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(v.trim());
  return m ? `#${(m[1] as string).toUpperCase()}` : null;
};

/** Which supplied site a page belongs to: same host, longest path prefix. */
export function siteOf(url: string, sites: SiteInput[]): SiteInput | undefined {
  const h = hostOf(url);
  const p = pathOf(url);
  return sites
    .filter((s) => hostOf(s.url) === h && (pathOf(s.url) === '/' || p.startsWith(pathOf(s.url))))
    .sort((a, b) => pathOf(b.url).length - pathOf(a.url).length)[0];
}

export function classifyPage(url: string, site: SiteType): PageType {
  const p = pathOf(url).toLowerCase();
  if (site === 'email') return 'email';
  if (p === '/' && site === 'corporate') return 'home';
  if (/\/(products?|medicines?|treatments?|therapies|portfolio)(\/|$)/.test(p)) return 'product';
  if (site === 'hcp' || /\/hcp(\/|$)|healthcare-professional/.test(p)) return 'hcp';
  if (site === 'support' || /\/(savings|copay|support|enroll|assistance)/.test(p)) return 'support';
  if (site === 'patient') return p === '/' ? 'patient' : 'patient';
  return 'corporate';
}

const variantKey = (e: RawElement) => [e.kind, e.role, e.fill ?? '', e.border ?? '', e.radius ?? '', e.size ?? ''].join('|');
/** The variant an element belongs to: the same key the aggregation groups by, after normalising its values. */
export const elementKey = (e: Pick<RawElement, 'kind' | 'role' | 'fill' | 'border' | 'radius' | 'size'>) =>
  variantKey({ kind: e.kind, role: e.role, ...(e.fill ? { fill: normHex(e.fill) ?? undefined } : {}), ...(e.border ? { border: normHex(e.border) ?? undefined } : {}), ...(e.radius !== undefined ? { radius: Math.round(e.radius) } : {}), ...(e.size !== undefined ? { size: e.size } : {}) });
/** A variant's places: every page it was found on. */
export const placesOf = (d: Pick<Discovery, 'pages'>, variantId: string) => d.pages.filter((p) => p.variants.includes(variantId)).map((p) => p.url);

/** Raw per-page observations → the Discovery the app shows. */
export function aggregate(file: CaptureFile, source: Discovery['source'] = 'capture'): Discovery {
  const sites = file.sites.map((s) => ({ ...s, pages: 0 }));
  const colors = new Map<string, { uses: number; pages: Set<string>; sites: Set<string> }>();
  const fonts = new Map<string, { uses: number; pages: Set<string>; sites: Set<string> }>();
  const sizes = new Map<number, number>();
  const spacing = new Map<number, number>();
  const grids = new Map<number, number>();
  const vars = new Map<string, { e: RawElement; pages: Set<string>; uses: number; sites: Set<string>; example: string }>();
  const pages: PageSum[] = [];
  const pageVariantKeys: string[][] = [];
  const seen = new Set<string>();
  for (const pg of file.pages) {
    if (seen.has(pg.url)) continue;
    seen.add(pg.url);
    const site = siteOf(pg.url, file.sites);
    if (!site) continue;
    const s = sites.find((x) => x.url === site.url);
    if (s) s.pages += 1;
    const bump = (m: typeof colors, k: string, n: number) => {
      const r = m.get(k) ?? { uses: 0, pages: new Set<string>(), sites: new Set<string>() };
      r.uses += n;
      r.pages.add(pg.url);
      r.sites.add(site.url);
      m.set(k, r);
    };
    let values = 0;
    for (const [c, n] of Object.entries(pg.colors)) {
      const hex = normHex(c);
      if (hex) {
        bump(colors, hex, n);
        values++;
      }
    }
    for (const [f, n] of Object.entries(pg.fonts)) if (f.trim()) bump(fonts, f.trim(), n);
    for (const [k, n] of Object.entries(pg.sizes)) {
      const px = Math.round(Number(k));
      if (px > 0) {
        sizes.set(px, (sizes.get(px) ?? 0) + n);
        values++;
      }
    }
    for (const [k, n] of Object.entries(pg.spacing)) {
      const px = Math.round(Number(k));
      if (px > 0) {
        spacing.set(px, (spacing.get(px) ?? 0) + n);
        values++;
      }
    }
    if (pg.columns) grids.set(pg.columns, (grids.get(pg.columns) ?? 0) + 1);
    const keys: string[] = [];
    for (const e0 of pg.elements) {
      const e: RawElement = { ...e0, ...(e0.fill ? { fill: normHex(e0.fill) ?? undefined } : {}), ...(e0.border ? { border: normHex(e0.border) ?? undefined } : {}), ...(e0.radius !== undefined ? { radius: Math.round(e0.radius) } : {}) };
      const k = variantKey(e);
      const r = vars.get(k) ?? { e, pages: new Set<string>(), uses: 0, sites: new Set<string>(), example: pg.url };
      // The variant shows the first instance that was photographed, and links to the page it was on.
      if (!r.e.shots && e.shots) {
        r.e = e;
        r.example = pg.url;
      }
      r.uses += 1;
      r.pages.add(pg.url);
      r.sites.add(site.url);
      vars.set(k, r);
      if (!keys.includes(k)) keys.push(k);
    }
    pageVariantKeys.push(keys);
    pages.push({ url: pg.url, site: site.url, type: classifyPage(pg.url, site.type), kinds: [...new Set(pg.elements.map((e) => e.kind))], variants: [], values, ...(pg.thumb ? { thumb: pg.thumb } : {}) });
  }
  const ordered = [...vars.entries()].sort(([, a], [, b]) => KINDS.indexOf(a.e.kind) - KINDS.indexOf(b.e.kind) || b.pages.size - a.pages.size);
  const idOf = new Map<string, string>();
  const variants: Variant[] = ordered.map(([k, r], i) => {
    const id = `v${i + 1}`;
    idOf.set(k, id);
    return { id, ...r.e, pages: r.pages.size, uses: r.uses, sites: [...r.sites], example: r.example };
  });
  pages.forEach((p, i) => (p.variants = (pageVariantKeys[i] ?? []).map((k) => idOf.get(k) ?? '').filter(Boolean)));
  const counted = <K extends string>(m: typeof colors, key: K) =>
    [...m.entries()].map(([k, r]) => ({ [key]: k, uses: r.uses, pages: r.pages.size, sites: [...r.sites] }) as { [P in K]: string } & Counted).sort((a, b) => b.uses - a.uses);
  return {
    source,
    capturedAt: file.capturedAt,
    sites,
    pages,
    colors: counted(colors, 'hex'),
    fonts: counted(fonts, 'family'),
    sizes: [...sizes.entries()].map(([px, uses]) => ({ px, uses })).sort((a, b) => a.px - b.px),
    spacing: [...spacing.entries()].map(([px, uses]) => ({ px, uses })).sort((a, b) => a.px - b.px),
    grids: [...grids.entries()].map(([columns, n]) => ({ columns, pages: n })).sort((a, b) => b.pages - a.pages),
    variants,
  };
}

/** Accepts a capture file (raw pages) or an exported Discovery; anything else is refused with a reason. */
export function parseImport(text: string): { ok: true; discovery: Discovery } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not JSON. Import the capture.json the capture tool wrote.' };
  }
  const d = data as Partial<CaptureFile & Discovery>;
  if (d && d.format === 'ds-studio-capture@1' && Array.isArray(d.sites) && Array.isArray(d.pages)) {
    if (!d.pages.length) return { ok: false, error: 'The capture has no pages. Check the site URLs and run it again.' };
    const disc = aggregate(d as CaptureFile, 'capture');
    if (!disc.pages.length) return { ok: false, error: 'None of the captured pages belong to the listed sites.' };
    return { ok: true, discovery: disc };
  }
  if (d && Array.isArray(d.variants) && Array.isArray(d.colors) && Array.isArray(d.sites)) return { ok: true, discovery: d as Discovery };
  return { ok: false, error: 'This is not a DS Studio capture. Run npm run capture and import its capture.json.' };
}

// ---------------------------------------------------------------- sample data
/** A fictional client's sites, used to generate sample captures. */
export interface SampleSite extends SiteInput {
  pages: number;
  hex: string;
  font: string;
  radius: number;
  columns: number;
}

/** Deterministic pseudo-random numbers so the sample is the same on every load and in tests. */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))));
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

const PATHS: Record<SiteType, string[]> = {
  corporate: ['about', 'products/zentavi', 'products/orvessa', 'products/calibrin', 'science', 'pipeline', 'careers', 'news', 'responsibility', 'contact', 'investors', 'leadership', 'medical-information', 'privacy', 'terms', 'locations', 'partners', 'diversity', 'history', 'sustainability', 'media', 'suppliers'],
  hcp: ['dosing', 'efficacy', 'efficacy/os-data', 'efficacy/pfs-data', 'safety', 'safety/adverse-reactions', 'moa', 'patient-selection', 'biomarker-testing', 'resources', 'request-rep', 'report-ae', 'access', 'clinical-trials', 'study-design', 'dose-modifications', 'monitoring', 'faq', 'webinars', 'samples', 'contact', 'formulary', 'coding', 'guidelines', 'case-studies', 'publications', 'events', 'education', 'videos', 'downloads', 'nursing', 'pharmacists', 'site-map', 'glossary', 'references', 'about', 'news'],
  patient: ['about-orvessa', 'how-it-works', 'side-effects', 'what-to-expect', 'taking-orvessa', 'savings-card', 'support', 'faq', 'stories', 'resources', 'talk-to-your-doctor', 'caregivers', 'injection-guide', 'travel', 'nutrition', 'exercise', 'sign-up', 'glossary', 'contact', 'find-a-doctor', 'videos', 'downloads', 'privacy', 'terms', 'accessibility', 'site-map', 'leaving-site', 'tracker', 'reminders', 'events', 'community', 'newsletter', 'quiz', 'articles', 'checklist', 'appointment-prep', 'insurance', 'pharmacy', 'refills', 'starter-kit', 'nurse-support', 'mental-health', 'sleep', 'family', 'work', 'school', 'myths', 'research', 'trials', 'updates'],
  email: ['welcome', 'new-data-alert', 'congress-invite', 'dosing-reminder', 'webinar-invite', 'monthly-newsletter', 'rep-follow-up', 'savings-reminder', 'refill-reminder', 'safety-update', 'event-recap', 'survey'],
  support: ['enroll', 'eligibility', 'savings', 'copay', 'insurance-help', 'nurse-educators', 'pharmacy', 'faq', 'contact', 'forms', 'for-hcps', 'how-it-works', 'resources', 'videos', 'glossary', 'privacy', 'terms', 'appeals', 'prior-authorization', 'foundations', 'travel-support', 'bridge-program', 'quick-start', 'starter-kit', 'reimbursement', 'specialty-pharmacy', 'case-managers', 'events', 'webinars', 'downloads', 'tracker', 'reminders', 'community', 'stories'],
};
const FONT_DRIFT = ['Helvetica', 'Arial', 'Georgia'];
const SIZES = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48];
const SPACES = [5, 6, 8, 10, 12, 14, 15, 16, 18, 20, 24, 25, 30, 32, 40, 48, 60];
const NEUTRALS = ['#1C2430', '#333333', '#444444', '#555555', '#5E6B7D', '#666666', '#777777', '#888888', '#999999', '#AAAAAA', '#BBBBBB', '#C8CFD8', '#DDDDDD', '#E5E5E5', '#EEEEEE', '#F2F2F2', '#F7F7F7', '#FFFFFF'];

/** Elements a sample page carries, from its site and path. Agency drift creates the near-duplicate variants. */
/** Table-based HTML email: logo bar, bulletproof buttons, stacked cards, ISI in the body. */
function sampleEmailElements(site: SampleSite, path: string, i: number, r: () => number): RawElement[] {
  const out: RawElement[] = [];
  const add = (kind: Kind, role: string, more: Partial<RawElement> = {}) => out.push({ kind, role, ...more });
  add('navigation', 'header', { fill: '#FFFFFF' });
  add('navigation', 'footer', { fill: i % 3 ? '#F2F2F2' : '#1C2430' });
  add('button', 'filled', { fill: i % 4 === 1 ? shade(site.hex, 0.12) : site.hex, radius: i % 3 === 0 ? 0 : 4, size: 16 });
  if (r() < 0.4) add('button', 'outline', { border: site.hex, radius: 4 });
  if (r() < 0.7) add('card', 'content', { radius: 0, fill: i % 2 ? '#FFFFFF' : '#F4F7FB' });
  if (/new-data|webinar|congress/.test(path)) add('table', 'data', { border: '#C8CFD8' });
  if (/new-data/.test(path)) add('clinical', 'chart', { fill: site.hex });
  add('isi', 'inline', { border: '#1C2430', size: i % 2 ? 12 : 13, radius: 0 });
  if (/safety|new-data|dosing/.test(path)) add('safety', 'callout', { border: '#1C2430' });
  if (r() < 0.6) add('references', 'list', { size: 12 });
  return out;
}

function sampleElements(site: SampleSite, path: string, i: number, r: () => number): RawElement[] {
  if (site.type === 'email') return sampleEmailElements(site, path, i, r);
  const out: RawElement[] = [];
  const add = (kind: Kind, role: string, more: Partial<RawElement> = {}) => out.push({ kind, role, ...more });
  const drift = i % 4 === 1 ? shade(site.hex, 0.12) : i % 7 === 3 ? shade(site.hex, -0.18) : site.hex;
  const rad = i % 5 === 2 ? 20 : i % 9 === 4 ? 2 : site.radius;
  add('navigation', 'header', { fill: i % 6 === 5 ? shade(site.hex, -0.5) : '#FFFFFF' });
  add('navigation', 'footer', { fill: '#1C2430' });
  if (site.type === 'hcp' && i % 3 === 0) add('navigation', 'portal-header', { fill: shade(site.hex, -0.4) });
  // The opening band of home, product and landing pages: dark brand on home pages, light elsewhere.
  if (path === '' || /products\/|about-orvessa|how-it-works|enroll/.test(path)) add('hero', 'hero', { ...(path === '' && site.type !== 'patient' ? { fill: shade(site.hex, -0.5) } : {}), radius: i % 4 === 3 ? 12 : 0, size: [40, 44, 48][i % 3] });
  add('button', 'filled', { fill: drift, radius: rad, size: i % 3 ? 14 : 16 });
  if (r() < 0.6) add('button', 'outline', { border: i % 2 ? site.hex : drift, radius: rad });
  if (r() < 0.45) add('button', 'text', { size: 14 });
  if (path === 'report-ae' || path === 'safety/adverse-reactions') add('button', 'danger', { fill: '#C8102E', radius: site.radius });
  if (r() < 0.7) add('card', i % 3 === 0 ? 'feature' : 'content', { radius: [0, 4, 8, 12][i % 4], fill: i % 2 ? '#FFFFFF' : '#F4F7FB' });
  if (/efficacy|study|publications|references|clinical/.test(path)) add('card', 'reference', { radius: 4 });
  if (/enroll|request-rep|contact|sign-up|eligibility|savings|forms|samples|newsletter/.test(path)) {
    add('input', 'text', { radius: i % 2 ? 4 : 8, border: '#8A96A8' });
    if (r() < 0.6) add('dropdown', 'select', { radius: i % 2 ? 4 : 8 });
    add('checkbox', 'checkbox', { radius: i % 3 ? 3 : 0 });
  }
  if (/resources|downloads|faq|glossary|site-map/.test(path)) add('input', 'search', { radius: 20 });
  if (site.type === 'hcp' && /efficacy|safety|dosing|moa/.test(path)) add('tabs', 'pill', { radius: 16, fill: site.hex });
  if (site.type === 'patient' && /how-it-works|taking|injection/.test(path)) add('tabs', 'underline', { border: site.hex });
  if (/faq|side-effects|dose-modifications|eligibility|insurance/.test(path)) add('accordion', 'accordion', { border: i % 2 ? '#C8CFD8' : '#DDDDDD' });
  if (/efficacy|dosing|formulary|coding|dose-modifications/.test(path)) add('table', /formulary|coding/.test(path) ? 'comparison' : 'data', { border: '#C8CFD8' });
  if (site.type === 'hcp' && i % 4 === 0) add('modal', 'dialog', { radius: 8 });
  if (path === 'leaving-site' || path === 'partners' || path === 'foundations') add('modal', 'exit', { radius: 4 });
  const product = /products\//.test(path) || site.type === 'hcp' || (site.type === 'patient' && i % 5 !== 4);
  if (product) add('isi', site.type === 'corporate' ? 'inline' : 'pinned', { border: '#1C2430', size: site.type === 'patient' ? 10 : 11, radius: site.type === 'hcp' ? 0 : 2 });
  if (/safety|side-effects|products\//.test(path)) add('safety', site.type === 'patient' ? 'callout' : 'boxed-warning', { border: '#1C2430' });
  if (site.type === 'hcp' && r() < 0.7) add('references', 'list', { size: i % 2 ? 11 : 12 });
  if (site.type === 'hcp') add('hcp-gate', 'interstitial', { fill: shade(site.hex, -0.3) });
  if (/efficacy|os-data|pfs-data/.test(path)) add('clinical', 'chart', { fill: drift });
  if (/study-design|clinical-trials/.test(path)) add('clinical', 'study-design');
  if (/efficacy|moa/.test(path)) add('clinical', 'endpoint-stat', { size: [36, 40, 48][i % 3] });
  // Fixed, colorless additions (no random draws, no fills), so the palettes and the other samples stay as they were.
  if (i % 2 === 0) add('button', 'icon', { radius: site.radius });
  add('link', 'inline');
  if (/resources|downloads|publications|site-map|support/.test(path)) add('link', 'standalone');
  if (/enroll|eligibility|request-rep|samples|sign-up/.test(path)) add('checkbox', 'radio');
  if (/enroll|eligibility|request-rep|contact|forms/.test(path)) add('alert', 'info');
  if (/report-ae|safety-update|refills/.test(path)) add('alert', 'warning');
  if (site.type === 'hcp' && /efficacy|dosing|os-data|pfs-data|moa/.test(path)) add('references', 'footnote');
  return out;
}

export function sampleCapture(sites: SampleSite[], seed = 7): CaptureFile {
  const r = rng(seed);
  const pages: RawPage[] = [];
  for (const site of sites) {
    const base = site.url.replace(/\/+$/, '');
    const products = [...new Set(sites.map((x) => x.brand).filter((b) => b !== 'corporate'))];
    const paths = PATHS[site.type].flatMap((p) => (p.startsWith('products/') ? (p === 'products/zentavi' ? products.map((b) => `products/${b}`) : []) : [p]));
    const list = (site.type === 'email' ? paths : ['', ...paths]).slice(0, site.pages);
    list.forEach((path, i) => {
      const colors: Record<string, number> = { [site.hex]: 18 + Math.round(r() * 20), '#FFFFFF': 40, '#1C2430': 30 };
      for (let k = 0; k < 4; k++) colors[NEUTRALS[Math.floor(r() * NEUTRALS.length)] as string] = 2 + Math.round(r() * 12);
      if (i % 4 === 1) colors[shade(site.hex, 0.12)] = 6;
      if (i % 7 === 3) colors[shade(site.hex, -0.18)] = 5;
      if (i % 6 === 5) colors[shade(site.hex, -0.5)] = 4;
      if (/report-ae|adverse/.test(path)) colors['#C8102E'] = 3;
      if (/savings|copay/.test(path)) colors['#E67E22'] = 2;
      if (/stories|community/.test(path)) colors['#27AE60'] = 2;
      if (i === 3 && site.type === 'patient') colors['#6CB4EE'] = 2;
      if (i === 5 && site.type === 'hcp') colors['#2980B9'] = 1;
      const fonts: Record<string, number> = site.type === 'email' ? { Arial: 40, [site.font]: 8 } : { [site.font]: 40 };
      if (i % 3 === 2) fonts[FONT_DRIFT[i % FONT_DRIFT.length] as string] = 6;
      const sizes: Record<string, number> = {};
      for (let k = 0; k < 7; k++) sizes[String(SIZES[Math.floor(r() * SIZES.length)])] = 1 + Math.round(r() * 9);
      sizes['14'] = 20;
      sizes[site.type === 'patient' ? '10' : '11'] = 4;
      const spacing: Record<string, number> = {};
      for (let k = 0; k < 6; k++) spacing[String(SPACES[Math.floor(r() * SPACES.length)])] = 1 + Math.round(r() * 9);
      if (site.type === 'email') {
        sizes['13'] = 6;
        delete sizes['10'];
        delete sizes['11'];
      }
      pages.push({ url: `${base}/${path}`.replace(/\/$/, '/') || base, title: path || 'Home', colors, fonts, sizes, spacing, columns: site.columns, elements: sampleElements(site, path, i, r) });
    });
  }
  return { format: 'ds-studio-capture@1', capturedAt: '2026-12-02T10:40:00Z', sites: sites.map(({ url, type, brand }) => ({ url, type, brand })), pages };
}
