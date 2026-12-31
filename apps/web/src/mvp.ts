/**
 * The MVP journey (Phase 1): Intake → Discover → Consolidate → Foundations → Components → Brands
 * → Approve → Pilot → Deliver. Everything here is derived from the Discovery and the team's
 * decisions, so a real capture and the sample clients run through the same logic. Pure, no DOM.
 */

import { SPECS, specFor, type Spec } from './specs.ts';
import { A11Y_META, KIND_META, KINDS, PAGE_TYPES, SCOPE_MAX, SITE_TYPES, SKIP_META, emailSite, hostOf, isEmailUrl, isManual, pagePath, sampleCapture, aggregate, siteLabel, type Discovery, type Kind, type Layer, type PageSum, type SampleSite, type SiteInput, type SiteScope, type Variant } from './discovery.ts';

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
export type MvpRoute = 'overview' | 'agents' | 'intake' | 'discover' | 'consolidate' | 'system' | 'color' | 'type' | 'space' | 'layout' | 'shape' | 'elevation' | 'motion' | 'icons' | 'components' | 'component' | 'brands' | 'approve' | 'pilot' | 'deliver';
export const MVP_ROUTES: MvpRoute[] = ['overview', 'agents', 'intake', 'discover', 'consolidate', 'system', 'color', 'type', 'space', 'layout', 'shape', 'elevation', 'motion', 'icons', 'components', 'component', 'brands', 'approve', 'pilot', 'deliver'];
export const ROUTE_STEP: Record<MvpRoute, Step | null> = {
  overview: null,
  agents: null,
  intake: 'intake',
  discover: 'discover',
  consolidate: 'consolidate',
  system: 'foundations',
  color: 'foundations',
  type: 'foundations',
  space: 'foundations',
  layout: 'foundations',
  shape: 'foundations',
  elevation: 'foundations',
  motion: 'foundations',
  icons: 'foundations',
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
  /** What the brand book reader found in the file. Only the findings are kept, never the PDF. */
  read?: import('./bookReader.ts').BookRead;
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
  /** The plugin's last check of the file: after an apply, or a Verify on its own. rev: the update it had loaded. */
  report?: { kind?: 'apply' | 'verify'; file: string; done: number; skipped: number; failed: number; warnings: number; checked: number; mismatches: number; issues?: string[]; rev?: number; version?: number | null; at: string };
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
  /** Pages the crawl could not capture so far. */
  skipped?: number;
  last: string;
  error?: string;
  startedAt: string;
  max: number;
}
/** What the capture tool is asked to do, from intake: the sites, the emails and the crawl settings. */
/** Pages per site: the home page only, up to 40 by following links, or every page (sitemap and links) up to 500. */
export const ALL_PAGES_MAX = 500;
export function captureRequest(m: MvpState): { sites: SiteInput[]; emails: { src: string; brand: string }[]; max: number; sitemap: boolean; robots: boolean; hcpGate: boolean } {
  const all = m.crawlOpts.includes('all-pages');
  return {
    sites: m.sites.map(({ url, type, brand, scope }) => ({ url, type, brand, ...(scope ? { scope } : {}) })),
    emails: hasEmail(m) ? emailsOf(m).map(({ src, brand }) => ({ src, brand })) : [],
    max: all ? ALL_PAGES_MAX : m.crawlOpts.includes('links') ? 40 : 1,
    sitemap: all,
    robots: m.crawlOpts.includes('robots'),
    hcpGate: m.crawlOpts.includes('hcp-gate'),
  };
}

/** Where a value came from: the client's own sources, worked out from them, or DS Studio's default. */
export type Origin = 'found' | 'inferred' | 'default';
export const ORIGIN_LABEL: Record<Origin, string> = { found: 'Found', inferred: 'Inferred', default: 'Default' };
export const ORIGIN_HELP: Record<Origin, string> = {
  found: 'Found on the client’s sources',
  inferred: 'Inferred from the client’s sources',
  default: 'DS Studio default: nothing on the client’s sources set it',
};

