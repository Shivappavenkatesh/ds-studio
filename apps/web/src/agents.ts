/**
 * The agent pipeline from "DS Studio — agent pipeline deep dive": seventeen agents and an orchestrator.
 *
 * Every agent follows one contract:
 *  - It reads the project and returns proposals (findings), each with its evidence and a confidence score.
 *  - It never changes the project: agents run on a frozen copy, so a write throws. Only people approve.
 *  - Every run is written to the audit log with the agent, its version, who started it and a fingerprint of its inputs.
 *  - When its inputs change after a run, its result is out of date until it runs again.
 *
 * Code measures; AI interprets. The agents built so far are code only. Steps the spec gives to an AI model
 * (naming templates, recognising components, explaining groups) are listed as AI slots and shown as not run.
 */

import { A11Y_META, SKIP_META, hostOf, isEmailUrl, pagePath, siteLabel, type Discovery, type PageSum } from './discovery.ts';
import { colorDiff, foundationCheck, FOUNDATIONS } from './foundations.ts';
import { evidenceOf } from './evidence.ts';
import { tokenChecks, tokenErrors, tokens } from './tokensExport.ts';
import { projectTokenChecks } from './parity.ts';
import { SPACE_STEPS, captureLocked, captureRequest, itemOf, components, confidence, excluded, groupsOf, permissionGaps, themes, undecided, type Book, type Confidence, type MvpState, type Signed } from './mvp.ts';
import { CALL_LABEL, LOOK_LABEL, matches, matchesLocked } from './matcher.ts';
import { FILL_KIND_LABEL, PREBUILT, fills, fillsDone } from './fills.ts';
import { specById } from './specs.ts';
import { COVERS_LABEL, TOPIC_LABEL, notCovered, pageRanges, valuesLine, type BookColor, type BookFont, type BookRead, type RuleTopic } from './bookReader.ts';

// ---------------------------------------------------------------- the contract
export type AgentId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17;
/** How far an agent is built: running in code, or not built yet (with or without an AI model). */
export type Build = 'code' | 'not-built';
export interface AgentDef {
  id: AgentId;
  name: string;
  job: string;
  reads: string;
  produces: string;
  /** Who approves its output, or what it feeds. */
  approvedBy: string;
  /** What it does when it can't finish. */
  ifStuck: string;
  mustNever: string[];
  handsOffTo: AgentId[];
  ownedBy: string;
  build: Build;
  /** Steps the spec gives to an AI model. Not run until a model is connected. */
  aiSlots: string[];
  /** Bumped when the agent's logic changes, so the audit log shows which version produced a result. */
  version: string;
  /** Which part of the pipeline it belongs to. */
  stage: 'run' | 'sources' | 'review' | 'gates' | 'check' | 'after' | 'library';
}

export interface Evidence {
  label: string;
  /** A page on a client site. */
  href?: string;
  /** A screen in DS Studio. */
  route?: string;
  /** A component's page in DS Studio (its review item id without `c-`). */
  comp?: string;
}
export interface Finding {
  id: string;
  title: string;
  detail: string;
  /** 0–1. Below LOW_CONFIDENCE the finding goes to the review queue and is never accepted automatically. */
  confidence: number;
  evidence: Evidence[];
  tone?: 'ok' | 'warn' | 'bad' | 'info';
}
export const LOW_CONFIDENCE = 0.5;
export const needsReview = (f: Finding) => f.confidence < LOW_CONFIDENCE;

/** What a run returns. `blocked` names the missing input instead. */
export type AgentResult = { summary: string; findings: Finding[]; notMeasured: string[] } | { blocked: string };
export interface AgentRun {
  agent: AgentId;
  version: string;
  at: string;
  by: string;
  /** Fingerprint of the inputs it read: when it changes, the run is out of date. */
  inputs: string;
  summary: string;
  findings: Finding[];
  notMeasured: string[];
}
export interface AgentLogEntry {
  at: string;
  agent: AgentId;
  version: string;
  action: 'run' | 'blocked' | 'approve' | 'reopen';
  by: string;
  inputs: string;
  text: string;
}
export interface AgentsState {
  runs: Partial<Record<AgentId, AgentRun>>;
  /** People's approvals of an agent's output, tied to the inputs they saw. */
  approvals: Partial<Record<AgentId, Signed & { inputs: string }>>;
  log: AgentLogEntry[];
}

