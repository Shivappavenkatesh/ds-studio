/**
 * Screens of the Phase 1 MVP journey, matching the "DS Product" page in Figma, row by row:
 * 0 Start (dashboard, overview, new project) · 1 Discover (intake, crawl, report) · 2 Consolidate ·
 * 3 Define (system, color, type, space, components, detail, brands, approve) · 4 Pilot + Deliver.
 * Everything shown is computed by mvp.ts from the Discovery, sample or captured.
 */

import { manualSources } from './manualScreens.ts';
import { badge, btn, esc, icon, iconBox, stageBanner, swatch, type Tone } from './ui.ts';
import { A11Y_META, KIND_META, KINDS, PAGE_TYPES, SCOPE_MAX, SITE_TYPES, SKIP_META, WEB_SITE_TYPES, emailSite, hostOf, pagePath, scopeLine, siteLabel, type Discovery, type Kind, type Variant } from './discovery.ts';
import { figmaLibrary, summarize as librarySummary } from './figma.ts';
import { BUTTON_VARIANT } from './figmaComponents.ts';
import { openEdits, pendingReverts } from './figmaEdits.ts';
import { syncState } from './figmaSync.ts';
import { parityCheck, projectTokenChecks } from './parity.ts';
import { currentVersion, deprecatedNames, draftRelease, unreleased } from './releases.ts';
import { linkState, sendable, type GuestLink } from './guest.ts';
import { when } from './guestPage.ts';
import { reviewB, reviewBFills } from './matchScreens.ts';
import { COVERS_LABEL, bookLine, notCovered } from './bookReader.ts';
import type { Book, FigmaEdit, Origin } from './mvp.ts';
import { tokens, countTokens, tokenChecks, tokenErrors } from './tokensExport.ts';
import { preview } from './preview.ts';
import { capturedCard } from './captured.ts';
import { backlogSection, proofSection, specPage, systemSection } from './docScreens.ts';
import { SPECS, specById, specFor } from './specs.ts';
import { drawSpec, looksOf } from './specPreview.ts';
import { brandCtxs, specValues } from './componentDocs.ts';
import type { DocPage } from './componentDocs.ts';
import { ACCEPT_TARGET, FOUNDATIONS, acceptance, foundationCheck, foundationOf, phase2Gate, type FoundationCheck, type FoundationId } from './foundations.ts';
import { walk, type Token } from './tokensExport.ts';
import { GAP_DECISION_LABEL, gapsToDecide, openGaps, itemOf, systemSpecs, AUDIENCES, PATIENT_STACK, PATIENT_TYPE, SPACE_ROLES, audienceStep, spaceStepFor, typeSteps, BORDER_WIDTHS, CONTAINERS, EASING, ELEVATION, ICON_GROUPS, ICON_SIZES, LAYOUT_RECIPES, MOTION_MAP, MOTION_PRESETS, boxShadow, containerWidth, cubicBezier } from './mvp.ts';
export { preview };
import { CLIENT_PAGES, LIFECYCLE_HELP, LIFECYCLE_LABEL, NOT_RUN, evidenceOf, lifecycle, looks, precedentSources, userTested, type Evidence, type Lifecycle, type Look } from './evidence.ts';
import {
  CHANNELS,
  CRAWL_OPTS,
  EMAIL_RULES,
  FOUNDATION_ITEMS,
  RESPONSIVE,
  INDUSTRIES,
  INSPIRATION,
  LEVELS,
  motionPlan,
  PILOT_CHECKS,
  RAMP_STEPS,
  STEPS,
  STEP_ROUTE,
  allApproved,
  brandName,
  captureRequest,
  candidates,
  channelsOf,
  colorPlan,
  componentChannels,
  components,
  coreTheme,
  counts,
  currentStep,
  captureLocked,
  confidence,
  excluded,
  ORIGIN_HELP,
  ORIGIN_LABEL,
  paletteOf,
  SAFETY_KINDS,
  unreviewed,
  permissionGaps,
  emailsOf,
  familyLabel,
  groupsOf,
  hasEmail,
  intakeReady,
  hasManual,
  manualOf,
  items,
  layoutsOf,
  maturity,
  pilotRows,
  roleName,
  shortPath,
  spacePlan,
  statusOf,
  stepDone,
  themes,
  typePlan,
  undecided,
  type Brand,
  type Channel,
  type Component,
  type Item,
  type ItemStatus,
  type MvpRoute,
  type Reviewer,
} from './mvp.ts';
import type { AppState, MP, Project } from './state.ts';
import { isMvp, isUplift, remoteState } from './state.ts';

export interface View {
  main: string;
  panel?: string;
  sub?: string;
}
export type DashFilter = 'all' | 'progress' | 'm3' | 'needs';
export interface MvpUI {
  dashFilter: DashFilter;
  comp: string | null;
  approveFilter: 'all' | Item['area'];
  draft: { client: string; industry: string; channels: Channel[]; brands: Brand[]; reviewers: Reviewer[] };
  importError: string | null;
  /** The capture-review group whose split editor is open. */
  splitting?: string | null;
  /** The documentation page open on a proof component. */
  docTab?: DocPage;
  /** The part of the discovery report on show. */
  discoverTab?: DiscoverTab;
  /** The site (index into sites) whose crawl-scope drawer is open. */
  scopeSite?: number | null;
  /** Why the last scope save was refused. */
  scopeError?: string | null;
  /** What was typed in the scope drawer when a save was refused, so it isn't lost; and the field at fault. */
  scopeDraft?: { include: string; exclude: string; all: boolean; max: string; bad: 'scope-include' | 'scope-exclude' | 'scope-max' } | null;
}
export type DiscoverTab = 'report' | 'gaps' | 'a11y';

export const title = (t: string) => `<h3 style="font:600 16px/24px Inter;margin:0">${esc(t)}</h3>`;
const kv = (k: string, v: string) => `<div class="hrow"><span class="muted" style="font-size:13px">${esc(k)}</span><b style="font-weight:500;font-size:13px">${esc(v)}</b></div>`;
export const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;
const stat = (label: string, value: string, tone = '') => `<div class="card stat"><span class="muted">${esc(label)}</span><div class="${tone}">${esc(value)}</div></div>`;
const STATUS_TONE: Record<ItemStatus, Tone> = { draft: 'neutral', review: 'info', approved: 'ok', rejected: 'bad' };
const STATUS_LABEL: Record<ItemStatus, string> = { draft: 'Draft', review: 'Under review', approved: 'Approved', rejected: 'Changes requested' };
export const statusBadge = (s: ItemStatus) => badge(STATUS_TONE[s], STATUS_LABEL[s]);
const sampleNote = (d: Discovery) => (d.source === 'manual' ? `<p class="faint" style="margin:0">Built ${esc(d.capturedAt.slice(0, 16).replace('T', ' '))} from screenshots and library presets the designers added. No site was crawled.</p>` : d.source === 'sample' ? `<p class="faint" style="margin:0">Sample data: generated for this fictional client. Import a capture to see a real ecosystem.</p>` : `<p class="faint" style="margin:0">Captured ${esc(d.capturedAt.slice(0, 16).replace('T', ' '))} from the live sites.</p>`);
/** Where a value came from: Found on the client's sources, Inferred from them, or a DS Studio Default. */
export const originBadge = (o: Origin) => `<span title="${esc(ORIGIN_HELP[o])}">${badge(o === 'found' ? 'ok' : o === 'inferred' ? 'info' : 'neutral', ORIGIN_LABEL[o])}</span>`;
const LIFE_TONE: Record<Lifecycle, Tone> = { draft: 'neutral', candidate: 'info', stable: 'ok' };
export const lifeBadge = (l: Lifecycle, tested = false) => `<span title="${esc(LIFECYCLE_HELP[l])}">${badge(LIFE_TONE[l], LIFECYCLE_LABEL[l])}</span>${tested ? ` <span title="Real user research is attached">${badge('brand', 'User-tested')}</span>` : ''}`;
const bar = (pct: number, color = 'var(--brand)') => `<span class="pbar"><i style="width:${Math.max(2, Math.min(100, pct))}%;background:${color}"></i></span>`;

// ---------------------------------------------------------------- dashboard (0.1)
export interface NeedItem {
  kind: 'wait' | 'fyi';
  title: string;
  desc: string;
}
export function needsOf(p: Project): NeedItem[] {
  if (!isMvp(p)) return [];
  const m = p.mvp;
  const out: NeedItem[] = [];
  if (!intakeReady(m)) out.push({ kind: 'wait', title: 'Add brand books and websites', desc: 'Discovery needs at least one brand book and one site.' });
  else if (m.crawl === undefined && !m.discovery) out.push({ kind: 'wait', title: 'Start discovery', desc: `${n(m.sites.length, 'site')} ready to crawl.` });
  else if (!m.discovery) out.push(m.sample ? { kind: 'fyi', title: `Crawling · ${m.crawl ?? 0}%`, desc: `${n(m.sites.length, 'site')} · you’ll be told when the report is ready.` } : m.capture?.state === 'running' ? { kind: 'fyi', title: `Capturing · ${n(m.capture.pages, 'page')}`, desc: 'The report opens by itself when the capture finishes.' } : m.capture?.state === 'failed' ? { kind: 'fyi', title: 'Capture stopped', desc: 'Open Discover to try again.' } : { kind: 'fyi', title: 'Waiting for the capture', desc: 'Open Discover and start the capture.' });
  if (m.discovery && !captureLocked(m)) {
    const left = unreviewed(m, m.discovery).length;
    out.push({ kind: 'wait', title: left ? `Review the capture · ${n(left, 'group')} left` : 'Approve the capture', desc: 'Confirm what was found and named correctly before anything is built from it.' });
  }
  if (m.discovery && captureLocked(m) && !m.consolidated) {
    const u = undecided(m, m.discovery).length;
    out.push({ kind: 'wait', title: u ? `${n(u, 'consolidation decision')}` : 'Confirm consolidation', desc: u ? 'Keep or merge rarely used variants.' : `${m.discovery.variants.length} variants → ${components(m, m.discovery).length} components.` });
  }
  if (m.consolidated) {
    const c = counts(m);
    if (c.rejected) out.push({ kind: 'wait', title: `${n(c.rejected, 'item')} came back with changes`, desc: 'Revise and send them back to the reviewer.' });
    if (c.draft) out.push({ kind: 'wait', title: `Send ${n(c.draft, 'item')} for review`, desc: 'Foundations, components and brand themes are drafted.' });
    if (c.review) out.push({ kind: 'fyi', title: `${n(c.review, 'item')} with stakeholders`, desc: 'Brand leads and the UX Director are reviewing.' });
  }
  const fe = openEdits(m).length;
  if (fe) out.push({ kind: 'wait', title: `${n(fe, 'edit')} from Figma to review`, desc: `Made by hand in ${m.figma?.file ?? 'the Figma file'}. Accept them into the system or revert them.` });
  if (allApproved(m) && !m.pilot?.signed) out.push({ kind: 'wait', title: m.pilot ? 'Finish the pilot checks' : 'Run the pilot', desc: 'M3 reached. Rebuild one live page with the system.' });
  if (m.pilot?.signed && !m.delivered) out.push({ kind: 'wait', title: 'Hand over the deliverables', desc: 'Six documents ready for the client.' });
  return out;
}
function cardFor(p: MP) {
  const m = p.mvp;
  const cur = currentStep(m);
  const i = STEPS.findIndex((s) => s.id === cur);
  const needs = needsOf(p).filter((x) => x.kind === 'wait');
  if (m.delivered) return { line: 'M3 Defined · deliverables handed over', pct: 100, color: 'var(--ok)', status: badge('ok', 'Delivered') };
  const extra = cur === 'discover' && m.crawl !== undefined && !m.discovery ? ` · crawl ${m.crawl}%` : cur === 'approve' ? ` · ${counts(m).approved}/${counts(m).total} approved` : '';
  return { line: `Stage ${i + 1}/${STEPS.length} · ${STEPS[i]?.label ?? ''}${extra}`, pct: ((i + (m.crawl !== undefined && !m.discovery ? (m.crawl ?? 0) / 100 : 0)) / STEPS.length) * 100, color: 'var(--brand)', status: needs.length ? badge('warn', needs.length === 1 ? (needs[0]?.title ?? '') : `${needs.length} things need you`) : badge('info', needsOf(p)[0]?.title ?? 'Agents working') };
}
export function dashboard(s: AppState, filter: DashFilter): View {
  const rows = s.projects.filter((p): p is MP => isMvp(p) && !p.hidden).map((p) => ({ p, needs: needsOf(p) }));
  const waiting = rows.filter((r) => r.needs.some((x) => x.kind === 'wait'));
  const inReview = rows.filter((r) => counts(r.p.mvp).review > 0);
  const m3 = rows.filter((r) => allApproved(r.p.mvp));
  const count: Record<DashFilter, number> = { all: rows.length, progress: rows.length - m3.length, m3: m3.length, needs: waiting.length };
  const shown = rows.filter((r) => (filter === 'progress' ? !allApproved(r.p.mvp) : filter === 'm3' ? allApproved(r.p.mvp) : filter === 'needs' ? waiting.includes(r) : true));
  const card = ({ p }: (typeof rows)[number]) => {
    const c = cardFor(p);
    const m = p.mvp;
    return `<button type="button" class="card pcard" data-action="open" data-arg="${esc(p.id)}">
      <span class="hrow"><span class="pcl"><span class="cl" style="background:${esc(p.colors.primary)}">${esc(p.client.slice(0, 1))}</span><b>${esc(p.client)}</b></span>${badge('brand', maturity(m).label)}</span>
      <span class="muted">${esc(c.line)}</span>${bar(c.pct, c.color)}
      <span class="hrow"><span class="faint">${n(m.brands.length, 'brand')} · ${n(m.sites.length, 'site')} · updated ${esc(p.updated)}</span>${c.status}</span></button>`;
  };
  const chips = (['all', 'progress', 'm3', 'needs'] as DashFilter[]).map((f) => `<button type="button" class="chip" data-seg="dashFilter" data-v="${f}" aria-pressed="${filter === f}">${{ all: 'All', progress: 'In progress', m3: 'Reached M3', needs: 'Needs me' }[f]} · ${count[f]}</button>`).join('');
  const needItems = rows.flatMap((r) => r.needs.map((x) => ({ p: r.p, x }))).sort((a, b) => (a.x.kind === b.x.kind ? 0 : a.x.kind === 'wait' ? -1 : 1));
  return {
    main: `<div class="hrow"><div><h2 class="t">Clients</h2><p class="lead">Take each client’s digital ecosystem from fragmented (M0) to a defined design system (M3). Sample clients are fictional.</p></div><div class="btns">${btn('pri', 'New client project', { 'data-route': 'new' }, 'plus')}</div></div>
    <div class="g4">${stat('Active projects', String(rows.length))}${stat('Waiting on you', String(waiting.length), 'warn')}${stat('In stakeholder review', String(inReview.length))}${stat('Reached M3', String(m3.length), 'ok')}</div>
    <div class="chips" role="group" aria-label="Filter projects">${chips}</div>
    ${shown.length ? `<div class="pcards">${shown.map(card).join('')}</div>` : '<div class="card"><span class="faint">No projects match this filter.</span></div>'}`,
    panel: `<h3 style="font:600 20px/28px Inter;margin:0">Needs you</h3>
      <div class="needs">${needItems.length ? needItems.map(({ p, x }) => `<button type="button" class="card need" data-action="open" data-arg="${esc(p.id)}" data-need="${x.kind}"><span class="hrow"><span class="faint">${esc(p.client)}</span>${x.kind === 'wait' ? badge('warn', 'Waiting on you') : badge('info', 'FYI')}</span><b>${esc(x.title)}</b><span class="muted">${esc(x.desc)}</span></button>`).join('') : '<span class="faint">Nothing waiting on you.</span>'}</div>
      <div class="grow"></div>
      <p class="faint" style="margin:0;font-size:12px">${remoteState() === 'on' ? 'Projects are saved on the DS Studio server.' : remoteState() === 'loading' ? 'Connecting to the DS Studio server…' : 'Projects are saved in this browser only. Run npm run web:serve to save them on the DS Studio server.'}</p>
      <div class="btns">${btn('ghost', 'Reset sample data', { 'data-action': 'reset-samples' }, 'refresh')}</div>`,
  };
}