/** One group of look-alikes the capture found, as the design team judged it. */
export interface GroupReview {
  state: 'confirmed' | 'excluded';
  /** A better name than the one the app gave it. */
  name?: string;
}
/** A component the capture missed, added by the team with the page it is on. */
export interface AddedComponent {
  id: string;
  kind: Kind;
  name: string;
  page: string;
}
/** Variants the team took out of a group the capture made, because they are a different component. */
export interface Split {
  id: string;
  /** The group they came from. */
  from: string;
  name: string;
  variants: string[];
}
export interface CaptureReview {
  groups: Record<string, GroupReview>;
  added: AddedComponent[];
  /** Missing in projects saved before splitting existed. */
  splits?: Split[];
  /** Set when the team approves the capture: from then on it is locked, and later changes to the live sites don't alter it. */
  lockedAt?: string;
  lockedBy?: string;
}
export interface Permission {
  /** Who at the client gave written permission. */
  by: string;
  date: string;
  /** HCP-gated sites the permission names: only those may pass the HCP gate. */
  hcpSites: string[];
}
/** What the team records for a component's evidence. Need and proof come from the app; these come from people. */
/** A person's record: who did it and when. */
export interface Signed {
  by: string;
  at: string;
  /** Approved by a client reviewer through their secure link (guest.ts), and the preview version they saw. */
  via?: 'guest';
  link?: string;
  fp?: string;
}
/** What people write and sign on a proof component. The app fills in every fact; people write the judgment. */
export interface SpecDocs {
  /** Usage page: when to use it, when not to, do and don't (one per line). */
  when?: string;
  whenNot?: string;
  dos?: string;
  donts?: string;
  /** Handoff page: notes for developers. */
  devNotes?: string;
  /** Accessibility page: screen reader notes. */
  srNotes?: string;
  /** Evidence page: why this design was chosen. */
  why?: string;
  /** Who built it: its approver must be someone else. */
  builtBy?: string;
  /** Need from a named reviewer's request, when the capture didn't find it. */
  request?: { by: string; why: string };
  /** The visual check in every brand and width: a person looks, the app never claims it. */
  visual?: Signed;
  /** Safety components: the client's medical, legal and regulatory reviewer. */
  mlr?: Signed;
  /** Dated changes to the record. */
  changelog?: { at: string; what: string }[];
}
/** Phase 3 gate: people who didn't build the components try the docs. */
export interface ProofReviews {
  /** An outside designer built a page from the docs alone. */
  designer?: Signed & { page: string; ok: boolean; notes: string };
  /** A developer read the handoff pages: gaps, one per line; none means it holds everything. */
  developer?: Signed & { gaps: string };
}
export interface EvidenceInput {
  /** Public systems (or, for pharma, the client's approved pages) compared for anatomy, states and behavior. */
  precedent?: string[];
  precedentNote?: string;
  /** The client's regulatory rule that applies (pharma components). */
  regulatory?: string;
  /** Link to user research on this component: earns the User-tested mark. */
  research?: string;
}

/** Checks that run in the browser and are kept with the project. */
export interface BrowserChecks {
  /** Every component preview drawn in a 320px frame: which spilled over. */
  w320?: { at: string; total: number; failures: string[] };
  /** Long labels, missing content and enlarged text, drawn and measured in the browser, by spec. */
  stress?: Record<string, { at: string; total: number; failures: string[] }>;
}
/** One change in a release, for its notes. */
export interface ReleaseChange {
  kind: 'added' | 'changed' | 'renamed' | 'removed';
  what: 'token' | 'component' | 'brand' | 'layout';
  name: string;
  from?: string;
  to?: string;
}
/** What the system was at a release: the next release is compared with it. */
export interface ReleaseSnapshot {
  /** CSS name → path, type, a hash of its value in every brand and layout, and its value for the notes. */
  tokens: Record<string, { p: string; t: string; h: string; v: string }>;
  /** Figma variable (collection/name) → its CSS name. */
  vars: Record<string, string>;
  /** Component id → name and a fingerprint of what Figma draws. */
  components: Record<string, { n: string; fp: string }>;
  /** Figma component sets, as "page / name". */
  sets: string[];
  brands: string[];
  layouts: string[];
}
/** A released version of the system, with what changed since the one before. */
export interface Release {
  version: string;
  at: string;
  by: string;
  notes: string;
  /** Breaking: removes something, or drops the names deprecated since the last major. */
  major: boolean;
  changes: ReleaseChange[];
  /** Renamed tokens: the old path stays in code as a deprecated alias of the new one until the next major. */
  aliases: { from: string; to: string }[];
  /** What the plugin does in Figma for this release: rename in place (bindings survive), then remove. */
  figma: { renames: { collection: string; from: string; to: string }[]; removes: { collection: string; name: string }[]; removeSets: { page: string; name: string }[] };
  /** Kept on the latest release only. */
  snapshot?: ReleaseSnapshot;
}

export interface MvpState {
  industry: string;
  checks?: BrowserChecks;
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
  /** Released versions, oldest first. The first is made at delivery (1.0.0). */
  releases?: Release[];
  /** A capture running on the local DS Studio server (cleared once its results are imported). */
  capture?: CaptureRun;
  /** Edits made by hand in the paired Figma file, as the plugin reported them, and what the team decided. */
  figmaEdits?: FigmaEdit[];
  /** Accepted edits: they override the generated system everywhere (screens, deliverables, Figma). See Edits. */
  edits?: Edits;
  /** Component sets whose drawing the team chose to keep as edited in Figma: DS Studio no longer redraws them. */
  figmaOwned?: string[];
  /** The design team's review of what the capture found, before anything is built from it. */
  captureReview?: CaptureReview;
  /** Written permission from the client to capture its sites. Needed before a real capture starts. */
  permission?: Permission;
  /** Evidence the team recorded per component id: precedent, regulatory rules, user research. */
  evidence?: Record<string, EvidenceInput>;
  /** Proof components: the person-written parts of their four written pages, and their sign-offs. */
  docs?: Record<string, SpecDocs>;
  /** Components a designer added by hand: screenshots tagged as library components, and library presets picked. */
  manual?: ManualSources;
  /** The client has no website to capture: discovery starts from screenshots and library presets only. */
  noWebsite?: boolean;
  /** What the team decided about each page the capture could not get, by URL: leave it out, or list it as a known gap. */
  gapDecisions?: Record<string, GapDecision>;
  /** Who approved each review item, and when. */
  approvals?: Record<string, Signed>;
  /** When each item was last sent for review: a guest decision counts only for the round it was made in. */
  sent?: Record<string, string>;
  /** Client reviewers' secure links and their decisions. Owned by the server: see guest.ts. */
  guest?: import('./guest.ts').GuestState;
  /** Agent runs, people's approvals of their output, and the agents' audit log. See agents.ts. */
  agents?: import('./agents.ts').AgentsState;
  /** Review B: the reference matcher's calls, as the designer settled them. */
  matches?: import('./matcher.ts').MatchesState;
  /** Review B: the designer's yes or no to each Pre-built fill. */
  fills?: import('./fills.ts').FillsState;
  proofReviews?: ProofReviews;
  delivered: boolean;
  log: { at: string; text: string }[];
}

