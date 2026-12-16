/**
 * Screens of the Phase 1 MVP journey, matching the "DS Product" page in Figma, row by row:
 * 0 Start (dashboard, overview, new project) · 1 Discover (intake, crawl, report) · 2 Consolidate ·
 * 3 Define (system, color, type, space, components, detail, brands, approve) · 4 Pilot + Deliver.
 * Everything shown is computed by mvp.ts from the Discovery, sample or captured.
 */

import { badge, btn, esc, icon, iconBox, stageBanner, swatch, type Tone } from './ui.ts';
import { KIND_META, KINDS, PAGE_TYPES, SITE_TYPES, WEB_SITE_TYPES, emailSite, hostOf, siteLabel, type Discovery, type Kind } from './discovery.ts';
import { figmaLibrary, summarize as librarySummary } from './figma.ts';
import { BUTTON_VARIANT } from './figmaComponents.ts';
import { openEdits, pendingReverts } from './figmaEdits.ts';
import type { FigmaEdit } from './mvp.ts';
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
  countTokens,
  currentStep,
  emailsOf,
  familyLabel,
  groups,
  hasEmail,
  intakeReady,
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
  tokens,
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
import { isMvp, isUplift } from './state.ts';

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
}

const title = (t: string) => `<h3 style="font:600 16px/24px Inter;margin:0">${esc(t)}</h3>`;
const kv = (k: string, v: string) => `<div class="hrow"><span class="muted" style="font-size:13px">${esc(k)}</span><b style="font-weight:500;font-size:13px">${esc(v)}</b></div>`;
const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;
const stat = (label: string, value: string, tone = '') => `<div class="card stat"><span class="muted">${esc(label)}</span><div class="${tone}">${esc(value)}</div></div>`;
const STATUS_TONE: Record<ItemStatus, Tone> = { draft: 'neutral', review: 'info', approved: 'ok', rejected: 'bad' };
const STATUS_LABEL: Record<ItemStatus, string> = { draft: 'Draft', review: 'Under review', approved: 'Approved', rejected: 'Changes requested' };
export const statusBadge = (s: ItemStatus) => badge(STATUS_TONE[s], STATUS_LABEL[s]);
const sampleNote = (d: Discovery) => (d.source === 'sample' ? `<p class="faint" style="margin:0">Sample data: generated for this fictional client. Import a capture to see a real ecosystem.</p>` : `<p class="faint" style="margin:0">Captured ${esc(d.capturedAt.slice(0, 16).replace('T', ' '))} from the live sites.</p>`);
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
  if (m.discovery && !m.consolidated) {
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
  const books = m.books.map((b) => `<div class="srow"><div class="sh">${iconBox('book', 32)}<span class="sm"><b style="font-weight:500">${esc(b.name)}</b><span class="faint">${esc(brandName(m, b.brand))} · ${fmtSize(b.size)}${b.pages ? ` · ${b.pages} pages` : ''}</span></span><span class="sa">${locked ? '' : btn('ghost', '', { 'data-action': 'book-remove', 'data-arg': b.id, 'aria-label': `Remove ${b.name}` }, 'x')}</span></div></div>`).join('');
  const missing = m.brands.filter((b) => !m.books.some((x) => x.brand === b.id));
  const sites = m.sites.map((s, i) => `<div class="srow"><div class="sh">${iconBox('globe', 32)}<span class="sm"><b style="font-weight:500">${esc(hostOf(s.url))}</b><span class="faint">${esc(SITE_TYPES.find((t) => t.id === s.type)?.label ?? s.type)} · ${esc(brandName(m, s.brand))}</span></span><span class="sa">${locked ? '' : btn('ghost', '', { 'data-action': 'site-remove', 'data-arg': i, 'aria-label': `Remove ${s.url}` }, 'x')}</span></div></div>`).join('');
  const opt = m.optional.map((o) => `<span class="chip" style="display:inline-flex;align-items:center;gap:6px;cursor:default">${esc(o.name)} <span class="faint">${{ uikit: 'UI kit', docs: 'Docs', library: 'Library' }[o.kind]}</span>${locked ? '' : `<button type="button" class="btn ghost" style="height:20px;padding:0 2px" data-action="opt-remove" data-arg="${esc(o.id)}" aria-label="Remove">${icon('x', 12)}</button>`}</span>`).join('');
  const ready = intakeReady(m);
  const emails = emailsOf(m).map((x) => `<div class="srow"><div class="sh">${iconBox('mail', 32)}<span class="sm"><b style="font-weight:500">${esc(x.src)}</b><span class="faint">Email templates · ${esc(brandName(m, x.brand))}</span></span><span class="sa">${locked ? '' : btn('ghost', '', { 'data-action': 'email-remove', 'data-arg': x.id, 'aria-label': `Remove ${x.src}` }, 'x')}</span></div></div>`).join('');
  return {
    main: `${locked ? stageBanner('approved', 'Intake locked', 'Discovery has started from these inputs. Start a new project to change them.') : ready ? stageBanner('ready', 'Ready to discover', `${n(m.books.length, 'brand book')} and ${n(m.sites.length, 'site')}.`, btn('pri', 'Start discovery', { 'data-action': 'start-discovery' }, 'arrow-right')) : stageBanner('empty', 'Add what the client has', 'At least one brand book and one live site. Everything else is optional.')}
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Channels')}<span class="faint" style="font-size:13px">${esc(channelLine(m))}</span></div>${channelPicker(m.channels ?? ['web'], 'channel', locked)}</div>
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Brand books')}${badge('warn', 'Required')}</div>
      ${books || '<span class="faint">No brand books yet.</span>'}
      ${missing.length && m.books.length ? `<div class="note warn">${icon('alert', 16)}<span>No brand book for ${esc(missing.map((b) => b.name).join(', '))}: those themes will be derived from the live site only.</span></div>` : ''}
      ${locked ? '' : `<div class="addrow">${brandSel('book-brand')}<label class="btn">${icon('upload', 16)}Upload PDF<input type="file" accept=".pdf,application/pdf" data-upload="book" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>`}</div>
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Websites')}${badge('warn', 'Required')}</div>
      ${sites || '<span class="faint">No sites yet.</span>'}
      ${locked ? '' : `<div class="addrow"><input type="url" id="site-url" placeholder="https://hcp.brand.com" data-enter="add-site" style="flex:2"><select id="site-type" aria-label="Site type">${WEB_SITE_TYPES.map((t) => `<option value="${t.id}">${esc(t.label)}</option>`).join('')}</select>${brandSel('site-brand')}${btn('sec', 'Add', { 'data-action': 'add-site' }, 'plus')}</div>`}</div>
    ${hasEmail(m) ? `<div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Email templates')}${badge('neutral', 'Email channel')}</div>
      <p class="faint" style="margin:0">A folder of exported HTML emails (or Veeva Approved Email templates), a single .html file, or a “view in browser” link. The capture opens each one like a page.</p>
      ${emails || '<span class="faint">No email templates yet.</span>'}
      ${locked ? '' : `<div class="addrow"><input type="text" id="email-src" placeholder="emails/zentavi/  or  https://view.brand.com/123" data-enter="add-email" style="flex:2">${brandSel('email-brand')}${btn('sec', 'Add', { 'data-action': 'add-email' }, 'plus')}</div>`}</div>` : ''}
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Existing design assets')}${badge('neutral', 'Optional')}</div>
      <p class="faint" style="margin:0">Old UI kits, design documentation or component libraries. They are listed in the discovery report next to what the sites actually use.</p>
      ${opt ? `<div class="chips">${opt}</div>` : ''}
      ${locked ? '' : `<div class="addrow"><input type="text" id="opt-name" placeholder="Like Zentavi UI kit 2023.fig or a Storybook link" data-enter="add-opt" style="flex:2"><select id="opt-kind" aria-label="Kind"><option value="uikit">UI kit</option><option value="docs">Documentation</option><option value="library">Component library</option></select>${btn('sec', 'Add', { 'data-action': 'add-opt' }, 'plus')}</div>`}</div>
    <div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Inspiration systems')}${badge('neutral', 'Optional')}</div>
      <p class="faint" style="margin:0">Reference structure only: naming, token tiers, documentation shape. Never their visual style.</p>
      <div class="chips">${INSPIRATION.map((x) => `<button type="button" class="chip" style="border:1px solid var(--line2)" data-action="insp" data-arg="${esc(x)}" aria-pressed="${m.inspiration.includes(x)}" ${locked ? 'disabled' : ''}>${esc(x)}</button>`).join('')}</div></div>`,
    panel: `${title('Crawl settings')}
      ${CRAWL_OPTS.map((o) => `<label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer"><input type="checkbox" data-action="crawl-opt" data-arg="${o.id}" ${m.crawlOpts.includes(o.id) ? 'checked' : ''} ${locked ? 'disabled' : ''}><span class="muted" style="font-size:13px">${esc(o.label)}</span></label>`).join('')}
      ${title('Readiness')}
      ${[['Brand book', m.books.length > 0], ['Live site', m.sites.length > 0], ['Every brand has a site', m.brands.every((b) => m.sites.some((s) => s.brand === b.id))], ...(hasEmail(m) ? [['Email templates (optional)', emailsOf(m).length > 0]] : [])].map(([l, ok]) => `<div class="hrow" style="justify-content:flex-start;gap:8px">${ok ? `<span class="ok">${icon('check', 16)}</span>` : `<span class="faint">${icon('alert', 16)}</span>`}<span class="muted" style="font-size:13px">${esc(String(l))}</span></div>`).join('')}
      <div class="grow"></div>
      <div class="btns">${locked ? btn('pri', 'Go to discovery', { 'data-route': 'discover' }, 'arrow-right') : btn('pri', 'Start discovery', { 'data-action': 'start-discovery', disabled: !ready }, 'arrow-right')}</div>`,
  };
}

// ---------------------------------------------------------------- discover (1.2 crawl · 1.3 report)
export function captureCommand(p: MP): string {
  const r = captureRequest(p.mvp);
  const flags = `${r.robots ? '' : ' --no-robots'}${r.hcpGate ? '' : ' --no-hcp-gate'}`;
  return [`npm run capture -- --out capture.json --max ${r.max}${flags}`, ...r.sites.map((s) => `  --site ${s.url},${s.type},${s.brand}`), ...r.emails.map((x) => `  --email ${/\s/.test(x.src) ? `"${x.src}"` : x.src},${x.brand}`)].join(' \\\n');
}
const served = () => typeof location !== 'undefined' && location.protocol.startsWith('http');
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
  if (!d) {
    const r = captureRequest(m);
    const c = m.capture;
    const targets = [...r.sites.map((s) => ({ key: hostOf(s.url), label: hostOf(s.url), sub: SITE_TYPES.find((t) => t.id === s.type)?.label ?? s.type, max: r.max })), ...[...new Set(r.emails.map((x) => x.brand))].map((b) => ({ key: emailSite(b), label: `Emails · ${brandName(m, b)}`, sub: 'Email templates', max: 0 }))];
    const sample = `<div class="card" style="display:grid;gap:8px">${title('Just exploring?')}<p class="faint" style="margin:0">Fill this project with generated sample data, clearly labelled as such, to walk through the rest of the journey.</p><div>${btn('sec', 'Use sample data (demo)', { 'data-action': 'use-sample' })}</div></div>`;
    const panel = `${title('Sites to capture')}${m.sites.map((s) => kv(hostOf(s.url), SITE_TYPES.find((t) => t.id === s.type)?.label ?? s.type)).join('')}${r.emails.length ? `${title('Emails to capture')}${r.emails.map((x) => kv(x.src, brandName(m, x.brand))).join('')}` : ''}${title('Settings')}${kv('Pages per site', `up to ${r.max}`)}${kv('robots.txt', r.robots ? 'Respected' : 'Ignored')}${kv('HCP gate', r.hcpGate ? 'Confirmed once per site' : 'Not clicked')}<div class="grow"></div><p class="faint" style="margin:0">Pages are opened in headless Chrome on this machine. Only the summary is kept.</p>`;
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
      ${c.last ? `<p class="faint" style="margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Now: ${esc(c.last)}</p>` : ''}`,
        panel,
      };
    }
    if (served()) {
      const failed = c?.state === 'failed' ? `<div class="note bad">${icon('alert', 16)}<span>The capture stopped: ${esc(c.error || 'unknown error')}. Check the addresses and that Chrome or Edge is installed, then try again.</span></div>` : '';
      return {
        main: `${stageBanner('empty', 'Capture the live sites', `DS Studio opens ${n(targets.length, 'source')} in headless Chrome on this machine and builds the discovery report. It takes a few minutes.`, btn('pri', c ? 'Try again' : 'Start capture', { 'data-action': 'capture-start' }, 'arrow-right'))}
      ${failed}${manualCapture(p, ui, false)}${sample}`,
        panel,
      };
    }
    return {
      main: `${stageBanner('empty', 'Capture the live sites', 'This copy of DS Studio is opened as a file, so it cannot start the capture itself. Run npm run web:serve and open http://localhost:5173 to capture with one click, or run the tool yourself below.')}
      ${manualCapture(p, ui, true)}${sample}`,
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
  return {
    main: `${stageBanner('ready', 'Discovery report ready', `${d.pages.length} pages across ${n(d.sites.length, 'site')}. ${d.variants.length} component variants found.`, btn('pri', 'Consolidate', { 'data-route': 'consolidate' }, 'arrow-right'))}
    <div class="g4">${stat('Pages', String(d.pages.length))}${stat('Component variants', String(d.variants.length))}${stat('Colors', String(d.colors.length))}${stat('Type sizes', String(d.sizes.length))}</div>
    <div class="g2"><div class="card" style="display:grid;gap:8px">${title('Sites')}${d.sites.map((s) => kv(`${siteLabel(s.url)} · ${brandName(m, s.brand)}`, s.type === 'email' ? n(s.pages, 'template') : n(s.pages, 'page'))).join('')}</div>
      <div class="card" style="display:grid;gap:8px">${title('Page inventory')}${byType.map(({ t, k }) => kv(t.label, String(k))).join('')}</div></div>
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Components found')}</div><div class="scroll"><table><thead><tr><th>Element</th><th>Layer</th><th>Variants</th><th>Pages</th><th>Fills seen</th></tr></thead><tbody>${kinds.map(kindRow).join('')}</tbody></table></div></div>
    <div class="g2"><div class="card" style="display:grid;gap:10px">${title(`Colors · ${d.colors.length}`)}<div style="display:flex;flex-wrap:wrap;gap:6px">${d.colors.slice(0, 32).map((c) => `<span title="${esc(c.hex)} · ${c.pages} pages">${swatch(c.hex, 26)}</span>`).join('')}</div></div>
      <div class="card" style="display:grid;gap:8px">${title(`Fonts · ${d.fonts.length}`)}${d.fonts.map((f) => kv(f.family, n(f.pages, 'page'))).join('')}<span class="faint">${d.sizes.length} sizes · ${d.spacing.length} spacing values · ${n(d.grids.length, 'grid')}</span></div></div>
    ${thumbs.length ? `<div class="card" style="display:grid;gap:10px">${title('Pages')}<div class="g4">${thumbs.map((x) => `<figure style="margin:0;display:grid;gap:4px"><img class="thumb" src="${esc(x.thumb)}" alt=""><figcaption class="faint" style="font-size:12px">${esc(shortPath(x.url))}</figcaption></figure>`).join('')}</div></div>` : ''}
    ${sampleNote(d)}`,
    panel: `${title('Deliverable 1 · Discovery')}
      ${btn('sec', 'Discovery report (.md)', { 'data-action': 'download', 'data-arg': 'discovery' }, 'file')}
      ${btn('sec', 'Component inventory (.csv)', { 'data-action': 'download', 'data-arg': 'inventory' }, 'file')}
      ${m.optional.length ? `${title('Existing assets')}${m.optional.map((o) => `<span class="faint">${esc(o.name)}</span>`).join('')}` : ''}
      <div class="grow"></div><div class="btns">${btn('pri', 'Consolidate', { 'data-route': 'consolidate' }, 'arrow-right')}</div>`,
  };
}