// ---------------------------------------------------------------- channels
/** Channel cards: web is always on, email can be toggled, the rest are Phase 2. `action` toggles one. */
function channelPicker(on: Channel[], action: string, locked = false): string {
  return `<div class="g3" role="group" aria-label="Channels">${CHANNELS.map((c) => {
    const ready = c.ready;
    const checked = ready && (c.id === 'web' || on.includes(c.id as Channel));
    const disabled = !ready || c.id === 'web' || locked;
    return `<label class="card opt" style="display:flex;gap:10px;align-items:flex-start;padding:12px;cursor:${disabled ? 'default' : 'pointer'};${ready ? '' : 'opacity:.55'};${checked ? 'border-color:var(--brand)' : ''}"><input type="checkbox" data-action="${action}" data-arg="${c.id}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} style="margin-top:3px"><span style="display:grid;gap:2px"><b style="font-weight:500">${esc(c.label)}</b><span class="faint" style="font-size:12px">${esc(c.desc)}</span>${ready ? (c.id === 'web' ? '<span class="faint" style="font-size:11px">Always included</span>' : '') : `<span>${badge('neutral', 'Phase 2')}</span>`}</span></label>`;
  }).join('')}</div>`;
}
const channelLine = (m: MP['mvp']) => channelsOf(m).map((c) => (c === 'web' ? 'Web (desktop, tablet, mobile)' : 'Email')).join(' + ');

// ---------------------------------------------------------------- new client project (0.3)
export function setup(ui: MvpUI): View {
  const d = ui.draft;
  const brandRow = (b: Brand, i: number) => `<div class="addrow" data-brand-row="${i}" style="display:grid;grid-template-columns:40px 1.2fr 1.6fr auto;gap:8px;align-items:center">
    <input type="color" value="${esc(b.hex.toLowerCase())}" aria-label="Brand color" data-bf="hex" style="width:40px;height:36px;border:1px solid var(--line2);border-radius:8px;padding:2px;background:var(--surface)">
    <input type="text" value="${esc(b.name)}" placeholder="${i ? 'Product brand, like Zentavi' : 'Corporate brand'}" aria-label="Brand name" data-bf="name">
    <input type="text" value="${esc(b.area)}" placeholder="Therapy area or audience" aria-label="Therapy area" data-bf="area">
    ${btn('ghost', '', { 'data-action': 'draft-remove-brand', 'data-arg': i, 'aria-label': 'Remove brand', disabled: d.brands.length === 1 }, 'x')}</div>`;
  const revRow = (r: Reviewer, i: number) => `<div class="addrow" data-rev-row="${i}" style="display:grid;grid-template-columns:1.2fr 1.2fr 1fr auto;gap:8px;align-items:center">
    <input type="text" value="${esc(r.name)}" placeholder="Name" aria-label="Reviewer name" data-rf="name">
    <input type="text" value="${esc(r.role)}" placeholder="Role, like Brand lead" aria-label="Reviewer role" data-rf="role">
    <select aria-label="Reviews" data-rf="scope">${[['all', 'Everything'], ['foundations', 'Foundations + components'], ...d.brands.map((b) => [b.id, `${b.name || 'Brand'} theme`])].map(([v, l]) => `<option value="${esc(v)}" ${r.scope[0] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    ${btn('ghost', '', { 'data-action': 'draft-remove-rev', 'data-arg': i, 'aria-label': 'Remove reviewer' }, 'x')}</div>`;
  return {
    main: `<div><h2 class="t">New client project</h2><p class="lead">Who the client is, which brands the system must carry, and who approves it.</p></div>
    <div class="card" style="display:grid;gap:16px">${title('Client')}
      <div class="g2"><div class="fld"><label for="new-client">Client name</label><input type="text" id="new-client" value="${esc(d.client)}" placeholder="Like Acme Health" autocomplete="off" data-enter="create"></div>
      <div class="fld"><label for="new-industry">Industry</label><select id="new-industry">${INDUSTRIES.map((x) => `<option ${x === d.industry ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div></div>
    <div class="card" style="display:grid;gap:12px">${title('Channels')}<p class="faint" style="margin:0">Where the system will be used. Every channel shares one core; each gets its own layouts, type sizes and component rules.</p>${channelPicker(d.channels, 'draft-channel')}</div>
    <div class="card" style="display:grid;gap:12px">${title('Brands')}<p class="faint" style="margin:0">The first brand is the corporate master brand: it anchors the Enterprise Core. Product brands become themes.</p>
      ${d.brands.map(brandRow).join('')}<div>${btn('sec', 'Add a brand', { 'data-action': 'draft-add-brand' }, 'plus')}</div></div>
    <div class="card" style="display:grid;gap:12px">${title('Reviewers')}<p class="faint" style="margin:0">They approve the proposed system in one review at the Approve step.</p>
      ${d.reviewers.map(revRow).join('')}<div>${btn('sec', 'Add a reviewer', { 'data-action': 'draft-add-rev' }, 'plus')}</div></div>`,
    panel: `${title('What happens next')}
      ${['Intake: brand books and live sites', 'Discover: crawl and inventory', 'Consolidate duplicates', 'Define foundations, components and brand themes', 'One stakeholder review', 'Pilot one live page', 'Hand over six deliverables'].map((x, i) => `<div class="hrow" style="justify-content:flex-start;gap:10px"><span class="rk">${i + 1}</span><span class="muted">${esc(x)}</span></div>`).join('')}
      <div class="grow"></div>
      <div class="btns">${btn('sec', 'Cancel', { 'data-route': 'projects' })}${btn('pri', 'Create project', { 'data-action': 'create' })}</div>`,
  };
}

// ---------------------------------------------------------------- overview (0.2)
export function overview(p: MP): View {
  const m = p.mvp;
  const mat = maturity(m);
  const at = LEVELS.findIndex((l) => l.id === mat.level);
  const ladder = LEVELS.map((l, i) => {
    const phase = i <= 3 ? 'Phase 1 · this project' : i === 4 ? 'Phase 2' : 'Phase 3';
    const state = i < at ? 'done' : i === at ? 'cur' : '';
    return `<div class="card" style="display:grid;gap:6px;padding:14px;${state === 'cur' ? 'border-color:var(--brand);box-shadow:0 0 0 1px var(--brand)' : i > 3 ? 'opacity:.6' : ''}"><span class="hrow"><b>${esc(l.id)}</b>${state === 'done' ? badge('ok', 'Done') : state === 'cur' ? badge('brand', 'Now') : ''}</span><b style="font-weight:500">${esc(l.name)}</b><span class="faint" style="font-size:12px">${esc(l.desc)}</span><span class="faint" style="font-size:11px">${phase}</span></div>`;
  }).join('');
  const steps = STEPS.map((s, i) => `<button type="button" class="opt tile" data-route="${STEP_ROUTE[s.id]}" style="align-items:center"><span class="rk" style="${stepDone(m, s.id) ? 'background:var(--ok);color:#fff' : ''}">${stepDone(m, s.id) ? icon('check', 12, 'stroke-width="3"') : i + 1}</span><span style="flex:1">${esc(s.label)}</span>${icon('chevron-right', 16)}</button>`).join('');
  return {
    main: `<div><h2 class="t">Maturity</h2><p class="lead">${esc(p.client)} is at <b>${esc(mat.label)}</b>. Phase 1 ends at M3 Defined: an approved, multi-brand system with a pilot page.</p></div>
      <div class="g3" style="grid-template-columns:repeat(6,minmax(0,1fr))">${ladder}</div>
      <div class="card" style="display:grid;gap:10px">${title('Journey')}<div class="g3">${steps}</div></div>`,
    panel: `${title('Project')}${kv('Industry', m.industry)}${kv('Channels', channelsOf(m).map((c) => (c === 'web' ? 'Web' : 'Email')).join(' + '))}${kv('Brands', String(m.brands.length))}${kv('Sites', String(m.sites.length))}${hasEmail(m) ? kv('Email sources', String(emailsOf(m).length)) : ''}${kv('Reviewers', String(m.reviewers.length))}
      ${title('Brands')}${m.brands.map((b) => `<div class="hrow" style="justify-content:flex-start;gap:10px">${swatch(b.hex, 20)}<span><b style="font-weight:500">${esc(b.name)}</b><br><span class="faint">${esc(b.area)}</span></span></div>`).join('')}
      <div class="grow"></div><div class="btns">${btn('pri', 'Continue where you left off', { 'data-action': 'resume' }, 'arrow-right')}</div>`,
  };
}

// ---------------------------------------------------------------- intake (1.1)
const fmtSize = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
export function intake(p: MP): View {
  const m = p.mvp;
  const locked = m.crawl !== undefined || !!m.discovery;
  const brandSel = (id: string) => `<select id="${id}" aria-label="Brand">${m.brands.map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select>`;
  const readBtn = (b: Book, label: string) => `<label class="btn ghost" style="position:relative">${icon('upload', 16)}${esc(label)}<input type="file" accept=".pdf,application/pdf" data-upload="book-read" data-book="${esc(b.id)}" aria-label="${esc(`${label}: ${b.name}`)}" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label>`;
  const readLine = (b: Book) => {
    const r = b.read;
    if (!r) return `<span class="faint" style="font-size:12px">Not read: DS Studio has the file name, not its contents.</span>`;
    if (r.problem) return `<span class="bad" style="font-size:12px">${esc(r.problem)}</span>`;
    const not = notCovered(r);
    return `<span class="faint" style="font-size:12px">${icon('check', 12)} Read: ${esc(bookLine(r))}${not.length ? ` · doesn’t cover ${esc(not.map((g) => COVERS_LABEL[g]).join(', '))}` : ''}${r.noText.length ? ` · ${r.noText.length} picture ${r.noText.length === 1 ? 'page' : 'pages'} not read` : ''}</span>`;
  };
  const books = m.books.map((b) => `<div class="srow"><div class="sh">${iconBox('book', 32)}<span class="sm"><b style="font-weight:500">${esc(b.name)}</b><span class="faint">${esc(brandName(m, b.brand))} · ${fmtSize(b.size)}${b.pages ? ` · ${b.pages} pages` : ''}</span>${readLine(b)}</span><span class="sa">${!b.read || b.read.problem ? readBtn(b, b.read ? 'Try another copy' : 'Read the PDF') : ''}${locked ? '' : btn('ghost', '', { 'data-action': 'book-remove', 'data-arg': b.id, 'aria-label': `Remove ${b.name}` }, 'x')}</span></div></div>`).join('');
  const missing = m.brands.filter((b) => !m.books.some((x) => x.brand === b.id));
  const sites = m.sites.map((s, i) => `<div class="srow"><div class="sh">${iconBox('globe', 32)}<span class="sm"><b style="font-weight:500">${esc(hostOf(s.url))}</b><span class="faint">${esc(SITE_TYPES.find((t) => t.id === s.type)?.label ?? s.type)} · ${esc(brandName(m, s.brand))}${s.scope ? ` · ${esc(scopeLine(s.scope))}` : ''}</span></span><span class="sa">${locked ? '' : `${btn('ghost', 'Scope', { 'data-action': 'scope-open', 'data-arg': i, 'aria-label': `Crawl scope for ${hostOf(s.url)}` }, 'sliders')}${btn('ghost', '', { 'data-action': 'site-remove', 'data-arg': i, 'aria-label': `Remove ${s.url}` }, 'x')}`}</span></div></div>`).join('');
  const opt = m.optional.map((o) => `<span class="chip" style="display:inline-flex;align-items:center;gap:6px;cursor:default">${esc(o.name)} <span class="faint">${{ uikit: 'UI kit', docs: 'Docs', library: 'Library' }[o.kind]}</span>${locked ? '' : `<button type="button" class="btn ghost" style="height:20px;padding:0 2px" data-action="opt-remove" data-arg="${esc(o.id)}" aria-label="Remove">${icon('x', 12)}</button>`}</span>`).join('');
  const ready = intakeReady(m);
  const emails = emailsOf(m).map((x) => `<div class="srow"><div class="sh">${iconBox('mail', 32)}<span class="sm"><b style="font-weight:500">${esc(x.src)}</b><span class="faint">Email templates · ${esc(brandName(m, x.brand))}</span></span><span class="sa">${locked ? '' : btn('ghost', '', { 'data-action': 'email-remove', 'data-arg': x.id, 'aria-label': `Remove ${x.src}` }, 'x')}</span></div></div>`).join('');
  return {
    main: `${locked ? stageBanner('approved', 'Intake locked', 'Discovery has started from these inputs. Start a new project to change them.') : ready ? stageBanner('ready', 'Ready to discover', m.noWebsite ? `${n(m.books.length, 'brand book')}. No website: you’ll add screenshots and library presets next.` : `${n(m.books.length, 'brand book')} and ${n(m.sites.length, 'site')}.`, btn('pri', 'Start discovery', { 'data-action': 'start-discovery' }, 'arrow-right')) : stageBanner('empty', 'Add what the client has', 'At least one brand book, and a live site or “no website to reference”. Everything else is optional.')}
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Channels')}<span class="faint" style="font-size:13px">${esc(channelLine(m))}</span></div>${channelPicker(m.channels ?? ['web'], 'channel', locked)}</div>
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Brand books')}${badge('warn', 'Required')}</div>
      ${books || '<span class="faint">No brand books yet.</span>'}
      ${missing.length && m.books.length ? `<div class="note warn">${icon('alert', 16)}<span>No brand book for ${esc(missing.map((b) => b.name).join(', '))}: those themes will be derived from the live site only.</span></div>` : ''}
      ${locked ? '' : `<div class="addrow">${brandSel('book-brand')}<label class="btn">${icon('upload', 16)}Upload PDF<input type="file" accept=".pdf,application/pdf" data-upload="book" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>`}</div>
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Websites')}${m.noWebsite ? badge('neutral', 'None') : badge('warn', 'Required')}</div>
      ${m.noWebsite ? '' : sites || '<span class="faint">No sites yet.</span>'}
      <label style="display:flex;gap:10px;align-items:flex-start;cursor:${locked ? 'default' : 'pointer'}"><input type="checkbox" data-action="no-website" ${m.noWebsite ? 'checked' : ''} ${locked || m.sites.length ? 'disabled' : ''} style="margin-top:3px"><span style="display:grid;gap:2px"><span style="font-size:13px">This client has no website to reference</span><span class="faint" style="font-size:12px">${m.sites.length ? 'Remove the sites above to choose this.' : 'Discovery then starts from screenshots you upload and presets you pick from the library.'}</span></span></label>
      ${locked || m.noWebsite ? '' : `<div class="addrow"><input type="url" id="site-url" placeholder="https://hcp.brand.com" data-enter="add-site" style="flex:2"><select id="site-type" aria-label="Site type">${WEB_SITE_TYPES.map((t) => `<option value="${t.id}">${esc(t.label)}</option>`).join('')}</select>${brandSel('site-brand')}${btn('sec', 'Add', { 'data-action': 'add-site' }, 'plus')}</div>`}</div>
    ${hasEmail(m) ? `<div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Email templates')}${badge('neutral', 'Email channel')}</div>
      <p class="faint" style="margin:0">A folder of exported HTML emails (or Veeva Approved Email templates), a single .html file, or a “view in browser” link. The capture opens each one like a page.</p>
      ${emails || '<span class="faint">No email templates yet.</span>'}
      ${locked ? '' : `<div class="addrow"><input type="text" id="email-src" placeholder="emails/zentavi/  or  https://view.brand.com/123" data-enter="add-email" style="flex:2">${brandSel('email-brand')}${btn('sec', 'Add', { 'data-action': 'add-email' }, 'plus')}</div>`}</div>` : ''}
    ${permissionCard(p)}
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Existing design assets')}${badge('neutral', 'Optional')}</div>
      <p class="faint" style="margin:0">Old UI kits, design documentation or component libraries. They are listed in the discovery report next to what the sites actually use.</p>
      ${opt ? `<div class="chips">${opt}</div>` : ''}
      ${locked ? '' : `<div class="addrow"><input type="text" id="opt-name" placeholder="Like Zentavi UI kit 2023.fig or a Storybook link" data-enter="add-opt" style="flex:2"><select id="opt-kind" aria-label="Kind"><option value="uikit">UI kit</option><option value="docs">Documentation</option><option value="library">Component library</option></select>${btn('sec', 'Add', { 'data-action': 'add-opt' }, 'plus')}</div>`}</div>
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Inspiration systems')}${badge('neutral', 'Optional')}</div>
      <p class="faint" style="margin:0">Reference structure only: naming, token tiers, documentation shape. Never their visual style.</p>
      <div class="chips">${INSPIRATION.map((x) => `<button type="button" class="chip" style="border:1px solid var(--line2)" data-action="insp" data-arg="${esc(x)}" aria-pressed="${m.inspiration.includes(x)}" ${locked ? 'disabled' : ''}>${esc(x)}</button>`).join('')}</div></div>`,
    panel: `${m.noWebsite ? `${title('Crawl settings')}<span class="faint" style="font-size:13px">No website, so nothing is crawled. You’ll add screenshots and pick library presets at Discover.</span>` : `${title('Crawl settings')}
      ${CRAWL_OPTS.map((o) => `<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer"><input type="checkbox" data-action="crawl-opt" data-arg="${o.id}" ${m.crawlOpts.includes(o.id) ? 'checked' : ''} ${locked ? 'disabled' : ''}><span class="muted" style="font-size:13px">${esc(o.label)}</span></label>`).join('')}`}
      ${title('Readiness')}
      ${[['Brand book', m.books.length > 0], ...(m.noWebsite ? [['No website: screenshots and presets', true]] : [['Live site', m.sites.length > 0], ['Every brand has a site', m.brands.every((b) => m.sites.some((s) => s.brand === b.id))]]), ...(hasEmail(m) ? [['Email templates (optional)', emailsOf(m).length > 0]] : [])].map(([l, ok]) => `<div class="hrow" style="justify-content:flex-start;gap:8px">${ok ? `<span class="ok">${icon('check', 16)}</span>` : `<span class="faint">${icon('alert', 16)}</span>`}<span class="muted" style="font-size:13px">${esc(String(l))}</span></div>`).join('')}
      <div class="grow"></div>
      <div class="btns">${locked ? btn('pri', 'Go to discovery', { 'data-route': 'discover' }, 'arrow-right') : btn('pri', 'Start discovery', { 'data-action': 'start-discovery', disabled: !ready }, 'arrow-right')}</div>`,
  };
}

function permissionCard(p: MP): string {
  const m = p.mvp;
  if (m.sample || m.noWebsite) return ''; // Sample data is generated, and with no website nothing is captured.
  const pm = m.permission;
  const hcp = m.sites.filter((s) => s.type === 'hcp');
  const gaps = permissionGaps(m);
  const locked = !!m.discovery || m.capture?.state === 'running';
  if (locked && pm) return `<div class="card" style="display:grid;gap:8px"><div class="hrow">${title('Client permission')}${badge('ok', 'Recorded')}</div><span class="muted" style="font-size:13px">Written permission from ${esc(pm.by)}, ${esc(pm.date)}.${pm.hcpSites.length ? ` Names the HCP-gated sites ${esc(pm.hcpSites.map(hostOf).join(', '))}.` : ''}</span></div>`;
  return `<div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Client permission')}${gaps.length ? badge('warn', 'Needed to capture') : badge('ok', 'Recorded')}</div>
    <p class="faint" style="margin:0">Capture starts only with the client’s written permission, which must name any site behind a healthcare professional gate.</p>
    <div class="addrow"><input type="text" id="perm-by" value="${esc(pm?.by ?? '')}" placeholder="Who gave it, like Priya Nair, Digital lead" aria-label="Permission given by" style="flex:2"><input type="date" id="perm-date" value="${esc(pm?.date ?? '')}" aria-label="Date of the permission"></div>
    ${hcp.map((s) => `<label style="display:flex;gap:8px;align-items:center;font-size:13px"><input type="checkbox" data-perm-site="${esc(s.url)}" ${pm?.hcpSites.includes(s.url) ? 'checked' : ''}><span class="muted">The permission names ${esc(hostOf(s.url))} (HCP-gated)</span></label>`).join('')}
    <div class="btns">${btn('sec', pm ? 'Update permission' : 'Record permission', { 'data-action': 'permission-save' }, 'check')}</div>
    ${gaps.length && pm ? `<div class="note warn">${icon('alert', 16)}<span>${esc(gaps.join(' '))}</span></div>` : ''}</div>`;
}

// ---------------------------------------------------------------- discover (1.2 crawl · 1.3 report)
export function captureCommand(p: MP): string {
  const r = captureRequest(p.mvp);
  const flags = `${r.sitemap ? ' --sitemap' : ''}${r.robots ? '' : ' --no-robots'}${r.hcpGate ? '' : ' --no-hcp-gate'}`;
  const scope = (sc: NonNullable<(typeof r.sites)[number]['scope']>) => [sc.all && 'all', sc.max && `max=${sc.max}`, sc.include?.length && `include=${sc.include.join('|')}`, sc.exclude?.length && `exclude=${sc.exclude.join('|')}`].filter(Boolean).map((x) => `,${x}`).join('');
  const quote = (v: string) => (/[|*]/.test(v) ? `"${v}"` : v);
  return [`npm run capture -- --out capture.json --max ${r.max}${flags}`, ...r.sites.map((s) => `  --site ${quote(`${s.url},${s.type},${s.brand}${s.scope ? scope(s.scope) : ''}`)}`), ...r.emails.map((x) => `  --email ${/\s/.test(x.src) ? `"${x.src}"` : x.src},${x.brand}`)].join(' \\\n');
}
const served = () => !!(globalThis as { location?: { protocol: string } }).location?.protocol.startsWith('http');
/** The manual route: run the tool yourself, then import its file. Used when the app is opened as a file, or as a fallback. */
function manualCapture(p: MP, ui: MvpUI, open: boolean): string {
  const inner = `<p class="faint" style="margin:0">From the DS Studio folder, on a machine with Chrome or Edge. It writes capture.json; import that file here.</p>
        <pre style="margin:0;padding:12px;border-radius:8px;background:var(--subtle);overflow:auto"><code>${esc(captureCommand(p))}</code></pre>
        ${ui.importError ? `<div class="note bad">${icon('alert', 16)}<span>${esc(ui.importError)}</span></div>` : ''}
        <div class="btns">${btn('sec', 'Copy command', { 'data-action': 'copy-capture' }, 'copy')}<label class="btn sec" style="position:relative">${icon('upload', 16)}Import capture.json<input type="file" accept=".json,application/json" data-upload="capture" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>`;
  return `<details class="card" style="display:grid;gap:12px" ${open ? 'open' : ''}><summary style="cursor:pointer;font-weight:600">Run the capture yourself</summary><div style="display:grid;gap:12px;margin-top:12px">${inner}</div></details>`;
}
export function discover(p: MP, ui: MvpUI): View {
  const m = p.mvp;
  const d = m.discovery;
  if (!d && m.sample && m.crawl !== undefined) {
    const pct = m.crawl;
    const rows = m.sites.map((s, i) => {
      const share = Math.max(0, Math.min(100, pct * 1.3 - i * 18));
      return `<tr><td><b style="font-weight:500">${esc(hostOf(s.url))}</b><br><span class="faint">${esc(SITE_TYPES.find((t) => t.id === s.type)?.label ?? '')}</span></td><td style="width:40%">${bar(share)}</td><td>${share >= 100 ? badge('ok', 'Done') : share > 0 ? badge('info', 'Crawling') : badge('neutral', 'Queued')}</td></tr>`;
    }).join('');
    return {
      main: `${stageBanner('working', `Crawling ${n(m.sites.length, 'site')}`, 'Pages are screenshotted and their colors, type, spacing and components recorded. You can leave this page.', '', pct)}
      <div class="card pad0"><table><thead><tr><th>Site</th><th>Progress</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="note info">${icon('sparkles', 16)}<span>HCP pages sit behind a “Are you a healthcare professional?” gate: the crawler confirms it once per site, as set at intake.</span></div>`,
      panel: `${title('Live')}${kv('Progress', `${pct}%`)}${kv('Sites', String(m.sites.length))}${kv('Settings', m.crawlOpts.length + ' options')}<div class="grow"></div><p class="faint" style="margin:0">Sample client: the crawl is simulated.</p>`,
    };
  }
  if (!d && (m.noWebsite || !m.sites.length)) {
    return {
      main: `${stageBanner('empty', 'Show DS Studio the components', 'There is no website to crawl for this client. Upload screenshots of the components you want, pick presets from the library, or both. Then build the discovery report.')}
      ${manualSources(m, { build: true })}`,
      panel: `${title('Sources')}${kv('Website', 'None: no crawl')}${kv('Screenshots', String(manualOf(m).uploads.length))}${kv('Library presets', String(manualOf(m).presets.length))}<div class="grow"></div><p class="faint" style="margin:0">Screenshots are shrunk in your browser and kept in the project.</p>`,
    };
  }
  if (!d) {
    const r = captureRequest(m);
    const running = m.capture?.state === 'running';
    const extra = `<details class="card" style="display:grid;gap:12px" ${hasManual(m) ? 'open' : ''}><summary style="cursor:pointer;font-weight:600">Add screenshots or library presets <span class="faint" style="font-weight:400">· optional, joins the crawl’s results</span></summary><div style="display:grid;gap:16px;margin-top:12px">${manualSources(m, { build: !running, buildLabel: 'Skip the crawl: build from these only' })}</div></details>`;
    const c = m.capture;
    const targets = [...r.sites.map((s) => ({ key: hostOf(s.url), label: hostOf(s.url), sub: SITE_TYPES.find((t) => t.id === s.type)?.label ?? s.type, max: r.max })), ...[...new Set(r.emails.map((x) => x.brand))].map((b) => ({ key: emailSite(b), label: `Emails · ${brandName(m, b)}`, sub: 'Email templates', max: 0 }))];
    const sample = `<div class="card" style="display:grid;gap:8px">${title('Just exploring?')}<p class="faint" style="margin:0">Fill this project with generated sample data, clearly labelled as such, to walk through the rest of the journey.</p><div>${btn('sec', 'Use sample data (demo)', { 'data-action': 'use-sample' })}</div></div>`;
    const panel = `${title('Sites to capture')}${m.sites.map((s) => kv(hostOf(s.url), s.scope ? scopeLine(s.scope) : SITE_TYPES.find((t) => t.id === s.type)?.label ?? s.type)).join('')}${r.emails.length ? `${title('Emails to capture')}${r.emails.map((x) => kv(x.src, brandName(m, x.brand))).join('')}` : ''}${title('Settings')}${kv('Pages per site', r.sitemap ? `every page, up to ${r.max}` : `up to ${r.max}`)}${kv('robots.txt', r.robots ? 'Respected' : 'Ignored')}${kv('HCP gate', r.hcpGate ? 'Confirmed once per site' : 'Not clicked')}<div class="grow"></div><p class="faint" style="margin:0">Pages are opened in headless Chrome on this machine. Only the summary is kept.</p>`;
    if (c && c.state === 'running') {
      const rows = targets.map((t) => {
        const k = c.perSite[t.key] ?? 0;
        const share = t.max ? Math.min(100, Math.round((k / t.max) * 100)) : k ? 100 : 0;
        return `<tr><td><b style="font-weight:500">${esc(t.label)}</b><br><span class="faint">${esc(t.sub)}</span></td><td style="width:36%">${bar(share)}</td><td class="num">${k} page${k === 1 ? '' : 's'}</td></tr>`;
      }).join('');
      const total = targets.reduce((s, t) => s + (t.max || 8), 0);
      const pct = Math.min(99, Math.round((c.pages / Math.max(1, total)) * 100));
      return {
        main: `${stageBanner('working', `Capturing ${n(targets.length, 'source')}`, 'Each site is opened in headless Chrome, its links followed, and colors, type, spacing and components recorded. The report opens by itself when it finishes.', btn('sec', 'Cancel', { 'data-action': 'capture-cancel' }), pct)}
      <div class="card pad0"><table><thead><tr><th>Source</th><th>Progress</th><th>Captured</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${c.last ? `<p class="faint" style="margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Now: ${esc(c.last)}</p>` : ''}
      ${c.skipped ? `<div class="note warn">${icon('alert', 16)}<span>${n(c.skipped, 'page')} couldn’t be captured so far. The crawl keeps going; each one is listed in the report with a suggested fix.</span></div>` : ''}
      ${extra}`,
        panel,
      };
    }
    const gaps = m.sample ? [] : permissionGaps(m);
    if (served() && gaps.length && !c) {
      return {
        main: `${stageBanner('blocked', 'Written permission needed', `Capture starts only with the client’s written permission, naming any site behind a healthcare professional gate. ${gaps.join(' ')}`, btn('pri', 'Record it at Intake', { 'data-route': 'intake' }, 'arrow-right'))}
      ${extra}${sample}`,
        panel,
      };
    }
    if (served()) {
      const failed = c?.state === 'failed' ? `<div class="note bad">${icon('alert', 16)}<span>The capture stopped: ${esc(c.error || 'unknown error')}. Check the addresses and that Chrome or Edge is installed, then try again.</span></div>` : '';
      return {
        main: `${stageBanner('empty', 'Capture the live sites', `DS Studio opens ${n(targets.length, 'source')} in headless Chrome on this machine and builds the discovery report. It takes a few minutes.`, btn('pri', c ? 'Try again' : 'Start capture', { 'data-action': 'capture-start' }, 'arrow-right'))}
      ${failed}${extra}${manualCapture(p, ui, false)}${sample}`,
        panel,
      };
    }
    return {
      main: `${stageBanner('empty', 'Capture the live sites', 'This copy of DS Studio is opened as a file, so it cannot start the capture itself. Run npm run web:serve and open http://localhost:5173 to capture with one click, or run the tool yourself below.')}
      ${extra}${manualCapture(p, ui, true)}${sample}`,
      panel,
    };
  }
  const byType = PAGE_TYPES.map((t) => ({ t, k: d.pages.filter((x) => x.type === t.id).length })).filter((x) => x.k);
  const kinds = KINDS.filter((k) => d.variants.some((v) => v.kind === k));
  const kindRow = (k: Kind) => {
    const vs = d.variants.filter((v) => v.kind === k);
    const pages = d.pages.filter((x) => x.kinds.includes(k)).length;
    const fills = [...new Set(vs.map((v) => v.fill).filter(Boolean))].slice(0, 6) as string[];
    return `<tr><td><b style="font-weight:500">${esc(KIND_META[k].label)}</b></td><td>${KIND_META[k].layer === 'pharma' ? badge('info', 'Pharma') : badge('neutral', 'Core')}</td><td>${vs.length}</td><td>${pages}</td><td><span class="sws">${fills.map((h) => `<i style="background:${esc(h)}"></i>`).join('')}</span></td></tr>`;
  };
  const thumbs = d.pages.filter((x) => x.thumb).slice(0, 8);
  const locked = captureLocked(m);
  const left = unreviewed(m, d).length;
  const manualOnly = d.source === 'manual';
  const ms = manualOf(m);
  const what = manualOnly ? `${n(ms.uploads.length, 'screenshot')} and ${n(ms.presets.length, 'library preset')}` : `${d.pages.length} pages across ${n(d.sites.length, 'site')}`;
  const banner = locked
    ? stageBanner('ready', 'Capture approved', `${what}. The design team confirmed what was found; it is locked.`, btn('pri', 'Consolidate', { 'data-route': 'consolidate' }, 'arrow-right'))
    : stageBanner(left ? 'blocked' : 'ready', left ? `Review the capture · ${n(left, 'group')} left` : 'Every group reviewed: approve the capture', 'Nothing is built from a client’s site until the design team confirms it was found and named correctly.');
  const gaps = gapsToDecide(d);
  const open = openGaps(m, d).length;
  const robots = (d.skipped ?? []).length - gaps.length;
  const tab: DiscoverTab = manualOnly ? 'report' : (ui.discoverTab ?? 'report');
  const tabs = manualOnly
    ? ''
    : `<div class="seg" role="tablist" aria-label="Discovery report">${(
        [
          ['report', 'Report'],
          ['gaps', `Pages not captured${d.skipped?.length ? ` · ${open ? `${open} to decide` : d.skipped.length}` : ''}`],
          ['a11y', `Accessibility${d.a11y?.length ? ` · ${d.a11y.length}` : ''}`],
        ] as [DiscoverTab, string][]
      )
        .map(([id, label]) => `<button type="button" role="tab" data-action="discover-tab" data-arg="${id}" aria-selected="${id === tab}" aria-pressed="${id === tab}">${esc(label)}</button>`)
        .join('')}</div>`;
  const panel = `${title('Deliverable 1 · Discovery')}
      ${btn('sec', 'Discovery report (.md)', { 'data-action': 'download', 'data-arg': 'discovery' }, 'file')}
      ${btn('sec', 'Component inventory (.csv)', { 'data-action': 'download', 'data-arg': 'inventory' }, 'file')}
      ${manualOnly ? '' : `${title('Coverage')}${kv('Pages captured', String(d.pages.length))}${kv('Not captured', d.skipped?.length ? `${d.skipped.length}${open ? ` · ${open} to decide` : ''}` : 'None')}${kv('Accessibility issues', d.a11y ? String(d.a11y.reduce((t, f) => t + f.count, 0)) : 'Not checked')}`}
      ${m.optional.length ? `${title('Existing assets')}${m.optional.map((o) => `<span class="faint">${esc(o.name)}</span>`).join('')}` : ''}
      <div class="grow"></div><div class="btns">${btn('pri', 'Consolidate', { 'data-route': 'consolidate', disabled: !locked }, 'arrow-right')}</div>`;
  if (tab === 'gaps') return { main: `${banner}${tabs}${gapsView(p, d, robots)}`, panel };
  if (tab === 'a11y') return { main: `${banner}${tabs}${a11yView(d)}`, panel };
  return {
    main: `${banner}${tabs}
    ${captureReviewCard(p, ui)}
    <div class="g4">${manualOnly ? `${stat('Screenshots', String(ms.uploads.length))}${stat('Library presets', String(ms.presets.length))}` : `${stat('Pages', String(d.pages.length))}${stat('Component variants', String(d.variants.length))}`}${stat('Colors', String(d.colors.length))}${stat('Type sizes', String(d.sizes.length))}</div>
    ${manualOnly ? '' : `<div class="g2"><div class="card" style="display:grid;gap:8px">${title('Sites')}${d.sites.map((s) => kv(`${siteLabel(s.url)} · ${brandName(m, s.brand)}`, s.type === 'email' ? n(s.pages, 'template') : n(s.pages, 'page'))).join('')}</div>
      <div class="card" style="display:grid;gap:8px">${title('Page inventory')}${byType.map(({ t, k }) => kv(t.label, String(k))).join('')}</div></div>`}
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Components found')}</div><div class="scroll"><table><thead><tr><th>Element</th><th>Layer</th><th>Variants</th><th>Pages</th><th>Fills seen</th></tr></thead><tbody>${kinds.map(kindRow).join('')}</tbody></table></div></div>
    <div class="g2"><div class="card" style="display:grid;gap:10px">${title(`Colors · ${d.colors.length}`)}<div style="display:flex;flex-wrap:wrap;gap:6px">${d.colors.slice(0, 32).map((c) => `<span title="${esc(c.hex)} · ${c.pages} pages">${swatch(c.hex, 26)}</span>`).join('')}</div></div>
      <div class="card" style="display:grid;gap:8px">${title(`Fonts · ${d.fonts.length}`)}${d.fonts.map((f) => kv(f.family, n(f.pages, 'page'))).join('')}<span class="faint">${d.sizes.length} sizes · ${d.spacing.length} spacing values · ${n(d.grids.length, 'grid')}</span></div></div>
    ${thumbs.length ? `<div class="card" style="display:grid;gap:10px">${title('Pages')}<div class="g4">${thumbs.map((x) => `<figure style="margin:0;display:grid;gap:4px"><img class="thumb" src="${esc(x.thumb)}" alt=""><figcaption class="faint" style="font-size:12px">${esc(shortPath(x.url))}</figcaption></figure>`).join('')}</div></div>` : ''}
    ${locked ? (hasManual(m) ? `<p class="faint" style="margin:0">Includes ${n(ms.uploads.length, 'uploaded screenshot')} and ${n(ms.presets.length, 'library preset')}.</p>` : '') : `<details class="card" style="display:grid;gap:12px" ${manualOnly ? 'open' : ''}><summary style="cursor:pointer;font-weight:600">Add screenshots or library presets <span class="faint" style="font-weight:400">· until the capture is approved</span></summary><div style="display:grid;gap:16px;margin-top:12px">${manualSources(m, { build: false })}</div></details>`}
    ${sampleNote(d)}`,
    panel,
  };
}

/** D4 · The pages the crawl tried and could not capture, why, the fix, and the team's decision on each. */
function gapsView(p: MP, d: Discovery, robots: number): string {
  const m = p.mvp;
  const all = d.skipped ?? [];
  if (!all.length) return `<div class="card" style="display:grid;gap:8px">${title('Every page was captured')}<p class="faint" style="margin:0">The crawl reached every page it tried.${d.source === 'capture' ? '' : ' Captures made before DS Studio recorded gaps don’t list them: capture again to check.'}</p></div>`;
  const open = openGaps(m, d).length;
  const row = (k: NonNullable<Discovery['skipped']>[number]) => {
    const meta = SKIP_META[k.reason];
    const dec = m.gapDecisions?.[k.url];
    const decide =
      k.reason === 'robots'
        ? '<span class="faint" style="font-size:12px">Client’s choice</span>'
        : dec
          ? `<span style="display:inline-flex;gap:6px;align-items:center">${badge(dec === 'out' ? 'neutral' : 'info', GAP_DECISION_LABEL[dec])}${btn('ghost', 'Undo', { 'data-action': 'gap-decide', 'data-arg': k.url, 'data-v': '', 'aria-label': `Undo the decision on ${k.url}` })}</span>`
          : `<span style="display:inline-flex;gap:4px;flex-wrap:wrap">${btn('sec', 'Known gap', { 'data-action': 'gap-decide', 'data-arg': k.url, 'data-v': 'gap' })}${btn('ghost', 'Out of scope', { 'data-action': 'gap-decide', 'data-arg': k.url, 'data-v': 'out' })}</span>`;
    return `<tr><td><b style="font-weight:500;word-break:break-all">${esc(hostOf(k.site))}${esc(pagePath(k.url))}</b>${k.detail ? `<br><span class="faint" style="font-size:12px">${esc(k.detail)}</span>` : ''}</td><td>${badge(meta.tone, meta.label)}${k.status ? ` <span class="faint" style="font-size:12px">${k.status}</span>` : ''}</td><td class="muted" style="font-size:13px;max-width:320px">${esc(meta.fix)}</td><td>${decide}</td></tr>`;
  };
  return `${open ? `<div class="note warn">${icon('alert', 16)}<span>${n(open, 'page')} couldn’t be captured. The report is built without them. Decide on each: a <b>known gap</b> is listed in the discovery report; <b>out of scope</b> means it doesn’t matter for the system.</span></div>` : `<div class="note info">${icon('check', 16)}<span>Every page that couldn’t be captured has a decision. They’re listed in the discovery report.</span></div>`}
    <div class="card pad0"><div class="hrow" style="padding:16px 18px 0">${title(`Pages we couldn’t capture · ${all.length}`)}${open > 1 ? btn('sec', `Mark all ${open} as known gaps`, { 'data-action': 'gap-accept-all' }) : ''}</div>
    <div class="scroll"><table><thead><tr><th>Page</th><th>Problem</th><th>Suggested fix</th><th>Decision</th></tr></thead><tbody>${all.map(row).join('')}</tbody></table></div></div>
    ${robots ? `<p class="faint" style="margin:0">${n(robots, 'page')} skipped because the site’s robots.txt asks crawlers not to visit them. That’s the client’s choice, so there’s nothing to decide.</p>` : ''}
    <p class="faint" style="margin:0">To capture a page after a fix, change its site’s scope at Intake in a new project, or add a screenshot of its components on the Report tab.</p>`;
}

/** D7 · Automated accessibility checks on today's sites, and the step of the new system that fixes each. */
function a11yView(d: Discovery): string {
  const f = d.a11y;
  if (!f) return `<div class="card" style="display:grid;gap:8px">${title('Not checked')}<p class="faint" style="margin:0">This capture was made before DS Studio checked accessibility. Capture again to see contrast, target size, text alternatives, small text and form labels on today’s sites.</p></div>`;
  if (!f.length) return `<div class="card" style="display:grid;gap:8px">${title('No issues found')}<p class="faint" style="margin:0">None of the automated checks failed on the ${n(d.pages.length, 'captured page')}. That doesn’t replace a manual audit.</p></div>`;
  const top = f.slice(0, 4);
  return `<p class="muted" style="margin:0">Automated checks on the ${n(d.pages.length, 'captured page')}. Not a full audit, but enough to steer the decisions ahead. Each issue is fixed once, in the new system, not page by page.</p>
    <div class="g4">${top.map((x) => `<div class="card stat"><span class="muted">${esc(A11Y_META[x.check].label)}</span><div class="${x.check === 'contrast' || x.check === 'label' ? 'bad' : ''}">${x.count}</div><span class="faint" style="font-size:12px">${n(x.pages, 'page')}</span></div>`).join('')}</div>
    <div class="card pad0"><div class="scroll"><table><thead><tr><th>Issue</th><th>WCAG</th><th>Where</th><th>Examples</th><th>Fixed in</th></tr></thead><tbody>${f
      .map(
        (x) =>
          `<tr><td><b style="font-weight:500">${esc(A11Y_META[x.check].label)}</b></td><td class="num">${esc(A11Y_META[x.check].wcag)}</td><td>${x.check === 'lang' ? n(x.pages, 'page') : `${n(x.count, 'element')} · ${n(x.pages, 'page')}`}<br><span class="faint" style="font-size:12px">${esc(x.sites.map(siteLabel).join(', '))}</span></td><td class="faint" style="font-size:12px;max-width:300px">${x.examples.map(esc).join('<br>') || '—'}</td><td><button type="button" class="chip" data-route="${esc(A11Y_META[x.check].route)}">${esc(A11Y_META[x.check].into)}</button></td></tr>`,
      )
      .join('')}</tbody></table></div></div>
    <p class="faint" style="margin:0">Contrast is measured only where text sits on a solid colour; text over images is left for the manual audit.</p>`;
}

/** D2 · One site's crawl scope, in a drawer so the site list stays in view. */
export function scopeDrawer(p: MP, ui: MvpUI): string {
  const s = p.mvp.sites[ui.scopeSite ?? -1];
  if (!s) return '';
  const sc = s.scope;
  const dr = ui.scopeDraft;
  const all = dr ? dr.all : !!sc?.all;
  const field = (id: NonNullable<MvpUI['scopeDraft']>['bad'], label: string, value: string, hint: string, type = 'text', extra = '') =>
    `<label class="fld" style="display:grid;gap:4px"><span style="font-size:13px;font-weight:500">${esc(label)}</span><input type="${type}" id="${id}" value="${esc(value)}"${extra ? ` ${extra}` : ''} aria-describedby="${id}-hint${dr?.bad === id ? ' scope-error' : ''}"${dr?.bad === id ? ' aria-invalid="true"' : ''}><span id="${id}-hint" class="faint" style="font-size:12px">${esc(hint)}</span></label>`;
  return `<div class="scrim" data-action="scope-close"></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="scope-title" style="display:grid;gap:16px;align-content:start">
    <div class="hrow"><div><h2 class="t" id="scope-title">Crawl scope · ${esc(hostOf(s.url))}</h2><span class="faint">${esc(SITE_TYPES.find((t) => t.id === s.type)?.label ?? s.type)} · ${esc(brandName(p.mvp, s.brand))}</span></div>${btn('ghost', 'Close', { 'data-action': 'scope-close' }, 'x')}</div>
    <p class="faint" style="margin:0">${sc ? 'This site has its own scope.' : 'This site uses the project’s crawl settings. Change anything here to give it its own.'}</p>
    ${field('scope-include', 'Include paths', dr ? dr.include : (sc?.include ?? []).join(', '), 'Only pages under these paths. Empty means the whole site. Like /products/*')}
    ${field('scope-exclude', 'Exclude paths', dr ? dr.exclude : (sc?.exclude ?? []).join(', '), 'Never these pages. Like /careers/*, /press/*')}
    <label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="scope-all" ${all ? 'checked' : ''} style="margin-top:3px"><span style="display:grid;gap:2px"><span style="font-size:13px">Crawl every page</span><span class="faint" style="font-size:12px">Reads the site’s sitemap and follows every link, up to ${SCOPE_MAX} pages. Takes much longer.</span></span></label>
    ${field('scope-max', 'Page limit', dr ? dr.max : String(sc?.max ?? (all ? SCOPE_MAX : 40)), `1 to ${SCOPE_MAX}. Pages kept for this site.`, 'number', `min="1" max="${SCOPE_MAX}" inputmode="numeric"`)}
    ${ui.scopeError ? `<div class="note bad" role="alert" id="scope-error">${icon('alert', 16)}<span>${esc(ui.scopeError)}</span></div>` : ''}
    <div class="btns">${btn('pri', 'Save scope', { 'data-action': 'scope-save' }, 'check')}${sc ? btn('ghost', 'Use project settings', { 'data-action': 'scope-reset' }) : ''}${btn('ghost', 'Cancel', { 'data-action': 'scope-close' })}</div>
  </aside>`;
}

const attrsOfVariant = (v: Variant) => [v.fill && `fill ${v.fill}`, v.border && `border ${v.border}`, v.radius !== undefined && `radius ${v.radius}`, v.size && `${v.size}px`].filter(Boolean).join(' · ') || 'default styles';
/** Pick the variants that are a different component, and name it. The group must keep at least one. */
function splitEditor(g: { id: string; name: string; variants: Variant[] }): string {
  const opt = (v: Variant) => `<label style="display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" name="cr-split-v" value="${esc(v.id)}">${v.shots?.default ? `<img class="mini" src="${esc(v.shots.default)}" alt="">` : ''}<span><code>${esc(v.id)}</code> <span class="faint">${esc(attrsOfVariant(v))} · ${n(v.pages, 'page')}${v.name ? ` · “${esc(v.name)}”` : ''}</span></span></label>`;
  return `<tr><td colspan="7" style="background:var(--subtle)"><div style="display:grid;gap:10px;padding:4px 0">
    <b style="font-weight:500">Split ${esc(g.name)}</b><span class="faint" style="font-size:13px">Tick the variants that are a different component. They become a group of their own; ${esc(g.name)} keeps the rest. Both need deciding again.</span>
    <div style="max-height:320px;overflow:auto;padding-right:8px">${g.variants.map(opt).join('')}</div>
    <div class="addrow"><input type="text" id="cr-split-name" placeholder="Name of the new component, like Icon button" aria-label="Name of the new component">${btn('pri', 'Split off', { 'data-action': 'cr-split', 'data-arg': g.id })}${btn('ghost', 'Cancel', { 'data-action': 'cr-split-cancel' })}</div></div></td></tr>`;
}
const CONF_BADGE = { high: badge('ok', 'High'), medium: badge('warn', 'Medium'), low: badge('bad', 'Low') };
/** The design team's capture review: confirm, rename, merge (at Consolidate), exclude, or add what the app missed. */
export function captureReviewCard(p: MP, ui?: Pick<MvpUI, 'splitting'>): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const gs = groupsOf(m, d);
  const cr = m.captureReview;
  if (captureLocked(m)) {
    const rs = Object.values(cr?.groups ?? {});
    const at = cr?.lockedAt ? cr.lockedAt.slice(0, 10) : '';
    return `<div class="note ok">${icon('lock', 16)}<span>${cr?.lockedAt ? `Capture approved on ${esc(at)} by ${esc(cr.lockedBy ?? '')}` : 'Capture approved before the review step existed'}: ${n(rs.filter((r) => r.state === 'confirmed').length, 'group')} confirmed${rs.some((r) => r.name) ? `, ${rs.filter((r) => r.name).length} renamed` : ''}${cr?.splits?.length ? `, ${cr.splits.length} split off` : ''}${rs.some((r) => r.state === 'excluded') ? `, ${rs.filter((r) => r.state === 'excluded').length} excluded` : ''}${cr?.added.length ? `, ${n(cr.added.length, 'component')} added` : ''}. Locked: later changes to the live sites don’t alter it.</span></div>`;
  }
  const clear = unreviewed(m, d).filter((g) => confidence(g) === 'high' && !SAFETY_KINDS.includes(g.kind)).length;
  const row = (g: (typeof gs)[number]) => {
    const r = cr?.groups[g.id];
    const safety = SAFETY_KINDS.includes(g.kind);
    const state = r ? (r.state === 'excluded' ? badge('neutral', 'Excluded') : badge('ok', 'Confirmed')) : '';
    const open = !r && ui?.splitting === g.id;
    const acts = r
      ? btn('ghost', 'Undo', { 'data-action': 'cr-undo', 'data-arg': g.id })
      : `${btn('sec', 'Confirm', { 'data-action': 'cr-confirm', 'data-arg': g.id })}${btn('ghost', 'Exclude', { 'data-action': 'cr-exclude', 'data-arg': g.id })}`;
    const link = 'padding:0;height:auto;min-height:0;font-size:12px;font-weight:500';
    const splitLinks = r ? '' : `${g.variants.length > 1 && !open ? btn('ghost', `Split…`, { 'data-action': 'cr-split-open', 'data-arg': g.id, title: 'Some of these variants are a different component', style: link }) : ''}${g.split ? btn('ghost', 'Undo split', { 'data-action': 'cr-unsplit', 'data-arg': g.id, style: link }) : ''}`;
    const from = `${g.split ? `<br><span class="faint" style="font-size:12px">Split from ${esc(cr?.groups[g.split.from]?.name ?? g.split.fromName)}</span>` : ''}${splitLinks ? `<div class="btns" style="gap:12px;margin-top:4px">${splitLinks}</div>` : ''}`;
    const nameCell = r ? `<b style="font-weight:500">${esc(r.name ?? g.name)}</b>${r.name ? `<br><span class="faint" style="font-size:12px">Found as ${esc(g.name)}</span>` : ''}${from}` : `<input type="text" id="cr-name-${esc(g.id)}" value="${esc(g.name)}" aria-label="Name for ${esc(g.name)}" style="height:30px;width:100%;min-width:140px;border:1px solid var(--line2);border-radius:6px;padding:0 8px;background:var(--surface)">${from}`;
    const pic = g.variants.find((v) => v.shots?.default)?.shots?.default;
    return `<tr><td>${pic ? `<img class="mini" src="${esc(pic)}" alt="" style="margin-bottom:6px">` : ''}${nameCell}</td><td>${g.layer === 'pharma' ? badge('info', 'Pharma') : badge('neutral', 'Core')}</td><td>${g.variants.length}</td><td>${g.pages}</td><td>${CONF_BADGE[confidence(g)]}${safety ? `<br><span class="faint" style="font-size:11px">Safety: check alone</span>` : ''}</td><td>${state}</td><td><span class="btns" style="justify-content:flex-end;flex-wrap:nowrap">${acts}</span></td></tr>${open ? splitEditor(g) : ''}`;
  };
  const added = (cr?.added ?? []).map((a) => `<div class="hrow"><span><b style="font-weight:500">${esc(a.name)}</b> <span class="faint">${esc(KIND_META[a.kind].label)} · ${esc(shortPath(a.page))}</span></span>${btn('ghost', 'Remove', { 'data-action': 'cr-remove-added', 'data-arg': a.id })}</div>`).join('');
  return `<div class="card pad0"><div style="padding:16px 18px 0;display:grid;gap:6px"><div class="hrow">${title('Capture review')}<span class="faint">${gs.length - unreviewed(m, d).length} of ${gs.length} decided</span></div>
      <p class="faint" style="margin:0">Each row is a group of look-alikes. Confirm clear groups together; check doubtful ones one at a time. Split a group whose variants are really two components. Safety components are always checked alone. Merge rarely used groups at Consolidate.</p>
      <div class="btns">${btn('sec', `Confirm all clear matches (${clear})`, { 'data-action': 'cr-confirm-clear', disabled: !clear })}</div></div>
    <div class="scroll"><table><thead><tr><th>Name</th><th>Layer</th><th>Variants</th><th>Pages</th><th>Confidence</th><th>Decision</th><th></th></tr></thead><tbody>${gs.map(row).join('')}</tbody></table></div>
    <div style="padding:0 18px 16px;display:grid;gap:10px">${title('Missed by the capture')}${added || '<span class="faint">Nothing added.</span>'}
      <div class="addrow"><select id="cr-kind" aria-label="Kind">${KINDS.map((k) => `<option value="${k}">${esc(KIND_META[k].label)}</option>`).join('')}</select><input type="text" id="cr-add-name" placeholder="Name, like Patient story card" aria-label="Component name"><input type="url" id="cr-add-page" placeholder="Page it is on: https://…" aria-label="Page it is on" style="flex:2">${btn('sec', 'Add', { 'data-action': 'cr-add' }, 'plus')}</div>
      <div class="addrow" style="border-top:1px solid var(--line);padding-top:12px"><input type="text" id="cr-by" placeholder="Your name" aria-label="Approved by" style="max-width:220px">${btn('pri', 'Approve capture', { 'data-action': 'cr-lock', disabled: unreviewed(m, d).length > 0 })}<span class="faint" style="font-size:12px">Locks the capture with today’s date.</span></div></div></div>`;
}

// ---------------------------------------------------------------- consolidate (2.1)
export function consolidate(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const gs = groupsOf(m, d).filter((g) => !excluded(m, g.id)).map((g) => ({ ...g, name: m.captureReview?.groups[g.id]?.name ?? g.name }));
  const cs = components(m, d);
  const locked = m.consolidated && counts(m).total !== counts(m).draft;
  const open = undecided(m, d);
  const row = (g: (typeof gs)[number]) => {
    const fills = [...new Set(g.variants.map((v) => v.fill ?? v.border).filter(Boolean))].slice(0, 6) as string[];
    const dec = g.decide ? m.decisions[g.id] : undefined;
    return `<tr><td><b style="font-weight:500">${esc(g.name)}</b>${g.decide ? `<br><span class="faint">${dec === 'merge' ? `Merged into ${esc(g.decide.intoName)}` : dec === 'keep' ? 'Kept as its own component' : `Only on ${n(g.pages, 'page')}`}</span>` : ''}</td><td>${g.layer === 'pharma' ? badge('info', 'Pharma') : badge('neutral', 'Core')}</td><td>${g.variants.length}</td><td>${g.pages}</td><td><span class="sws">${fills.map((h) => `<i style="background:${esc(h)}"></i>`).join('')}</span></td><td>${g.decide && !dec ? badge('warn', 'Decide') : icon('arrow-right', 14)} </td></tr>`;
  };
  const decisions = gs.filter((g) => g.decide).map((g) => {
    const dec = m.decisions[g.id];
    return `<div class="card" style="display:grid;gap:10px;${dec ? '' : 'border-color:var(--warn)'}"><span class="hrow"><b>${esc(g.name)}</b>${dec ? badge('ok', dec === 'merge' ? 'Merge' : 'Keep') : badge('warn', 'Needs a decision')}</span>
      <span class="muted">${n(g.variants.length, 'variant')} on ${n(g.pages, 'page')}. Keep it as its own component, or fold it into ${esc(g.decide?.intoName ?? '')} (${n(gs.find((x) => x.id === g.decide?.into)?.pages ?? 0, 'page')})?</span>
      <div class="btns">${btn(dec === 'keep' ? 'pri' : 'sec', 'Keep separate', { 'data-action': 'decide-group', 'data-arg': `${g.id}|keep`, disabled: locked })}${btn(dec === 'merge' ? 'pri' : 'sec', `Merge into ${g.decide?.intoName ?? ''}`, { 'data-action': 'decide-group', 'data-arg': `${g.id}|merge`, disabled: locked })}</div></div>`;
  }).join('');
  return {
    main: `${m.consolidated ? stageBanner('approved', 'Consolidation confirmed', `${d.variants.length} variants → ${cs.length} components. ${locked ? 'Locked: items are in review.' : 'You can still change decisions until you send items for review.'}`) : open.length ? stageBanner('blocked', `${n(open.length, 'decision')} before the system can be proposed`, 'Rarely used variants: keep them or merge them into the main component.') : stageBanner('ready', 'Ready to confirm', `${d.variants.length} variants → ${cs.length} components.`, btn('pri', 'Confirm consolidation', { 'data-action': 'confirm-consolidation' }))}
    ${decisions ? `<div class="g2">${decisions}</div>` : ''}
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Duplicate map')}<p class="faint" style="margin:4px 0 0">Variants grouped by what they do. Each group becomes one component with options.</p></div><div class="scroll"><table><thead><tr><th>Proposed component</th><th>Layer</th><th>Variants</th><th>Pages</th><th>Styles seen</th><th></th></tr></thead><tbody>${gs.map(row).join('')}</tbody></table></div></div>
    ${sampleNote(d)}`,
    panel: `${title('Rationalization')}
      ${kv('Variants found', String(d.variants.length))}${kv('Proposed components', String(cs.length))}${kv('Core', String(cs.filter((c) => c.layer === 'core').length))}${kv('Pharma', String(cs.filter((c) => c.layer === 'pharma').length))}${kv('Reduction', `${Math.round((1 - cs.length / Math.max(1, d.variants.length)) * 100)}%`)}
      ${btn('sec', 'Rationalization report (.md)', { 'data-action': 'download', 'data-arg': 'rationalization' }, 'file')}
      <div class="grow"></div>
      <div class="btns">${m.consolidated ? btn('pri', 'See the proposed system', { 'data-route': 'system' }, 'arrow-right') : btn('pri', 'Confirm consolidation', { 'data-action': 'confirm-consolidation', disabled: open.length > 0 })}</div>`,
  };
}

// ---------------------------------------------------------------- define: shared
export function foundationsNav(route: MvpRoute, p: MP): string {
  const m = p.mvp;
  const link = (r: MvpRoute, label: string, ic: string, item?: string) => `<button type="button" class="nav ${route === r ? 'on' : ''}" data-route="${r}" style="align-items:flex-start">${icon(ic, 16)}<span style="display:grid;gap:4px;justify-items:start;min-width:0">${esc(label)}${item ? statusBadge(statusOf(m, item)) : ''}</span></button>`;
  return `<span class="ov">FOUNDATIONS</span>${link('system', 'Overview', 'layers')}${FOUNDATIONS.map((f) => link(f.route, f.name, FOUNDATION_ICON[f.id], f.item)).join('')}`;
}
const FOUNDATION_ICON: Record<FoundationId, string> = { color: 'droplet', type: 'type', space: 'grid', layout: 'monitor', shape: 'frame', elevation: 'layers', motion: 'play', icons: 'image' };
const CHECK_BADGE: Record<FoundationCheck['state'], string> = { pass: badge('ok', 'Passes'), fail: badge('bad', 'Fails'), 'not-run': badge('neutral', 'Not run') };
/** The foundation's must-pass rule, the result of really checking it, and its usage rules. */
function mustPassCard(p: MP, id: FoundationId): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const f = foundationOf(id);
  const c = foundationCheck(m, d, id, tokens(m, d));
  const mark = (ok: boolean | null) => (ok === true ? `<span class="ok">${icon('check', 14)}</span>` : ok === false ? `<span class="bad">${icon('x', 14)}</span>` : `<span class="faint">–</span>`);
  const rows = [...c.rows].sort((a, b) => Number(a.ok !== false) - Number(b.ok !== false));
  const shown = c.state === 'fail' ? rows.filter((r) => r.ok === false) : rows;
  return `<div class="card" style="display:grid;gap:10px;${c.state === 'fail' ? 'border-color:var(--bad)' : ''}"><div class="hrow">${title('Must pass')}${CHECK_BADGE[c.state]}</div>
    <p style="margin:0">${esc(f.mustPass)}</p>
    <div style="display:grid;gap:6px">${shown.slice(0, 12).map((r, i) => `<div style="display:flex;gap:8px;align-items:flex-start">${mark(r.ok)}<span style="font-size:13px;display:grid;gap:6px;flex:1"><span><span>${esc(r.label)}</span> <span class="faint">${esc(r.detail)}</span></span>${r.fix ? fixRow(f.item, r.fix, `fx-${id}-${i}`) : ''}</span></div>`).join('')}${shown.length > 12 ? `<span class="faint" style="font-size:12px">and ${shown.length - 12} more</span>` : ''}</div>
    ${c.state === 'fail' && rows.length > shown.length ? `<span class="faint" style="font-size:12px">${rows.length - shown.length} other checks pass.</span>` : ''}${c.state === 'not-run' ? `<span class="faint" style="font-size:12px">${esc(c.summary)}.</span>` : ''}
    <div style="border-top:1px solid var(--line);padding-top:10px;display:grid;gap:6px">${title('Usage rules')}${f.rules.map((r) => `<div style="display:flex;gap:8px;align-items:flex-start"><span class="faint" style="flex:none">•</span><span class="muted" style="font-size:13px">${esc(r)}</span></div>`).join('')}</div></div>`;
}
/** Change the value that makes a row fail: take the suggestion, or type another. It becomes an accepted edit. */
function fixRow(item: string, f: NonNullable<FoundationCheck['rows'][number]['fix']>, inputId: string): string {
  return `<span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-radius:8px;background:var(--subtle)">
    <span class="faint" style="font-size:12px">${esc(f.what)}</span>${swatch(f.current, 14, 3)}<code>${esc(f.current)}</code>
    ${f.suggest ? `${btn('sec', `Use ${f.suggest}`, { 'data-action': 'f-fix', 'data-arg': `${item}|${f.key}|${f.suggest}`, title: f.suggestNote ?? '' })}<span class="faint" style="font-size:12px">${esc(f.suggestNote ?? '')}</span>` : ''}
    <span style="display:inline-flex;gap:6px;align-items:center"><input type="text" id="${esc(inputId)}" value="${esc(f.suggest ?? f.current)}" aria-label="New value for ${esc(f.what)}" style="height:30px;width:96px;border:1px solid var(--line2);border-radius:6px;padding:0 8px;background:var(--surface);font:13px/1 ui-monospace,monospace">${btn('ghost', 'Apply', { 'data-action': 'f-fix-input', 'data-arg': `${item}|${f.key}|${inputId}` })}</span></span>`;
}
/** A token value as a person reads it. */
function tokenValue(v: unknown): string {
  if (typeof v === 'string') return v.startsWith('{') ? `<code class="faint">${esc(v.slice(1, -1))}</code>` : esc(v);
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return `<code>${esc(v.join(', '))}</code>`;
  const o = v as Record<string, unknown>;
  if (o && typeof o.hex === 'string') return `<span style="display:inline-flex;gap:6px;align-items:center">${swatch(o.hex, 14, 3)}<code>${esc(o.hex)}</code></span>`;
  if (o && 'value' in o && 'unit' in o) return `<code>${esc(`${o.value}${o.unit}`)}</code>`;
  if (o && 'duration' in o) return `<code>${esc([o.duration, o.timingFunction].map((x) => String(x).replace(/[{}]/g, '')).join(' · '))}</code>`;
  if (Array.isArray(o)) return `${o.length} layers`;
  return '<span class="faint">shadow</span>';
}
/** The foundation's tokens, with their value in the first two brands where a brand changes them. */
function tokensCard(p: MP, id: FoundationId): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const f = foundationOf(id);
  const all = walk(tokens(m, d)).filter((x) => f.tokens.some((pre) => x.path.join('/').startsWith(pre)));
  if (!all.length) return '';
  const two = m.brands.slice(0, 2);
  const byBrand = (tk: Token) => (tk.$extensions['com.ds-studio'].modes?.brand ?? null) as Record<string, unknown> | null;
  const branded = all.some((x) => byBrand(x.token));
  const edited = acceptance(m, d).paths;
  // Edited values first: they are what the designer changed.
  const shown = [...all].sort((a, b) => Number(edited.has(b.path.join('.'))) - Number(edited.has(a.path.join('.')))).slice(0, 40);
  const nEdited = all.filter((x) => edited.has(x.path.join('.'))).length;
  const row = (x: (typeof all)[number]) => {
    const bb = byBrand(x.token);
    const cells = branded ? two.map((b) => `<td>${tokenValue(bb ? bb[b.id] : x.token.$value)}</td>`).join('') : `<td>${tokenValue(x.token.$value)}</td>`;
    return `<tr><td><code>${esc(x.path.join('.'))}</code>${edited.has(x.path.join('.')) ? ` ${badge('warn', 'Edited')}` : ''}</td>${cells}<td>${originBadge(x.token.$extensions['com.ds-studio'].origin)}</td><td class="faint" style="font-size:12px;max-width:320px">${esc(x.token.$description)}</td></tr>`;
  };
  return `<div class="card pad0"><div style="padding:16px 18px 0"><div class="hrow">${title('Tokens')}<span class="faint">${n(all.length, 'token')}${nEdited ? ` · ${nEdited} edited` : ' · none edited'}</span></div><p class="faint" style="margin:4px 0 0">${branded ? `Values in ${esc(two.map((b) => b.name).join(' and '))}; a brand changes only the tokens shown with two values.` : 'The same in every brand.'}</p></div>
    <div class="scroll"><table><thead><tr><th>Token</th>${branded ? two.map((b) => `<th>${esc(b.name)}</th>`).join('') : '<th>Value</th>'}<th>Origin</th><th>Purpose</th></tr></thead><tbody>${shown.map(row).join('')}</tbody></table></div>${all.length > shown.length ? `<div class="faint" style="padding:0 18px 14px">and ${all.length - shown.length} more in tokens.json</div>` : '<div style="height:8px"></div>'}</div>`;
}
/** What changes between the HCP and patient audiences in this foundation: the same token names, a value for each. */
function audienceCard(p: MP, id: 'type' | 'space'): string {
  const m = p.mvp;
  const ls = layoutsOf(m).filter((l) => l.id === 'desktop' || l.id === 'mobile');
  const head = `<tr><th>Token</th>${AUDIENCES.map((a) => ls.map((l) => `<th>${esc(a.label)} · ${esc(l.label)}</th>`).join('')).join('')}</tr>`;
  let rows = '';
  if (id === 'type') {
    const scale = typeSteps(m.edits);
    rows = Object.keys(PATIENT_TYPE).map((tk) => {
      const t = scale.find((x) => x.token === tk);
      const up = scale.find((x) => x.token === PATIENT_TYPE[tk]);
      if (!t || !up) return '';
      return `<tr><td><code>${esc(tk)}</code></td>${AUDIENCES.map((a) => ls.map((l) => { const v = (a.id === 'patient' ? up : t).by[l.id]; return `<td>${v[0]}/${v[1]}${a.id === 'patient' ? ` <span class="faint" style="font-size:12px">(${esc(up.token)})</span>` : ''}</td>`; }).join('')).join('')}</tr>`;
    }).join('');
  } else {
    const steps = spacePlan(m.discovery as Discovery, m.edits).steps;
    rows = SPACE_ROLES.filter((r) => r.group === 'stack' && PATIENT_STACK.includes(r.size)).map((r) => `<tr><td><code>stack.${esc(r.size)}</code></td>${AUDIENCES.map((a) => ls.map((l) => `<td>${steps[audienceStep(a.id, r.group, r.size, spaceStepFor(l.id, r.steps)) - 1]?.px ?? '–'}px</td>`).join('')).join('')}</tr>`).join('');
  }
  return `<div class="card pad0"><div style="padding:16px 18px 0">${title('Audience: HCP and patient')}<p class="faint" style="margin:4px 0 0">A mode, like brand and layout: the same token names, a value for each reader. ${esc(AUDIENCES.find((a) => a.id === 'patient')?.note ?? '')}</p></div>
    <div class="scroll"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div><div style="height:8px"></div></div>`;
}
/** Phase 2's gate, measured: what has to be true before the foundations are done. */
function gateCard(p: MP): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const rows = phase2Gate(m, d);
  const a = acceptance(m, d);
  const ok = rows.every((r) => r.ok);
  return `<div class="card" style="display:grid;gap:10px"><div class="hrow">${title('Foundations gate')}${ok ? badge('ok', 'Passed') : badge('warn', `${rows.filter((r) => !r.ok).length} to go`)}</div>
    ${rows.map((r) => `<div style="display:flex;gap:8px;align-items:flex-start">${r.ok ? `<span class="ok">${icon('check', 14)}</span>` : `<span class="faint">${icon('alert', 14)}</span>`}<span style="font-size:13px">${esc(r.label)} <span class="faint">${esc(r.detail)}</span></span></div>`).join('')}
    <div style="display:grid;gap:4px"><span style="height:8px;border-radius:4px;background:var(--subtle);position:relative;overflow:hidden"><span style="position:absolute;inset:0 auto 0 0;width:${Math.floor(a.rate * 100)}%;background:${a.rate >= ACCEPT_TARGET ? 'var(--ok)' : 'var(--warn)'}"></span><span style="position:absolute;top:0;bottom:0;left:${ACCEPT_TARGET * 100}%;width:2px;background:var(--ink)"></span></span><span class="faint" style="font-size:12px">Values accepted without edits, by foundation: ${FOUNDATIONS.map((f) => `${f.name} ${a.by[f.id].total - a.by[f.id].edited}/${a.by[f.id].total}`).join(' · ')}</span></div></div>`;
}
const nextFoundation = (id: FoundationId): { route: MvpRoute; label: string } => {
  const i = FOUNDATIONS.findIndex((f) => f.id === id);
  const nx = FOUNDATIONS[i + 1];
  return nx ? { route: nx.route, label: nx.name } : { route: 'components', label: 'Components' };
};
/** A foundation page: its specimen, the must-pass check, and its tokens. */
function foundationPage(p: MP, id: FoundationId, lead: string, body: string, panel = ''): View {
  const f = foundationOf(id);
  return {
    sub: foundationsNav(f.route, p),
    main: `${fItem(p, f.item)}${figmaEditsCard(p, (e) => e.item === f.item, f.item)}<div><h2 class="t">${esc(f.name)}</h2><p class="lead">${lead}</p><p class="faint" style="margin:4px 0 0">${esc(f.includes)}.</p></div>
    ${mustPassCard(p, id)}${body}${tokensCard(p, id)}`,
    panel: `${panel}${sendPanel(p, [f.item], 'Mark ready', nextFoundation(id))}`,
  };
}
function sendPanel(p: MP, ids: string[], label: string, next: { route: MvpRoute; label: string }): string {
  const m = p.mvp;
  const drafts = ids.filter((id) => statusOf(m, id) === 'draft');
  const st = (s: ItemStatus) => ids.filter((id) => statusOf(m, id) === s).length;
  return `${title('Review status')}${(['draft', 'review', 'approved', 'rejected'] as ItemStatus[]).map((s) => `<div class="hrow">${statusBadge(s)}<b style="font-weight:500">${st(s)}</b></div>`).join('')}
    <p class="faint" style="margin:0">Mark items ready here. Stakeholders approve everything together at step 7, Approve.</p>
    <div class="grow"></div>
    <div class="btns">${drafts.length ? btn('pri', `${label} (${drafts.length})`, { 'data-action': 'send', 'data-arg': drafts.join(',') }, 'arrow-right') : btn('pri', next.label, { 'data-route': next.route }, 'arrow-right')}</div>`;
}
// ---------------------------------------------------------------- edits made in Figma
const editValue = (v: string) =>
  v.startsWith('→') ? `<code>${esc(v.slice(1).split('/').slice(1).join('/'))}</code>` : /^#[0-9A-F]{6}$/i.test(v) ? `<span style="display:inline-flex;gap:4px;align-items:center">${swatch(v, 12, 3)}<code>${esc(v)}</code></span>` : `<code>${esc(v)}</code>`;
/** Edits made by hand in Figma for the items `which` selects: accept them into the system, or revert them. */
export function figmaEditsCard(p: MP, which: (e: FigmaEdit) => boolean, scope = ''): string {
  const m = p.mvp;
  const open = openEdits(m).filter(which);
  const reverts = pendingReverts(m).filter(which);
  if (!open.length && !reverts.length) return '';
  const itemName = (id: string) => items(m).find((i) => i.id === id)?.name ?? id;
  const row = (e: FigmaEdit) => {
    const actions = e.locked
      ? `${badge('bad', 'Locked')} ${btn('sec', 'Revert', { 'data-action': 'figma-reject', 'data-arg': e.id })}`
      : `${btn('pri', e.structure ? 'Keep Figma’s version' : 'Accept', { 'data-action': 'figma-accept', 'data-arg': e.id })}${btn('sec', 'Revert', { 'data-action': 'figma-reject', 'data-arg': e.id })}`;
    const change = e.structure ? '<span class="faint">Layers added, removed or reordered</span>' : `${editValue(e.from)} <span class="faint">→</span> ${editValue(e.to)}`;
    return `<tr><td><b style="font-weight:500">${esc(e.label)}</b><br><span class="faint" style="font-size:12px">${esc(itemName(e.item))}${e.locked ? ' · locked by the pharma rules' : e.structure ? ' · DS Studio would stop redrawing this component' : ''}</span></td><td style="white-space:nowrap">${change}</td><td><span class="btns" style="justify-content:flex-end">${actions}</span></td></tr>`;
  };
  const bulk = open.filter((e) => !e.locked && !e.structure).length > 1 ? btn('sec', 'Accept all', { 'data-action': 'figma-accept-all', 'data-arg': scope }) : '';
  return `<div class="card pad0"><div style="padding:16px 18px 0"><div class="hrow"><span class="pcl">${iconBox('layers', 32)}<span><b>Edits from Figma</b> ${open.length ? badge('warn', `${open.length} to review`) : ''}<br><span class="faint">Made by hand in ${esc(m.figma?.file ?? 'the paired Figma file')}. Accepting puts the value into the system and sends the item back for approval; reverting restores the system value on the next send. Until you decide, updates to Figma leave these alone.</span></span></span>${bulk}</div></div>
    ${open.length ? `<div class="scroll"><table><tbody>${open.map(row).join('')}</tbody></table></div>` : ''}
    ${reverts.length ? `<div class="note info" style="margin:0 18px 16px">${icon('refresh', 16)}<span>${n(reverts.length, 'reverted edit')} will go back to the system value on the next send.</span>${served() ? btn('sec', 'Send to Figma', { 'data-action': 'figma-send' }, 'share') : ''}</div>` : '<div style="height:8px"></div>'}</div>`;
}

export const fItem = (p: MP, id: string) => {
  const s = statusOf(p.mvp, id);
  return s === 'draft' ? stageBanner('ready', 'Drafted from the discovery', 'Check it, then mark it ready. Stakeholders approve it at step 7, Approve.', btn('pri', 'Mark ready for approval', { 'data-action': 'send', 'data-arg': id })) : s === 'review' ? stageBanner('working', 'Waiting for approval', 'Stakeholders approve or request changes at step 7, Approve.', btn('sec', 'Go to Approve', { 'data-route': 'approve' }, 'arrow-right')) : s === 'approved' ? stageBanner('approved', 'Approved', 'Part of the approved system.') : stageBanner('blocked', 'Changes requested', p.mvp.comments.filter((c) => c.item === id).map((c) => `${c.who}: ${c.text}`).join(' ') || 'See the comment at the Approve step.', btn('sec', 'Revise and resend', { 'data-action': 'revise', 'data-arg': id }));
};

// ---------------------------------------------------------------- system overview (3.1)
export function system(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const cs = components(m, d);
  const cp = colorPlan(d, m.brands[0]?.hex, m.edits);
  const tp = typePlan(d, m.edits);
  const sp = spacePlan(d, m.edits);
  const t = tokens(m, d);
  const checks = projectTokenChecks(m, d, t);
  const errs = tokenErrors(checks);
  const lvl = (k: string) => countTokens((t as Record<string, unknown>)[k]);
  const tile = (route: MvpRoute, item: string, ic: string, name: string, from: string, to: string) => `<button type="button" class="card opt" data-route="${route}" style="flex-direction:column;gap:8px"><span class="hrow" style="width:100%">${iconBox(ic, 32)}${statusBadge(statusOf(m, item))}</span><b>${esc(name)}</b><span class="muted">${esc(from)} → ${esc(to)}</span></button>`;
  return {
    sub: foundationsNav('system', p),
    main: `<div><h2 class="t">Proposed system</h2><p class="lead">One Enterprise Core with brand themes on top, built from what ${esc(p.client)} already uses.${m.inspiration.length ? ` Structure follows ${esc(m.inspiration.join(', '))}.` : ''}</p></div>
    <div class="g4">${FOUNDATIONS.map((f) => {
      const c = foundationCheck(m, d, f.id, t);
      const sub = f.id === 'color' ? `${cp.found} colors → ${cp.ramps.length} ramps` : f.id === 'type' ? `${tp.found} sizes → ${tp.steps.length}-step scale` : f.id === 'space' ? `${sp.found.length} spacings → ${sp.steps.length} steps` : f.includes;
      return `<button type="button" class="card opt" data-route="${f.route}" style="flex-direction:column;gap:8px;align-items:flex-start"><span class="hrow" style="width:100%">${iconBox(FOUNDATION_ICON[f.id], 32)}${statusBadge(statusOf(m, f.item))}</span><b>${esc(f.name)}</b><span class="muted" style="font-size:13px">${esc(sub)}</span><span>${CHECK_BADGE[c.state]}</span></button>`;
    }).join('')}</div>
    ${gateCard(p)}
    <div class="g2"><button type="button" class="card opt" data-route="components" style="flex-direction:column;gap:8px">${iconBox('box', 32)}<b>Components</b><span class="muted">${cs.filter((c) => c.layer === 'core').length} core · ${cs.filter((c) => c.layer === 'pharma').length} pharma</span></button>
      <button type="button" class="card opt" data-route="brands" style="flex-direction:column;gap:8px">${iconBox('layers', 32)}<b>Brand themes</b><span class="muted">${n(m.brands.length, 'brand')} on one core</span></button></div>
    <div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${iconBox('monitor', 40)}<span style="flex:1"><b>Channels</b><br><span class="faint">${esc(channelLine(m))} · ${layoutsOf(m).length} layouts, each a mode in Figma and a media query in code</span></span>${btn('sec', 'Grid and layouts', { 'data-route': 'layout' })}</div>
    <div class="card" style="display:grid;gap:8px"><div class="hrow">${title('Tokens')}${errs.length ? badge('bad', `${n(errs.length, 'error')}: build fails`) : badge('ok', `${checks.length} checks passed`)}</div><div class="g3">${stat('Base', String(lvl('base')))}${stat('Role', String(lvl('role')))}${stat('Component', String(lvl('component')))}</div>
      <p class="faint" style="margin:0">Design Tokens Community Group format 2025.10. Components point at role tokens, never base values; brand and layout are modes, never part of a name.</p>
      ${checks.map((c) => `<div class="hrow" style="justify-content:flex-start;gap:8px">${c.errors.length ? `<span class="bad">${icon('alert', 14)}</span>` : `<span class="ok">${icon('check', 14)}</span>`}<span class="muted" style="font-size:13px">${esc(c.label)}${c.errors.length ? `: ${esc(c.errors.slice(0, 3).join('; '))}${c.errors.length > 3 ? '…' : ''}` : ''}</span></div>`).join('')}</div>`,
    panel: sendPanel(p, FOUNDATION_ITEMS.map((f) => f.id), 'Mark foundations ready', { route: 'components', label: 'Components' }),
  };
}

// ---------------------------------------------------------------- color (3.2)
export function color(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const cp = colorPlan(d, m.brands[0]?.hex, m.edits);
  const ramp = (r: (typeof cp.ramps)[number]) => `<div class="card" style="display:grid;gap:10px"><span class="hrow"><span style="display:inline-flex;gap:8px;align-items:center"><b>${esc(r.name)}</b>${originBadge(r.origin)}</span><span class="faint">${r.found.length ? `replaces ${n(r.found.length, 'found color')} · ${esc(familyLabel(r.found))}` : r.origin === 'inferred' ? 'from the primary: no second brand color was found' : 'DS Studio’s standard color: none was found'}</span></span>
    <div style="display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px">${r.steps.map((h, i) => `<div style="display:grid;gap:4px"><span style="height:40px;border-radius:6px;background:${h};${h === r.base ? 'box-shadow:0 0 0 2px var(--ink)' : 'box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)'}"></span><code class="faint" style="font-size:10px">${RAMP_STEPS[i]}</code></div>`).join('')}</div>
    ${r.found.length ? `<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap"><span class="faint" style="font-size:12px">Found:</span>${r.found.slice(0, 14).map((h) => `<span title="${esc(h)}">${swatch(h, 16, 4)}</span>`).join('')}</div>` : ''}</div>`;
  return {
    sub: foundationsNav('color', p),
    main: `${fItem(p, 'f-color')}${figmaEditsCard(p, (e) => e.item === 'f-color', 'f-color')}<div><h2 class="t">Color</h2><p class="lead">${cp.found} colors found → ${cp.ramps.length} ramps. The base color of each ramp is kept exactly at step 600; the other steps are inferred from it.</p></div>
    ${mustPassCard(p, 'color')}
    ${cp.ramps.map(ramp).join('')}
    ${cp.brandOnly.length ? `<div class="note info">${icon('layers', 16)}<span>${cp.brandOnly.map((b) => esc(b.hex)).join(', ')} belong to product brands: they live in brand themes, not the core.</span></div>` : ''}
    ${cp.removed.length ? `<div class="card" style="display:grid;gap:8px">${title(`Retired · ${cp.removed.length}`)}<p class="faint" style="margin:0">One-off colors used on two pages or fewer. Those pages move to the nearest ramp step.</p><div style="display:flex;gap:6px;flex-wrap:wrap">${cp.removed.map((c) => `<span title="${esc(c.hex)} · ${c.pages} pages" style="display:inline-flex;gap:4px;align-items:center">${swatch(c.hex, 18, 4)}<code class="faint">${esc(c.hex)}</code></span>`).join('')}</div></div>` : ''}`,
    panel: sendPanel(p, ['f-color'], 'Mark ready', { route: 'type', label: 'Typography' }),
  };
}

// ---------------------------------------------------------------- typography (3.3)
export function typography(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const tp = typePlan(d, m.edits);
  const fam = `'${tp.heading.replace(/'/g, '')}', Inter, system-ui, sans-serif`;
  const ls = layoutsOf(m);
  return {
    sub: foundationsNav('type', p),
    main: `${fItem(p, 'f-type')}${figmaEditsCard(p, (e) => e.item === 'f-type', 'f-type')}<div><h2 class="t">Typography</h2><p class="lead">${tp.found} sizes found → a ${tp.steps.length}-step scale that steps down on smaller screens${hasEmail(m) ? ' and has its own email sizes' : ''}. Brand themes can change the heading font, never the scale.</p><p class="faint" style="margin:4px 0 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap">Scale ${originBadge(tp.scaleOrigin)} Heading font ${esc(tp.heading)} ${originBadge(tp.headingOrigin)}</p></div>
    ${mustPassCard(p, 'type')}
    ${audienceCard(p, 'type')}
    <div class="card pad0"><div class="scroll"><table><thead><tr><th>Token</th>${ls.map((l) => `<th title="${esc(l.note)}">${esc(l.label)}</th>`).join('')}<th>Sample (desktop)</th><th>Replaces</th></tr></thead><tbody>${tp.steps.map((s) => `<tr><td><code>${esc(s.token)}</code>${s.token === 'legal' ? `<br>${badge('info', 'Locked for ISI')}` : ''}</td>${ls.map((l) => `<td style="white-space:nowrap">${s.by[l.id][0]}/${s.by[l.id][1]}</td>`).join('')}<td style="max-width:240px"><span style="display:block;overflow:hidden;text-overflow:ellipsis;font:${s.weight === 'Semi Bold' ? 600 : 400} ${s.px}px/${s.lh}px ${esc(fam)};white-space:nowrap">${s.token === 'legal' ? 'Important Safety Information' : s.px >= 26 ? 'Care, simplified' : 'Talk to your doctor about treatment'}</span></td><td class="faint">${n(s.replaces, 'size')}</td></tr>`).join('')}</tbody></table></div></div>
    ${tp.belowLegal.length ? `<div class="note warn">${icon('alert', 16)}<span>Text at ${tp.belowLegal.map((x) => `${x}px`).join(', ')} was found, smaller than the legal minimum. It moves up to legal 11/16 (12/16 on mobile).</span></div>` : ''}
    ${hasEmail(m) ? `<div class="card" style="display:grid;gap:8px">${title('Email')}<p class="faint" style="margin:0">Email text styles use Arial with the same steps.</p>${EMAIL_RULES.map((r) => `<div style="display:flex;gap:8px;align-items:flex-start"><span style="flex:none;margin-top:2px">${icon('mail', 14)}</span><span class="muted" style="font-size:13px">${esc(r)}</span></div>`).join('')}</div>` : ''}`,
    panel: `${title('Fonts found')}${tp.fonts.map((f) => kv(f.family, n(f.pages, 'page'))).join('')}${sendPanel(p, ['f-type'], 'Mark ready', { route: 'space', label: 'Spacing' })}`,
  };
}

// ---------------------------------------------------------------- spacing (3.4)
export function spacing(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const sp = spacePlan(d, m.edits);
  return foundationPage(p, 'space', `${sp.found.length} spacing values found → ${sp.steps.length} steps on a 4px base. ${originBadge('default')}`,
    `${audienceCard(p, 'space')}<div class="card" style="display:grid;gap:8px">${title('Scale')}${sp.steps.map((s) => `<div class="hrow" style="justify-content:flex-start;gap:12px"><code style="width:64px">${esc(s.token)}</code><span style="width:${s.px * 3}px;height:14px;border-radius:3px;background:var(--brand);flex:none"></span><span class="muted">${s.px}px</span><span class="faint" style="margin-left:auto">${n(s.replaces, 'value')}</span></div>`).join('')}</div>`);
}

// ---------------------------------------------------------------- layout
/** Every component preview in a 320px frame: main.ts measures which spill over and keeps the result. */
function narrowFrames(p: MP): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  // System components are drawn from their spec in mobile values; backlog components from their found look.
  const t = tokens(m, d);
  const sys = systemSpecs(m, d);
  const b0 = brandCtxs(m, d)[0]?.id ?? '';
  const at = { brand: b0, layout: 'mobile' as const, audience: 'hcp' as const };
  const btn = specById('button');
  const button = btn && sys.includes(btn) ? specValues(t, btn, at) : undefined;
  const drawn = [
    ...sys.map((s) => {
      const l = looksOf(s)[0];
      return { name: s.name, html: drawSpec(s, specValues(t, s, at), { width: 'mobile', ...(l?.choice ? { choice: l.choice } : {}), ...(l?.state ? { state: l.state } : {}), button }) };
    }),
    ...components(m, d).filter((c) => !c.addedOn && !specFor(c)).map((c) => ({ name: c.name, html: preview(c, looks(m, d, c)[0]!.look) })),
  ];
  return `<div class="card" style="display:grid;gap:10px"><div class="hrow">${title('At 320px')}<span class="faint">${n(drawn.length, 'component')}</span></div><p class="faint" style="margin:0">Each component drawn in a 320px frame, the narrowest phone. Any that spill over are flagged above.</p>
    <div style="display:flex;flex-wrap:wrap;gap:12px">${drawn.map((x) => `<figure style="margin:0;display:grid;gap:4px"><div data-w320="${esc(x.name)}" style="width:320px;overflow:hidden;border:1px dashed var(--line2);border-radius:6px;background:#fff">${x.html}</div><figcaption class="faint" style="font-size:12px">${esc(x.name)}</figcaption></figure>`).join('')}</div></div>`;
}
export function layoutPage(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const ls = layoutsOf(m);
  return foundationPage(p, 'layout', `${n(ls.length, 'layout')}, from 320px up. Each layout is a mode in Figma and a media query in code. ${originBadge('default')}`,
    `<div class="card" style="display:grid;gap:10px">${title('Grid')}<p class="faint" style="margin:0">Found on the sites: ${d.grids.map((g) => `${g.columns} columns (${n(g.pages, 'page')})`).join(', ') || 'no clear grid'}.</p>${layoutsOf(m).map((g) => `<div style="display:grid;gap:4px"><span class="hrow"><b style="font-weight:500">${esc(g.label)}</b><span class="faint">${esc(g.note)} · ${g.gutter} gutter · ${g.margin} margin</span></span><span style="display:grid;grid-template-columns:repeat(${g.columns},1fr);gap:${Math.round(g.gutter / 6)}px;padding:0 ${Math.round((g.margin / g.frame) * 100)}%;max-width:${g.id === 'desktop' ? 100 : g.id === 'tablet' ? 70 : g.id === 'email' ? 52 : 34}%">${Array.from({ length: g.columns }, () => '<i style="height:20px;border-radius:3px;background:var(--brandSoft)"></i>').join('')}</span></div>`).join('')}</div>
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Layout spacing')}<p class="faint" style="margin:4px 0 0">Responsive tokens: the same names, a different value per layout.</p></div><div class="scroll"><table><thead><tr><th>Token</th>${layoutsOf(m).map((l) => `<th>${esc(l.label)}</th>`).join('')}</tr></thead><tbody>${([['layout.section', 'section'], ['layout.margin', 'margin'], ['layout.gutter', 'gutter'], ['layout.max-width', 'maxWidth']] as const).map(([t, k]) => `<tr><td><code>${t}</code></td>${layoutsOf(m).map((l) => `<td>${l[k]}px</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Containers')}</div><div class="scroll"><table><thead><tr><th>Container</th>${ls.map((l) => `<th>${esc(l.label)}</th>`).join('')}<th>Use</th></tr></thead><tbody>${CONTAINERS.map((c) => `<tr><td><code>${esc(c.name)}</code></td>${ls.map((l) => `<td>${containerWidth(c, l)}px</td>`).join('')}<td class="faint" style="font-size:12px">${esc(c.use)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Recipes')}</div><div class="scroll"><table><thead><tr><th>Recipe</th><th>Desktop columns</th><th>Tablet</th><th>Mobile</th><th>Use</th></tr></thead><tbody>${LAYOUT_RECIPES.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.offset ? `${r.offset} + ` : ''}${r.spans.join(' + ')}</td><td>${esc(r.tablet)}</td><td>${esc(r.mobile)}</td><td class="faint" style="font-size:12px">${esc(r.use)}</td></tr>`).join('')}</tbody></table></div></div>
    ${narrowFrames(p)}`);
}

// ---------------------------------------------------------------- shape
export function shapePage(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const ts = themes(m, d).slice(0, 2);
  const pal = paletteOf(colorPlan(d, m.brands[0]?.hex, m.edits));
  const sample = (t: (typeof ts)[number]) => `<div class="card" style="display:grid;gap:12px"><span class="hrow"><b>${esc(t.brand.name)}</b>${originBadge(t.origin.radius)}</span>
    <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><span style="padding:10px 18px;border-radius:${t.radius}px;background:${t.primary};color:#fff;font:500 14px/20px Inter">Control · ${t.radius}px</span><span style="height:40px;width:160px;border:1px solid ${pal.control};border-radius:${t.radius}px;display:flex;align-items:center;padding:0 10px;color:${pal.muted};font-size:13px;background:#fff">Field</span><span style="width:120px;height:72px;border:1px solid ${pal.border};border-radius:8px;display:grid;place-items:center;font-size:12px;color:${pal.muted};background:#fff">Surface · 8px</span><span style="width:120px;height:72px;border:2px solid ${pal.text};display:grid;place-items:center;font-size:12px;color:${pal.text};background:#fff">ISI · 0px</span></div></div>`;
  return foundationPage(p, 'shape', `Three radius roles. Only the control radius changes by brand; regulated components stay square in every brand.`,
    `<div class="g2">${ts.map(sample).join('')}</div>
    <div class="card" style="display:grid;gap:10px">${title('Border widths')}${BORDER_WIDTHS.map((b) => `<div style="display:flex;gap:14px;align-items:center"><span style="width:80px;height:36px;border:${b.px}px solid ${pal.text};border-radius:6px;background:#fff;flex:none"></span><code style="width:90px">${esc(b.name)} · ${b.px}px</code><span class="muted" style="font-size:13px">${esc(b.use)}</span></div>`).join('')}</div>`);
}

// ---------------------------------------------------------------- elevation
export function elevationPage(p: MP): View {
  return foundationPage(p, 'elevation', `${n(ELEVATION.length, 'level')}, from flat to overlay. The same in every brand.`,
    `<div class="card" style="display:grid;gap:12px;background:#F4F5F7"><div class="g4">${ELEVATION.map((e) => `<div style="display:grid;gap:8px"><div style="height:96px;border-radius:8px;background:#fff;${e.layers ? `box-shadow:${boxShadow(e)}` : 'border:1px solid #DDE1E6'};display:grid;place-items:center;color:#1C2430;font:600 14px/20px Inter">${e.level} · ${esc(e.name)}</div><span style="font-size:12px;color:#4A5563">${esc(e.use)}</span></div>`).join('')}</div></div>`);
}

// ---------------------------------------------------------------- motion
export function motionPage(p: MP): View {
  const m = p.mvp;
  return foundationPage(p, 'motion', `${motionPlan(m.edits).length} durations, ${EASING.length} easing curves, ${MOTION_PRESETS.length} presets. Hover a sample to play it; with reduced motion on in your system, it fades instead.`,
    `<div class="card pad0"><div style="padding:16px 18px 0">${title('Presets')}</div><div class="scroll"><table><thead><tr><th>Preset</th><th>Sample</th><th>Duration · easing</th><th>Moves</th><th>With reduced motion</th></tr></thead><tbody>${MOTION_PRESETS.map((x) => {
      const ms = motionPlan(m.edits).find((d) => d.token === `duration.${x.duration}`)?.ms ?? 200;
      const curve = EASING.find((e) => e.name === x.easing)?.curve ?? [0, 0, 1, 1];
      return `<tr><td><code>${esc(x.name)}</code><br><span class="faint" style="font-size:12px">${esc(x.use)}</span></td><td><span class="mdemo" style="--d:${ms}ms;--e:${cubicBezier(curve)}"></span></td><td style="white-space:nowrap">${ms}ms · ${esc(x.easing)}</td><td class="muted" style="font-size:13px">${esc(x.moves)}</td><td class="muted" style="font-size:13px">${esc(x.reduced)}</td></tr>`;
    }).join('')}</tbody></table></div></div>
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Where each preset is used')}</div><div class="scroll"><table><thead><tr><th>Component</th><th>Trigger</th><th>Preset</th></tr></thead><tbody>${MOTION_MAP.map((x) => `<tr><td>${esc(x.component)}</td><td class="muted">${esc(x.trigger)}</td><td><code>${esc(x.preset)}</code></td></tr>`).join('')}</tbody></table></div></div>`);
}

// ---------------------------------------------------------------- icons and content
export function iconsPage(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const ts = themes(m, d).slice(0, 2);
  return foundationPage(p, 'icons', `${ICON_SIZES.length} icon sizes, each paired with a type step, and ${ICON_GROUPS.reduce((k, g) => k + g.icons.length, 0)} named icons. Icons take the text color beside them, so a brand changes them only through its colors.`,
    `<div class="card" style="display:grid;gap:12px">${title('Sizes')}${ICON_SIZES.map((x) => `<div style="display:flex;gap:14px;align-items:center"><span style="width:40px;display:grid;place-items:center">${icon('check', x.px)}</span><code style="width:110px">${esc(x.name)} · ${x.px}px</code><span class="faint" style="width:110px;font-size:12px">with ${esc(x.text)}</span><span class="muted" style="font-size:13px">${esc(x.use)}</span></div>`).join('')}</div>
    <div class="g2">${ts.map((t) => `<div class="card" style="display:grid;gap:10px"><b>${esc(t.brand.name)}</b><span style="display:inline-flex;gap:8px;align-items:center;color:${t.primary};font:500 14px/20px '${esc(t.heading)}', Inter">${icon('arrow-right', 20)}Download the prescribing information</span><span style="display:inline-flex;gap:8px;align-items:center;font-size:13px">${icon('alert', 16)}Text beside a status icon says the status</span></div>`).join('')}</div>
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Naming')}<p class="faint" style="margin:4px 0 0">Lowercase words joined by hyphens, named for what the icon shows, not what it does on one page.</p></div><div class="scroll"><table><tbody>${ICON_GROUPS.map((g) => `<tr><td style="width:180px">${esc(g.name)}</td><td>${g.icons.map((x) => `<code>${esc(x)}</code>`).join(' ')}</td></tr>`).join('')}</tbody></table></div></div>`);
}

// ---------------------------------------------------------------- components (3.5) and detail (3.6 / 3.7)
const PHARMA_RULES: Partial<Record<Kind, string>> = {
  isi: 'Text is placed verbatim and never edited by the system. Type is locked to legal 11/16, the frame stays visible on scroll, and brand themes cannot change its color or size.',
  safety: 'Border, weight and placement are locked in every brand. Content comes from the approved label.',
  references: 'Numbering style and legal size are locked. Citations come from the medical-legal approved list.',
  'hcp-gate': 'Shown once per session before HCP content. Copy is set by the client’s compliance team.',
  clinical: 'Data is never re-styled to change emphasis: axis, baselines and footnotes are required.',
};
// ---------------------------------------------------------------- Figma, during the Components stage
type FigState = 'in' | 'changed' | 'waiting' | 'none' | 'edited' | 'owned';
/** Where each component stands in Figma: drawn and confirmed, changed since, sent and waiting, or never sent. */
function figmaState(p: MP): { of: (id: string) => FigState; pending: number; total: number } {
  const m = p.mvp;
  const f = m.figma;
  const now = Object.fromEntries(figmaLibrary(p.id, m, m.discovery as Discovery).components.map((c) => [c.id, c.fp]));
  const comps = components(m, m.discovery as Discovery);
  const edited = new Set(openEdits(m).map((e) => e.item));
  const owned = new Set(m.figmaOwned ?? []);
  const of = (id: string): FigState =>
    edited.has(`c-${id}`) ? 'edited' : owned.has(comps.find((c) => c.id === id)?.name ?? '') ? 'owned' : f?.applied?.[id] === now[id] ? 'in' : f?.applied?.[id] ? 'changed' : f && !f.report && f.sent?.[id] === now[id] ? 'waiting' : 'none';
  const ownedIds = comps.filter((c) => owned.has(c.name)).map((c) => c.id);
  for (const id of ownedIds) now[id] ??= 'owned';
  const ids = Object.keys(now);
  return { of, pending: ids.filter((id) => ['changed', 'none'].includes(of(id))).length, total: ids.length };
}
const FIG_BADGE: Record<FigState, string> = { in: badge('ok', 'In Figma'), changed: badge('warn', 'Changed'), waiting: badge('info', 'Sending'), none: badge('neutral', 'Not in Figma'), edited: badge('warn', 'Edited in Figma'), owned: badge('info', 'Kept as in Figma') };
/** Pairing instructions, shown until a Figma file has applied the library once. */
function pairingSteps(code: string, pulled: boolean): string {
  return `<div style="display:grid;gap:8px;padding:14px;border-radius:10px;background:var(--subtle)">
      <span class="hrow" style="justify-content:flex-start;gap:12px"><span class="faint">Pairing code</span><code style="font:600 22px/28px ui-monospace,Menlo,monospace;letter-spacing:4px">${esc(code)}</code>${pulled ? badge('info', 'Received: click Apply in the plugin') : ''}</span>
      ${['Open the Figma file the library should go into (a new, empty file is best).', 'Plugins → Development → DS Studio.', `Enter ${code} and click Get library, then Apply & verify. You only pair once: later sends arrive in the plugin as updates.`].map((x, i) => `<span class="hrow" style="justify-content:flex-start;gap:10px"><span class="rk">${i + 1}</span><span class="muted" style="font-size:13px">${esc(x)}</span></span>`).join('')}
      <span class="faint" style="font-size:12px">First time on this computer: in the Figma desktop app, Plugins → Development → Import plugin from manifest…, then pick apps/figma-plugin/manifest.json in the DS Studio folder.</span></div>`;
}
/** The Figma strip on the Components stage: send, pair, then send changes as the team reviews. */
function componentsFigma(p: MP): string {
  const m = p.mvp;
  const f = m.figma;
  const st = figmaState(p);
  if (!served()) return `<div class="note info">${icon('layers', 16)}<span>Build these components in Figma while they are reviewed: run DS Studio with <code>npm run web:serve</code> to send them to the Figma plugin.</span></div>`;
  const head = (state: string, desc: string, action: string) => `<div class="hrow"><span class="pcl">${iconBox('layers', 32)}<span><b>Components in Figma</b> ${state}<br><span class="faint">${desc}</span></span></span>${action}</div>`;
  if (!f) return `<div class="card" style="display:grid;gap:12px">${head('', `Each of the ${st.total} components becomes a Figma component set, bound to the foundations variables, so designers can review and use it now. Drafts are labelled as drafts.`, btn('pri', 'Send to Figma', { 'data-action': 'figma-send' }, 'share'))}</div>`;
  if (!f.file) return `<div class="card" style="display:grid;gap:12px">${head(badge('info', f.pulled ? 'Received in Figma' : 'Waiting for Figma'), 'Pair a Figma file with this project once.', btn('sec', 'Send again', { 'data-action': 'figma-send' }, 'share'))}${pairingSteps(f.code, !!f.pulled)}</div>`;
  const issues = f.report && (f.report.failed || f.report.mismatches) ? ` · ${f.report.failed ? `${f.report.failed} failed` : `${f.report.mismatches} mismatches`}: see the plugin log` : '';
  const waiting = !f.report;
  const edited = new Set(openEdits(m).filter((e) => e.item.startsWith('c-')).map((e) => e.item)).size;
  const desc = waiting ? `Update ${f.rev ?? ''} sent to ${f.file}. The open plugin applies it, or shows it as ready to apply.` : `Linked to ${f.file} · ${st.total - st.pending - edited} of ${st.total} components match the system${edited ? ` · ${n(edited, 'component')} edited in Figma, below` : ''}${issues}.`;
  const action = st.pending ? btn('pri', `Send ${n(st.pending, 'change')}`, { 'data-action': 'figma-send' }, 'share') : waiting ? '' : badge('ok', 'Up to date');
  return `<div class="card" style="display:grid;gap:12px">${head(waiting ? badge('info', 'Updating') : '', desc, action)}</div>`;
}

export function componentsList(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const cs = components(m, d);
  const sys = systemSpecs(m, d);
  const covered = cs.filter((c) => specFor(c)).reduce((a, c) => a + c.variants.length, 0);
  return {
    main: `<div><h2 class="t">Components</h2><p class="lead">${sys.length} of the ${SPECS.length} components are in this system, replacing ${covered} of ${d.variants.length} found variants. Open one to see what it replaces, its evidence and how it is built.</p></div>
    <div class="note info">${icon('sparkles', 16)}<span><b>Draft</b>: need recorded. <b>Candidate</b>: need, precedent and standard recorded. <b>Stable</b>: all four, with proof, and approved by its reviewer. <b>User-tested</b> is given only when real research is attached.</span></div>
    ${reviewB(m, d)}${reviewBFills(m, d)}
    ${componentsFigma(p)}${figmaEditsCard(p, (e) => e.item.startsWith('c-'), 'c-')}
    ${proofSection(p)}
    ${systemSection(p)}
    ${backlogSection(p)}`,
    panel: sendPanel(p, [...new Set(cs.map(itemOf))], 'Mark components ready', { route: 'brands', label: 'Brands' }),
  };
}
export function componentDetail(p: MP, id: string, tab: DocPage = 'overview'): View {
  const spec = specById(id);
  if (spec) return specPage(p, spec, tab);
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const c = components(m, d).find((x) => x.id === id);
  if (!c) return componentsList(p);
  const item = `c-${c.id}`;
  const pages = d.pages.filter((x) => x.variants.some((v) => c.variants.some((cv) => cv.id === v)));
  const attrsOf = (v: (typeof c.variants)[number]) => [v.fill && `fill ${v.fill}`, v.border && `border ${v.border}`, v.radius !== undefined && `radius ${v.radius}`, v.size && `${v.size}px`].filter(Boolean).join(' · ') || 'default styles';
  return {
    main: `<div>${btn('ghost', '← All components', { 'data-route': 'components', style: 'padding:0' })}</div>
    ${fItem(p, item)}${figmaEditsCard(p, (e) => e.item === item, item)}
    <div class="hrow"><div><h2 class="t">${esc(c.name)}</h2><p class="lead">${esc(KIND_META[c.kind].label)} · replaces ${n(c.variants.length, 'variant')} on ${n(c.pages, 'page')}</p></div>${c.layer === 'pharma' ? badge('info', 'Pharma layer') : badge('neutral', 'Core')}</div>
    <div class="g2">${looks(m, d, c).slice(0, 2).map((x) => `<div style="display:grid;gap:6px"><span class="faint" style="font-size:12px">${esc(x.theme)} theme</span>${preview(c, x.look)}</div>`).join('')}</div>
    ${c.addedOn ? '' : capturedCard(d, c.variants)}
    ${evidenceCard(p, c, evidenceOf(m, d, c))}
    ${PHARMA_RULES[c.kind] ? `<div class="note info">${icon('lock', 16)}<span><b>Locked rules.</b> ${esc(PHARMA_RULES[c.kind] ?? '')}</span></div>` : ''}
    <div class="card pad0"><div style="padding:16px 18px 0"><div class="hrow">${title('Responsive behaviour')}<span>${componentChannels(m, c).map((ch) => badge('neutral', ch === 'web' ? 'Web' : 'Email')).join(' ')}</span></div>${hasEmail(m) && !componentChannels(m, c).includes('email') ? '<p class="faint" style="margin:4px 0 0">Not used in email: it needs a browser.</p>' : ''}</div><table><tbody>${layoutsOf(m).filter((l) => RESPONSIVE[c.kind][l.id]).map((l) => `<tr><td style="width:120px"><b style="font-weight:500">${esc(l.label)}</b><br><span class="faint" style="font-size:12px">${l.id === 'email' ? '600 wide' : `${l.frame} frame`}</span></td><td class="muted">${esc(RESPONSIVE[c.kind][l.id])}</td></tr>`).join('')}</tbody></table></div>
    ${c.addedOn ? `<div class="note info">${icon('plus', 16)}<span>Added by the design team in the capture review, from ${esc(shortPath(c.addedOn))}. The capture did not find it, so it replaces no variants.</span></div>` : ''}
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Variants it replaces')}</div><div class="scroll"><table><thead><tr><th>Found</th><th>Styles</th><th>Pages</th><th>Sites</th></tr></thead><tbody>${c.variants.map((v) => `<tr><td>${v.shots?.default ? `<img class="mini" src="${esc(v.shots.default)}" alt="" style="margin-bottom:4px">` : ''}<code>${esc(v.id)}</code> ${esc(roleName(v.kind, v.role))}</td><td><span style="display:inline-flex;gap:6px;align-items:center">${v.fill ? swatch(v.fill, 14, 3) : ''}${v.border ? swatch(v.border, 14, 3) : ''}<span class="faint">${esc(attrsOf(v))}</span></span></td><td>${v.pages}</td><td class="faint">${esc(v.sites.map(hostOf).join(', '))}</td></tr>`).join('')}</tbody></table></div></div>`,
    panel: `${title('Evidence')}${lifeBadge(lifecycle(m, evidenceOf(m, d, c), c.id), userTested(m, c.id))}
      ${title('Review')}${statusBadge(statusOf(m, item))}
      ${title('Used on')}${pages.slice(0, 8).map((x) => `<span class="faint" style="font-size:12px">${esc(shortPath(x.url))}</span>`).join('')}${pages.length > 8 ? `<span class="faint" style="font-size:12px">and ${pages.length - 8} more</span>` : ''}
      ${figmaDetail(p, c)}
      <div class="grow"></div>
      <div class="btns">${statusOf(m, item) === 'draft' ? btn('pri', 'Mark ready', { 'data-action': 'send', 'data-arg': item }) : ''}${btn('sec', 'All components', { 'data-route': 'components' })}</div>`,
  };
}

export const tick = (ok: boolean) => (ok ? `<span class="ok">${icon('check', 16)}</span>` : `<span class="faint">${icon('alert', 16)}</span>`);
export const fieldStyle = 'height:32px;border:1px solid var(--line2);border-radius:6px;padding:0 8px;background:var(--surface)';
/** The four kinds of evidence. Need and proof come from the app; precedent, regulatory rules and research come from people. */
export function evidenceCard(p: MP, c: Pick<Component, 'id' | 'layer'>, e: Evidence, lifeOf?: Lifecycle, needNote?: string): string {
  const m = p.mvp;
  const life = lifeOf ?? lifecycle(m, e, c.id);
  const inp = m.evidence?.[c.id] ?? {};
  const head = (ok: boolean, name: string, q: string) => `<div class="hrow" style="justify-content:flex-start;gap:8px">${tick(ok)}<b>${esc(name)}</b><span class="faint" style="font-size:12px">${esc(q)}</span></div>`;
  const need = `${head(e.need.done, 'Need', 'Does this client need it?')}<span class="muted" style="font-size:13px;padding-left:24px">${needNote ? esc(needNote) : e.need.page ? `Added by the team from ${esc(shortPath(e.need.page))}.` : `Found on ${n(e.need.pages, 'page')} across ${esc(e.need.sites.map(hostOf).join(', ') || 'no site')}.${e.need.manual ? ` ${e.need.manual}` : ''}`}${e.need.sample ? ' ' + badge('warn', 'Sample data') : ''}</span>`;
  const chips = precedentSources(c).map((x) => `<button type="button" class="chip" style="border:1px solid var(--line2)" data-action="ev-precedent" data-arg="${esc(c.id)}|${esc(x)}" aria-pressed="${e.precedent.sources.includes(x)}">${esc(x)}</button>`).join('');
  const prec = `${head(e.precedent.done, 'Precedent', c.layer === 'pharma' ? 'How is it solved elsewhere? One source is enough; the client’s approved pages count.' : 'How do mature systems solve it? Compare three.')}
    <div style="padding-left:24px;display:grid;gap:8px"><div class="chips">${chips}</div><input type="text" id="ev-note-${esc(c.id)}" value="${esc(inp.precedentNote ?? '')}" placeholder="What the comparison showed: anatomy, states, behavior" aria-label="Precedent note" style="${fieldStyle}"><span class="faint" style="font-size:12px">${e.precedent.sources.length} of ${e.precedent.needed} ${e.precedent.needed === 1 ? 'source' : 'sources'}${e.precedent.note ? '' : ' · add a note'}${c.layer === 'pharma' ? '' : ` · ${esc(CLIENT_PAGES)} don’t count for core components`}</span></div>`;
  const st = e.standard.std;
  const stdRow = `${head(e.standard.done, 'Standard', 'What must it meet?')}
    <div style="padding-left:24px;display:grid;gap:6px"><span class="muted" style="font-size:13px">WCAG 2.2: ${st.wcag.map((x) => `${esc(x.sc)} ${esc(x.name)}`).join(' · ')}</span><span class="muted" style="font-size:13px">ARIA pattern: ${st.aria ? `<a href="${esc(st.aria.url)}" target="_blank" rel="noopener">${esc(st.aria.name)}</a>` : 'none applies: native HTML semantics'}</span>
    ${st.regulated ? `<input type="text" id="ev-reg-${esc(c.id)}" value="${esc(inp.regulatory ?? '')}" placeholder="The client’s regulatory rule, like MLR guide §4.2: ISI placement" aria-label="Regulatory rule" style="${fieldStyle}">` : ''}</div>`;
  const checkRow = (x: Evidence['proof']['byTheme'][number]['checks'][number]) => `<tr><td>${x.pass ? `<span class="ok">${icon('check', 14)}</span>` : `<span class="bad">${icon('alert', 14)}</span>`} ${esc(x.label)}</td><td class="faint">${esc(x.sc)}</td><td style="white-space:nowrap">${x.unit === ':1' ? `${x.value.toFixed(2)}:1` : `${x.value}px`} <span class="faint">need ${x.unit === ':1' ? `${x.need}:1` : `${x.need}px`}</span></td></tr>`;
  const proof = `${head(e.proof.done, 'Proof', 'Does ours work? Checks the app ran on the preview.')}
    <div style="padding-left:24px;display:grid;gap:8px">${e.proof.byTheme.map((t) => `<details ${t.checks.some((x) => !x.pass) ? 'open' : ''}><summary class="muted" style="cursor:pointer;font-size:13px">${esc(t.theme)} theme · ${t.checks.filter((x) => x.pass).length} of ${t.checks.length} passed</summary><table><tbody>${t.checks.map(checkRow).join('')}</tbody></table></details>`).join('')}
    <span class="faint" style="font-size:12px">Not run, so never shown as passed: ${esc(NOT_RUN.join(' · '))}.</span></div>`;
  const research = `<div class="hrow" style="justify-content:flex-start;gap:8px">${tick(userTested(m, c.id))}<b>User-tested</b><span class="faint" style="font-size:12px">An extra mark, only with real research attached</span></div><div style="padding-left:24px"><input type="url" id="ev-research-${esc(c.id)}" value="${esc(inp.research ?? '')}" placeholder="Link to the research report" aria-label="User research link" style="${fieldStyle};width:100%"></div>`;
  return `<div class="card" style="display:grid;gap:14px"><div class="hrow">${title('Evidence')}${lifeBadge(life, userTested(m, c.id))}</div>
    <p class="faint" style="margin:0">${esc(LIFECYCLE_HELP[life])}.${!lifeOf && life === 'candidate' && statusOf(m, `c-${c.id}`) === 'approved' ? ' Approved, but it reaches Stable only when every proof check passes.' : ''}</p>
    ${need}${prec}${stdRow}${proof}${research}
    <div class="btns">${btn('sec', 'Save evidence', { 'data-action': 'ev-save', 'data-arg': c.id }, 'check')}</div></div>`;
}

function figmaDetail(p: MP, c: Component): string {
  const m = p.mvp;
  const set = c.kind === 'button' ? 'Button' : c.name;
  const where = c.kind === 'button' ? `the Button set (Variant=${esc(BUTTON_VARIANT[c.role] ?? c.role)})` : `${c.layer === 'pharma' ? 'Components / Pharma' : 'Components'} → ${esc(set)}`;
  if (!m.figma) return `${title('Figma')}<span class="faint" style="font-size:13px">Not sent yet. It will be drawn on ${where}.</span>${served() ? `<div>${btn('sec', 'Send to Figma', { 'data-action': 'figma-send' }, 'share')}</div>` : ''}`;
  const s = figmaState(p).of(c.id);
  const line = s === 'edited' ? 'Edited by hand in Figma: review the edits on this page.' : s === 'owned' ? `Kept as drawn in ${esc(m.figma.file ?? 'Figma')}: DS Studio no longer redraws it.` : s === 'in' ? `In ${esc(m.figma.file ?? 'Figma')}, on ${where}.` : s === 'changed' ? `Changed since it was sent to ${esc(m.figma.file ?? 'Figma')}.` : s === 'waiting' ? 'Sent, waiting for the plugin to apply it.' : `Not in Figma yet. It will be drawn on ${where}.`;
  return `${title('Figma')}<span class="hrow" style="justify-content:flex-start;gap:8px">${FIG_BADGE[s]}</span><span class="faint" style="font-size:13px">${line}</span>${served() && (s === 'changed' || s === 'none') ? `<div>${btn('sec', s === 'changed' ? 'Send changes' : 'Send to Figma', { 'data-action': 'figma-send' }, 'share')}</div>` : ''}`;
}

// ---------------------------------------------------------------- brands (3.8)
export function brands(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const core = coreTheme(d, m.brands[0]?.hex, m.edits);
  const ts = themes(m, d);
  const pal = paletteOf(colorPlan(d, m.brands[0]?.hex, m.edits));
  const okv = (k: string, v: string, o: Origin) => `<div class="hrow"><span class="muted" style="font-size:13px">${esc(k)}</span><span style="display:inline-flex;gap:6px;align-items:center"><b style="font-weight:500;font-size:13px">${esc(v)}</b>${originBadge(o)}</span></div>`;
  const card = (t: (typeof ts)[number]) => {
    const item = `b-${t.brand.id}`;
    return `<div class="card" style="display:grid;gap:12px"><span class="hrow"><span class="pcl"><span class="cl" style="background:${esc(t.primary)}">${esc(t.brand.name.slice(0, 1))}</span><span><b>${esc(t.brand.name)}</b><br><span class="faint">${esc(t.brand.area)}</span></span></span>${statusBadge(statusOf(m, item))}</span>
      ${preview({ kind: 'button', role: 'filled' }, { primary: t.primary, radius: t.radius, heading: t.heading, pal })}
      ${okv('Primary', t.primary, t.origin.primary)}${okv('Heading font', t.heading, t.origin.heading)}${okv('Button radius', `${t.radius}px`, t.origin.radius)}${kv('Pages', String(t.pages))}
      ${t.hasBook ? '' : `<div class="note warn">${icon('alert', 16)}<span>No brand book: derived from ${esc(t.sites.map(hostOf).join(', ') || 'no site')}. Ask the brand lead to confirm.</span></div>`}
      ${m.comments.filter((c) => c.item === item).map((c) => `<div class="note bad">${icon('message', 16)}<span><b>${esc(c.who)}:</b> ${esc(c.text)}</span></div>`).join('')}
      <div class="btns">${statusOf(m, item) === 'draft' ? btn('sec', 'Mark ready', { 'data-action': 'send', 'data-arg': item }) : statusOf(m, item) === 'rejected' ? btn('sec', 'Revise and resend', { 'data-action': 'revise', 'data-arg': item }) : ''}</div></div>`;
  };
  return {
    main: `<div><h2 class="t">Brands</h2><p class="lead">Enterprise Core → brand themes. Themes override color, type and shape only; ISI and safety structure is locked in every brand.</p></div>
    <div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${iconBox('layers', 40)}<span style="flex:1"><b>Enterprise Core</b><br><span class="faint">Primary ${esc(core.primary)} · ${esc(core.heading)} · radius ${core.radius}px · all ${components(m, d).length} components</span></span>${btn('sec', 'Architecture (.md)', { 'data-action': 'download', 'data-arg': 'architecture' }, 'file')}</div>
    ${figmaEditsCard(p, (e) => e.item.startsWith('b-'), 'b-')}
    <div class="g2">${ts.map(card).join('')}</div>`,
    panel: sendPanel(p, m.brands.map((b) => `b-${b.id}`), 'Mark themes ready', { route: 'approve', label: 'Approve' }),
  };
}

// ---------------------------------------------------------------- approve (3.9)
export function approve(p: MP, ui: MvpUI): View {
  const m = p.mvp;
  const all = items(m);
  const c = counts(m);
  const shown = all.filter((i) => ui.approveFilter === 'all' || i.area === ui.approveFilter);
  const link = (i: Item) => (i.area === 'foundations' ? `data-route="${FOUNDATION_ITEMS.find((f) => f.id === i.id)?.route ?? 'system'}"` : i.area === 'brands' ? 'data-route="brands"' : `data-action="open-comp" data-arg="${esc(i.id.slice(2))}"`);
  const row = (i: Item) => {
    const s = statusOf(m, i.id);
    const cm = m.comments.filter((x) => x.item === i.id);
    const acts = s === 'review' ? `<span class="btns" style="flex-wrap:nowrap"><input type="text" id="cm-${esc(i.id)}" placeholder="Comment" aria-label="Comment on ${esc(i.name)}" style="height:30px;width:120px;border:1px solid var(--line2);border-radius:6px;padding:0 8px;background:var(--surface)">${btn('sec', 'Approve', { 'data-action': 'decide', 'data-arg': `${i.id}|ok` })}${btn('ghost', 'Changes', { 'data-action': 'decide', 'data-arg': `${i.id}|no`, title: 'Request changes (add a comment)' })}</span>` : s === 'rejected' ? btn('sec', 'Revise and resend', { 'data-action': 'revise', 'data-arg': i.id }) : s === 'draft' ? btn('sec', 'Send', { 'data-action': 'send', 'data-arg': i.id }) : '';
    return `<tr><td><button type="button" class="btn ghost" style="padding:0;height:auto;color:var(--ink);font-weight:500" ${link(i)}>${esc(i.name)}</button><br><span class="faint" style="font-size:12px">${esc(i.area === 'components' ? (i.layer === 'pharma' ? 'Pharma component' : 'Core component') : i.area === 'brands' ? 'Brand theme' : 'Foundation')}</span>${cm.map((x) => `<br><span class="faint" style="font-size:12px">${esc(x.who)}: ${esc(x.text)}</span>`).join('')}${m.approvals?.[i.id]?.via === 'guest' && s === 'approved' ? `<br><span class="faint" style="font-size:12px">${icon('check', 12)} Approved by ${esc(m.approvals[i.id]!.by)} through their review link, ${esc(when(m.approvals[i.id]!.at))}</span>` : ''}</td><td title="${esc(i.reviewer?.role ?? '')}">${esc(i.reviewer?.name ?? '—')}</td><td>${statusBadge(s)}</td><td style="text-align:right">${acts}</td></tr>`;
  };
  const chips = (['all', 'foundations', 'components', 'brands'] as const).map((f) => `<button type="button" class="chip" data-seg="approveFilter" data-v="${f}" aria-pressed="${ui.approveFilter === f}">${{ all: 'All', foundations: 'Foundations', components: 'Components', brands: 'Brands' }[f]} · ${f === 'all' ? c.total : counts(m, f).total}</button>`).join('');
  const banner = allApproved(m) ? stageBanner('approved', 'Everything approved: M3 Defined', 'The system is approved. Prove it on a live page next.', btn('pri', 'Start the pilot', { 'data-route': 'pilot' }, 'arrow-right')) : c.rejected ? stageBanner('blocked', `${n(c.rejected, 'item')} came back with changes`, 'Revise them and send them back.') : c.draft ? stageBanner('ready', `${n(c.draft, 'item')} not sent yet`, 'Send everything in one review.', btn('pri', 'Send all for review', { 'data-action': 'send', 'data-arg': all.filter((i) => statusOf(m, i.id) === 'draft').map((i) => i.id).join(',') })) : stageBanner('working', `${n(c.review, 'item')} with stakeholders`, 'Record each reviewer’s decision as it comes in.', '', (c.approved / Math.max(1, c.total)) * 100);
  return {
    main: `${banner}
    <div class="g4">${stat('Draft', String(c.draft))}${stat('Under review', String(c.review))}${stat('Approved', String(c.approved), 'ok')}${stat('Changes requested', String(c.rejected), c.rejected ? 'bad' : '')}</div>
    <div class="chips" role="group" aria-label="Filter items">${chips}</div>
    <div class="card pad0"><div class="scroll"><table><thead><tr><th>Item</th><th>Reviewer</th><th>Status</th><th></th></tr></thead><tbody>${shown.map(row).join('')}</tbody></table></div></div>`,
    panel: `${title('Reviewers')}<p class="faint" style="margin:0;font-size:12px">Send each reviewer a secure link: they review their components and Brand DNA on desktop or phone, with no account. Foundations are approved here.</p>${m.reviewers.map((r) => {
      const mine = all.filter((i) => i.reviewer?.id === r.id);
      const done = mine.filter((i) => statusOf(m, i.id) === 'approved').length;
      return `<div style="display:grid;gap:6px"><span class="hrow"><span><b style="font-weight:500">${esc(r.name)}</b><br><span class="faint" style="font-size:12px">${esc(r.role)}</span></span><span class="faint">${done}/${mine.length}</span></span>${bar(mine.length ? (done / mine.length) * 100 : 0, 'var(--ok)')}${guestBlock(p, r.id)}</div>`;
    }).join('')}
      <div class="grow"></div>
      ${c.review && m.sample ? btn('sec', 'Approve all pending (sample data only)', { 'data-action': 'approve-all' }) : ''}
      <div class="btns">${btn('pri', 'Start the pilot', { 'data-route': 'pilot', disabled: !allApproved(m) }, 'arrow-right')}</div>`,
  };
}

/** A link made just now: shown once, in this browser only (the server keeps only its fingerprint). */
export const guestShow: { v: { project: string; reviewer: string; url: string } | null } = { v: null };
function linkLine(l: GuestLink): string {
  const st = linkState(l);
  const seen = l.opened ? `opened ${l.opened}×, last ${when(l.lastSeen ?? '')}` : 'not opened yet';
  const what = st === 'live' ? `works until ${when(l.expires)} · ${seen}` : st === 'delegated' ? `passed to ${l.delegated?.to} ${when(l.delegated?.at ?? '')}` : st === 'revoked' ? 'ended' : 'expired';
  return `<span class="faint" style="font-size:12px">${l.from ? `${esc(l.name)}’s link (passed on) · ` : `Link sent ${esc(when(l.at))} by ${esc(l.by)} · `}${esc(what)}</span>`;
}
/** Under each reviewer: their review link, and sending, copying or ending it. */
function guestBlock(p: MP, reviewer: string): string {
  const m = p.mvp;
  const links = (m.guest?.links ?? []).filter((l) => l.reviewer === reviewer);
  // Their latest link, and any colleague's link it was passed on to.
  const shownLinks = links.filter((l) => linkState(l) === 'live' || l === links.filter((x) => !x.from).at(-1));
  const open = sendable(m, reviewer).length;
  const live = links.filter((l) => linkState(l) === 'live');
  const just = guestShow.v && guestShow.v.project === p.id && guestShow.v.reviewer === reviewer ? guestShow.v.url : '';
  const r = m.reviewers.find((x) => x.id === reviewer);
  const mail = just && r ? `mailto:?subject=${encodeURIComponent(`Design system review for ${p.client}`)}&body=${encodeURIComponent(`Hi ${r.name},

Please review your items in the ${p.client} design system. Open this link on your computer or phone: no account needed.

${just}

The link is for you only and works for 14 days.`)}` : '';
  const shown = just ? `<div style="display:grid;gap:6px;padding:8px;border:1px solid var(--line);border-radius:8px"><span class="faint" style="font-size:12px">Copy it now: DS Studio keeps only a fingerprint, so it can’t show the link again.</span><input type="text" readonly value="${esc(just)}" aria-label="Review link for ${esc(r?.name ?? '')}" style="height:30px;border:1px solid var(--line2);border-radius:6px;padding:0 8px;background:var(--surface);font-size:12px"><span class="btns">${btn('sec', 'Copy link', { 'data-action': 'guest-copy' }, 'copy')}<a class="btn ghost" href="${esc(mail)}">${icon('mail', 16)}Email it</a></span></div>` : '';
  const acts = [served() && open ? btn('sec', live.length ? `Send a new link (${open})` : `Send review link (${open})`, { 'data-action': 'guest-link', 'data-arg': reviewer, title: live.length ? 'Their current link stops working' : '' }, 'share') : '', ...live.map((l) => btn('ghost', live.length > 1 ? `End ${l.name}’s link` : 'End link', { 'data-action': 'guest-revoke', 'data-arg': l.id }))].filter(Boolean).join('');
  return `${shownLinks.map(linkLine).join('')}${shown}${acts ? `<span class="btns">${acts}</span>` : ''}`;
}

// ---------------------------------------------------------------- pilot (4.1 choose · 4.2 before/after · 4.3 adoption)
export function pilot(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const pl = m.pilot;
  if (!pl) {
    const cands = candidates(d);
    return {
      main: `${stageBanner('ready', 'Pick a page to rebuild', 'One live page, rebuilt with the approved system, proves it works before teams adopt it.')}
      <div class="g3">${cands.map(({ page, types, pharma }, i) => `<div class="card" style="display:grid;gap:10px">${page.thumb ? `<img class="thumb" src="${esc(page.thumb)}" alt="">` : `<span class="thumb">${icon('monitor', 28)}</span>`}<b>${esc(shortPath(page.url))}</b><span class="faint">${esc(PAGE_TYPES.find((t) => t.id === page.type)?.label ?? '')} · ${n(types, 'component type')} · ${pharma} pharma</span>${i === 0 ? badge('brand', 'Recommended: most coverage') : ''}<div>${btn(i === 0 ? 'pri' : 'sec', 'Pilot this page', { 'data-action': 'pilot-pick', 'data-arg': page.url })}</div></div>`).join('')}</div>`,
      panel: `${title('Why one page')}<p class="faint" style="margin:0">A page with core and pharma components shows the system holding up where it matters: ISI, safety and HCP content.</p>`,
    };
  }
  const r = pilotRows(m, d, pl.page);
  const t = themes(m, d).find((x) => x.sites.includes(r.page?.site ?? '')) ?? themes(m, d)[0];
  const pal = paletteOf(colorPlan(d, m.brands[0]?.hex, m.edits));
  const allChecked = PILOT_CHECKS.every((c) => pl.checks.includes(c.id));
  const before = r.rows.map((x) => `<div style="padding:8px 10px;border:1px dashed var(--line2);border-radius:6px;display:flex;gap:8px;align-items:center;font-size:12px">${x.variant.fill ? swatch(x.variant.fill, 12, 3) : ''}<span>${esc(roleName(x.variant.kind, x.variant.role))}</span><code class="faint" style="margin-left:auto">${esc(x.variant.id)}</code></div>`).join('');
  const after = r.rows.map((x) => `<div style="padding:8px 10px;border:1px solid ${x.component ? 'var(--ok)' : 'var(--warn)'};border-radius:6px;display:flex;gap:8px;align-items:center;font-size:12px;background:${x.component ? 'var(--okBg)' : 'var(--warnBg)'}">${x.component ? icon('check', 12) : icon('alert', 12)}<span>${esc(x.component?.name ?? 'Kept custom')}</span></div>`).join('');
  return {
    main: `${pl.signed ? stageBanner('approved', 'Pilot signed off', 'The system works on a live page. Hand over the deliverables.', btn('pri', 'Deliverables', { 'data-route': 'deliver' }, 'arrow-right')) : allChecked ? stageBanner('ready', 'All checks done', 'Sign off the pilot.', btn('pri', 'Sign off pilot', { 'data-action': 'pilot-sign' })) : stageBanner('working', `Rebuilding ${shortPath(pl.page)}`, `${r.mapped} of ${r.rows.length} elements map to system components.`, '', r.coverage)}
    <div class="g3">${stat('System coverage', `${r.coverage}%`, r.coverage >= 90 ? 'ok' : 'warn')}${stat('Components mapped', `${r.mapped} of ${r.rows.length}`)}${stat('Hard-coded values on the live page', String(r.before))}</div>
    <div class="note info">${icon('alert', 16)}<span>Coverage is measured from the capture. DS Studio has not checked the rebuilt page itself: hard-coded values and unchanged safety wording are confirmed by people, on the right.</span></div>
    <div class="g2"><div class="card" style="display:grid;gap:8px">${title('Before · live page')}${r.page?.thumb ? `<img class="thumb" src="${esc(r.page.thumb)}" alt="">` : ''}${before}</div>
      <div class="card" style="display:grid;gap:8px">${title(`After · ${t?.brand.name ?? ''} theme`)}${after}</div></div>
    <div class="card" style="display:grid;gap:10px">${title('Preview with the system')}<div class="g2">${r.rows.filter((x) => x.component).slice(0, 6).map((x) => preview(x.component as Component, { primary: t?.primary ?? '#1F5FA8', radius: t?.radius ?? 6, heading: t?.heading ?? 'Inter', pal })).join('')}</div></div>`,
    panel: `${title('Confirmed by people')}<p class="faint" style="margin:0;font-size:12px">Tick only what someone has confirmed. These are not checks DS Studio ran.</p>
      ${PILOT_CHECKS.map((c) => `<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer"><input type="checkbox" data-action="pilot-check" data-arg="${c.id}" ${pl.checks.includes(c.id) ? 'checked' : ''} ${pl.signed ? 'disabled' : ''}><span class="muted" style="font-size:13px">${esc(c.label)}</span></label>`).join('')}
      ${btn('sec', 'Adoption report (.md)', { 'data-action': 'download', 'data-arg': 'pilot' }, 'file')}
      <div class="grow"></div>
      <div class="btns">${pl.signed ? btn('pri', 'Deliverables', { 'data-route': 'deliver' }, 'arrow-right') : `${btn('ghost', 'Pick another page', { 'data-action': 'pilot-reset' })}${btn('pri', 'Sign off pilot', { 'data-action': 'pilot-sign', disabled: !allChecked })}`}</div>`,
  };
}

// ---------------------------------------------------------------- deliver (4.4)
export const DELIVERABLES: { id: string; name: string; desc: string; file: string }[] = [
  { id: 'discovery', name: 'Discovery report', desc: 'Sites, page inventory, foundations and components found', file: 'discovery-report.md' },
  { id: 'inventory', name: 'Component inventory', desc: 'Every variant found, with styles, pages and sites', file: 'component-inventory.csv' },
  { id: 'rationalization', name: 'Rationalization report', desc: 'Variants → components, with the team’s decisions', file: 'rationalization-report.md' },
  { id: 'tokens', name: 'Foundations + tokens', desc: 'Core, semantic, component tokens and brand themes (DTCG JSON)', file: 'tokens.json' },
  { id: 'architecture', name: 'Multi-brand architecture', desc: 'Enterprise Core, brand themes and reviewers', file: 'multi-brand-architecture.md' },
  { id: 'pilot', name: 'Pilot adoption report', desc: 'Coverage, mapping and sign-off of the pilot page', file: 'pilot-adoption-report.md' },
  { id: 'changelog', name: 'Release notes', desc: 'Every version: what was added, renamed, changed or removed', file: 'CHANGELOG.md' },
];
/** Figma library: what it will contain, the pairing code once sent, and what the plugin reported. */
export function figmaCard(p: MP): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const sum = librarySummary(figmaLibrary(p.id, m, d));
  const f = m.figma;
  const isServed = served();
  const vars = Object.values(sum.variables).reduce((a, b) => a + b, 0);
  const sync = syncState(f);
  const state = badge(sync.tone, sync.label);
  // Parity: the library goes out only when its variables and the code tokens are one system.
  const par = parityCheck(m, d).errors;
  const parNote = par.length
    ? `<div class="note bad">${icon('alert', 16)}<span><b>Figma and code don’t match: ${n(par.length, 'difference')}.</b> Sending and downloading wait until they do, so designers and developers never get two systems.<ul style="margin:6px 0 0;padding-left:18px">${par.slice(0, 5).map((x) => `<li><code>${esc(x)}</code></li>`).join('')}</ul>${par.length > 5 ? `<span class="faint" style="font-size:12px">${par.length - 5} more in the build verifier’s findings.</span>` : ''}</span></div>`
    : '';
  const what = `<div class="g3">
      <div style="display:grid;gap:2px"><span class="faint" style="font-size:12px">Variables</span><b style="font-weight:500">${vars}</b><span class="faint" style="font-size:12px">Color: ${n(sum.modes.Color?.length ?? 0, "brand mode")} · Responsive: ${esc((sum.modes.Responsive ?? []).join(', '))}</span></div>
      <div style="display:grid;gap:2px"><span class="faint" style="font-size:12px">Text styles</span><b style="font-weight:500">${sum.textStyles}</b><span class="faint" style="font-size:12px">${TYPE_COUNT} steps × ${sum.modes.Responsive?.length ?? 0} layouts</span></div>
      <div style="display:grid;gap:2px"><span class="faint" style="font-size:12px">Components</span><b style="font-weight:500">${sum.componentSets.length}</b><span class="faint" style="font-size:12px">${esc(sum.componentSets.join(', '))}</span></div></div>
    <span class="faint" style="font-size:12px">Pages: ${esc(sum.pages.join(' · '))}. The Responsive layouts page has a screen per layout and one per brand, built from the components.</span>`;
  const steps = f && !f.file ? pairingSteps(f.code, !!f.pulled) : '';
  // What the plugin found when it re-read the file, for whoever sent the library.
  const shown = sync.issues.slice(0, 10);
  const list = shown.length ? `<details style="margin-top:6px"><summary style="cursor:pointer">What doesn’t match (${sync.issues.length}${sync.issues.length === 50 ? '+' : ''})</summary><ul style="margin:6px 0 0;padding-left:18px">${shown.map((x) => `<li><code>${esc(x)}</code></li>`).join('')}</ul>${sync.issues.length > shown.length ? `<span class="faint" style="font-size:12px">${sync.issues.length - shown.length} more in the plugin log.</span>` : ''}</details>` : '';
  const done = f?.report ? `<div class="note ${sync.tone === 'ok' ? 'ok' : sync.tone === 'warn' ? 'warn' : 'info'}">${icon(sync.tone === 'ok' ? 'check' : 'alert', 16)}<span>${esc(sync.detail)}${list}</span></div>` : '';
  return `<div class="card" style="display:grid;gap:12px"><div class="hrow"><span class="pcl">${iconBox('layers', 32)}<span><b>Figma library</b><br><span class="faint">The approved system, built in Figma by the DS Studio plugin: brand and layout modes, text styles, responsive components.</span></span></span>${state}</div>
    ${what}${parNote}${steps}${done}
    ${par.length ? '' : `<div class="btns">${isServed ? btn('pri', f?.file ? 'Send update' : f ? 'Send again' : 'Send to Figma', { 'data-action': 'figma-send' }, 'share') : ''}${btn(isServed ? 'sec' : 'pri', 'Download for the plugin (.json)', { 'data-action': 'download', 'data-arg': 'figma' }, 'file')}</div>`}
    ${isServed ? '' : `<p class="faint" style="margin:0">Sending straight to Figma needs DS Studio running with <code>npm run web:serve</code>. Opened as a file, download the library and load it in the plugin instead.</p>`}</div>`;
}
const TYPE_COUNT = 9;
const BUMP_TONE: Record<string, Tone> = { major: 'bad', minor: 'info', patch: 'neutral', first: 'ok', none: 'ok' };
const CHANGE_WORD = { added: 'added', changed: 'changed', renamed: 'renamed', removed: 'removed' } as const;
/** Versions after v1.0: what the next release would be, and every release so far. */
export function releasesCard(p: MP): string {
  const m = p.mvp;
  const d = m.discovery;
  const rs = m.releases ?? [];
  if (!d) return '';
  if (!rs.length) return `<div class="card" style="display:grid;gap:8px"><div class="hrow"><span class="pcl">${iconBox('tag', 32)}<span><b>Releases</b><br><span class="faint">Delivery releases version 1.0.0. After that, every change to tokens, components, brands or layouts goes out as a new version with release notes.</span></span></span>${badge('neutral', 'Not released')}</div></div>`;
  const drop = ui_drop.has(p.id);
  const dr = draftRelease(m, d, { dropDeprecated: drop });
  const counts = (['added', 'renamed', 'changed', 'removed'] as const).map((k) => [k, dr.changes.filter((c) => c.kind === k).length] as const).filter(([, c]) => c);
  const shown = dr.changes.slice(0, 8).map((c) => `<li><code>${esc(c.name)}</code> ${CHANGE_WORD[c.kind]}${c.kind === 'renamed' ? ` → <code>${esc(c.to ?? '')}</code>` : c.kind === 'changed' && c.from && c.to ? `: ${esc(c.from)} → ${esc(c.to)}` : ''}</li>`).join('');
  const figmaOps = dr.figma.renames.length + dr.figma.removes.length + dr.figma.removeSets.length;
  const deprecated = deprecatedNames(m);
  const next = dr.bump === 'none'
    ? `<span class="faint">Nothing has changed since ${esc(currentVersion(m) ?? '')}.</span>`
    : `<div style="display:grid;gap:8px"><span class="hrow"><b>Next: ${esc(dr.version)}</b>${badge(BUMP_TONE[dr.bump] ?? 'neutral', dr.bump)}</span>
      <span class="faint">${esc(dr.why)}. ${esc(counts.map(([k, c]) => `${c} ${CHANGE_WORD[k]}`).join(' · '))}${figmaOps ? ` · in Figma: ${n(figmaOps, 'rename or removal', 'renames or removals')}` : ''}.</span>
      <ul style="margin:0;padding-left:18px">${shown}</ul>${dr.changes.length > 8 ? `<span class="faint" style="font-size:12px">${dr.changes.length - 8} more in the release notes.</span>` : ''}
      <label style="display:grid;gap:4px"><span class="faint" style="font-size:12px">Notes for teams (optional)</span><textarea id="release-notes" rows="2" placeholder="What changed and why"></textarea></label>
      ${deprecated.length ? `<label class="hrow" style="justify-content:flex-start;gap:8px"><input type="checkbox" data-action="release-drop" ${drop ? 'checked' : ''}><span>Drop ${n(deprecated.length, 'deprecated name')} (a major release)</span></label>` : ''}
      <div class="btns">${btn('pri', `Release ${dr.version}`, { 'data-action': 'release' }, 'tag')}</div></div>`;
  const history = [...rs].reverse().map((r) => `<div class="hrow" style="padding:6px 0;border-top:1px solid var(--line)"><span><b style="font-weight:500">${esc(r.version)}</b> <span class="faint">${esc(r.notes || `${n(r.changes.length, 'change')}`)}</span></span><span class="faint" style="font-size:12px">${esc(r.by)} · ${esc(r.at.slice(0, 10))}</span></div>`).join('');
  return `<div class="card" style="display:grid;gap:12px"><div class="hrow"><span class="pcl">${iconBox('tag', 32)}<span><b>Releases</b><br><span class="faint">Major removes something, minor adds or renames (old names keep working until the next major), patch changes values. Tokens and the Figma library are handed over only as a released version.</span></span></span>${badge(dr.bump === 'none' ? 'ok' : 'warn', dr.bump === 'none' ? `${currentVersion(m)}, up to date` : `${currentVersion(m)}, changes waiting`)}</div>
    ${next}<div>${history}</div></div>`;
}
/** Projects whose next release drops the deprecated names (a choice on screen, not saved). */
export const ui_drop = new Set<string>();
/** Why a deliverable can't be handed over yet, or null when it is ready. */
export function deliverableBlock(p: MP, id: string): string | null {
  const m = p.mvp;
  const d = m.discovery;
  if (!d) return 'No discovery yet';
  if (id === 'pilot' && !m.pilot) return 'No pilot yet';
  if (id === 'changelog' && !m.releases?.length) return 'No release yet: the first comes with delivery';
  // After v1.0, what teams get is always a released version: changes wait for the next release.
  if ((id === 'tokens' || id === 'figma') && unreleased(m, d)) {
    const dr = draftRelease(m, d);
    return `Release ${dr.version} first: ${n(dr.changes.length, 'change')} since ${currentVersion(m)}`;
  }
  if (id === 'tokens') {
    const errs = tokenErrors(projectTokenChecks(m, d));
    if (errs.length) return `Token checks failed: ${errs[0]}`;
  }
  // The Figma library is delivered only when it and the code tokens are one system.
  if (id === 'figma') {
    const errs = parityCheck(m, d).errors;
    if (errs.length) return `Figma and code don’t match (${errs.length}): ${errs[0]}`;
  }
  return null;
}
export function deliver(p: MP): View {
  const m = p.mvp;
  // The release notes come with delivery, so they can't hold it up.
  const blocked = DELIVERABLES.filter((x) => x.id !== 'changelog' && deliverableBlock(p, x.id));
  return {
    main: `${m.delivered ? stageBanner('approved', 'Delivered', `${p.client} reached M3 Defined. Phase 2 takes it to adoption.`) : blocked.length ? stageBanner('blocked', `${n(blocked.length, 'deliverable')} not ready`, blocked.map((x) => `${x.name}: ${deliverableBlock(p, x.id)}`).join(' · ')) : stageBanner('ready', `${n(DELIVERABLES.length - 1, 'deliverable')} ready`, 'Download them, then mark the project delivered: that releases version 1.0.0.', btn('pri', 'Mark as delivered', { 'data-action': 'deliver' }))}
    ${figmaCard(p)}
    ${releasesCard(p)}
    <div class="g2">${DELIVERABLES.map((x, i) => {
      const why = deliverableBlock(p, x.id);
      return `<div class="card" style="display:grid;gap:8px"><span class="hrow"><span class="rk">${i + 1}</span>${why ? badge('bad', 'Not ready') : badge('ok', 'Ready')}</span><b>${esc(x.name)}</b><span class="faint">${esc(why ?? x.desc)}</span><div>${btn('sec', x.file, { 'data-action': 'download', 'data-arg': x.id, disabled: !!why }, 'file')}</div></div>`;
    }).join('')}</div>
    <div class="card" style="display:grid;gap:10px;opacity:.85"><div class="hrow">${title('Phase 2 · M3 → M4 Adoption')}${badge('neutral', 'Later')}</div><p class="faint" style="margin:0">Roll out to more pages, sync with Figma libraries and code, and uplift the client’s existing Figma kits.</p><div>${btn('sec', 'Preview: uplift an existing Figma library', { 'data-action': 'open-uplift' }, 'refresh')}</div></div>`,
    panel: `${title('Out of scope for the first release')}${['Production code and CMS components', 'UX reviews and accessibility audits of client sites', 'Page building, mobile apps and migration', 'Writing or approving medical, legal or safety content', 'Industries other than pharma and life sciences'].map((x) => `<span class="faint" style="font-size:13px">${esc(x)}</span>`).join('')}
      <div class="grow"></div><div class="btns">${btn('sec', 'Download all', { 'data-action': 'download-all' }, 'file')}</div>`,
  };
}

// ---------------------------------------------------------------- activity (0.4)
export function activity(p: Project): string {
  const lines = isMvp(p) ? p.mvp.log : isUplift(p) ? [] : [];
  return `<div class="scrim" data-action="activity-close"></div><aside class="drawer" aria-label="Activity"><div class="hrow" style="margin-bottom:16px"><h2 class="t">Activity</h2>${btn('ghost', 'Close', { 'data-action': 'activity-close' }, 'x')}</div>
    <div class="card">${lines.length ? lines.map((x) => `<div class="hrow" style="padding:6px 0;border-top:1px solid var(--line)"><span class="faint">${esc(x.text)}</span><span class="faint" style="font-size:12px">${esc(x.at)}</span></div>`).join('') : '<span class="faint">Nothing yet.</span>'}</div></aside>`;
}