export type GapDecision = 'out' | 'gap';
export const GAP_DECISION_LABEL: Record<GapDecision, string> = { out: 'Out of scope', gap: 'Known gap' };

/** Sets one site's own crawl scope, or clears it (undefined) so the project's settings apply. Refused once discovery has started. */
export function setSiteScope(m: MvpState, index: number, scope: SiteScope | undefined): boolean {
  const site = m.sites[index];
  if (!site || m.discovery || m.capture?.state === 'running') return false;
  if (!scope) {
    delete site.scope;
    return true;
  }
  const clean: SiteScope = {};
  if (scope.all) clean.all = true;
  if (scope.max !== undefined) clean.max = Math.max(1, Math.min(SCOPE_MAX, Math.round(scope.max)));
  for (const k of ['include', 'exclude'] as const) {
    const paths = [...new Set((scope[k] ?? []).map((x) => x.trim()).filter((x) => x.startsWith('/') && !/[,|\s]/.test(x)))];
    if (paths.length) clean[k] = paths;
  }
  site.scope = clean;
  return true;
}
/** Pages the capture could not get that are worth a decision. robots.txt skips are the client's own choice, so they are only listed. */
export const gapsToDecide = (d: Discovery) => (d.skipped ?? []).filter((k) => k.reason !== 'robots');
export const openGaps = (m: MvpState, d: Discovery) => gapsToDecide(d).filter((k) => !m.gapDecisions?.[k.url]);
/** Records (or clears, with null) the team's decision on a page the capture could not get. */
export function decideGap(m: MvpState, d: Discovery, url: string, decision: GapDecision | null): boolean {
  if (!gapsToDecide(d).some((k) => k.url === url)) return false;
  const all = { ...(m.gapDecisions ?? {}) };
  if (decision) all[url] = decision;
  else delete all[url];
  m.gapDecisions = all;
  return true;
}
/** Marks every open gap as a known gap. Returns how many were marked. */
export function acceptOpenGaps(m: MvpState, d: Discovery): number {
  const open = openGaps(m, d);
  m.gapDecisions = { ...(m.gapDecisions ?? {}), ...Object.fromEntries(open.map((k) => [k.url, 'gap' as const])) };
  return open.length;
}

export const INDUSTRIES = ['Pharma & life sciences', 'Medical devices', 'Consumer health', 'Other'];
/** Reference systems: each lends a working method (structure, token levels, status labels, contribution criteria), never its look. */
export const INSPIRATION = ['Carbon', 'Material', 'Atlassian', 'GOV.UK'];
export const CRAWL_OPTS: { id: string; label: string }[] = [
  { id: 'links', label: 'Follow links within each site (up to 40 pages a site)' },
  { id: 'all-pages', label: 'Crawl every page: read the sitemap and follow every link (up to 500 pages a site; takes much longer)' },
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
export const intakeReady = (m: MvpState) => m.books.length > 0 && (m.sites.length > 0 || !!m.noWebsite);
/** What still stops a real capture: written permission, naming every HCP-gated site the crawler would pass. */
export function permissionGaps(m: MvpState): string[] {
  const pm = m.permission;
  if (!pm || !pm.by.trim() || !pm.date) return ['No written permission is recorded.'];
  const gated = m.crawlOpts.includes('hcp-gate') ? m.sites.filter((s) => s.type === 'hcp' && !pm.hcpSites.includes(s.url)) : [];
  return gated.map((s) => `${hostOf(s.url)} is behind an HCP gate, but the permission doesn’t name it.`);
}

// ---------------------------------------------------------------- consolidation
const ROLE_NAMES: Record<string, string> = {
  'button|filled': 'Primary button',
  'button|outline': 'Secondary button',
  'button|text': 'Tertiary button',
  'button|danger': 'Danger button',
  'button|icon': 'Icon button',
  'link|inline': 'Link in text',
  'link|standalone': 'Standalone link',
  'alert|info': 'Info alert',
  'alert|success': 'Success alert',
  'alert|warning': 'Warning alert',
  'alert|danger': 'Error alert',
  'hero|hero': 'Hero',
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
  'references|footnote': 'Footnote',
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
  /** Split off by the team from another group. */
  split?: { from: string; fromName: string };
}
/** Pages on which any of these variants appear. */
function pagesWith(d: Discovery, ids: Set<string>): PageSum[] {
  return d.pages.filter((p) => p.variants.some((v) => ids.has(v)));
}
export const TINY_PAGES = 3;

/**
 * Variants grouped by what they are for (kind + role): the duplication map. Splits the team made in the capture
 * review take their variants out of the group they came from and become groups of their own.
 */
export function groups(d: Discovery, splits: Split[] = []): Group[] {
  const by = new Map<string, Variant[]>();
  for (const v of d.variants) by.set(`${v.kind}|${v.role}`, [...(by.get(`${v.kind}|${v.role}`) ?? []), v]);
  const make = (id: string, vs: Variant[]): Group => {
    const v0 = vs[0] as Variant;
    return { id, kind: v0.kind, role: v0.role, name: roleName(v0.kind, v0.role), layer: KIND_META[v0.kind].layer, variants: vs, pages: pagesWith(d, new Set(vs.map((v) => v.id))).length };
  };
  const out: Group[] = [...by.entries()].map(([id, vs]) => make(id, vs));
  for (const sp of splits) {
    const from = out.find((g) => g.id === sp.from);
    const taken = from?.variants.filter((v) => sp.variants.includes(v.id)) ?? [];
    // A split that would empty its group, or whose variants are gone, is ignored.
    if (!from || !taken.length || taken.length === from.variants.length) continue;
    const rest = from.variants.filter((v) => !taken.includes(v));
    Object.assign(from, make(from.id, rest), { name: from.name });
    out.push({ ...make(sp.id, taken), name: sp.name, split: { from: from.id, fromName: from.name } });
  }
  for (const g of out) {
    // A group the team split off on purpose is not offered for merging back.
    // Nor is a group made only of a designer's screenshots or presets: they chose it on purpose.
    const sib = g.split || g.variants.every(isManual) ? undefined : out.filter((x) => x.kind === g.kind && x.id !== g.id).sort((a, b) => b.pages - a.pages)[0];
    if (sib && g.layer === 'core' && g.pages <= TINY_PAGES && sib.pages > g.pages) g.decide = { into: sib.id, intoName: sib.name };
  }
  return out.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || b.pages - a.pages);
}
/** The project's groups, with the team's splits applied. */
export const groupsOf = (m: MvpState, d: Discovery) => groups(d, m.captureReview?.splits);
export const undecided = (m: MvpState, d: Discovery) => groupsOf(m, d).filter((g) => g.decide && !m.decisions[g.id] && !excluded(m, g.id) && !excluded(m, g.decide.into));