// ---------------------------------------------------------------- consolidate (2.1)
export function consolidate(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const gs = groups(d);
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
  const link = (r: MvpRoute, label: string, ic: string, item?: string) => `<button type="button" class="nav ${route === r ? 'on' : ''}" data-route="${r}">${icon(ic, 16)}<span>${esc(label)}</span>${item ? `<span>${statusBadge(statusOf(m, item))}</span>` : ''}</button>`;
  return `<span class="ov">FOUNDATIONS</span>${link('system', 'Overview', 'layers')}${link('color', 'Color', 'droplet', 'f-color')}${link('type', 'Typography', 'type', 'f-type')}${link('space', 'Spacing, grid + motion', 'grid', 'f-space')}`;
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

const fItem = (p: MP, id: string) => {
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
  const t = tokens(m, d) as Record<string, unknown>;
  const tile = (route: MvpRoute, item: string, ic: string, name: string, from: string, to: string) => `<button type="button" class="card opt" data-route="${route}" style="flex-direction:column;gap:8px"><span class="hrow" style="width:100%">${iconBox(ic, 32)}${statusBadge(statusOf(m, item))}</span><b>${esc(name)}</b><span class="muted">${esc(from)} → ${esc(to)}</span></button>`;
  return {
    sub: foundationsNav('system', p),
    main: `<div><h2 class="t">Proposed system</h2><p class="lead">One Enterprise Core with brand themes on top, built from what ${esc(p.client)} already uses.${m.inspiration.length ? ` Structure follows ${esc(m.inspiration.join(', '))}.` : ''}</p></div>
    <div class="g3">${tile('color', 'f-color', 'droplet', 'Color', `${cp.found} colors`, `${cp.ramps.length} ramps`)}${tile('type', 'f-type', 'type', 'Typography', `${tp.found} sizes`, `${tp.steps.length}-step scale`)}${tile('space', 'f-space', 'grid', 'Spacing, grid + motion', `${sp.found.length} spacings`, `${sp.steps.length} steps`)}</div>
    <div class="g2"><button type="button" class="card opt" data-route="components" style="flex-direction:column;gap:8px">${iconBox('box', 32)}<b>Components</b><span class="muted">${cs.filter((c) => c.layer === 'core').length} core · ${cs.filter((c) => c.layer === 'pharma').length} pharma</span></button>
      <button type="button" class="card opt" data-route="brands" style="flex-direction:column;gap:8px">${iconBox('layers', 32)}<b>Brand themes</b><span class="muted">${n(m.brands.length, 'brand')} on one core</span></button></div>
    <div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${iconBox('monitor', 40)}<span style="flex:1"><b>Channels</b><br><span class="faint">${esc(channelLine(m))} · ${layoutsOf(m).length} layouts, each a mode in Figma and a media query in code</span></span>${btn('sec', 'Grid and layouts', { 'data-route': 'space' })}</div>
    <div class="card" style="display:grid;gap:8px">${title('Tokens')}<div class="g3">${stat('Core', String(countTokens(t.core)))}${stat('Semantic', String(countTokens(t.semantic)))}${stat('Component', String(countTokens(t.component)))}</div></div>`,
    panel: sendPanel(p, FOUNDATION_ITEMS.map((f) => f.id), 'Mark foundations ready', { route: 'components', label: 'Components' }),
  };
}

// ---------------------------------------------------------------- color (3.2)
export function color(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const cp = colorPlan(d, m.brands[0]?.hex, m.edits);
  const ramp = (r: (typeof cp.ramps)[number]) => `<div class="card" style="display:grid;gap:10px"><span class="hrow"><b>${esc(r.name)}</b><span class="faint">${r.found.length ? `replaces ${n(r.found.length, 'found color')} · ${esc(familyLabel(r.found))}` : 'standard status color'}</span></span>
    <div style="display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px">${r.steps.map((h, i) => `<div style="display:grid;gap:4px"><span style="height:40px;border-radius:6px;background:${h};${h === r.base ? 'box-shadow:0 0 0 2px var(--ink)' : 'box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)'}"></span><code class="faint" style="font-size:10px">${RAMP_STEPS[i]}</code></div>`).join('')}</div>
    ${r.found.length ? `<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap"><span class="faint" style="font-size:12px">Found:</span>${r.found.slice(0, 14).map((h) => `<span title="${esc(h)}">${swatch(h, 16, 4)}</span>`).join('')}</div>` : ''}</div>`;
  return {
    sub: foundationsNav('color', p),
    main: `${fItem(p, 'f-color')}${figmaEditsCard(p, (e) => e.item === 'f-color', 'f-color')}<div><h2 class="t">Color</h2><p class="lead">${cp.found} colors found → ${cp.ramps.length} ramps. The master brand color is kept exactly at step 600.</p></div>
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
    main: `${fItem(p, 'f-type')}${figmaEditsCard(p, (e) => e.item === 'f-type', 'f-type')}<div><h2 class="t">Typography</h2><p class="lead">${tp.found} sizes found → a ${tp.steps.length}-step scale that steps down on smaller screens${hasEmail(m) ? ' and has its own email sizes' : ''}. Brand themes can change the heading font, never the scale.</p></div>
    <div class="card pad0"><div class="scroll"><table><thead><tr><th>Token</th>${ls.map((l) => `<th title="${esc(l.note)}">${esc(l.label)}</th>`).join('')}<th>Sample (desktop)</th><th>Replaces</th></tr></thead><tbody>${tp.steps.map((s) => `<tr><td><code>${esc(s.token)}</code>${s.token === 'legal' ? `<br>${badge('info', 'Locked for ISI')}` : ''}</td>${ls.map((l) => `<td style="white-space:nowrap">${s.by[l.id][0]}/${s.by[l.id][1]}</td>`).join('')}<td style="max-width:240px"><span style="display:block;overflow:hidden;text-overflow:ellipsis;font:${s.weight === 'Semi Bold' ? 600 : 400} ${s.px}px/${s.lh}px ${esc(fam)};white-space:nowrap">${s.token === 'legal' ? 'Important Safety Information' : s.px >= 26 ? 'Care, simplified' : 'Talk to your doctor about treatment'}</span></td><td class="faint">${n(s.replaces, 'size')}</td></tr>`).join('')}</tbody></table></div></div>
    ${tp.belowLegal.length ? `<div class="note warn">${icon('alert', 16)}<span>Text at ${tp.belowLegal.map((x) => `${x}px`).join(', ')} was found, smaller than the legal minimum. It moves up to legal 11/16 (12/16 on mobile).</span></div>` : ''}
    ${hasEmail(m) ? `<div class="card" style="display:grid;gap:8px">${title('Email')}<p class="faint" style="margin:0">Email text styles use Arial with the same steps.</p>${EMAIL_RULES.map((r) => `<div style="display:flex;gap:8px;align-items:flex-start"><span style="flex:none;margin-top:2px">${icon('mail', 14)}</span><span class="muted" style="font-size:13px">${esc(r)}</span></div>`).join('')}</div>` : ''}`,
    panel: `${title('Fonts found')}${tp.fonts.map((f) => kv(f.family, n(f.pages, 'page'))).join('')}${sendPanel(p, ['f-type'], 'Mark ready', { route: 'space', label: 'Spacing, grid + motion' })}`,
  };
}

// ---------------------------------------------------------------- spacing, grid, motion (3.4)
export function spacing(p: MP): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const sp = spacePlan(d, m.edits);
  return {
    sub: foundationsNav('space', p),
    main: `${fItem(p, 'f-space')}${figmaEditsCard(p, (e) => e.item === 'f-space', 'f-space')}<div><h2 class="t">Spacing, grid + motion</h2><p class="lead">${sp.found.length} spacing values found → ${sp.steps.length} steps on a 4px base.</p></div>
    <div class="card" style="display:grid;gap:8px">${title('Spacing')}${sp.steps.map((s) => `<div class="hrow" style="justify-content:flex-start;gap:12px"><code style="width:64px">${esc(s.token)}</code><span style="width:${s.px * 3}px;height:14px;border-radius:3px;background:var(--brand);flex:none"></span><span class="muted">${s.px}px</span><span class="faint" style="margin-left:auto">${n(s.replaces, 'value')}</span></div>`).join('')}</div>
    <div class="card" style="display:grid;gap:10px">${title('Grid')}<p class="faint" style="margin:0">Found on the sites: ${d.grids.map((g) => `${g.columns} columns (${n(g.pages, 'page')})`).join(', ') || 'no clear grid'}.</p>${layoutsOf(m).map((g) => `<div style="display:grid;gap:4px"><span class="hrow"><b style="font-weight:500">${esc(g.label)}</b><span class="faint">${esc(g.note)} · ${g.gutter} gutter · ${g.margin} margin</span></span><span style="display:grid;grid-template-columns:repeat(${g.columns},1fr);gap:${Math.round(g.gutter / 6)}px;padding:0 ${Math.round((g.margin / g.frame) * 100)}%;max-width:${g.id === 'desktop' ? 100 : g.id === 'tablet' ? 70 : g.id === 'email' ? 52 : 34}%">${Array.from({ length: g.columns }, () => '<i style="height:20px;border-radius:3px;background:var(--brandSoft)"></i>').join('')}</span></div>`).join('')}</div>
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Layout spacing')}<p class="faint" style="margin:4px 0 0">Responsive tokens: the same names, a different value per layout.</p></div><div class="scroll"><table><thead><tr><th>Token</th>${layoutsOf(m).map((l) => `<th>${esc(l.label)}</th>`).join('')}</tr></thead><tbody>${([['layout.section', 'section'], ['layout.margin', 'margin'], ['layout.gutter', 'gutter'], ['layout.max-width', 'maxWidth']] as const).map(([t, k]) => `<tr><td><code>${t}</code></td>${layoutsOf(m).map((l) => `<td>${l[k]}px</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
    <div class="card" style="display:grid;gap:8px">${title('Motion')}${motionPlan(m.edits).map((x) => kv(`${x.token} · ${x.ms}ms`, x.use)).join('')}</div>`,
    panel: sendPanel(p, ['f-space'], 'Mark ready', { route: 'components', label: 'Components' }),
  };
}

// ---------------------------------------------------------------- components (3.5) and detail (3.6 / 3.7)
export function preview(c: Pick<Component, 'kind' | 'role'>, primary: string, radius: number, heading = 'Inter'): string {
  const r = `${radius}px`;
  const f = `'${heading.replace(/'/g, '')}', Inter, sans-serif`;
  const box = (inner: string) => `<div style="display:grid;gap:10px;padding:18px;border-radius:10px;background:#fff;color:#1C2430;border:1px solid #E5E7EB;font:14px/22px Inter">${inner}</div>`;
  switch (c.kind) {
    case 'button': {
      const st = c.role === 'outline' ? `background:#fff;color:${primary};border:1.5px solid ${primary}` : c.role === 'text' ? `background:none;color:${primary};border:0;text-decoration:underline` : c.role === 'danger' ? 'background:#B42318;color:#fff;border:0' : `background:${primary};color:#fff;border:0`;
      const label = c.role === 'danger' ? 'Report an adverse event' : c.role === 'outline' ? 'Download PI' : c.role === 'text' ? 'Learn more' : 'Request a rep';
      return box(`<span><span style="display:inline-flex;align-items:center;height:40px;padding:0 18px;border-radius:${r};font-weight:600;${st}">${label}</span></span>`);
    }
    case 'card':
      return box(`<div style="border:1px solid #E5E7EB;border-radius:${r};padding:16px;display:grid;gap:6px">${c.role === 'reference' ? '<span style="font:12px/18px Inter;color:#5E6B7D">Reference · Phase 3 trial</span>' : ''}<b style="font:600 17px/24px ${f}">${c.role === 'feature' ? 'Proven in clinical trials' : 'Living with your condition'}</b><span style="color:#5E6B7D">Short supporting text for this card.</span></div>`);
    case 'input':
      return box(`<label style="display:grid;gap:4px"><span style="font-weight:500">${c.role === 'search' ? 'Search' : 'Email address'}</span><span style="height:40px;border:1px solid #8A96A8;border-radius:${c.role === 'search' ? '20px' : r};padding:0 12px;display:flex;align-items:center;color:#8A96A8">${c.role === 'search' ? 'Search resources' : 'name@clinic.org'}</span></label>`);
    case 'dropdown':
      return box(`<label style="display:grid;gap:4px"><span style="font-weight:500">Specialty</span><span style="height:40px;border:1px solid #8A96A8;border-radius:${r};padding:0 12px;display:flex;align-items:center;justify-content:space-between">Oncology <span>▾</span></span></label>`);
    case 'checkbox':
      return box(`<span style="display:flex;gap:8px;align-items:center"><span style="width:18px;height:18px;border-radius:3px;background:${primary};color:#fff;display:grid;place-items:center;font-size:12px">✓</span>I am a US healthcare professional</span>`);
    case 'tabs':
      return box(`<span style="display:flex;gap:6px">${['Efficacy', 'Safety', 'Dosing'].map((t, i) => (c.role === 'pill' ? `<span style="padding:6px 14px;border-radius:16px;${i ? 'background:#F3F4F6' : `background:${primary};color:#fff`}">${t}</span>` : `<span style="padding:6px 10px;border-bottom:2px solid ${i ? 'transparent' : primary}">${t}</span>`)).join('')}</span>`);
    case 'accordion':
      return box(['What are the side effects?', 'How is it taken?'].map((q, i) => `<div style="border-bottom:1px solid #DDD;padding:8px 0;display:grid;gap:4px"><span style="display:flex;justify-content:space-between;font-weight:500">${q}<span>${i ? '+' : '−'}</span></span>${i ? '' : '<span style="color:#5E6B7D">The most common side effects are listed in the full Prescribing Information.</span>'}</div>`).join(''));
    case 'table':
      return box(`<table style="border-collapse:collapse;font-size:13px"><tr>${['Endpoint', 'Drug', 'Placebo'].map((h) => `<th style="text-align:left;padding:6px 8px;border-bottom:2px solid ${primary}">${h}</th>`).join('')}</tr><tr><td style="padding:6px 8px">Median PFS</td><td style="padding:6px 8px">11.2 mo</td><td style="padding:6px 8px">5.6 mo</td></tr></table>`);
    case 'navigation':
      return c.role === 'footer' ? `<div style="padding:16px;border-radius:10px;background:#1C2430;color:#fff;font:13px/20px Inter;display:flex;gap:16px">Privacy · Terms · Contact · Report an adverse event</div>` : box(`<span style="display:flex;justify-content:space-between;align-items:center"><b style="color:${primary}">Brand</b><span style="display:flex;gap:14px;font-size:13px">${c.role === 'portal-header' ? 'Efficacy · Safety · Dosing · Resources' : 'About · Products · Science · Careers'}</span></span>`);
    case 'modal':
      return `<div style="padding:18px;border-radius:10px;background:rgba(28,36,48,.5)"><div style="background:#fff;color:#1C2430;border-radius:${r};padding:18px;display:grid;gap:10px;font:14px/22px Inter"><b>${c.role === 'exit' ? 'You are leaving this site' : 'Before you continue'}</b><span style="color:#5E6B7D">${c.role === 'exit' ? 'The site you are going to is not controlled by us.' : 'Confirm to continue.'}</span><span style="display:flex;gap:8px;justify-content:flex-end"><span style="padding:6px 12px;border:1px solid #CCC;border-radius:${r}">Cancel</span><span style="padding:6px 12px;background:${primary};color:#fff;border-radius:${r}">Continue</span></span></div></div>`;
    case 'isi':
      return `<div style="border-top:3px solid #1C2430;background:#fff;color:#1C2430;padding:12px 16px;font:11px/16px Inter;display:grid;gap:4px;border-radius:${c.role === 'pinned' ? '0' : '2px'};box-shadow:0 -4px 12px rgba(0,0,0,.08)"><span style="display:flex;justify-content:space-between"><b style="font-size:12px">IMPORTANT SAFETY INFORMATION</b>${c.role === 'pinned' ? '<span>Expand ▴</span>' : ''}</span><span><b>WARNING:</b> Serious infections and other risks. Sample text: the client’s approved ISI is placed here word for word.</span></div>`;
    case 'safety':
      return c.role === 'boxed-warning' ? `<div style="border:2px solid #1C2430;padding:12px;background:#fff;color:#1C2430;font:13px/20px Inter"><b>WARNING: SERIOUS RISKS</b><br>Sample boxed warning text, placed verbatim from the label.</div>` : box(`<div style="border-left:4px solid #B54708;padding-left:12px"><b>Talk to your doctor</b> if you notice any of these symptoms.</div>`);
    case 'references':
      return box(`<ol style="margin:0;padding-left:18px;font:11px/16px Inter;color:#5E6B7D"><li>Author A, et al. Sample citation. J Clin Oncol. 2025.</li><li>Prescribing Information. 2026.</li></ol>`);
    case 'hcp-gate':
      return `<div style="padding:18px;border-radius:10px;background:${primary};color:#fff;display:grid;gap:10px;font:14px/22px Inter"><b style="font-size:16px">This site is for US healthcare professionals</b><span style="display:flex;gap:8px"><span style="padding:6px 14px;background:#fff;color:${primary};border-radius:${r};font-weight:600">I am a healthcare professional</span><span style="padding:6px 14px;border:1px solid #fff;border-radius:${r}">I am a patient</span></span></div>`;
    case 'clinical':
      if (c.role === 'endpoint-stat') return box(`<b style="font:600 44px/48px ${f};color:${primary}">52%</b><span style="color:#5E6B7D">reduction in risk of progression (sample)</span>`);
      if (c.role === 'study-design') return box(`<span style="display:flex;gap:6px;align-items:center;font-size:12px">${['Screening', 'Randomized 2:1', 'Drug + SoC', 'Primary endpoint: PFS'].map((x) => `<span style="padding:6px 8px;border:1px solid ${primary};border-radius:${r}">${x}</span>`).join('→')}</span>`);
      return box(`<span style="display:flex;gap:16px;align-items:flex-end;height:90px">${[80, 42].map((h, i) => `<span style="display:grid;gap:4px;justify-items:center"><i style="width:44px;height:${h}px;background:${i ? '#C8CFD8' : primary};border-radius:3px 3px 0 0"></i><span style="font-size:11px">${i ? 'Placebo' : 'Drug'}</span></span>`).join('')}</span>`);
  }
}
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
  const email = hasEmail(m);
  const chans = (c: Component) => (componentChannels(m, c).includes('email') ? `${badge('neutral', 'Web')} ${badge('neutral', 'Email')}` : badge('neutral', 'Web'));
  const fig = m.figma ? figmaState(p) : null;
  const row = (c: Component) => `<tr data-action="open-comp" data-arg="${esc(c.id)}" style="cursor:pointer"><td><b style="font-weight:500">${esc(c.name)}</b></td>${email ? `<td style="white-space:nowrap">${chans(c)}</td>` : ''}<td>${c.variants.length}</td><td>${c.pages}</td><td>${statusBadge(statusOf(m, `c-${c.id}`))}</td>${fig ? `<td>${FIG_BADGE[fig.of(c.id)]}</td>` : ''}<td>${icon('chevron-right', 16)}</td></tr>`;
  const table = (layer: 'core' | 'pharma', label: string, desc: string) => `<div class="card pad0"><div style="padding:16px 18px 0"><div class="hrow">${title(label)}${layer === 'pharma' ? badge('info', 'Pharma layer') : ''}</div><p class="faint" style="margin:4px 0 0">${desc}</p></div><div class="scroll"><table><thead><tr><th>Component</th>${email ? '<th>Channels</th>' : ''}<th>Replaces</th><th>Pages</th><th>Status</th>${fig ? '<th>Figma</th>' : ''}<th></th></tr></thead><tbody>${cs.filter((c) => c.layer === layer).map(row).join('')}</tbody></table></div></div>`;
  return {
    main: `<div><h2 class="t">Components</h2><p class="lead">${cs.length} components replace ${d.variants.length} variants. Open one to see what it replaces and how it is built.</p></div>
    ${componentsFigma(p)}${figmaEditsCard(p, (e) => e.item.startsWith('c-'), 'c-')}
    ${table('core', 'Core components', 'Shared by every brand. Brand themes change color, type and shape only.')}
    ${table('pharma', 'Pharma components', 'Regulated content: structure is locked across brands.')}`,
    panel: sendPanel(p, cs.map((c) => `c-${c.id}`), 'Mark components ready', { route: 'brands', label: 'Brands' }),
  };
}
export function componentDetail(p: MP, id: string): View {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const c = components(m, d).find((x) => x.id === id);
  if (!c) return componentsList(p);
  const core = coreTheme(d, m.brands[0]?.hex, m.edits);
  const item = `c-${c.id}`;
  const pages = d.pages.filter((x) => x.variants.some((v) => c.variants.some((cv) => cv.id === v)));
  const attrsOf = (v: (typeof c.variants)[number]) => [v.fill && `fill ${v.fill}`, v.border && `border ${v.border}`, v.radius !== undefined && `radius ${v.radius}`, v.size && `${v.size}px`].filter(Boolean).join(' · ') || 'default styles';
  return {
    main: `<div>${btn('ghost', '← All components', { 'data-route': 'components', style: 'padding:0' })}</div>
    ${fItem(p, item)}${figmaEditsCard(p, (e) => e.item === item, item)}
    <div class="hrow"><div><h2 class="t">${esc(c.name)}</h2><p class="lead">${esc(KIND_META[c.kind].label)} · replaces ${n(c.variants.length, 'variant')} on ${n(c.pages, 'page')}</p></div>${c.layer === 'pharma' ? badge('info', 'Pharma layer') : badge('neutral', 'Core')}</div>
    <div class="g2">${themes(m, d).slice(0, 2).map((t) => `<div style="display:grid;gap:6px"><span class="faint" style="font-size:12px">${esc(t.brand.name)} theme</span>${preview(c, c.layer === 'pharma' && c.kind !== 'hcp-gate' && c.kind !== 'clinical' ? core.primary : t.primary, c.layer === 'pharma' ? core.radius : t.radius, t.heading)}</div>`).join('')}</div>
    ${PHARMA_RULES[c.kind] ? `<div class="note info">${icon('lock', 16)}<span><b>Locked rules.</b> ${esc(PHARMA_RULES[c.kind] ?? '')}</span></div>` : ''}
    <div class="card pad0"><div style="padding:16px 18px 0"><div class="hrow">${title('Responsive behaviour')}<span>${componentChannels(m, c).map((ch) => badge('neutral', ch === 'web' ? 'Web' : 'Email')).join(' ')}</span></div>${hasEmail(m) && !componentChannels(m, c).includes('email') ? '<p class="faint" style="margin:4px 0 0">Not used in email: it needs a browser.</p>' : ''}</div><table><tbody>${layoutsOf(m).filter((l) => RESPONSIVE[c.kind][l.id]).map((l) => `<tr><td style="width:120px"><b style="font-weight:500">${esc(l.label)}</b><br><span class="faint" style="font-size:12px">${l.id === 'email' ? '600 wide' : `${l.frame} frame`}</span></td><td class="muted">${esc(RESPONSIVE[c.kind][l.id])}</td></tr>`).join('')}</tbody></table></div>
    <div class="card pad0"><div style="padding:16px 18px 0">${title('Variants it replaces')}</div><div class="scroll"><table><thead><tr><th>Found</th><th>Styles</th><th>Pages</th><th>Sites</th></tr></thead><tbody>${c.variants.map((v) => `<tr><td><code>${esc(v.id)}</code> ${esc(roleName(v.kind, v.role))}</td><td><span style="display:inline-flex;gap:6px;align-items:center">${v.fill ? swatch(v.fill, 14, 3) : ''}${v.border ? swatch(v.border, 14, 3) : ''}<span class="faint">${esc(attrsOf(v))}</span></span></td><td>${v.pages}</td><td class="faint">${esc(v.sites.map(hostOf).join(', '))}</td></tr>`).join('')}</tbody></table></div></div>`,
    panel: `${title('Status')}${statusBadge(statusOf(m, item))}
      ${title('Used on')}${pages.slice(0, 8).map((x) => `<span class="faint" style="font-size:12px">${esc(shortPath(x.url))}</span>`).join('')}${pages.length > 8 ? `<span class="faint" style="font-size:12px">and ${pages.length - 8} more</span>` : ''}
      ${figmaDetail(p, c)}
      <div class="grow"></div>
      <div class="btns">${statusOf(m, item) === 'draft' ? btn('pri', 'Mark ready', { 'data-action': 'send', 'data-arg': item }) : ''}${btn('sec', 'All components', { 'data-route': 'components' })}</div>`,
  };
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
  const card = (t: (typeof ts)[number]) => {
    const item = `b-${t.brand.id}`;
    return `<div class="card" style="display:grid;gap:12px"><span class="hrow"><span class="pcl"><span class="cl" style="background:${esc(t.primary)}">${esc(t.brand.name.slice(0, 1))}</span><span><b>${esc(t.brand.name)}</b><br><span class="faint">${esc(t.brand.area)}</span></span></span>${statusBadge(statusOf(m, item))}</span>
      ${preview({ kind: 'button', role: 'filled' }, t.primary, t.radius, t.heading)}
      ${kv('Primary', t.primary)}${kv('Heading font', t.heading)}${kv('Button radius', `${t.radius}px`)}${kv('Pages', String(t.pages))}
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
    return `<tr><td><button type="button" class="btn ghost" style="padding:0;height:auto;color:var(--ink);font-weight:500" ${link(i)}>${esc(i.name)}</button><br><span class="faint" style="font-size:12px">${esc(i.area === 'components' ? (i.layer === 'pharma' ? 'Pharma component' : 'Core component') : i.area === 'brands' ? 'Brand theme' : 'Foundation')}</span>${cm.map((x) => `<br><span class="faint" style="font-size:12px">${esc(x.who)}: ${esc(x.text)}</span>`).join('')}</td><td title="${esc(i.reviewer?.role ?? '')}">${esc(i.reviewer?.name ?? '—')}</td><td>${statusBadge(s)}</td><td style="text-align:right">${acts}</td></tr>`;
  };
  const chips = (['all', 'foundations', 'components', 'brands'] as const).map((f) => `<button type="button" class="chip" data-seg="approveFilter" data-v="${f}" aria-pressed="${ui.approveFilter === f}">${{ all: 'All', foundations: 'Foundations', components: 'Components', brands: 'Brands' }[f]} · ${f === 'all' ? c.total : counts(m, f).total}</button>`).join('');
  const banner = allApproved(m) ? stageBanner('approved', 'Everything approved: M3 Defined', 'The system is approved. Prove it on a live page next.', btn('pri', 'Start the pilot', { 'data-route': 'pilot' }, 'arrow-right')) : c.rejected ? stageBanner('blocked', `${n(c.rejected, 'item')} came back with changes`, 'Revise them and send them back.') : c.draft ? stageBanner('ready', `${n(c.draft, 'item')} not sent yet`, 'Send everything in one review.', btn('pri', 'Send all for review', { 'data-action': 'send', 'data-arg': all.filter((i) => statusOf(m, i.id) === 'draft').map((i) => i.id).join(',') })) : stageBanner('working', `${n(c.review, 'item')} with stakeholders`, 'Record each reviewer’s decision as it comes in.', '', (c.approved / Math.max(1, c.total)) * 100);
  return {
    main: `${banner}
    <div class="g4">${stat('Draft', String(c.draft))}${stat('Under review', String(c.review))}${stat('Approved', String(c.approved), 'ok')}${stat('Changes requested', String(c.rejected), c.rejected ? 'bad' : '')}</div>
    <div class="chips" role="group" aria-label="Filter items">${chips}</div>
    <div class="card pad0"><div class="scroll"><table><thead><tr><th>Item</th><th>Reviewer</th><th>Status</th><th></th></tr></thead><tbody>${shown.map(row).join('')}</tbody></table></div></div>`,
    panel: `${title('Reviewers')}${m.reviewers.map((r) => {
      const mine = all.filter((i) => i.reviewer?.id === r.id);
      const done = mine.filter((i) => statusOf(m, i.id) === 'approved').length;
      return `<div style="display:grid;gap:4px"><span class="hrow"><span><b style="font-weight:500">${esc(r.name)}</b><br><span class="faint" style="font-size:12px">${esc(r.role)}</span></span><span class="faint">${done}/${mine.length}</span></span>${bar(mine.length ? (done / mine.length) * 100 : 0, 'var(--ok)')}</div>`;
    }).join('')}
      <div class="grow"></div>
      ${c.review ? btn('sec', 'Approve all pending (demo)', { 'data-action': 'approve-all' }) : ''}
      <div class="btns">${btn('pri', 'Start the pilot', { 'data-route': 'pilot', disabled: !allApproved(m) }, 'arrow-right')}</div>`,
  };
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
  const allChecked = PILOT_CHECKS.every((c) => pl.checks.includes(c.id));
  const before = r.rows.map((x) => `<div style="padding:8px 10px;border:1px dashed var(--line2);border-radius:6px;display:flex;gap:8px;align-items:center;font-size:12px">${x.variant.fill ? swatch(x.variant.fill, 12, 3) : ''}<span>${esc(roleName(x.variant.kind, x.variant.role))}</span><code class="faint" style="margin-left:auto">${esc(x.variant.id)}</code></div>`).join('');
  const after = r.rows.map((x) => `<div style="padding:8px 10px;border:1px solid ${x.component ? 'var(--ok)' : 'var(--warn)'};border-radius:6px;display:flex;gap:8px;align-items:center;font-size:12px;background:${x.component ? 'var(--okBg)' : 'var(--warnBg)'}">${x.component ? icon('check', 12) : icon('alert', 12)}<span>${esc(x.component?.name ?? 'Kept custom')}</span></div>`).join('');
  return {
    main: `${pl.signed ? stageBanner('approved', 'Pilot signed off', 'The system works on a live page. Hand over the deliverables.', btn('pri', 'Deliverables', { 'data-route': 'deliver' }, 'arrow-right')) : allChecked ? stageBanner('ready', 'All checks done', 'Sign off the pilot.', btn('pri', 'Sign off pilot', { 'data-action': 'pilot-sign' })) : stageBanner('working', `Rebuilding ${shortPath(pl.page)}`, `${r.mapped} of ${r.rows.length} elements map to system components.`, '', r.coverage)}
    <div class="g4">${stat('System coverage', `${r.coverage}%`, 'ok')}${stat('Components mapped', String(r.mapped))}${stat('Hard-coded values', `${r.before} → 0`)}${stat('ISI words changed', '0')}</div>
    <div class="g2"><div class="card" style="display:grid;gap:8px">${title('Before · live page')}${r.page?.thumb ? `<img class="thumb" src="${esc(r.page.thumb)}" alt="">` : ''}${before}</div>
      <div class="card" style="display:grid;gap:8px">${title(`After · ${t?.brand.name ?? ''} theme`)}${after}</div></div>
    <div class="card" style="display:grid;gap:10px">${title('Preview with the system')}<div class="g2">${r.rows.filter((x) => x.component).slice(0, 6).map((x) => preview(x.component as Component, t?.primary ?? '#1F5FA8', t?.radius ?? 6, t?.heading)).join('')}</div></div>`,
    panel: `${title('Verify')}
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
];
/** Figma library: what it will contain, the pairing code once sent, and what the plugin reported. */
export function figmaCard(p: MP): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const sum = librarySummary(figmaLibrary(p.id, m, d));
  const f = m.figma;
  const isServed = served();
  const vars = Object.values(sum.variables).reduce((a, b) => a + b, 0);
  const state = f?.report ? (f.report.failed || f.report.mismatches ? badge('warn', 'Applied with issues') : badge('ok', 'In Figma')) : f?.pulled ? badge('info', 'Received in Figma') : f ? badge('info', 'Waiting for Figma') : badge('neutral', 'Not sent');
  const what = `<div class="g3">
      <div style="display:grid;gap:2px"><span class="faint" style="font-size:12px">Variables</span><b style="font-weight:500">${vars}</b><span class="faint" style="font-size:12px">Color: ${n(sum.modes.Color?.length ?? 0, "brand mode")} · Responsive: ${esc((sum.modes.Responsive ?? []).join(', '))}</span></div>
      <div style="display:grid;gap:2px"><span class="faint" style="font-size:12px">Text styles</span><b style="font-weight:500">${sum.textStyles}</b><span class="faint" style="font-size:12px">${TYPE_COUNT} steps × ${sum.modes.Responsive?.length ?? 0} layouts</span></div>
      <div style="display:grid;gap:2px"><span class="faint" style="font-size:12px">Components</span><b style="font-weight:500">${sum.componentSets.length}</b><span class="faint" style="font-size:12px">${esc(sum.componentSets.join(', '))}</span></div></div>
    <span class="faint" style="font-size:12px">Pages: ${esc(sum.pages.join(' · '))}. The Responsive layouts page has a screen per layout and one per brand, built from the components.</span>`;
  const steps = f && !f.file ? pairingSteps(f.code, !!f.pulled) : '';
  const done = f?.report ? `<div class="note ${f.report.failed || f.report.mismatches ? 'warn' : 'ok'}">${icon(f.report.failed || f.report.mismatches ? 'alert' : 'check', 16)}<span>Linked to <b>${esc(f.report.file || 'a Figma file')}</b>: update ${f.report.rev ?? f.rev ?? 1} applied, ${f.report.done} operations${f.report.skipped ? `, ${f.report.skipped} already there` : ''}. Verified ${f.report.checked} checks, ${f.report.mismatches} mismatches${f.report.failed ? `, ${f.report.failed} failed` : ''}${f.report.warnings ? ` · ${n(f.report.warnings, 'warning')} in the plugin log (usually a font Figma does not have)` : ''}.</span></div>` : '';
  return `<div class="card" style="display:grid;gap:12px"><div class="hrow"><span class="pcl">${iconBox('layers', 32)}<span><b>Figma library</b><br><span class="faint">The approved system, built in Figma by the DS Studio plugin: brand and layout modes, text styles, responsive components.</span></span></span>${state}</div>
    ${what}${steps}${done}
    <div class="btns">${isServed ? btn('pri', f?.file ? 'Send update' : f ? 'Send again' : 'Send to Figma', { 'data-action': 'figma-send' }, 'share') : ''}${btn(isServed ? 'sec' : 'pri', 'Download for the plugin (.json)', { 'data-action': 'download', 'data-arg': 'figma' }, 'file')}</div>
    ${isServed ? '' : `<p class="faint" style="margin:0">Sending straight to Figma needs DS Studio running with <code>npm run web:serve</code>. Opened as a file, download the library and load it in the plugin instead.</p>`}</div>`;
}
const TYPE_COUNT = 9;
export function deliver(p: MP): View {
  const m = p.mvp;
  return {
    main: `${m.delivered ? stageBanner('approved', 'Delivered', `${p.client} reached M3 Defined. Phase 2 takes it to adoption.`) : stageBanner('ready', 'Six deliverables ready', 'Download them, then mark the project delivered.', btn('pri', 'Mark as delivered', { 'data-action': 'deliver' }))}
    ${figmaCard(p)}
    <div class="g2">${DELIVERABLES.map((x, i) => `<div class="card" style="display:grid;gap:8px"><span class="hrow"><span class="rk">${i + 1}</span>${badge('ok', 'Ready')}</span><b>${esc(x.name)}</b><span class="faint">${esc(x.desc)}</span><div>${btn('sec', x.file, { 'data-action': 'download', 'data-arg': x.id }, 'file')}</div></div>`).join('')}</div>
    <div class="card" style="display:grid;gap:10px;opacity:.85"><div class="hrow">${title('Phase 2 · M3 → M4 Adoption')}${badge('neutral', 'Later')}</div><p class="faint" style="margin:0">Roll out to more pages, sync with Figma libraries and code, and uplift the client’s existing Figma kits.</p><div>${btn('sec', 'Preview: uplift an existing Figma library', { 'data-action': 'open-uplift' }, 'refresh')}</div></div>`,
    panel: `${title('Out of scope for Phase 1')}${['Accessibility auditing', 'UX analytics', 'Regulatory compliance validation', 'Code generation', 'Two-way Figma sync', 'DesignOps automation'].map((x) => `<span class="faint" style="font-size:13px">${esc(x)}</span>`).join('')}
      <div class="grow"></div><div class="btns">${btn('sec', 'Download all', { 'data-action': 'download-all' }, 'file')}</div>`,
  };
}

// ---------------------------------------------------------------- activity (0.4)
export function activity(p: Project): string {
  const lines = isMvp(p) ? p.mvp.log : isUplift(p) ? [] : [];
  return `<div class="scrim" data-action="activity-close"></div><aside class="drawer" aria-label="Activity"><div class="hrow" style="margin-bottom:16px"><h2 class="t">Activity</h2>${btn('ghost', 'Close', { 'data-action': 'activity-close' }, 'x')}</div>
    <div class="card">${lines.length ? lines.map((x) => `<div class="hrow" style="padding:6px 0;border-top:1px solid var(--line)"><span class="faint">${esc(x.text)}</span><span class="faint" style="font-size:12px">${esc(x.at)}</span></div>`).join('') : '<span class="faint">Nothing yet.</span>'}</div></aside>`;
}