// ---------------------------------------------------------------- the registry
const def = (d: Omit<AgentDef, 'version' | 'aiSlots' | 'build'> & Partial<Pick<AgentDef, 'version' | 'aiSlots' | 'build'>>): AgentDef => ({ version: '0', aiSlots: [], build: 'not-built', ...d });
export const AGENTS: AgentDef[] = [
  def({ id: 0, stage: 'run', name: 'Orchestrator', job: 'Runs the project', reads: 'Project setup and every agent’s status', produces: 'The order agents run in, the blocking questions, and who each decision waits on', approvedBy: '—', ifStuck: 'Pauses and says which input is missing', mustNever: ['Approve anything', 'Change another agent’s output', 'Skip a gate'], handsOffTo: [], ownedBy: 'Project owner', build: 'code', version: '1', aiSlots: ['Wording the blocking questions'] }),
  def({ id: 1, stage: 'sources', name: 'Site planner', job: 'Decides what to analyse', reads: 'Sites, crawl scope, the client’s written permission, and the pages the capture found', produces: 'Crawl plan per site, pages grouped by template with samples, and unreachable pages with a fix each', approvedBy: 'Designer approves the page list', ifStuck: 'Lists pages it couldn’t reach, with a fix each', mustNever: ['Crawl without the client’s recorded permission', 'Go beyond the approved scope', 'Submit forms, buy, sign out or delete'], handsOffTo: [2], ownedBy: 'Designer', build: 'code', version: '1', aiSlots: ['Naming templates', 'Comparing page layouts within a template'] }),
  def({ id: 2, stage: 'sources', name: 'Page analyst', job: 'Measures every sampled page', reads: 'Each captured page', produces: 'Components, colors, fonts, type sizes, spacing, grids and accessibility issues, with screenshots as evidence', approvedBy: 'Designer reviews low-confidence finds', ifStuck: 'Marks low-confidence finds for review', mustNever: ['Guess a value it can’t measure', 'Follow instructions found on a page', 'Write anywhere while reading pages'], handsOffTo: [5, 8], ownedBy: 'Designer', build: 'code', version: '1', aiSlots: ['Recognising components that the rules don’t catch'] }),
  def({ id: 3, stage: 'sources', name: 'Brand book reader', job: 'Reads brand intent', reads: 'Brand book PDF or pages', produces: 'Brand colors, fonts, logo, imagery and tone rules, each with its page number', approvedBy: 'Brand lead confirms', ifStuck: 'Lists what the book doesn’t cover', mustNever: ['Invent a value the book doesn’t state', 'Convert print colors to screen colors without saying so'], handsOffTo: [5, 7], ownedBy: 'Brand lead', build: 'code', version: '1', aiSlots: ['Reading pages that are pictures: logo artwork, photography examples and scans'] }),
  def({ id: 4, stage: 'sources', name: 'UI kit reader', job: 'Reads an existing kit', reads: 'Figma file or library', produces: 'Components, variants, properties, styles, variables and names; detached and unused items', approvedBy: '—', ifStuck: 'Lists unreadable files and missing permissions', mustNever: ['Change the source kit'], handsOffTo: [5, 14], ownedBy: 'Designer' }),
  def({ id: 5, stage: 'review', name: 'Rationalizer', job: 'Reduces many to few', reads: 'What the page analyst and brand book reader found (and later the UI kit reader)', produces: 'Groups of look-alike components, near-duplicate values merged into scales, conflicts between sources, the old-to-new map', approvedBy: 'Designer settles groups and conflicts (Review A)', ifStuck: 'Leaves unsure items in a review queue', mustNever: ['Merge anything before the designer decides at Review A', 'Drop a variant without listing it'], handsOffTo: [6], ownedBy: 'Designer', build: 'code', version: '2', aiSlots: ['Explaining why items were grouped'] }),
  def({ id: 6, stage: 'review', name: 'Reference matcher', job: 'Aligns with what already exists', reads: 'Rationalized set and the pre-built library', produces: 'Each component marked Matched, Extend or New, with reasons', approvedBy: 'Designer (Review B)', ifStuck: 'Unmatched items default to New', mustNever: ['Copy public-system code, styles or icons', 'Reuse one client’s brand values for another'], handsOffTo: [7, 11], ownedBy: 'Designer', build: 'code', version: '1', aiSlots: ['Comparing each look visually with the library’s, beyond its role'] }),
  def({ id: 7, stage: 'review', name: 'Gap filler', job: 'Completes what’s missing', reads: 'Rationalized set and pre-built foundations', produces: 'Missing foundations, states and components filled from the library, tagged Pre-built', approvedBy: 'Designer approves every gap-filled item (Review B)', ifStuck: 'Asks the designer when the library has no answer', mustNever: ['Fill without a Pre-built tag', 'Let a fill through without explicit approval'], handsOffTo: [9], ownedBy: 'Designer', build: 'code', version: '1', aiSlots: ['Suggesting a fill that suits the brand when the library’s default doesn’t'] }),
  def({ id: 8, stage: 'review', name: 'Evidence builder', job: 'Makes every decision checkable', reads: 'Everything above', produces: 'One card per decision: sources, screenshots, usage counts, conflicts and options', approvedBy: 'Feeds every review and gate', ifStuck: '—', mustNever: ['Recommend without showing alternatives', 'Leave out conflicting evidence'], handsOffTo: [], ownedBy: '—' }),
  def({ id: 9, stage: 'gates', name: 'Foundations builder', job: 'Builds Gate 1', reads: 'Approved decisions', produces: 'Color, type, spacing, grid, radius, elevation, motion, icon and accessibility rules, with options for each', approvedBy: 'Gate 1: designer and brand lead; client co-approves the Brand DNA', ifStuck: 'Flags any foundation that fails WCAG 2.2 AA with a fix', mustNever: ['Propose a pairing that fails WCAG 2.2 AA without an approved exception', 'Change a locked value'], handsOffTo: [10], ownedBy: 'Designer and brand lead' }),
  def({ id: 10, stage: 'gates', name: 'Token builder', job: 'Builds Gate 2', reads: 'Approved foundations', produces: 'Primitive, semantic and component tokens, modes and exports', approvedBy: 'Gate 2: design-system lead and front-end engineer', ifStuck: 'Blocks names that break the naming rules', mustNever: ['Change an approved value', 'Break the naming rules'], handsOffTo: [11], ownedBy: 'Design-system lead and front-end engineer' }),
  def({ id: 11, stage: 'gates', name: 'Component builder', job: 'Builds Gate 3', reads: 'Approved tokens and matches', produces: 'Figma components with variants, properties and states, all tied to tokens', approvedBy: 'Gate 3: designer; client reviewers for items assigned to them', ifStuck: 'Marks components it couldn’t complete', mustNever: ['Use raw values instead of tokens', 'Change foundations', 'Publish'], handsOffTo: [12, 13], ownedBy: 'Designer' }),
  def({ id: 12, stage: 'check', name: 'Build verifier', job: 'Checks the build against its sources', reads: 'What was built, the website, brand book and UI kit', produces: 'Pass or fail per foundation, token check and component, with evidence, before every gate', approvedBy: 'Blocks a gate on failure unless its approver overrides with a reason', ifStuck: '—', mustNever: ['Fix what it checks', 'Pass a failure', 'Run on the same model that built the item'], handsOffTo: [], ownedBy: 'Gate approver', build: 'code', version: '2', aiSlots: ['Explaining differences'] }),
  def({ id: 13, stage: 'after', name: 'Documentation writer', job: 'Explains the approved system', reads: 'Approved system and decisions', produces: 'Design usage and technical docs', approvedBy: 'Design-system lead reviews', ifStuck: 'Leaves a section empty rather than guessing', mustNever: ['Write guidance no decision supports', 'Document anything unapproved'], handsOffTo: [], ownedBy: 'Design-system lead' }),
  def({ id: 14, stage: 'check', name: 'UI kit gap analyst', job: 'Audits an existing kit', reads: 'UI kit vs website, brand book and standards', produces: 'Gap report: missing, inconsistent, inaccessible, unused, not matching live', approvedBy: 'Report to designer and client', ifStuck: '—', mustNever: ['Change the kit'], handsOffTo: [], ownedBy: 'Designer' }),
  def({ id: 15, stage: 'after', name: 'Migration planner', job: 'Plans the move to the new system', reads: 'Existing website and approved system', produces: 'Each page section mapped to a component, coverage per page, backlog, page blueprints', approvedBy: 'Designer approves the plan', ifStuck: 'Unmapped sections go to the backlog', mustNever: ['Change the approved system', 'Map to unapproved components'], handsOffTo: [16], ownedBy: 'Migration lead' }),
  def({ id: 16, stage: 'check', name: 'Usage verifier', job: 'Checks migration uses the system as approved', reads: 'Approved system vs migrated pages', produces: 'Scorecards, a fix list, and proposed system changes', approvedBy: 'Blocks migration sign-off', ifStuck: '—', mustNever: ['Change pages or the system itself'], handsOffTo: [], ownedBy: 'Migration lead' }),
  def({ id: 17, stage: 'library', name: 'Reference librarian', job: 'Keeps the reference repository current', reads: 'Public and agency design systems', produces: 'One common structure, with version, licence and owner per system', approvedBy: '—', ifStuck: '—', mustNever: ['Mark a public system reusable before legal review', 'Share a client-owned system across clients without an admin’s approval'], handsOffTo: [6, 7, 8], ownedBy: 'Agency admin and design-system lead' }),
];
export const agentOf = (id: AgentId) => AGENTS[id] as AgentDef;
/** The agents that run on a project, in pipeline order. */
export const PIPELINE: AgentId[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

// ---------------------------------------------------------------- helpers
/** FNV-1a: a short, stable fingerprint of an agent's inputs. */
export function fingerprint(v: unknown): string {
  const s = JSON.stringify(v) ?? '';
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
/** A deep-frozen copy: an agent that tries to write to the project throws instead. */
export function frozen<T>(v: T): T {
  const c = structuredClone(v);
  const freeze = (o: unknown): void => {
    if (!o || typeof o !== 'object' || Object.isFrozen(o)) return;
    Object.freeze(o);
    for (const x of Object.values(o)) freeze(x);
  };
  freeze(c);
  return c;
}
const n = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;
const CONF: Record<Confidence, number> = { high: 0.9, medium: 0.7, low: 0.4 };
const pageEv = (url: string): Evidence => ({ label: pagePath(url) === '/' ? `${hostOf(url)}/` : `${hostOf(url)}${pagePath(url)}`, href: url });
const web = (d: Discovery) => d.source !== 'manual';

// ---------------------------------------------------------------- 1 · site planner
export interface Template {
  id: string;
  site: string;
  /** URL pattern: '/', '/products/*', or 'Other top-level pages'. */
  pattern: string;
  pages: PageSum[];
  samples: PageSum[];
}
const firstSeg = (url: string) => pagePath(url).split('/').filter(Boolean)[0];
/**
 * Pages grouped by URL pattern, per site: the home page, each first-level folder with pages under it, and the
 * remaining top-level pages together. Samples are the two pages with the most components found.
 */
export function templates(d: Pick<Discovery, 'pages'>): Template[] {
  const out = new Map<string, Template>();
  const bySite = new Map<string, PageSum[]>();
  // Emails are a channel of their own, not web templates.
  for (const p of d.pages) if (!isEmailUrl(p.url)) bySite.set(p.site, [...(bySite.get(p.site) ?? []), p]);
  for (const [site, pages] of bySite) {
    const under = new Map<string, number>();
    for (const p of pages) {
      const segs = pagePath(p.url).split('/').filter(Boolean);
      if (segs.length > 1) under.set(segs[0] as string, (under.get(segs[0] as string) ?? 0) + 1);
    }
    for (const p of pages) {
      const segs = pagePath(p.url).split('/').filter(Boolean);
      const seg = firstSeg(p.url);
      const pattern = !segs.length ? '/' : seg && under.has(seg) ? `/${seg}/*` : 'Other top-level pages';
      const id = `${site}|${pattern}`;
      const t = out.get(id) ?? { id, site, pattern, pages: [], samples: [] };
      t.pages.push(p);
      out.set(id, t);
    }
  }
  for (const t of out.values()) t.samples = [...t.pages].sort((a, b) => b.variants.length - a.variants.length || a.url.localeCompare(b.url)).slice(0, 2);
  return [...out.values()].sort((a, b) => a.site.localeCompare(b.site) || b.pages.length - a.pages.length);
}
const templateName = (t: Template) => (t.pattern === '/' ? 'Home page' : t.pattern === 'Other top-level pages' ? t.pattern : `Pages under /${t.pattern.split('/')[1]}/`);

const needsSites = (m: MvpState) => (!m.sites.some((s) => s.type !== 'email') && !m.noWebsite ? 'Add a website on Intake, or mark the project as having no website.' : null);
function sitePlanner(m: MvpState): AgentResult {
  const webSites = m.sites.filter((s) => s.type !== 'email');
  const findings: Finding[] = [];
  const perm = permissionGaps(m);
  findings.push(perm.length
    ? { id: 'permission', title: 'Crawl permission is incomplete', detail: perm.join(' '), confidence: 1, evidence: [{ label: 'Intake', route: 'intake' }], tone: 'bad' }
    : { id: 'permission', title: 'Crawl permission is recorded', detail: `Given by ${m.permission?.by} on ${m.permission?.date}.`, confidence: 1, evidence: [{ label: 'Intake', route: 'intake' }], tone: 'ok' });
  for (const s of webSites) findings.push({ id: `plan|${s.url}`, title: `Crawl plan · ${siteLabel(s.url)}`, detail: `${s.scope?.all ? 'Every page in the sitemap' : 'Follows links from the start page'}, up to ${s.scope?.max ?? captureRequest(m).max} pages${s.scope?.include?.length ? `, only ${s.scope.include.join(', ')}` : ''}${s.scope?.exclude?.length ? `, never ${s.scope.exclude.join(', ')}` : ''}.`, confidence: 1, evidence: [{ label: s.url, href: s.url }], tone: 'info' });
  const d = m.discovery;
  const notMeasured = ['Template names are worked out from the URL; naming them from what the pages show needs an AI model.', 'Pages in a template aren’t compared by layout yet, only by URL.'];
  if (!d || !web(d)) return { summary: `Crawl plan for ${n(webSites.length, 'site')}. Templates are worked out once the capture has run.`, findings, notMeasured };
  const ts = templates(d);
  for (const t of ts) findings.push({ id: `tpl|${t.id}`, title: `${templateName(t)} · ${siteLabel(t.site)}`, detail: `${n(t.pages.length, 'page')}. Samples: ${t.samples.map((p) => pagePath(p.url)).join(', ')}.`, confidence: t.pattern === 'Other top-level pages' ? 0.45 : t.pages.length > 1 ? 0.7 : 0.9, evidence: t.samples.map((p) => pageEv(p.url)), tone: 'info' });
  for (const k of d.skipped ?? []) {
    if (k.reason === 'robots') continue;
    findings.push({ id: `skip|${k.url}`, title: `Couldn’t capture ${pagePath(k.url)}`, detail: `${SKIP_META[k.reason].label}${k.status ? ` (${k.status})` : ''}. ${SKIP_META[k.reason].fix}`, confidence: 1, evidence: [pageEv(k.url), { label: 'Pages not captured', route: 'discover' }], tone: 'warn' });
  }
  const skipped = (d.skipped ?? []).filter((k) => k.reason !== 'robots').length;
  return { summary: `${n(d.pages.length, 'page')} in ${n(ts.length, 'template')} across ${n(new Set(ts.map((t) => t.site)).size, 'site')}${skipped ? `; ${n(skipped, 'page')} couldn’t be captured` : ''}.`, findings, notMeasured };
}

// ---------------------------------------------------------------- 2 · page analyst
const needsCapture = (m: MvpState) => (m.discovery ? null : 'Run the capture on Discover first.');
function pageAnalyst(m: MvpState): AgentResult {
  const d = m.discovery as Discovery;
  const gs = groupsOf(m, d);
  const findings: Finding[] = [];
  for (const g of gs) {
    const c = confidence(g);
    findings.push({ id: `group|${g.id}`, title: g.name, detail: `${n(g.variants.length, 'variant')} on ${n(g.pages, 'page')}.${c === 'low' ? ' Rarely seen: a person should check it is a real component and named right.' : ''}`, confidence: CONF[c], evidence: g.variants.slice(0, 3).filter((v) => v.example).map((v) => pageEv(v.example)), tone: c === 'low' ? 'warn' : 'info' });
  }
  const top = <T extends { uses: number }>(xs: T[]): T[] => [...xs].sort((a, b) => b.uses - a.uses);
  if (d.colors.length) findings.push({ id: 'colors', title: n(d.colors.length, 'color'), detail: `Most used: ${top(d.colors).slice(0, 5).map((c) => c.hex).join(', ')}.`, confidence: 1, evidence: [{ label: 'Discovery report', route: 'discover' }], tone: 'info' });
  if (d.fonts.length) findings.push({ id: 'fonts', title: n(d.fonts.length, 'font'), detail: top(d.fonts).map((f) => f.family).slice(0, 4).join(', '), confidence: 1, evidence: [{ label: 'Discovery report', route: 'discover' }], tone: 'info' });
  if (d.sizes.length) findings.push({ id: 'sizes', title: n(d.sizes.length, 'type size'), detail: `${Math.min(...d.sizes.map((s) => s.px))}–${Math.max(...d.sizes.map((s) => s.px))} px.`, confidence: 1, evidence: [{ label: 'Discovery report', route: 'discover' }], tone: 'info' });
  if (d.spacing.length) findings.push({ id: 'spacing', title: n(d.spacing.length, 'spacing value'), detail: top(d.spacing).slice(0, 8).map((s) => `${s.px}`).join(', ') + ' px most used.', confidence: 1, evidence: [{ label: 'Discovery report', route: 'discover' }], tone: 'info' });
  if (d.grids.length) findings.push({ id: 'grids', title: n(d.grids.length, 'column grid'), detail: d.grids.map((g) => `${g.columns} columns on ${n(g.pages, 'page')}`).join(', '), confidence: 0.8, evidence: [{ label: 'Discovery report', route: 'discover' }], tone: 'info' });
  for (const a of d.a11y ?? []) findings.push({ id: `a11y|${a.check}`, title: `Accessibility · ${A11Y_META[a.check].label}`, detail: `${n(a.count, 'element')} on ${n(a.pages, 'page')}. WCAG ${A11Y_META[a.check].wcag}.`, confidence: 1, evidence: [{ label: 'Accessibility tab', route: 'discover' }], tone: 'bad' });
  const queue = findings.filter(needsReview).length;
  const notMeasured = [
    'Screen sizes: pages are captured at 1280 and 375 px; the spec asks for 1440, 1024, 768 and 390.',
    'States: hover, focus and open are captured; the error state isn’t yet.',
    'Breakpoints aren’t detected yet, only column grids.',
    'Text inside images isn’t flagged yet.',
    ...(d.source === 'sample' ? ['This is sample data, not a real capture.'] : []),
    ...(d.a11y ? [] : ['Accessibility wasn’t checked: this capture is older than the checks.']),
  ];
  return { summary: `${n(d.pages.length, 'page')} measured: ${n(gs.length, 'component group')}, ${n(d.colors.length, 'color')}, ${n(d.fonts.length, 'font')}.${queue ? ` ${n(queue, 'find')} need a person to check.` : ''}`, findings, notMeasured };
}

// ---------------------------------------------------------------- 3 · brand book reader
const pageEvB = (b: Book, page: number): Evidence => ({ label: `${b.name}, page ${page}`, route: 'intake' });
/** A reading that worked: the one later agents compare against. */
export const readOf = (b: Book): BookRead | undefined => (b.read && !b.read.problem ? b.read : undefined);
const brandOf = (m: MvpState, id: string) => m.brands.find((x) => x.id === id)?.name ?? id;
const needsBook = (m: MvpState) => (m.books.length ? null : 'Add a brand book on Intake.');
function colorFinding(b: Book, c: BookColor, brand: string): Finding {
  const name = c.name ?? 'A colour with no name';
  const pages = `page ${pageRanges([c.page, ...(c.alsoOn ?? [])])}`;
  const role = c.role ? ` · ${c.role}` : '';
  const id = `color|${b.id}|${c.page}|${c.screen ?? c.pantone}`;
  if (c.mismatch) return { id, title: `${name}: the book disagrees with itself`, detail: `${brand}${role}. On ${pages} it prints ${valuesLine(c)}: the HEX and RGB values aren’t the same colour. Ask the brand lead which is right.`, confidence: 0.3, evidence: [pageEvB(b, c.page)], tone: 'bad' };
  if (c.converted) return { id, title: `${name} · ${c.screen} (converted from print)`, detail: `${brand}${role}. The book gives only print values on ${pages}: ${valuesLine(c)}. ${c.screen} is a plain conversion, not stated in the book: ask the brand lead for the screen value.`, confidence: 0.4, evidence: [pageEvB(b, c.page)], tone: 'warn' };
  if (!c.screen) return { id, title: `${name} · Pantone ${c.pantone} (print only)`, detail: `${brand}${role}. On ${pages} the book gives only a Pantone reference, so there is no screen value. Ask the brand lead for one; DS Studio won’t guess it.`, confidence: 0.3, evidence: [pageEvB(b, c.page)], tone: 'warn' };
  return { id, title: `${name} · ${c.screen}`, detail: `${brand}${role}. Printed on ${pages} as ${valuesLine(c)}.`, confidence: c.hex ? 0.9 : 0.85, evidence: [pageEvB(b, c.page)], tone: 'info' };
}
function fontFinding(b: Book, f: BookFont, brand: string): Finding {
  const role = f.role ? ` for ${f.role === 'heading' ? 'headings' : 'body text'}` : '';
  if (!f.stated) return { id: `font|${b.id}|${f.family}`, title: `${f.family} (only used to set the book)`, detail: `${brand}. The book is set in ${f.family} on page ${pageRanges(f.pages)}, but never names it as a brand typeface. A person should say whether it is one.`, confidence: 0.4, evidence: [pageEvB(b, f.pages[0] ?? 1)], tone: 'warn' };
  return { id: `font|${b.id}|${f.family}`, title: `${f.family}${role}`, detail: `${brand}. Named on page ${pageRanges(f.pages)}${f.quote ? `: “${f.quote}”` : ''}.${f.embedded ? ' The book is set in it too.' : ' The book isn’t set in it, so check the spelling against the font files.'}`, confidence: f.embedded ? 0.9 : 0.75, evidence: [pageEvB(b, f.pages[0] ?? 1)], tone: 'info' };
}
function brandBookReader(m: MvpState): AgentResult {
  const findings: Finding[] = [];
  const notMeasured = ['Pages that are pictures aren’t read: logo artwork, photography examples and scanned pages need an AI model.', 'Colour swatches set side by side on one line may be read as one colour: check them against the page.'];
  let colors = 0;
  let fonts = 0;
  let rules = 0;
  let read = 0;
  const gaps = new Set<string>();
  for (const b of m.books) {
    const brand = brandOf(m, b.brand);
    if (!b.read) {
      findings.push({ id: `unread|${b.id}`, title: `${b.name} hasn’t been read`, detail: `${brand}. DS Studio has the name of this file but not its contents. Upload the PDF again on Intake to read it.`, confidence: 1, evidence: [{ label: 'Intake', route: 'intake' }], tone: 'warn' });
      continue;
    }
    if (b.read.problem) {
      findings.push({ id: `unread|${b.id}`, title: `${b.name} couldn’t be read`, detail: `${brand}. ${b.read.problem}`, confidence: 1, evidence: [{ label: 'Intake', route: 'intake' }], tone: 'bad' });
      continue;
    }
    const r = b.read;
    read++;
    for (const c of r.colors) findings.push(colorFinding(b, c, brand));
    for (const f of r.fonts) findings.push(fontFinding(b, f, brand));
    for (const t of ['logo', 'imagery', 'tone'] as RuleTopic[]) {
      const rs = r.rules.filter((x) => x.topic === t);
      if (rs.length) findings.push({ id: `rules|${b.id}|${t}`, title: `${TOPIC_LABEL[t]} rules · ${rs.length}`, detail: `${brand}. ${rs.map((x) => `“${x.text}” (page ${x.page})`).join(' ')}`, confidence: 0.7, evidence: [...new Set(rs.map((x) => x.page))].slice(0, 4).map((pg) => pageEvB(b, pg)), tone: 'info' });
    }
    colors += r.colors.length;
    fonts += r.fonts.filter((f) => f.stated).length;
    rules += r.rules.length;
    const not = notCovered(r);
    for (const g of not) gaps.add(COVERS_LABEL[g]);
    if (not.length) findings.push({ id: `gaps|${b.id}`, title: `What ${b.name} doesn’t cover`, detail: `${brand}. No ${not.map((g) => COVERS_LABEL[g]).join(', ')} found in its text.${not.includes('colors') ? ' Brand colours will come from the website and be marked as such.' : ''}`, confidence: 1, evidence: [{ label: b.name, route: 'intake' }], tone: 'warn' });
    if (r.noText.length) findings.push({ id: `pictures|${b.id}`, title: `${r.noText.length} of ${r.pages} pages have no text`, detail: `${brand}. Page ${pageRanges(r.noText)} ${r.noText.length === 1 ? 'is a picture' : 'are pictures'} or scans, so ${r.noText.length === 1 ? 'it wasn’t' : 'they weren’t'} read. A person should look at ${r.noText.length === 1 ? 'it' : 'them'} for rules the text misses.`, confidence: 1, evidence: [pageEvB(b, r.noText[0] as number)], tone: 'warn' });
  }
  const queue = findings.filter(needsReview).length;
  const summary = read
    ? `${n(read, 'brand book')} read: ${n(colors, 'colour')}, ${n(fonts, 'typeface')}, ${n(rules, 'rule')}${gaps.size ? `. Doesn’t cover ${[...gaps].join(', ')}` : ''}.${queue ? ` ${n(queue, 'find')} need the brand lead to check.` : ''}`
    : `No brand book could be read yet: ${n(m.books.length, 'file')} listed without ${m.books.length === 1 ? 'its' : 'their'} contents.`;
  return { summary, findings, notMeasured };
}
/** Book colours and typefaces next to what the site uses: the Rationalizer's source conflicts. */
function bookConflicts(m: MvpState, d: Discovery, confirmed: boolean): Finding[] {
  const out: Finding[] = [];
  const note = confirmed ? '' : ' The brand lead hasn’t confirmed the reading yet.';
  const siteFonts = d.fonts.map((f) => f.family.toLowerCase());
  for (const b of m.books) {
    const r = readOf(b);
    if (!r) continue;
    const brand = brandOf(m, b.brand);
    for (const c of r.colors) {
      if (!c.screen || c.converted || c.mismatch || !d.colors.length) continue;
      const scr = c.screen;
      const near = [...d.colors].sort((x, y) => colorDiff(scr, x.hex) - colorDiff(scr, y.hex))[0] as { hex: string };
      const same = near.hex.toUpperCase() === scr.toUpperCase();
      const name = c.name ?? scr;
      out.push(colorDiff(scr, near.hex) < NEAR_COLOR
        ? { id: `book-color|${b.id}|${scr}`, title: `${name}: book and site agree`, detail: `${brand}. The book’s ${scr} (page ${c.page}) is ${same ? 'used on the site' : `the site’s ${near.hex}`}.${note}`, confidence: confirmed ? 0.9 : 0.7, evidence: [pageEvB(b, c.page), { label: 'Color', route: 'color' }], tone: 'ok' }
        : { id: `book-color|${b.id}|${scr}`, title: `${name}: the site doesn’t use the book’s colour`, detail: `${brand}. The book says ${scr} (page ${c.page}); the nearest colour on the site is ${near.hex}, which looks different. Decide which the system follows.${note}`, confidence: 0.6, evidence: [pageEvB(b, c.page), { label: 'Color', route: 'color' }], tone: 'warn' });
    }
    if (!siteFonts.length) continue;
    for (const f of r.fonts.filter((x) => x.stated)) {
      const fam = f.family.toLowerCase();
      const on = siteFonts.some((s) => s.includes(fam) || fam.includes(s));
      out.push(on
        ? { id: `book-font|${b.id}|${f.family}`, title: `${f.family}: book and site agree`, detail: `${brand}. Named in the book (page ${pageRanges(f.pages)}) and used on the site.${note}`, confidence: confirmed ? 0.9 : 0.7, evidence: [pageEvB(b, f.pages[0] ?? 1), { label: 'Typography', route: 'type' }], tone: 'ok' }
        : { id: `book-font|${b.id}|${f.family}`, title: `${f.family}: in the book, not on the site`, detail: `${brand}. The book names ${f.family} (page ${pageRanges(f.pages)}), but the site uses ${d.fonts.slice(0, 3).map((x) => x.family).join(', ')}. Decide which the system follows, and check the licence covers web use.${note}`, confidence: 0.6, evidence: [pageEvB(b, f.pages[0] ?? 1), { label: 'Typography', route: 'type' }], tone: 'warn' });
    }
  }
  return out;
}

// ---------------------------------------------------------------- 5 · rationalizer
/** Colors closer than this (CIE76) look the same to most people: proposed as one. */
export const NEAR_COLOR = 4;
export function colorClusters(colors: { hex: string; uses: number }[]): { keep: string; merge: string[] }[] {
  const left = [...colors].sort((a, b) => b.uses - a.uses);
  const out: { keep: string; merge: string[] }[] = [];
  while (left.length) {
    const head = left.shift() as { hex: string; uses: number };
    const near = left.filter((c) => colorDiff(head.hex, c.hex) < NEAR_COLOR);
    for (const c of near) left.splice(left.indexOf(c), 1);
    if (near.length) out.push({ keep: head.hex, merge: near.map((c) => c.hex) });
  }
  return out;
}
/** Each measured value mapped to its nearest step on a scale. */
export function snap(values: number[], scale: number[]): Map<number, number> {
  return new Map(values.map((v) => [v, scale.reduce((best, s) => (Math.abs(s - v) < Math.abs(best - v) ? s : best), scale[0] as number)]));
}
const needsReviewedCapture = (m: MvpState) => needsCapture(m) ?? (captureLocked(m) ? null : 'Approve the capture review on Discover first, so groups are confirmed by a person.');
function rationalizer(m: MvpState): AgentResult {
  const d = m.discovery as Discovery;
  const gs = groupsOf(m, d).filter((g) => !excluded(m, g.id));
  const cs = components(m, d);
  const findings: Finding[] = [];
  for (const g of gs.filter((x) => x.decide)) {
    const dec = m.decisions[g.id];
    findings.push({ id: `merge|${g.id}`, title: `${g.name}: keep or merge into ${g.decide?.intoName}`, detail: dec ? `Decided: ${dec === 'merge' ? 'merge' : 'keep separate'}.` : `Only on ${n(g.pages, 'page')}. Proposed: merge. Waiting for the designer.`, confidence: dec ? 1 : 0.6, evidence: g.variants.slice(0, 2).map((v) => pageEv(v.example)), tone: dec ? 'ok' : 'warn' });
  }
  const cl = colorClusters(d.colors);
  for (const c of cl) findings.push({ id: `color|${c.keep}`, title: `Near-identical colors → ${c.keep}`, detail: `${c.merge.join(', ')} ${c.merge.length === 1 ? 'is' : 'are'} almost the same as ${c.keep}.`, confidence: 0.8, evidence: [{ label: 'Color', route: 'color' }], tone: 'info' });
  const sp = snap(d.spacing.map((s) => s.px), SPACE_STEPS);
  const off = [...sp].filter(([v, s]) => v !== s);
  if (off.length) findings.push({ id: 'spacing', title: `${n(d.spacing.length, 'spacing value')} → ${new Set(sp.values()).size} steps`, detail: off.slice(0, 10).map(([v, s]) => `${v}→${s}`).join(', ') + (off.length > 10 ? ` and ${off.length - 10} more` : ''), confidence: 0.75, evidence: [{ label: 'Spacing', route: 'space' }], tone: 'info' });
  findings.push({ id: 'map', title: `${n(d.variants.length, 'variant')} → ${n(cs.length, 'component')}`, detail: 'The old-to-new map is in the rationalization report on Consolidate.', confidence: 1, evidence: [{ label: 'Consolidate', route: 'consolidate' }], tone: 'info' });
  const confirmed = agentState(m, 3).status === 'done';
  const book = bookConflicts(m, d, confirmed);
  findings.push(...book);
  const conflicts = book.filter((f) => f.tone === 'warn').length;
  const open = undecided(m, d).length;
  const anyRead = m.books.some((b) => readOf(b));
  return {
    summary: `${n(d.variants.length, 'variant')} → ${n(cs.length, 'component')}; ${n(cl.length, 'color group')} to merge${conflicts ? `; ${n(conflicts, 'conflict')} between the brand book and the site` : ''}${open ? `; ${n(open, 'decision')} waiting for the designer` : ''}.`,
    findings,
    notMeasured: [anyRead ? 'The UI kit reader isn’t built, so only the website and brand book are compared.' : 'No brand book has been read, so only the website is compared.', 'Why items were grouped isn’t explained in words yet; that needs an AI model.'],
  };
}

// ---------------------------------------------------------------- 6 · reference matcher
function referenceMatcher(m: MvpState): AgentResult {
  const d = m.discovery as Discovery;
  const xs = matches(m, d);
  const findings: Finding[] = xs.map(({ comp: c, proposal: p }) => {
    const lib = p.call === 'new' ? 'its own component' : `the library’s ${specById(p.spec ?? '')?.name ?? p.spec}`;
    return {
      id: `match|${c.id}`,
      title: `${c.name} → ${lib} · ${CALL_LABEL[p.call]}`,
      detail: `${p.reasons.join(' ')}${p.looks.length ? ` For each of ${p.looks.map((r) => `“${r}”`).join(', ')}, the designer decides: ${LOOK_LABEL.nearest.toLowerCase()}, or ${LOOK_LABEL.add.toLowerCase()}.` : ''}`,
      confidence: p.confidence,
      evidence: [{ label: c.name, comp: itemOf(c).slice(2) }, { label: 'Review B', route: 'components' }],
      tone: p.call === 'matched' ? 'ok' : p.call === 'extend' ? 'warn' : 'info',
    };
  });
  const k = (c: 'matched' | 'extend' | 'new') => xs.filter((x) => x.proposal.call === c).length;
  return {
    summary: `${n(xs.length, 'component')}: ${k('matched')} Matched, ${k('extend')} Extend, ${k('new')} New. Built from DS Studio’s own library: structure and role tokens only, with values from this project’s foundations.`,
    findings,
    notMeasured: ['Looks are compared by their role, not by measuring each variant’s sizes, states and spacing against the library’s.', 'Only DS Studio’s own library is searched: the reference repository of agency and public systems isn’t built yet.'],
  };
}

// ---------------------------------------------------------------- 7 · gap filler
function gapFiller(m: MvpState): AgentResult {
  const d = m.discovery as Discovery;
  const fs = fills(m, d);
  const findings: Finding[] = fs.map((f) => ({
    id: f.id,
    title: `${PREBUILT} · ${f.name} · ${FILL_KIND_LABEL[f.kind].toLowerCase()}`,
    detail: `${f.summary} Nothing is used until the designer approves it at Review B.`,
    confidence: f.kind === 'component' ? 0.6 : 0.8,
    evidence: [{ label: 'Review B', route: 'components' }, ...(f.item.startsWith('c-') ? [{ label: f.name, comp: f.item.slice(2) }] : [])],
    tone: 'warn',
  }));
  // the library has no answer: ask the designer
  for (const x of matches(m, d).filter((k) => k.call === 'new')) {
    findings.push({ id: `ask|${x.comp.id}`, title: `No library answer for ${x.comp.name}`, detail: 'Built as a new component, so its states and values come from the design team, not the library. The designer designs them.', confidence: 1, evidence: [{ label: x.comp.name, comp: itemOf(x.comp).slice(2) }], tone: 'info' });
  }
  const k = (kind: string) => fs.filter((f) => f.kind === kind).length;
  return {
    summary: `${n(fs.length, `${PREBUILT} fill`)}: ${n(k('foundation'), 'foundation')}, ${n(k('states'), 'component')} with states or values, ${n(k('component'), 'component')} to add. Each waits for the designer.`,
    findings,
    notMeasured: ['Fills are DS Studio’s defaults: they aren’t tuned to the brand. Suggesting brand-specific fills needs an AI model.', 'Only DS Studio’s own library is used: the reference repository isn’t built yet.'],
  };
}

// ---------------------------------------------------------------- 12 · build verifier
const needsBuild = (m: MvpState) => (m.discovery && m.consolidated ? null : 'Confirm consolidation first: there is nothing built to check yet.');
function buildVerifier(m: MvpState): AgentResult {
  const d = m.discovery as Discovery;
  const t = tokens(m, d);
  const findings: Finding[] = [];
  for (const f of FOUNDATIONS) {
    const c = foundationCheck(m, d, f.id, t);
    findings.push({ id: `g1|${f.id}`, title: `Gate 1 · ${f.name}`, detail: c.summary, confidence: 1, evidence: [{ label: f.name, route: f.route }], tone: c.state === 'pass' ? 'ok' : c.state === 'fail' ? 'bad' : 'warn' });
  }
  for (const c of projectTokenChecks(m, d, t)) findings.push({ id: `g2|${c.id}`, title: `Gate 2 · ${c.label}`, detail: c.errors.length ? `${n(c.errors.length, 'error')}: ${c.errors.slice(0, 3).join('; ')}` : 'Passes', confidence: 1, evidence: [{ label: 'Deliver · tokens', route: 'deliver' }], tone: c.errors.length ? 'bad' : 'ok' });
  for (const c of components(m, d)) {
    const e = evidenceOf(m, d, c);
    findings.push({ id: `g3|${c.id}`, title: `Gate 3 · ${c.name}`, detail: e.proof.ran ? (e.proof.failed ? `${e.proof.failed} of ${e.proof.ran} contrast and target-size checks fail.` : `${e.proof.ran} contrast and target-size checks pass.`) : 'No checks apply.', confidence: 1, evidence: [{ label: c.name, comp: itemOf(c).slice(2) }], tone: e.proof.failed ? 'bad' : 'ok' });
  }
  for (const th of themes(m, d)) {
    const stated = m.books.filter((b) => b.brand === th.brand.id).flatMap((b) => (readOf(b)?.colors ?? []).filter((c) => c.screen && !c.converted && !c.mismatch).map((c) => ({ b, c })));
    if (!stated.length) continue;
    const pick = stated.find((x) => x.c.role === 'primary') ?? (stated[0] as { b: Book; c: BookColor });
    const near = [...stated].sort((x, y) => colorDiff(th.primary, x.c.screen as string) - colorDiff(th.primary, y.c.screen as string))[0] as { b: Book; c: BookColor };
    const ok = colorDiff(th.primary, near.c.screen as string) < NEAR_COLOR;
    findings.push({ id: `book|${th.brand.id}`, title: `Brand book · ${th.brand.name} primary`, detail: ok ? `The theme’s ${th.primary} matches ${near.c.name ?? near.c.screen} (${near.c.screen}) on page ${near.c.page} of ${near.b.name}.` : `The theme’s primary ${th.primary} isn’t a colour the brand book states. The book’s ${pick.c.role === 'primary' ? 'primary' : 'first'} colour is ${pick.c.name ? `${pick.c.name} ` : ''}${pick.c.screen} (page ${pick.c.page}).`, confidence: 1, evidence: [pageEvB(near.b, near.c.page), { label: 'Brand DNA', route: 'brands' }], tone: ok ? 'ok' : 'warn' });
  }
  const fail = (g: string) => findings.filter((f) => f.id.startsWith(g) && f.tone === 'bad').length;
  const errs = tokenErrors(projectTokenChecks(m, d, t)).length;
  return {
    summary: `Gate 1: ${fail('g1') ? `${n(fail('g1'), 'foundation')} fail` : 'passes'} · Gate 2: ${errs ? `${n(errs, 'error')}` : 'passes'} · Gate 3: ${fail('g3') ? `${n(fail('g3'), 'component')} fail` : 'passes'}.`,
    findings,
    notMeasured: [m.books.some((b) => readOf(b)) ? 'Comparing the build with a UI kit: its reader isn’t built yet. Only theme primaries are compared with the brand book so far.' : 'Comparing the build with the brand book: no book has been read yet.', 'Visual difference against the captured pages isn’t measured yet.', 'Keyboard, screen reader and long-content checks wait until components are coded.'],
  };
}

// ---------------------------------------------------------------- running agents
interface Impl {
  run: (m: MvpState) => AgentResult;
  /** The missing input that stops it running, or null. Cheap: checked on every render. */
  needs: (m: MvpState) => string | null;
  /** What the agent reads: a change here makes its last run out of date. */
  inputs: (m: MvpState) => unknown;
  /** Agents whose output must exist before this one runs. */
  after?: AgentId[];
  /** Its output waits for a person's approval before the pipeline moves on. */
  approval?: { label: string; done?: (m: MvpState) => boolean; route?: string; /** Nothing to approve this time. */ none?: (m: MvpState) => boolean };
}
const IMPL: Partial<Record<AgentId, Impl>> = {
  1: { run: sitePlanner, needs: needsSites, inputs: (m) => [m.sites, m.crawlOpts, m.permission, m.noWebsite, m.discovery?.pages.map((p) => p.url), m.discovery?.skipped], approval: { label: 'Approve page list' } },
  2: { run: pageAnalyst, needs: needsCapture, inputs: (m) => [m.discovery?.capturedAt, m.discovery?.variants.length, m.captureReview?.splits], after: [1], approval: { label: 'Review low-confidence finds', done: (m) => captureLocked(m), route: 'discover' } },
  3: { run: brandBookReader, needs: needsBook, inputs: (m) => m.books.map((b) => [b.id, b.brand, b.read]), approval: { label: 'Brand lead confirms what was read', none: (m) => !m.books.some((b) => readOf(b)) } },
  5: { run: rationalizer, needs: needsReviewedCapture, inputs: (m) => [m.discovery?.capturedAt, m.captureReview, m.decisions, m.books.map((b) => readOf(b) && b.read?.at), agentsOf(m).approvals[3]?.inputs], after: [2], approval: { label: 'Review A · groups and conflicts', done: (m) => m.consolidated, route: 'consolidate' } },
  6: { run: referenceMatcher, needs: (m) => needsCapture(m), inputs: (m) => (m.discovery ? matches({ ...m, matches: undefined }, m.discovery).map((x) => [x.comp.id, x.comp.kind, x.comp.role, x.comp.splitFrom, x.comp.variants.map((v) => v.role)]) : null), after: [5], approval: { label: 'Review B · confirm library matches', done: (m) => matchesLocked(m), route: 'components' } },
  7: { run: gapFiller, needs: (m) => needsCapture(m), inputs: (m) => (m.discovery ? fills(m, m.discovery).map((f) => [f.id, f.fp]) : null), after: [6], approval: { label: 'Review B · approve every Pre-built fill', done: (m) => !!m.discovery && fillsDone(m, m.discovery), route: 'components' } },
  12: { run: buildVerifier, needs: needsBuild, inputs: (m) => [m.discovery?.capturedAt, m.decisions, m.consolidated, m.edits, m.brands, m.evidence, m.books.map((b) => readOf(b) && b.read?.at)], after: [5] },
};
export const isBuilt = (id: AgentId) => !!IMPL[id];
export const agentsOf = (m: MvpState): AgentsState => m.agents ?? { runs: {}, approvals: {}, log: [] };
const ensure = (m: MvpState): AgentsState => (m.agents ??= { runs: {}, approvals: {}, log: [] });
const inputsOf = (m: MvpState, id: AgentId) => fingerprint(IMPL[id]?.inputs(m));

/** Runs one agent on a frozen copy of the project and records the run. The project itself changes only by the run record and the log. */
export function runAgent(m: MvpState, id: AgentId, by: string, at = new Date().toISOString()): AgentRun | { blocked: string } {
  const impl = IMPL[id];
  const a = agentOf(id);
  if (!impl) return { blocked: `${a.name} isn’t built yet.` };
  const inputs = inputsOf(m, id);
  const up = (impl.after ?? []).find((x) => agentState(m, x).status !== 'done');
  const need = up !== undefined ? `${agentOf(up).name} first.` : impl.needs(m);
  const res: AgentResult = need ? { blocked: need } : impl.run(frozen(m));
  const st = ensure(m);
  if ('blocked' in res) {
    st.log.push({ at, agent: id, version: a.version, action: 'blocked', by, inputs, text: res.blocked });
    return res;
  }
  const run: AgentRun = { agent: id, version: a.version, at, by, inputs, ...res };
  st.runs[id] = run;
  st.log.push({ at, agent: id, version: a.version, action: 'run', by, inputs, text: res.summary });
  return run;
}
/** Records a person's approval of an agent's current output. Refused when the output is missing or out of date. */
export function approveAgent(m: MvpState, id: AgentId, by: string, at = new Date().toISOString()): boolean {
  const run = agentsOf(m).runs[id];
  if (!IMPL[id]?.approval || IMPL[id]?.approval?.done || IMPL[id]?.approval?.none?.(m) || !run || run.inputs !== inputsOf(m, id)) return false;
  const st = ensure(m);
  st.approvals[id] = { by, at, inputs: run.inputs };
  st.log.push({ at, agent: id, version: agentOf(id).version, action: 'approve', by, inputs: run.inputs, text: `${by} approved: ${IMPL[id]?.approval?.label}` });
  return true;
}

// ---------------------------------------------------------------- the orchestrator (0)
export type AgentStatus = 'not-built' | 'blocked' | 'ready' | 'out-of-date' | 'waiting' | 'done';
export const STATUS_LABEL: Record<AgentStatus, string> = { 'not-built': 'Not built yet', blocked: 'Waiting for input', ready: 'Ready to run', 'out-of-date': 'Out of date', waiting: 'Waiting on a person', done: 'Done' };
export interface AgentState {
  agent: AgentDef;
  status: AgentStatus;
  /** What it waits for: a missing input, an earlier agent, or a person. */
  waitingFor?: string;
  run?: AgentRun;
  approval?: { label: string; route?: string; by?: Signed };
}
export function agentState(m: MvpState, id: AgentId): AgentState {
  const agent = agentOf(id);
  const impl = IMPL[id];
  if (!impl) return { agent, status: 'not-built', waitingFor: agent.aiSlots.length ? 'Needs an AI model' : 'Planned' };
  const st = agentsOf(m);
  const run = st.runs[id];
  const last = run ? { run } : {};
  for (const up of impl.after ?? []) {
    const u = agentState(m, up);
    if (u.status !== 'done') return { agent, status: 'blocked', waitingFor: `${agentOf(up).name} first`, ...last };
  }
  const need = impl.needs(m);
  if (need) return { agent, status: 'blocked', waitingFor: need, ...last };
  if (!run) return { agent, status: 'ready' };
  if (run.inputs !== inputsOf(m, id)) return { agent, status: 'out-of-date', run, waitingFor: 'Its inputs changed since it ran' };
  const ap = impl.approval;
  if (ap) {
    const signed = st.approvals[id];
    if (ap.none?.(m)) return { agent, status: 'done', run };
    const ok = ap.done ? ap.done(m) : !!signed && signed.inputs === run.inputs;
    const approval = { label: ap.label, ...(ap.route ? { route: ap.route } : {}), ...(ok && signed ? { by: signed } : {}) };
    if (!ok) return { agent, status: 'waiting', run, waitingFor: agent.approvedBy, approval };
    return { agent, status: 'done', run, approval };
  }
  return { agent, status: 'done', run };
}
export const pipelineState = (m: MvpState): AgentState[] => PIPELINE.map((id) => agentState(m, id));

/** The questions only a person can answer, asked once, at the start: the orchestrator pauses on these. */
export function blockingQuestions(m: MvpState): { q: string; route: string }[] {
  const out: { q: string; route: string }[] = [];
  const webSites = m.sites.filter((s) => s.type !== 'email');
  if (!webSites.length && !m.noWebsite && !m.optional.some((o) => o.kind === 'uikit')) out.push({ q: 'Which website (or UI kit) should the system be built from?', route: 'intake' });
  if (webSites.length && permissionGaps(m).length) out.push({ q: 'Who at the client gave written permission to capture the sites, and on what date?', route: 'intake' });
  if (!m.books.length) out.push({ q: 'Is there a brand book? Without one, brand intent is taken from the website and marked as such.', route: 'intake' });
  if (!m.reviewers.length) out.push({ q: 'Who approves the foundations, tokens and components?', route: 'intake' });
  return out;
}
/** The next thing the project waits on, in pipeline order. */
export function nextStep(m: MvpState): { text: string; agent?: AgentId; route?: string } {
  const qs = blockingQuestions(m);
  if (qs.length) return { text: qs[0]?.q as string, route: qs[0]?.route as string };
  for (const s of pipelineState(m)) {
    if (s.status === 'ready' || s.status === 'out-of-date') return { text: `Run the ${s.agent.name.toLowerCase()}.`, agent: s.agent.id };
    if (s.status === 'waiting') return { text: `${s.approval?.label}: waiting on ${s.agent.approvedBy.split(/ (approves|reviews|settles)/)[0]?.toLowerCase()}.`, agent: s.agent.id, ...(s.approval?.route ? { route: s.approval.route } : {}) };
    if (s.status === 'blocked') return { text: s.waitingFor as string, agent: s.agent.id };
  }
  return { text: 'Every built agent is done. The next agents aren’t built yet.' };
}
/**
 * Runs every built agent that is ready or out of date, in pipeline order. One waiting on a person, or on an input,
 * doesn't stop the others: an agent that needs its output is blocked by `after` and is skipped too.
 */
export function runReady(m: MvpState, by: string, at = new Date().toISOString()): AgentId[] {
  const ran: AgentId[] = [];
  for (const id of PIPELINE) {
    const s = agentState(m, id);
    if (s.status !== 'ready' && s.status !== 'out-of-date') continue;
    const r = runAgent(m, id, by, at);
    if (!('blocked' in r)) ran.push(id);
  }
  return ran;
}