// ---------------------------------------------------------------- capture review
/** Safety components are always checked one at a time, never confirmed in bulk. */
export const SAFETY_KINDS: Kind[] = ['isi', 'safety', 'references'];
export type Confidence = 'high' | 'medium' | 'low';
/**
 * How sure the app is that a group is one real component, named right: rare groups and groups with many
 * different looks are doubtful. The team confirms clear groups together and checks doubtful ones one by one.
 */
export function confidence(g: Pick<Group, 'pages' | 'variants'>): Confidence {
  if (g.pages <= TINY_PAGES) return 'low';
  if (g.variants.length > 6 || g.pages < 10) return 'medium';
  return 'high';
}
const reviewOf = (m: MvpState, id: string): GroupReview | undefined => m.captureReview?.groups[id];
export const excluded = (m: MvpState, id: string) => reviewOf(m, id)?.state === 'excluded';
/** Projects saved before the capture review existed count as reviewed once they were consolidated. */
export const captureLocked = (m: MvpState) => !!m.captureReview?.lockedAt || (!m.captureReview && m.consolidated);
/** Groups the team has not confirmed or excluded yet. */
export const unreviewed = (m: MvpState, d: Discovery) => groupsOf(m, d).filter((g) => !reviewOf(m, g.id));
export function reviewGroup(m: MvpState, id: string, state: GroupReview['state'], name?: string): void {
  if (captureLocked(m)) return;
  m.captureReview ??= { groups: {}, added: [] };
  const prev = m.captureReview.groups[id];
  const nm = name?.trim() || prev?.name;
  m.captureReview.groups[id] = { state, ...(nm ? { name: nm } : {}) };
}
/** Confirms every high-confidence group at once, except safety components. Returns how many. */
export function confirmClear(m: MvpState, d: Discovery): number {
  const xs = unreviewed(m, d).filter((g) => confidence(g) === 'high' && !SAFETY_KINDS.includes(g.kind));
  for (const g of xs) reviewGroup(m, g.id, 'confirmed');
  return xs.length;
}
export function addMissed(m: MvpState, kind: Kind, name: string, page: string): AddedComponent | null {
  if (captureLocked(m) || !name.trim() || !/^(https?|email):\/\//.test(page.trim())) return null;
  m.captureReview ??= { groups: {}, added: [] };
  const a: AddedComponent = { id: `added-${m.captureReview.added.length + 1}`, kind, name: name.trim(), page: page.trim() };
  m.captureReview.added.push(a);
  return a;
}
/**
 * Takes some of a group's variants out into a new group, because they are a different component. The group they
 * came from must keep at least one variant. Both groups need deciding again: what each one holds has changed.
 */
export function splitGroup(m: MvpState, d: Discovery, from: string, variantIds: string[], name: string): Split | null {
  if (captureLocked(m) || !name.trim()) return null;
  const g = groupsOf(m, d).find((x) => x.id === from);
  const ids = [...new Set(variantIds)].filter((id) => g?.variants.some((v) => v.id === id));
  if (!g || !ids.length || ids.length >= g.variants.length) return null;
  m.captureReview ??= { groups: {}, added: [] };
  const splits = (m.captureReview.splits ??= []);
  let n = splits.length + 1;
  while (splits.some((x) => x.id === `split-${n}`)) n++;
  const sp: Split = { id: `split-${n}`, from, name: name.trim(), variants: ids };
  splits.push(sp);
  delete m.captureReview.groups[from];
  return sp;
}
/** Puts a split's variants back in the group they came from, and any splits made from it after. */
export function undoSplit(m: MvpState, id: string): boolean {
  const cr = m.captureReview;
  const sp = cr?.splits?.find((x) => x.id === id);
  if (!cr?.splits || !sp || captureLocked(m)) return false;
  const gone = new Set([id]);
  for (const x of cr.splits) if (gone.has(x.from)) gone.add(x.id);
  cr.splits = cr.splits.filter((x) => !gone.has(x.id));
  for (const g of gone) {
    delete cr.groups[g];
    delete m.decisions[g];
  }
  delete cr.groups[sp.from];
  return true;
}
/** Approves the capture: every group decided. It is locked and dated, and building can start. */
export function lockCapture(m: MvpState, d: Discovery, by: string, at = new Date().toISOString()): boolean {
  if (captureLocked(m) || unreviewed(m, d).length || !by.trim()) return false;
  m.captureReview ??= { groups: {}, added: [] };
  m.captureReview.lockedAt = at;
  m.captureReview.lockedBy = by.trim();
  return true;
}

export interface Component {
  id: string;
  name: string;
  kind: Kind;
  role: string;
  layer: Layer;
  variants: Variant[];
  pages: number;
  /** Added by the team in the capture review: the page it is on. */
  addedOn?: string;
  /** Split off by the team from another group in the capture review. */
  splitFrom?: string;
  /** Review B: the library component it is built from, or '' when the designer made it New. */
  libSpec?: string;
}
/** The proposed components once the capture review (renames, exclusions, additions) and keep/merge decisions are applied. */
/** The library components in this system: a found component they replace, a named reviewer's request, or a Pre-built component the designer approved at Review B. */
export const systemSpecs = (m: MvpState, d: Discovery): Spec[] => {
  const cs = components(m, d);
  return SPECS.filter((s) => cs.some((c) => specFor(c) === s) || !!m.docs?.[s.id]?.request || m.fills?.decisions[`fill|add-${s.id}`]?.ok === true);
};
/** The review item a found component belongs to: its proof component's, if one replaces it. */
export const itemOf = (c: Pick<Component, 'id' | 'kind' | 'role' | 'splitFrom' | 'libSpec'>) => `c-${specFor(c)?.id ?? c.id}`;
export function components(m: MvpState, d: Discovery): Component[] {
  const gs = groupsOf(m, d).filter((g) => !excluded(m, g.id));
  const merged = gs.filter((g) => g.decide && m.decisions[g.id] === 'merge' && !excluded(m, g.decide.into));
  const found: Component[] = gs
    .filter((g) => !merged.includes(g))
    .map((g) => {
      const extra = merged.filter((x) => x.decide?.into === g.id).flatMap((x) => x.variants);
      const variants = [...g.variants, ...extra];
      return { id: g.id, name: reviewOf(m, g.id)?.name ?? g.name, kind: g.kind, role: g.role, layer: g.layer, variants, pages: extra.length ? pagesWith(d, new Set(variants.map((v) => v.id))).length : g.pages, ...(g.split ? { splitFrom: g.split.from } : {}) };
    });
  const added: Component[] = (m.captureReview?.added ?? []).map((a) => ({ id: a.id, name: a.name, kind: a.kind, role: 'added', layer: KIND_META[a.kind].layer, variants: [], pages: 1, addedOn: a.page }));
  const calls = m.matches?.decisions ?? {};
  return [...found, ...added].map((c) => {
    const dec = calls[c.id];
    return dec ? { ...c, libSpec: dec.call === 'new' ? '' : (dec.spec ?? '') } : c;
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
  /** Found: the base is a color from the client's sites. Default: DS Studio's status or fallback color. The other steps are inferred from the base. */
  origin: Origin;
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
    const base0 = f ? top(f)?.hex : undefined;
    return { id, name, base: base0 ?? fallback, steps: ramp(base0 ?? fallback), found: list.map((c) => c.hex), pages: f ? pagesOf(f) : 0, origin: base0 ? 'found' : 'default' };
  };
  const [p1, p2, ...more] = brandFams;
  const status = (f: Family) => (fams.has(f) && !brandFams.includes(f) ? f : undefined);
  const ramps = [
    mk('primary', 'Primary', p1, '#1F5FA8'),
    { ...mk('secondary', 'Secondary', p2, p1 ? (top(p1)?.hex ?? '#1F5FA8') : '#1F5FA8'), ...(!p2 && p1 ? { origin: 'inferred' as Origin } : {}) },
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
  neutral.origin = mid ? 'found' : 'default';
  // Steps edited in Figma and accepted: the edited step wins; an edited 600 is the ramp's new base.
  for (const r of ramps) {
    r.steps = r.steps.map((h, i) => editHex(edits, `var:Primitives/${r.id}/${RAMP_STEPS[i]}@Value`) ?? h);
    r.base = editHex(edits, `var:Primitives/${r.id}/600@Value`) ?? r.base;
  }
  return { found: d.colors.length, ramps, removed: removed.map((c) => ({ hex: c.hex, pages: c.pages })), brandOnly: more.map((f) => ({ hex: top(f)?.hex ?? '', pages: pagesOf(f) })) };
}
/** The role colors every preview and check uses: the same values the tokens export. */
export interface Palette {
  text: string;
  muted: string;
  border: string;
  /** Field and control outlines: must reach 3:1 against the surface. */
  control: string;
  surface: string;
  subtle: string;
  inverse: string;
  danger: string;
  warning: string;
  success: string;
}
/** Ramp step names the role tokens point at. Kept here so previews, checks and tokens agree. */
export const PALETTE_STEPS: Record<Exclude<keyof Palette, 'surface'>, [Ramp['id'], number]> = {
  text: ['neutral', 900],
  muted: ['neutral', 600],
  border: ['neutral', 200],
  control: ['neutral', 500],
  subtle: ['neutral', 50],
  inverse: ['neutral', 50],
  danger: ['danger', 600],
  warning: ['warning', 600],
  success: ['success', 600],
};
export function paletteOf(cp: ColorPlan): Palette {
  const at = ([id, step]: [Ramp['id'], number]) => cp.ramps.find((r) => r.id === id)?.steps[RAMP_STEPS.indexOf(step)] ?? '#000000';
  const out = { surface: '#FFFFFF' } as Palette;
  for (const k of Object.keys(PALETTE_STEPS) as (keyof typeof PALETTE_STEPS)[]) out[k] = at(PALETTE_STEPS[k]);
  return out;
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
// ---------------------------------------------------------------- audience
/** Audience is a mode, like brand and layout: the same token names, a value for each reader. */
export type Audience = 'hcp' | 'patient';
export const AUDIENCES: { id: Audience; label: string; note: string }[] = [
  { id: 'hcp', label: 'HCP', note: 'Healthcare professionals: dense data, tables and references at the standard sizes.' },
  { id: 'patient', label: 'Patient', note: 'Patients and caregivers: body and small text one step larger, more room between blocks. Legal text is locked and does not change.' },
];
/** For patients, body and small text take the next step up the same scale, so every size stays on the scale. */
export const PATIENT_TYPE: Record<string, string> = { body: 'body.large', small: 'body' };
/** For patients, stacks between blocks take one step more space, on the same scale. */
export const PATIENT_STACK = ['md', 'lg', 'xl'];
export const audienceStep = (aud: Audience, group: string, size: string, step: number) => (aud === 'patient' && group === 'stack' && PATIENT_STACK.includes(size) ? Math.min(step + 1, SPACE_STEPS.length) : step);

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
  const headingOrigin: Origin = edits?.['font:heading'] || d.fonts[0] ? 'found' : 'default';
  return { found: d.sizes.length, fonts: d.fonts, steps, belowLegal: d.sizes.filter((s) => s.px < 11).map((s) => s.px), heading: edits?.['font:heading'] || (d.fonts[0]?.family ?? 'Inter'), headingOrigin, scaleOrigin: 'default' as Origin };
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
  hero: { desktop: 'Text and media side by side, section padding top and bottom', tablet: 'Text and media side by side, narrower', mobile: 'Media above the text, full width; buttons stack full width', email: '' },
  link: { desktop: 'Inline in text or on its own line', tablet: 'Same', mobile: 'Standalone links get a 44px tap area', email: 'Underlined, in the brand color' },
  card: { desktop: '3 across', tablet: '2 across', mobile: '1 across, full width', email: '2 across, stacking to 1 on phones' },
  input: { desktop: 'Fixed width in a 2-column form', tablet: 'Full column width', mobile: 'Full width, 16px text so iOS does not zoom', email: '' },
  dropdown: { desktop: 'Custom list', tablet: 'Custom list', mobile: 'Native picker', email: '' },
  checkbox: { desktop: '20px box', tablet: '20px box', mobile: '44px touch target', email: '' },
  tabs: { desktop: 'All tabs visible', tablet: 'All tabs visible', mobile: 'Scrolls sideways; more than 4 tabs become an accordion', email: '' },
  accordion: { desktop: 'Full width of its column', tablet: 'Full width', mobile: 'Full width, 48px headers', email: '' },
  table: { desktop: 'All columns', tablet: 'All columns, tighter padding', mobile: 'First column fixed, the rest scroll sideways', email: '3 columns at most' },
  navigation: { desktop: 'Full menu in the header', tablet: 'Condensed menu', mobile: 'Menu button opens a full-screen menu', email: 'Logo bar only; footer keeps unsubscribe and legal links' },
  modal: { desktop: 'Centred, 560px', tablet: 'Centred, 560px', mobile: 'Full-screen sheet', email: '' },
  alert: { desktop: 'Full width of its column', tablet: 'Full width', mobile: 'Full width; the close button has a 44px tap area', email: '' },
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
  origin: { primary: Origin; heading: Origin; radius: Origin };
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
    const editedPrimary = editHex(e, `var:Primitives/brand/${brand.id}/600@Value`);
    const editedRadius = editNum(e, `var:Shape/radius/control@${brand.name}`);
    // The setup color is what the team typed for the brand: inferred, not found on the sites.
    const origin = { primary: (editedPrimary || color ? 'found' : 'inferred') as Origin, heading: (font ? 'found' : 'default') as Origin, radius: (editedRadius !== undefined || radius !== undefined ? 'found' : 'default') as Origin };
    return { brand, primary: editedPrimary ?? color?.hex ?? brand.hex, heading: font?.family ?? 'Inter', radius: editedRadius ?? radius ?? 6, hasBook: m.books.some((b) => b.brand === brand.id), sites, pages: d.pages.filter((p) => sites.includes(p.site)).length, origin };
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
  { id: 'f-space', name: 'Spacing', route: 'space' },
  { id: 'f-layout', name: 'Layout', route: 'layout' },
  { id: 'f-shape', name: 'Shape', route: 'shape' },
  { id: 'f-elevation', name: 'Elevation', route: 'elevation' },
  { id: 'f-motion', name: 'Motion', route: 'motion' },
  { id: 'f-icons', name: 'Icons and content', route: 'icons' },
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
    // A system component is one review item, in place of the found components it replaces. Found components that
    // aren't one of the 25 are on the backlog: not built in this release, so not reviewed.
    ...systemSpecs(m, d).map((s) => ({ id: `c-${s.id}`, area: 'components' as const, name: s.name, layer: s.layer, reviewer: reviewerFor(m, s.layer === 'pharma' ? ['pharma', 'components'] : ['components']) })),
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
      (m.sent ??= {})[id] = new Date().toISOString();
      n++;
    }
  }
  return n;
}
export function decide(m: MvpState, id: string, ok: boolean, who: string, text?: string): void {
  if (statusOf(m, id) !== 'review') return;
  m.status[id] = ok ? 'approved' : 'rejected';
  if (ok) (m.approvals ??= {})[id] = { by: who, at: new Date().toISOString() };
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

// ---------------------------------------------------------------- manual sources: screenshots and library presets
/** A screenshot a designer uploaded of a component they want, tagged as one of the library components. */
export interface Upload {
  id: string;
  /** The library component it shows (a Spec id). */
  spec: string;
  /** What the designer calls it, like "Primary CTA on the dosing page". */
  name: string;
  note?: string;
  /** JPEG data URL, shrunk in the browser to at most 960px wide. */
  image: string;
  /** The main colors in the picture, most used first. */
  colors: string[];
  by: string;
  at: string;
}
export interface ManualSources {
  uploads: Upload[];
  /** Library components picked as a starting point (Spec ids). */
  presets: string[];
  /** Who picked each preset. */
  presetBy?: Record<string, string>;
}
/** The found role a library component stands for, when the spec doesn't name one. */
const DEFAULT_ROLE: Partial<Record<Kind, string>> = { link: 'standalone', dropdown: 'select', hero: 'hero', card: 'content', accordion: 'accordion', tabs: 'pill', table: 'data', alert: 'info', isi: 'pinned', 'hcp-gate': 'interstitial' };
export const specRole = (s: Spec): { kind: Kind; role: string } => {
  const kind = s.kinds[0] as Kind;
  return { kind, role: s.roles?.[0] ?? DEFAULT_ROLE[kind] ?? kind };
};
export const manualOf = (m: MvpState): ManualSources => m.manual ?? { uploads: [], presets: [] };
export const hasManual = (m: MvpState) => manualOf(m).uploads.length > 0 || manualOf(m).presets.length > 0;
/** Where manual variants say they were found, in place of a site. */
export const UPLOAD_SITE = 'Uploaded screenshots';
export const PRESET_SITE = 'Library presets';
/** The designer's screenshots and presets, as variants: they then go through the capture review like anything found. */
export function manualVariants(m: MvpState): Variant[] {
  const ms = manualOf(m);
  const ups = ms.uploads.flatMap((u): Variant[] => {
    const s = SPECS.find((x) => x.id === u.spec);
    if (!s) return [];
    return [{ id: `up-${u.id}`, ...specRole(s), ...(u.colors[0] ? { fill: u.colors[0] } : {}), pages: 0, uses: 1, sites: [UPLOAD_SITE], example: u.name, name: u.name, shots: { default: u.image }, origin: 'upload', addedBy: u.by, addedAt: u.at, ...(u.note ? { note: u.note } : {}) }];
  });
  const pre = ms.presets.flatMap((id): Variant[] => {
    const s = SPECS.find((x) => x.id === id);
    return s ? [{ id: `lib-${s.id}`, ...specRole(s), pages: 0, uses: 0, sites: [PRESET_SITE], example: s.name, name: s.name, origin: 'preset', ...(ms.presetBy?.[s.id] ? { addedBy: ms.presetBy[s.id] } : {}) }] : [];
  });
  return [...ups, ...pre];
}
/**
 * The discovery with the designer's screenshots and presets in it. Earlier manual variants are replaced, so this can
 * run after every change. With no capture, it is a discovery of its own ('manual'): no pages, no sites.
 */
export function withManual(m: MvpState, base?: Discovery, at = new Date().toISOString()): Discovery {
  const d: Discovery = base ?? { source: 'manual', capturedAt: at, sites: [], pages: [], colors: [], fonts: [], sizes: [], spacing: [], grids: [], variants: [] };
  const variants = [...d.variants.filter((v) => !isManual(v)), ...manualVariants(m)];
  const colors = d.colors.map((c) => ({ ...c, sites: c.sites.filter((x) => x !== UPLOAD_SITE) })).filter((c) => c.uses > 0 && (c.sites.length || c.pages));
  for (const u of manualOf(m).uploads)
    for (const hex of u.colors) {
      const c = colors.find((x) => x.hex.toLowerCase() === hex.toLowerCase());
      if (c) {
        if (!c.sites.includes(UPLOAD_SITE)) c.sites.push(UPLOAD_SITE);
      } else colors.push({ hex, uses: 1, pages: 0, sites: [UPLOAD_SITE] });
    }
  return { ...d, variants, colors };
}
/** Puts the latest screenshots and presets into the project's discovery, unless the capture review is locked. */
export function refreshManual(m: MvpState): void {
  if (m.discovery && !captureLocked(m)) m.discovery = withManual(m, m.discovery);
}
export function addUpload(m: MvpState, u: Omit<Upload, 'id'>): Upload | null {
  if (captureLocked(m) || !SPECS.some((s) => s.id === u.spec) || !u.image.startsWith('data:image/')) return null;
  const ms = (m.manual ??= { uploads: [], presets: [] });
  let n = ms.uploads.length + 1;
  while (ms.uploads.some((x) => x.id === `u${n}`)) n++;
  const up: Upload = { ...u, id: `u${n}`, name: u.name.trim() || (SPECS.find((s) => s.id === u.spec)?.name ?? 'Component') };
  ms.uploads.push(up);
  refreshManual(m);
  return up;
}
export function removeUpload(m: MvpState, id: string): boolean {
  const ms = m.manual;
  if (!ms || captureLocked(m) || !ms.uploads.some((u) => u.id === id)) return false;
  ms.uploads = ms.uploads.filter((u) => u.id !== id);
  if (m.captureReview) delete m.captureReview.groups[`up-${id}`];
  refreshManual(m);
  return true;
}
export function retagUpload(m: MvpState, id: string, spec: string): boolean {
  const u = m.manual?.uploads.find((x) => x.id === id);
  if (!u || captureLocked(m) || !SPECS.some((s) => s.id === spec)) return false;
  u.spec = spec;
  refreshManual(m);
  return true;
}
export function togglePreset(m: MvpState, id: string, by: string): boolean {
  if (captureLocked(m) || !SPECS.some((s) => s.id === id)) return false;
  const ms = (m.manual ??= { uploads: [], presets: [] });
  if (ms.presets.includes(id)) {
    ms.presets = ms.presets.filter((x) => x !== id);
    if (ms.presetBy) delete ms.presetBy[id];
  } else {
    ms.presets.push(id);
    (ms.presetBy ??= {})[id] = by;
  }
  refreshManual(m);
  return true;
}
/** Starts discovery from the screenshots and presets alone: for clients with no website, or to skip the crawl. */
export function startManual(m: MvpState, at = new Date().toISOString()): boolean {
  if (m.discovery || !hasManual(m)) return false;
  m.discovery = withManual(m, undefined, at);
  m.crawl = 0;
  return true;
}

// ---------------------------------------------------------------- journey state
export function stepDone(m: MvpState, s: Step): boolean {
  const sent = (area: Item['area']) => {
    const c = counts(m, area);
    return c.total > 0 && c.draft === 0;
  };
  switch (s) {
    case 'intake': return m.crawl !== undefined || !!m.discovery;
    case 'discover': return !!m.discovery && captureLocked(m);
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
    case 'consolidate': return !!m.discovery && captureLocked(m);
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
  if (m.discovery) return captureLocked(m) ? 'consolidate' : 'discover';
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
    ...(d.skipped?.length
      ? ['## Pages not captured', 'The report was built without these pages.', mdTable(['Page', 'Problem', 'Decision'], d.skipped.map((k) => [k.url, `${SKIP_META[k.reason].label}${k.status ? ` (${k.status})` : ''}`, k.reason === 'robots' ? 'Client’s robots.txt' : m.gapDecisions?.[k.url] ? GAP_DECISION_LABEL[m.gapDecisions[k.url] as GapDecision] : 'Not decided yet']))]
      : []),
    ...(d.a11y?.length
      ? ['## Accessibility on today’s sites', 'Automated checks on the captured pages. Not a full audit: enough to steer the decisions ahead.', mdTable(['Issue', 'WCAG', 'Elements', 'Pages', 'Carried into'], d.a11y.map((f) => [A11Y_META[f.check].label, A11Y_META[f.check].wcag, f.count, f.pages, A11Y_META[f.check].into]))]
      : []),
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
    ...groupsOf(m, d).filter((g) => g.split).map((g) => `- ${reviewOf(m, g.id)?.name ?? g.name}: split from ${g.split?.fromName} by the design team (${g.variants.length} of its variants)`),
    ...groupsOf(m, d).filter((g) => g.decide).map((g) => `- ${g.name}: ${m.decisions[g.id] === 'merge' ? `merged into ${g.decide?.intoName}` : m.decisions[g.id] === 'keep' ? 'kept as its own component' : 'not decided'}`),
  ].join('\n\n');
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
    `System coverage: ${r.coverage}% (${r.mapped} of ${r.rows.length} elements). Hard-coded values on the live page: ${r.before}. DS Studio has not checked the rebuilt page for hard-coded values or safety wording.`,
    mdTable(['Found', 'System component'], r.rows.map((x) => [`${roleName(x.variant.kind, x.variant.role)} (${x.variant.id})`, x.component?.name ?? 'kept custom'])),
    '## Confirmed by the team',
    'These are confirmations made by people, not checks DS Studio ran.',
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

/** Deprecated aliases still in code: the renames since (and including) the last major release, with where each started. */
export function deprecatedAliases(m: Pick<MvpState, 'releases'>): { from: string; to: string; since: string }[] {
  const out: { from: string; to: string; since: string }[] = [];
  for (const r of m.releases ?? []) {
    if (r.major) out.length = 0;
    for (const a of r.aliases) out.push({ ...a, since: r.version });
  }
  return out;
}
