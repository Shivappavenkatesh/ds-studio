/**
 * Screens of the Build New flow, matching "DS Studio — Product UI · Build new" in Figma:
 * 01 Details · 02 Channels · 03 Intake · 04 Brand DNA · 05 Color · 06 Type · Space/Shape/Motion
 * · 07–09 Components/Docs (stage2.ts) · 10 Handoff, plus the dashboard and activity drawer.
 */

export * from './stage2.ts';

import type { ChannelId, DSModel, ModeId, SemanticToken } from '#model';
import { MIN_RATIO } from '#engines';
import { reportToMarkdown, type Finding } from '#knowledge';
import { toCSS, toDTCG, type BuildResult } from '#pipeline';
import { badge, btn, checkbox, colorInput, esc, field, icon, iconBox, seg, slider, stageBanner, swatch } from './ui.ts';
import { runProject, type Outcome } from './engine.ts';
import { CHANNEL_META, F_TABS, STAGES, channelLabel, isUplift, type AppState, type FTab, type Project } from './state.ts';
import { SAMPLE_SCAN, healthScore, planCounts, progress, projectedScore, totalBatches, upliftResume } from './uplift.ts';
import { LIKES, rankedSources, shortUrl, sourceLabel, type ExtraKind, type ExtraSource } from '../../playground/src/presets.ts';

export interface View {
  main: string;
  panel?: string;
  sub?: string;
}
export interface UIState {
  previewMode: ModeId;
  goldenChannel: ChannelId | null;
  goldenTab: 'matrix' | 'anatomy' | 'sizes' | 'tokens' | 'a11y';
  docPage: string;
  docChannel: ChannelId | 'all';
  notify: 'batch' | 'done';
  /** Source type picked in Intake's "Add a source" card. */
  addKind: ExtraKind;
  /** Intake rows and inspiration cards whose "Edit values" is open. */
  openSrc: string[];
  /** The golden Button is being built (the Working banner on Components). */
  working?: boolean;
  /** Components' "Reopen" confirm card is showing. */
  confirmReopen?: boolean;
}

export const exportText: Record<string, string> = {};

// ---------------------------------------------------------------- helpers
const hexOf = (m: DSModel, n: string) => m.tokens.primitives.find((p) => p.name === n)?.hex ?? '#FF00FF';
const sem = (m: DSModel, n: string, mode: ModeId) => {
  const t = m.tokens.semantic.find((x) => x.name === n);
  return t ? hexOf(m, t.modes[mode]) : '#FF00FF';
};
const textOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.55 ? '#000' : '#fff';
};
export const fam = (f: string, fb: string) => `'${f.replace(/'/g, '')}', ${fb}`;
const pct = (v: number, max: number) => `${Math.max(2, Math.min(100, (v / max) * 100))}%`;
const failed = (r: BuildResult, ids: (id: string) => boolean): Finding[] => r.report.findings.filter((f) => !f.passed && ids(f.ruleId));
const sevTone = (f: Finding) => (f.severity === 'error' ? 'bad' : f.severity === 'warning' ? 'warn' : 'neutral') as 'bad' | 'warn' | 'neutral';
export const needsModel = (out: Outcome): View => ({
  main: `<div class="card"><h3>Resolve intake first</h3><p class="muted">This step needs a reconciled brand. ${out.kind === 'intake' ? esc(out.message) : out.kind === 'error' ? esc(out.message) : ''}</p>${btn('pri', 'Go to intake', { 'data-route': 'intake' })}</div>`,
});
function bar(v: number, max: number, color = 'var(--brand)'): string {
  return `<span style="display:block;height:10px;border-radius:5px;background:var(--subtle)"><i style="display:block;height:10px;border-radius:5px;width:${pct(v, max)};background:${color}"></i></span>`;
}
function approveBlock(done: boolean, action: string, arg: string, label: string, blockedBy: Finding[]): string {
  if (done) return `<div class="note info">${icon('check', 16)}<span><b>Approved.</b> Editing anything here reopens this step.</span></div>`;
  const blocked = blockedBy.filter((f) => f.severity === 'error');
  return `${blocked.length ? `<div class="note bad">${icon('alert', 16)}<span><b>${blocked.length} standards error${blocked.length > 1 ? 's' : ''}</b> block approval.</span></div>` : ''}
  <div class="btns">${btn('pri', label, { 'data-action': action, 'data-arg': arg, disabled: blocked.length > 0 })}</div>`;
}

// ---------------------------------------------------------------- dashboard
export type DashFilter = 'all' | 'build' | 'uplift' | 'needs';
export interface NeedItem {
  kind: 'wait' | 'fyi';
  title: string;
  desc: string;
}

/** What a project needs from the designer: a decision ("wait") or a heads-up ("fyi"). Empty while it runs on its own. */
export function needsOf(p: Project): NeedItem[] {
  if (isUplift(p)) {
    const u = p.uplift;
    if (u.published) return [];
    const at = upliftResume(u);
    const c = planCounts(SAMPLE_SCAN, u.decisions);
    const out: NeedItem[] = [];
    if (at === 'connect') out.push({ kind: 'wait', title: 'Connect and scan the library', desc: `${u.file} · read-only until you approve a plan` });
    if (at === 'report') out.push({ kind: 'wait', title: 'Review the gap report', desc: `Health ${healthScore(SAMPLE_SCAN)} / 100 · ${SAMPLE_SCAN.findings.length} findings` });
    if (at === 'plan') out.push({ kind: 'wait', title: c.needs ? `Decide ${c.needs} color mapping${c.needs === 1 ? '' : 's'}` : 'Approve the uplift plan', desc: c.needs ? 'Low-confidence matches in the uplift plan' : `${c.mapped} values → ${c.tokens} tokens` });
    if (at === 'apply' && u.paused) out.push({ kind: 'wait', title: 'Applying is paused', desc: `Batch ${u.applied + 1} of ${totalBatches(SAMPLE_SCAN)} · resume or undo` });
    if (at === 'verify') out.push({ kind: 'wait', title: 'Verify and publish', desc: `Health ${healthScore(SAMPLE_SCAN)} → ${projectedScore(SAMPLE_SCAN)} · migration log ready` });
    if (u.applied > 0 && SAMPLE_SCAN.skipped.length)
      out.push({ kind: 'fyi', title: `${SAMPLE_SCAN.skipped.length} layers skipped`, desc: `Missing font “Graphik” · review after phase ${Math.min(2, SAMPLE_SCAN.phases.length)}` });
    return out;
  }
  if (p.published) return [];
  const next = STAGES.find((x) => !p.approved.includes(x.id));
  if (!next) return [{ kind: 'wait', title: 'Publish v1.0', desc: 'Library, tokens and docs are approved' }];
  if (next.id === 'foundations') {
    const tab = F_TABS.find((t) => !p.fApproved.includes(t.id)) ?? F_TABS[0]!;
    const desc: Record<FTab, string> = {
      color: `Color roles and contrast across ${p.channels.length} channels`,
      type: `Type scale ×${p.typeRatio} across ${p.channels.length} channels`,
      space: 'Spacing scale and density',
      shape: 'Radius and control heights',
      motion: 'Durations and easing',
    };
    return [{ kind: 'wait', title: `Approve Foundations · ${tab.label}`, desc: desc[tab.id] }];
  }
  const desc: Record<string, string> = {
    setup: 'Pick channels and the starting kit',
    intake: 'Confirm sources and resolve conflicts',
    dna: 'Confirm personality, typefaces and voice',
    components: p.planApproved ? 'Review the golden Button' : 'Check the plan and start with Button',
    docs: 'Review the generated docs pages',
    handoff: 'Publish v1.0',
  };
  return [{ kind: 'wait', title: next.id === 'handoff' ? 'Publish v1.0' : `Approve ${next.label}`, desc: desc[next.id] ?? '' }];
}

function cardFor(p: Project, out: Outcome | null): { line: string; pct: number; color: string; meta: string; status: string } {
  if (isUplift(p)) {
    const u = p.uplift;
    const at = upliftResume(u);
    const pr = progress(SAMPLE_SCAN, u.applied);
    const c = planCounts(SAMPLE_SCAN, u.decisions);
    const before = healthScore(SAMPLE_SCAN);
    const after = projectedScore(SAMPLE_SCAN);
    const short = esc(u.file.split(' — ')[1] ?? u.file);
    if (u.published) return { line: `Published · health ${after} / 100`, pct: 100, color: 'var(--ok)', meta: esc(u.duplicate), status: badge('ok', 'Published') };
    if (at === 'connect') return { line: 'Connect + scan · not scanned yet', pct: 2, color: 'var(--brand)', meta: short, status: badge('warn', 'Needs your approval') };
    if (at === 'apply') {
      const phase = SAMPLE_SCAN.phases.findIndex((x) => x.id === pr.current?.id) + 1;
      const left = Math.max(1, Math.round((pr.total - pr.applied) * 0.25));
      return { line: `Applying phase ${phase} of ${SAMPLE_SCAN.phases.length} · ${pr.pct}%`, pct: pr.pct, color: 'var(--brand)', meta: `Plugin connected · ~${left} min left`, status: u.paused ? badge('warn', 'Paused') : badge('info', 'Running') };
    }
    if (at === 'verify') return { line: `Verify · health ${after} / 100`, pct: after, color: 'var(--ok)', meta: `${short} · all batches verified`, status: badge('warn', 'Needs your approval') };
    return {
      line: at === 'report' ? `Gap report · health ${before} / 100` : `Plan · health ${before} / 100`,
      pct: before,
      color: `var(--${before >= 75 ? 'ok' : before >= 50 ? 'warn' : 'bad'})`,
      meta: `${short} · ${SAMPLE_SCAN.pages} pages scanned`,
      status: c.needs ? badge('warn', `${c.needs} decision${c.needs === 1 ? '' : 's'}`) : badge('warn', 'Needs your approval'),
    };
  }
  const st = out?.kind === 'ok' ? out.res.report.summary : null;
  const meta = `${p.channels.length} channels · updated ${esc(p.updated)}`;
  if (p.published) {
    const pages = out?.kind === 'ok' ? out.res.docs.counts.pages : 0;
    return { line: 'Published v1.0 · docs live', pct: 100, color: 'var(--ok)', meta: `ds.${esc(p.client.toLowerCase().split(/\s+/)[0] ?? 'client')}.com · ${pages} pages`, status: badge('ok', 'Published') };
  }
  const i = STAGES.findIndex((x) => !p.approved.includes(x.id));
  const stage = STAGES[i] ?? STAGES[STAGES.length - 1]!;
  const tab = stage.id === 'foundations' ? F_TABS.find((t) => !p.fApproved.includes(t.id)) : undefined;
  const status = out?.kind === 'intake' ? badge('warn', 'Needs your decision') : st?.errors ? badge('bad', `${st.errors} error${st.errors === 1 ? '' : 's'}`) : badge('warn', 'Needs your approval');
  return { line: `Stage ${i + 1} / ${STAGES.length} · ${esc(stage.label)}${tab ? ` · approve ${esc(tab.label)}` : ''}`, pct: ((i + 1) / STAGES.length) * 100, color: 'var(--brand)', meta, status };
}

export function dashboard(s: AppState, filter: DashFilter = 'all'): View {
  const rows = s.projects.map((p) => ({ p, out: isUplift(p) ? null : runProject(p), needs: needsOf(p) }));
  const errs = rows.reduce((n, r) => n + (r.out?.kind === 'ok' ? r.out.res.report.summary.errors : 0), 0);
  const waiting = rows.filter((r) => r.needs.some((x) => x.kind === 'wait'));
  const count: Record<DashFilter, number> = { all: rows.length, build: rows.filter((r) => !isUplift(r.p)).length, uplift: rows.filter((r) => isUplift(r.p)).length, needs: waiting.length };
  const shown = rows.filter((r) => (filter === 'build' ? !isUplift(r.p) : filter === 'uplift' ? isUplift(r.p) : filter === 'needs' ? r.needs.some((x) => x.kind === 'wait') : true));
  const card = ({ p, out }: (typeof rows)[number]) => {
    const up = isUplift(p);
    const c = cardFor(p, out);
    return `<button type="button" class="card pcard" data-action="open" data-arg="${esc(p.id)}" data-mode="${up ? 'uplift' : 'build'}">
      <span class="hrow"><span class="pcl"><span class="cl" style="background:${esc(p.colors.primary)}">${esc(p.client.slice(0, 1))}</span><b>${esc(p.client)}</b></span>${up ? badge('info', 'Uplift') : badge('brand', 'Build new')}</span>
      <span class="muted">${c.line}</span>
      <span class="pbar"><i style="width:${Math.max(2, Math.min(100, c.pct))}%;background:${c.color}"></i></span>
      <span class="hrow"><span class="faint">${c.meta}</span>${c.status}</span></button>`;
  };
  const chips = (['all', 'build', 'uplift', 'needs'] as DashFilter[])
    .map((f) => `<button type="button" class="chip" data-seg="dashFilter" data-v="${f}" aria-pressed="${filter === f}">${{ all: 'All', build: 'Build new', uplift: 'Uplift', needs: 'Needs me' }[f]} · ${count[f]}</button>`)
    .join('');
  const items = rows.flatMap((r) => r.needs.map((n) => ({ p: r.p, n }))).sort((a, b) => (a.n.kind === b.n.kind ? 0 : a.n.kind === 'wait' ? -1 : 1));
  return {
    main: `<div class="hrow"><div><h2 class="t">Clients</h2><p class="lead">${s.projects.length} design systems · Studio Nord · sample clients are fictional</p></div><div class="btns">${btn('sec', 'Import a Figma library', { 'data-action': 'import-library' })}${btn('pri', 'New client project', { 'data-route': 'new' })}</div></div>
    <div class="g4">${[
      ['Active projects', String(s.projects.length), ''],
      ['Awaiting your approval', String(waiting.length), 'warn'],
      ['Standards errors', String(errs), errs ? 'bad' : 'ok'],
      ['Published', String(s.projects.filter((p) => p.published).length), 'ok'],
    ]
      .map(([l, v, c]) => `<div class="card stat"><span class="muted">${l}</span><div class="${c}">${v}</div></div>`)
      .join('')}</div>
    <div class="chips" role="group" aria-label="Filter projects">${chips}</div>
    ${shown.length ? `<div class="pcards">${shown.map(card).join('')}</div>` : '<div class="card"><span class="faint">No projects match this filter.</span></div>'}`,
    panel: `<h3 style="font:600 20px/28px Inter;margin:0">Needs you</h3>
      <div class="needs">${
        items.length
          ? items.map(({ p, n }) => `<button type="button" class="card need" data-action="open" data-arg="${esc(p.id)}" data-need="${n.kind}"><span class="hrow"><span class="faint">${esc(p.client)}</span>${n.kind === 'wait' ? badge('warn', 'Waiting on you') : badge('info', 'FYI')}</span><b>${esc(n.title)}</b><span class="muted">${esc(n.desc)}</span></button>`).join('')
          : '<span class="faint">Nothing waiting on you.</span>'
      }</div>
      <div class="grow"></div>
      <div class="note info">${icon('sparkles', 16)}<span>Agents keep working while you’re away. You’re only notified when something can move forward with you.</span></div>`,
  };
}

// ---------------------------------------------------------------- 01 details
export function details(p: Project): View {
  const team = [
    ['AS', 'Ananya Shah', 'Designer · Owner', 'neutral', 'Runs all stages'],
    ['RM', 'Rohan Mehta', 'Design lead', 'warn', 'Co-approves DNA, Golden, Handoff'],
    ['MI', 'Meera Iyer', 'Account manager', 'neutral', 'View only'],
  ] as const;
  return {
    main: `<div class="card" style="max-width:760px;width:100%;justify-self:center;display:grid;gap:22px;padding:32px;box-shadow:var(--shadow)">
      <div><h2 class="t">Project details</h2><p class="lead">Tell us who this system is for. You can change everything later.</p></div>
      <div class="g2">${field('client', 'Client', p.client, { 'data-k': 'client' })}${field('project', 'Project name', p.project, { 'data-k': 'project' })}</div>
      <div class="fld"><span class="lbl">Client logo</span><div class="opt" style="cursor:default;align-items:center"><span class="cl" style="width:40px;height:40px;background:${esc(p.colors.primary)}">${esc(p.client.slice(0, 1))}</span><span style="flex:1"><b>${esc(p.client.toLowerCase().replace(/\W+/g, '-'))}-logo.svg</b><br><span class="faint">Used in docs, reports and as a color source</span></span></div></div>
      <div class="fld"><span class="lbl">Start from</span><div class="g2">${(
        [
          ['ds', 'DS Studio base', 'Our tested component architecture', ''],
          ['house', 'Studio Nord house kit', 'Your agency’s naming, structure and starter components', 'Agency kit'],
        ] as const
      )
        .map(([v, t, d, b]) => `<button type="button" class="opt ${p.base === v ? 'on' : ''}" data-action="base" data-arg="${v}">${checkbox(p.base === v)}<span><b>${t}</b> ${b ? badge('info', b) : ''}<br><span class="faint">${d}</span></span></button>`)
        .join('')}</div></div>
      <div class="fld"><span class="lbl">Team & approvals <span class="faint">· sample team</span></span>${team
        .map(([i, n, r, t, a]) => `<div class="opt" style="cursor:default;align-items:center;padding:10px 12px"><span class="av">${i}</span><span style="flex:1"><b>${n}</b><br><span class="faint">${r}</span></span>${badge(t, a)}</div>`)
        .join('')}</div>
      <div class="hrow"><span class="faint">Step 1 of 2 · Next: choose channels</span><div class="btns">${btn('sec', 'Cancel', { 'data-route': 'projects' })}${btn('pri', 'Continue to channels', { 'data-route': 'channels' })}</div></div>
    </div>`,
  };
}

// ---------------------------------------------------------------- 02 channels
export function channels(p: Project, out: Outcome): View {
  const groups = ['PRODUCT UI', 'MARKETING', 'PHYSICAL'] as const;
  const cards = groups
    .map((g) => {
      const items = Object.entries(CHANNEL_META).filter(([, m]) => m.group === g);
      return `<div style="display:grid;gap:10px"><span class="faint" style="font-weight:600;letter-spacing:.06em">${g}</span><div class="g4">${items
        .map(([id, m]) => {
          const on = p.channels.includes(id as ChannelId);
          const primary = p.primary === id;
          return `<div class="opt ${on ? 'on' : ''}" style="flex-direction:column;gap:8px" role="button" tabindex="${m.ready ? 0 : -1}" aria-disabled="${!m.ready}" ${m.ready ? `data-action="channel" data-arg="${id}"` : ''}>
            <span class="hrow" style="width:100%">${iconBox(m.icon)}${m.ready ? checkbox(on) : badge('neutral', 'Later')}</span>
            <span><b>${m.label}</b> ${primary ? badge('brand', 'Primary') : ''}</span>
            <span class="faint">${m.desc}</span>
            ${on && !primary ? `<button type="button" class="btn ghost" style="height:28px;padding:0;justify-content:flex-start" data-action="primary" data-arg="${id}">Make primary</button>` : ''}
          </div>`;
        })
        .join('')}</div></div>`;
    })
    .join('');
  const r = out.kind === 'ok' ? out.res : null;
  const typeChannels = p.channels.filter((c) => CHANNEL_META[c]?.ready);
  const rows: [string, string, string][] = [
    ['droplet', 'Foundations', `Light and dark modes for every color token${p.channels.includes('email') ? '; email gets a web-safe palette' : ''}`],
    ['type', `Type scales · ${typeChannels.length}`, typeChannels.map((c) => channelLabel(c)).join(' · ')],
    ['layers', 'Figma library', r ? `${r.ops.summary.total} operations · Type collection gets one mode per channel` : 'Resolve intake to estimate'],
    ['box', 'Components', 'Phase 2 · core set plus channel variants'],
  ];
  return {
    main: `<div><h2 class="t">Where will ${esc(p.client)}’s design system live?</h2><p class="lead">Pick every channel it must serve. You can add channels later — only the affected parts re-run.</p></div>${cards}`,
    panel: `<h3 style="font:600 16px/24px Inter;margin:0">What your channels change</h3>
      <div class="btns">${p.channels.map((c) => badge('brand', channelLabel(c) + (c === p.primary ? ' · primary' : ''))).join('')}</div>
      ${rows.map(([ic, t, d]) => `<div style="display:flex;gap:12px">${iconBox(ic)}<span><b>${esc(t)}</b><br><span class="faint">${esc(d)}</span></span></div>`).join('')}
      <div class="note info">${icon('sparkles', 16)}<span>The primary channel sets the base scale; other channels are derived from it and reviewed side by side.</span></div>
      <div class="grow"></div>
      <div class="btns" style="justify-content:flex-end">${btn('sec', 'Back', { 'data-route': 'details' })}${btn('pri', 'Continue to intake', { 'data-action': 'approve-setup' })}</div>`,
  };
}

// ---------------------------------------------------------------- 03 intake
// Matches "03 Intake · v2" in Figma: compact ranked rows (what was read, at a glance), type
// tiles under the dropzone, and an Inspirations section. Phase 0 has no parsers yet, so each
// row's "Edit values" opens the fields the PDF, website and kit parsers will fill in Phase 1.
const KIND_META: Record<ExtraKind, { label: string; icon: string; desc: string; url: string; accept: string; files: string }> = {
  brandbook: { label: 'Brand book', icon: 'book', desc: 'PDF · logo sheet', url: 'Link to a hosted brand book PDF', accept: '.pdf,.svg,image/*', files: 'PDF, SVG or images' },
  website: { label: 'Website', icon: 'globe', desc: 'Paste any URL', url: 'https://client.com', accept: '', files: '' },
  uikit: { label: 'Old DS / UI kit', icon: 'layers', desc: 'Figma · Sketch · XD', url: 'Figma or Storybook link', accept: '.fig,.sketch,.xd,.pdf,.zip,image/*', files: 'Figma, Sketch, XD, PDF, ZIP or screenshots' },
  inspiration: { label: 'Inspiration', icon: 'sparkles', desc: 'Sites, apps, images', url: 'https://site-they-like.com', accept: 'image/*,.pdf', files: 'images or PDF' },
};
const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const link = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
const HEX6 = /^#[0-9A-F]{6}$/i;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** "6 colors · Fraunces, Inter": what a source contributes, as the row's meta line says it. */
function readout(colors: string[], fonts: string[]): string {
  const bits = [];
  if (colors.length) bits.push(plural(colors.length, 'color'));
  if (fonts.length) bits.push(fonts.map(esc).join(', '));
  return bits.join(' · ');
}

/** Where a source lives: a link for URLs, the size for files. */
function origin(x: ExtraSource): string {
  return x.url ? link(x.url, shortUrl(x.url)) : x.file ? esc(kb(x.file.size)) : '';
}

interface Row {
  id: string;
  rank: number;
  icon: string;
  name: string;
  meta: string;
  colors: string[];
  status: string;
  actions: string;
  /** Values form, shown under the row when "Edit values" is open. */
  body: string;
  open: boolean;
  /** Added brand sources can be dragged to a new rank; the brand book and website keep 1 and 2. */
  movable: boolean;
}

function srow(r: Row): string {
  const sw = r.colors.length ? `<span class="sws" aria-label="${esc(r.colors.join(', '))}">${r.colors.map((c) => `<i style="background:${esc(c)}"></i>`).join('')}</span>` : '';
  const edit = btn('ghost', r.open ? 'Done' : 'Edit values', { 'data-action': 'src-edit', 'data-arg': r.id, 'aria-expanded': String(r.open), 'aria-controls': `vals-${r.id}` }, r.open ? 'check' : 'pencil');
  return `<div class="srow ${r.open ? 'open' : ''}" data-row="${esc(r.id)}" ${r.movable ? `draggable="true" data-drag="${esc(r.id)}"` : ''}>
    <div class="sh"><span class="grip" ${r.movable ? 'title="Drag to change trust"' : 'title="Fixed rank"'}>${r.movable ? icon('grip', 14) : ''}</span><span class="rk">${r.rank}</span>${iconBox(r.icon)}
      <span class="sm"><b class="clip">${esc(r.name)}</b><span class="faint">${r.meta}</span></span>
      ${sw}${r.status}<span class="sa">${r.actions}${edit}</span></div>
    ${r.open ? `<div class="sb" id="vals-${esc(r.id)}">${r.body}</div>` : ''}</div>`;
}

function sigField(x: ExtraSource, role: 'primary' | 'accent' | 'display' | 'ui'): string {
  const v = x.signals?.[role] ?? '';
  const id = `sig-${x.id}-${role}`;
  const label = role === 'primary' ? 'Primary color' : role === 'accent' ? 'Accent color' : role === 'display' ? 'Display typeface' : 'UI typeface';
  const color = role === 'primary' || role === 'accent';
  const lead = color ? (v ? swatch(v, 36, 8) : `<span class="sw empty" aria-hidden="true"></span>`) : '';
  return `<div class="fld"><label for="${id}">${label}</label><div class="${color ? 'colr' : ''}">${lead}<input type="text" id="${id}" value="${esc(v)}" data-src="${esc(x.id)}" data-f="signals.${role}" placeholder="${color ? '#RRGGBB' : 'Not found'}" spellcheck="false" ${color ? 'maxlength="7"' : ''}></div></div>`;
}

function addedRow(x: ExtraSource, rank: number, first: boolean, last: boolean, open: boolean): Row {
  const m = KIND_META[x.kind];
  const colors = [x.signals?.primary, x.signals?.accent].filter((c): c is string => !!c && HEX6.test(c));
  const fonts = [x.signals?.display, x.signals?.ui].map((f) => f?.trim()).filter((f): f is string => !!f);
  const read = readout(colors, fonts);
  const meta = [esc(m.label), origin(x), read || 'no values yet', x.note ? `“${esc(x.note)}”` : ''].filter(Boolean).join(' · ');
  const actions = `${btn('ghost', '', { 'data-action': 'src-up', 'data-arg': x.id, disabled: first, 'aria-label': `Move ${x.name} up`, title: 'Move up' }, 'arrow-up')}${btn('ghost', '', { 'data-action': 'src-down', 'data-arg': x.id, disabled: last, 'aria-label': `Move ${x.name} down`, title: 'Move down' }, 'arrow-down')}${btn('ghost', '', { 'data-action': 'src-remove', 'data-arg': x.id, 'aria-label': `Remove ${x.name}`, title: 'Remove' }, 'x')}`;
  return {
    id: x.id,
    rank,
    icon: x.file && !x.url ? (x.kind === 'uikit' && !/\.(fig|sketch|xd)$/i.test(x.file.name) ? 'file' : m.icon) : m.icon,
    name: x.name,
    meta,
    colors,
    status: read ? badge('ok', 'Values added') : badge('neutral', 'Reference'),
    actions,
    open,
    movable: true,
    body: `<div><span class="lbl">Values in this source</span> <span class="faint">· leave blank if it doesn’t define them. Phase 1 reads these for you.</span></div>
      <div class="g4">${sigField(x, 'primary')}${sigField(x, 'accent')}${sigField(x, 'display')}${sigField(x, 'ui')}</div>
      ${field(`note-${x.id}`, 'Note', x.note ?? '', { 'data-src': x.id, 'data-f': 'note', placeholder: x.kind === 'uikit' ? 'e.g. 2021 kit, buttons and forms still in use' : 'Anything the team should know' })}`,
  };
}

function inspirationCard(x: ExtraSource, open: boolean): string {
  const likes = x.likes ?? [];
  const media = x.thumb ? `<img class="thumb" src="${esc(x.thumb)}" alt="">` : `<span class="thumb">${icon(x.url ? 'globe' : x.file?.type.startsWith('image/') ? 'image' : 'file', 24)}</span>`;
  const kind = x.url ? 'Website · linked' : x.file ? `${x.file.type.startsWith('image/') ? 'Screenshot' : 'File'} · ${kb(x.file.size)}` : 'Reference';
  const name = x.url ? link(x.url, x.name) : esc(x.name);
  const summary = `<div class="likes"><span class="faint">They like</span>${likes.length ? likes.map((l) => badge('brand', l)).join('') : '<span class="faint">— not set</span>'}</div>
    ${x.note ? `<span class="muted" style="font-size:13px">“${esc(x.note)}”</span>` : ''}`;
  const editor = `<div class="fld"><span class="lbl">They like its</span><div class="btns">${LIKES.map((l) => `<button type="button" class="chip" aria-pressed="${likes.includes(l)}" data-action="src-like" data-arg="${esc(x.id)}|${l}">${l}</button>`).join('')}</div></div>
    ${field(`note-${x.id}`, 'What stands out', x.note ?? '', { 'data-src': x.id, 'data-f': 'note', placeholder: 'e.g. calm whitespace, bold photography' })}`;
  return `<div class="card insp" data-row="${esc(x.id)}">${media}
    <div class="hrow" style="flex-wrap:nowrap;align-items:flex-start"><span style="min-width:0"><b class="clip">${name}</b><span class="faint">${esc(kind)}</span></span>
      <span class="sa">${btn('ghost', '', { 'data-action': 'src-edit', 'data-arg': x.id, 'aria-expanded': String(open), 'aria-label': `${open ? 'Done editing' : 'Edit'} ${x.name}`, title: open ? 'Done' : 'Edit' }, open ? 'check' : 'pencil')}${btn('ghost', '', { 'data-action': 'src-remove', 'data-arg': x.id, 'aria-label': `Remove ${x.name}`, title: 'Remove' }, 'x')}</span></div>
    ${open ? editor : summary}</div>`;
}

/** Dropzone, type tiles and the link/upload row. The picked type decides what a drop or a link becomes. */
function addSource(kind: ExtraKind): string {
  const m = KIND_META[kind];
  const tiles = (Object.keys(KIND_META) as ExtraKind[])
    .map((k) => `<button type="button" class="opt tile ${k === kind ? 'on' : ''}" data-action="add-kind" data-arg="${k}" aria-pressed="${k === kind}">${iconBox(KIND_META[k].icon)}<span><b>${KIND_META[k].label}</b><br><span class="faint">${KIND_META[k].desc}</span></span></button>`)
    .join('');
  const upload = m.accept ? `<label class="btn">${icon('upload', 16)}Upload<input type="file" hidden multiple accept="${esc(m.accept)}" data-upload="${kind}"></label>` : '';
  return `<div class="dropz drop" data-drop>
      <div class="dz">${iconBox('upload', 40)}<span style="min-width:0"><b>Drop brand books, old UI kits, screenshots or inspiration</b><br><span class="faint">PDF, SVG, PNG, ZIP, .fig, .sketch, .xd — or paste a website, Figma or Storybook link · up to 200 MB</span></span></div>
      <div class="addrow"><input type="url" id="add-url" placeholder="${esc(m.url)}" aria-label="${esc(m.label)} link" data-enter="add-link">${btn('pri', 'Add', { 'data-action': 'add-link' }, 'plus')}${upload}</div>
      <span class="faint">Adding as <b>${esc(m.label)}</b>${m.accept ? ` · ${esc(m.files)}` : ' · each site becomes its own ranked source'}. Design files (.fig, .sketch, .xd) always count as an old UI kit.</span>
    </div>
    <div class="g4">${tiles}</div>`;
}

export function intake(p: Project, out: Outcome, ui: UIState): View {
  const conflicts = out.kind === 'intake' || out.kind === 'ok' ? out.conflicts : [];
  const open = out.kind === 'intake' ? out.conflicts.length : 0;
  const isOpen = (id: string) => ui.openSrc.includes(id);
  const ranked = rankedSources(p);
  const brandExtras = ranked.filter((r) => r.extra && r.rank !== null);
  const insp = (p.sources ?? []).filter((x) => x.kind === 'inspiration');

  const bookColors = (['primary', 'accent', 'neutral', 'ink'] as const).map((k) => p.colors[k]);
  const book: Row = {
    id: 'src-book',
    rank: 1,
    icon: 'file',
    name: ranked[0]?.name ?? '',
    meta: ['Brand book', p.bookFile ? esc(kb(p.bookFile.size)) : 'sample values — upload the real PDF', readout(bookColors, [p.fonts.display, p.fonts.ui])].join(' · '),
    colors: bookColors,
    status: badge('ok', 'Read'),
    actions: `<label class="btn ghost" title="${p.bookFile ? 'Replace the PDF' : 'Upload the brand book PDF'}">${icon('upload', 16)}${p.bookFile ? 'Replace' : 'Upload PDF'}<input type="file" hidden accept=".pdf,image/*" data-upload="book"></label>`,
    open: isOpen('src-book'),
    movable: false,
    body: `<div class="g4">${(['primary', 'accent', 'neutral', 'ink'] as const).map((k) => `<div class="fld"><span class="lbl">${k[0]?.toUpperCase()}${k.slice(1)}</span>${colorInput(`colors.${k}`, p.colors[k], k)}</div>`).join('')}</div>
      <div class="g2">${field('fd', 'Display typeface', p.fonts.display, { 'data-k': 'fonts.display' })}${field('fu', 'UI & body typeface', p.fonts.ui, { 'data-k': 'fonts.ui' })}</div>`,
  };
  const site: Row = {
    id: 'src-web',
    rank: 2,
    icon: 'globe',
    name: ranked[1]?.name ?? '',
    meta: ['Website', p.siteUrl ? link(p.siteUrl, shortUrl(p.siteUrl)) : 'add the address', readout([p.webPrimary], [])].join(' · '),
    colors: [p.webPrimary],
    status: badge('ok', 'Read'),
    actions: '',
    open: isOpen('src-web'),
    movable: false,
    body: `<div class="g2">${field('site-url', 'Website address', p.siteUrl ?? '', { 'data-k': 'siteUrl', placeholder: 'https://client.com' }, 'url')}<div class="fld"><span class="lbl">Primary color used on the site</span>${colorInput('webPrimary', p.webPrimary, 'website primary')}</div></div>`,
  };
  const rows = [book, site, ...brandExtras.map((r, i) => addedRow(r.extra as ExtraSource, r.rank as number, i === 0, i === brandExtras.length - 1, isOpen(r.id)))];

  const notes = out.kind === 'ok' ? out.res.notes.filter((n) => n.includes('merged')) : [];
  const conflictCard = (c: (typeof conflicts)[number]) => {
    const chosen = p.resolutions[c.id] ?? c.resolved;
    const on = (v: string) => (chosen ?? '').toUpperCase() === v.toUpperCase();
    const choices =
      c.kind === 'color'
        ? `<div class="ctiles">${c.candidates
            .map((x) => `<button type="button" class="opt ctile ${on(x.value) ? 'on' : ''}" aria-pressed="${on(x.value)}" data-action="resolve" data-arg="${esc(c.id)}|${esc(x.value)}">${swatch(x.value, 36, 6)}<b>${esc(x.value)}</b><span class="faint clip" title="${esc(sourceLabel(p, x.sourceId))}">${esc(sourceLabel(p, x.sourceId))}</span></button>`)
            .join('')}</div>`
        : `<div style="display:grid;gap:8px">${c.candidates
            .map((x) => `<button type="button" class="opt ${on(x.value) ? 'on' : ''}" style="align-items:center;padding:10px" aria-pressed="${on(x.value)}" data-action="resolve" data-arg="${esc(c.id)}|${esc(x.value)}">${checkbox(on(x.value))}<span style="min-width:0"><b style="font:600 16px ${esc(fam(x.value, 'Georgia, serif'))}">Aa</b> <b>${esc(x.value)}</b><br><span class="faint">${esc(sourceLabel(p, x.sourceId))}</span></span></button>`)
            .join('')}</div>`;
    return `<div class="card" style="display:grid;gap:10px;padding:14px;${chosen ? '' : 'border-color:var(--warn)'}"><div class="hrow"><b>${c.kind === 'color' ? 'Color' : 'Typeface'} · ${esc(c.role)}</b>${chosen ? badge('ok', 'Resolved') : badge('warn', 'Decide')}</div>
      ${choices}<span class="faint">${esc(c.note ?? '')}</span></div>`;
  };

  return {
    main: `<div class="hrow"><div><h2 class="t">Brand sources</h2><p class="lead">Ranked by trust — drag or use ↑ ↓ to reorder. Higher sources win conflicts; inspirations never do.</p></div>${btn('sec', 'Add link', { 'data-action': 'add-focus' }, 'plus')}</div>
      ${addSource(ui.addKind)}
      <div class="srows">${rows.map(srow).join('')}</div>
      <div class="note info">${icon('sparkles', 16)}<span><b>Phase 0:</b> files and links are kept as references. Open <b>Edit values</b> on a row to type what the PDF, website and kit parsers will read in Phase 1. Every change re-runs intake.</span></div>
      <div class="hrow"><div><h3 style="margin:0">Inspirations · ${insp.length}</h3><p class="faint" style="margin:4px 0 0">What the client likes. Guides Brand DNA; never sets brand colors or typefaces.</p></div>${btn('sec', 'Add inspiration', { 'data-action': 'add-inspiration' }, 'plus')}</div>
      ${insp.length ? `<div class="g3">${insp.map((x) => inspirationCard(x, isOpen(x.id))).join('')}</div>` : `<div class="card faint" style="text-align:center;border-style:dashed">No inspirations yet. Drop screenshots or paste links to sites and apps the client likes.</div>`}
      <div class="card" style="display:flex;gap:14px;align-items:center">${iconBox('message')}<span style="flex:1"><b>Questionnaire · answered</b><br><span class="faint">${p.channels.map(channelLabel).join(' · ')} · WCAG AA · Light + Dark · Single brand</span></span>${btn('ghost', 'Edit', { 'data-route': 'channels' })}</div>`,
    panel: `<div class="hrow"><h3 style="font:600 16px/24px Inter;margin:0">Needs your decision</h3>${open ? badge('warn', `${open} left`) : badge('ok', 'All clear')}</div>
      ${conflicts.length ? conflicts.map(conflictCard).join('') : '<p class="faint">No conflicts between sources.</p>'}
      ${notes.length ? `<div class="card" style="background:var(--subtle);border:0;padding:14px"><b>Handled automatically · ${notes.length}</b>${notes.map((n) => `<div class="faint" style="margin-top:6px">✓ ${esc(n)}</div>`).join('')}</div>` : ''}
      <div class="grow"></div>
      ${open ? `<span class="faint">Resolve ${open} more decision${open > 1 ? 's' : ''} to continue</span>` : ''}
      <div class="btns">${btn('ghost', 'Save & exit', { 'data-route': 'projects' })}${btn('pri', 'Continue to Brand DNA', { 'data-action': 'approve-intake', disabled: out.kind !== 'ok' })}</div>`,
  };
}

// ---------------------------------------------------------------- 04 brand DNA
function inspirationsDNA(p: Project): string {
  const insp = (p.sources ?? []).filter((x) => x.kind === 'inspiration');
  const edit = `<button type="button" class="btn ghost" style="justify-self:start;padding:0;height:28px;color:var(--brand)" data-route="intake">${icon('plus', 16)}${insp.length ? 'Edit in Intake' : 'Add in Intake'}</button>`;
  if (!insp.length) return `<div class="card" style="display:grid;gap:8px"><h3 style="margin:0">Inspirations</h3><p class="faint" style="margin:0">None yet. Add sites, apps or images the client likes to calibrate personality.</p>${edit}</div>`;
  const liked = new Map<string, number>();
  for (const x of insp) for (const l of x.likes ?? []) liked.set(l, (liked.get(l) ?? 0) + 1);
  const top = [...liked].sort((a, b) => b[1] - a[1]);
  return `<div class="card" style="display:grid;gap:12px"><h3 style="margin:0">Inspirations · ${insp.length}</h3>
    ${top.length ? `<div class="btns">${top.map(([l, n]) => badge('brand', `${l} · ${n}`)).join('')}</div>` : ''}
    ${insp
      .map((x) => `<div style="display:flex;gap:10px;align-items:flex-start">${x.thumb ? `<img src="${esc(x.thumb)}" alt="" style="width:32px;height:32px;border-radius:8px;object-fit:cover;flex:none">` : iconBox(x.url ? 'globe' : 'file', 32)}<span style="min-width:0"><b class="clip">${x.url ? link(x.url, x.name) : esc(x.name)}</b><span class="faint">${[(x.likes ?? []).map(esc).join(', '), x.note ? `“${esc(x.note)}”` : ''].filter(Boolean).join(' — ') || 'No notes yet'}</span></span></div>`)
      .join('')}
    <span class="faint">References for tuning personality. They never set brand colors or typefaces.</span>${edit}</div>`;
}

export function dna(p: Project, out: Outcome): View {
  if (out.kind !== 'ok') return needsModel(out);
  const m = out.res.model;
  const d = m.brand.dna;
  if (!d) return needsModel(out);
  const display = d.typefaces.find((t) => t.role === 'display');
  const ui = d.typefaces.find((t) => t.role === 'ui');
  return {
    main: `<div><h2 class="t">${esc(p.client)} Brand DNA</h2><p class="lead">The contract for every later stage. Edits here are cheap; edits after components are expensive.</p></div>
      ${field('summary', 'Brand in a sentence', p.summary, { 'data-k': 'summary' })}
      <div class="g2">
        <div style="display:grid;gap:16px;align-content:start">
          <div class="card"><div class="hrow" style="margin-bottom:12px"><h3 style="margin:0">Color roles</h3>${badge('neutral', String(d.colors.length))}</div>${d.colors
            .map((c) => `<div style="display:flex;gap:12px;align-items:center;margin-top:10px">${swatch(c.hex, 32, 8)}<span style="flex:1"><b>${esc(c.role[0]?.toUpperCase() + c.role.slice(1))}</b><br><span class="faint">${esc(c.usage)}</span></span>${badge(c.origin === 'dna' ? 'ok' : 'warn', c.citation?.ref ?? (c.origin === 'dna' ? 'Brand' : 'Generated'))}</div>`)
            .join('')}</div>
          <div class="card"><div class="hrow" style="margin-bottom:12px"><h3 style="margin:0">Typefaces</h3>${display?.license === 'ok' ? badge('ok', 'Licensed') : badge('warn', 'License check')}</div>
            <div style="display:flex;gap:14px;align-items:center"><b style="font:600 40px/44px ${esc(fam(display?.family ?? 'Georgia', 'Georgia, serif'))}">Aa</b><span><b>${esc(display?.family)}</b> → display &amp; headings<br><span class="faint">Only at ≥ ${display?.minSize ?? 24}px</span></span></div>
            <div class="g2" style="margin-top:12px"><div class="fld"><label for="fl">Display license</label><select id="fl" data-k="fonts.displayLicense">${(['ok', 'needs-client', 'unknown'] as const).map((v) => `<option value="${v}" ${p.fonts.displayLicense === v ? 'selected' : ''}>${v === 'ok' ? 'Licensed' : v === 'needs-client' ? 'Needs client OK' : 'Unknown'}</option>`).join('')}</select></div>${field('fm', 'Display from (px)', p.fonts.displayMin, { 'data-k': 'fonts.displayMin', min: 12, max: 64 }, 'number')}</div>
            <div style="display:flex;gap:14px;align-items:center;margin-top:14px"><b style="font:600 40px/44px ${esc(fam(ui?.family ?? 'Inter', 'Inter, sans-serif'))}" class="muted">Aa</b><span><b>${esc(ui?.family)}</b> → UI &amp; body</span></div>
            <div style="margin-top:12px">${field('fe', 'Email typeface (email-safe)', p.fonts.email, { 'data-k': 'fonts.email' })}</div></div>
        </div>
        <div style="display:grid;gap:16px;align-content:start">
          <div class="card" style="display:grid;gap:14px"><div class="hrow"><h3 style="margin:0">Personality</h3>${badge('neutral', 'drives shape, density, motion')}</div>
            ${slider('personality.formalFriendly', 'Formal', 'Friendly', p.personality.formalFriendly)}${slider('personality.calmEnergetic', 'Calm', 'Energetic', p.personality.calmEnergetic)}${slider('personality.classicModern', 'Classic', 'Modern', p.personality.classicModern)}${slider('personality.denseSpacious', 'Dense', 'Spacious', p.personality.denseSpacious)}</div>
          <div class="card"><h3>Constraints</h3><div class="btns">${d.constraints.map((c) => badge('neutral', c)).join('')}</div></div>
          ${inspirationsDNA(p)}
        </div>
      </div>`,
    panel: `<div style="display:flex;gap:8px;align-items:center">${iconBox('sparkles', 28)}<h3 style="font:600 16px/24px Inter;margin:0">What this means for the system</h3></div>
      ${(m.scales?.rationale ?? []).map((r) => { const [a, b] = r.split(' ← '); return `<div class="card" style="background:var(--subtle);border:0;padding:12px"><span class="faint" style="color:var(--brand);font-weight:500">${esc(b ?? '')}</span><br>${esc(a ?? r)}</div>`; }).join('')}
      <div class="card" style="padding:12px"><b>Per channel</b>${Object.entries(m.scales?.controlHeight ?? {}).map(([c, h]) => `<div class="faint" style="margin-top:6px">• ${esc(channelLabel(c))}: controls at least ${h}px</div>`).join('')}</div>
      <div class="grow"></div>
      ${p.approved.includes('dna') ? `<div class="note info">${icon('check', 16)}<span><b>Confirmed.</b> Editing reopens Brand DNA and everything after it.</span></div>` : `<div class="note warn"><span class="av" style="width:24px;height:24px;font-size:10px">RM</span><span>Rohan Mehta co-approves <span class="faint">(sample)</span></span></div>`}
      <div class="btns">${btn('sec', 'Share with client', { 'data-action': 'soon' })}${btn('pri', 'Confirm Brand DNA', { 'data-action': 'approve-dna', disabled: p.approved.includes('dna') })}</div>`,
  };
}

// ---------------------------------------------------------------- foundations
export function subnav(p: Project, route: FTab): string {
  const n = p.fApproved.length;
  return `<span class="ov">FOUNDATIONS</span>${F_TABS.map((t) => {
    const ok = p.fApproved.includes(t.id);
    return `<button type="button" class="nav ${route === t.id ? 'on' : ''}" data-route="${t.id}">${icon(t.icon, 16)}<span>${t.label}</span>${ok ? `<span class="ok">${icon('check', 14)}</span>` : route === t.id ? '<span style="color:var(--brand)">●</span>' : ''}</button>`;
  }).join('')}<button type="button" class="nav" disabled style="opacity:.55;cursor:not-allowed">${icon('layers', 16)}<span>Elevation</span><span class="faint">Phase 1</span></button>
  <div class="grow" style="flex:1"></div>
  <div class="card" style="padding:12px"><b style="font-size:12px">${n} of ${F_TABS.length} approved</b>${bar(n, F_TABS.length, 'var(--ok)')}</div>`;
}

function preview(m: DSModel, mode: ModeId): string {
  const display = m.brand.dna?.typefaces.find((t) => t.role === 'display')?.family ?? 'Georgia';
  const ui = m.brand.dna?.typefaces.find((t) => t.role === 'ui')?.family ?? 'Inter';
  const r = m.scales?.radius ?? { control: 8, card: 12 };
  return `<div style="background:${sem(m, 'surface/page', mode)};color:${sem(m, 'text/primary', mode)};border-radius:12px;padding:14px;font-family:${esc(fam(ui, 'Inter, sans-serif'))}">
    <div style="background:${sem(m, 'surface/raised', mode)};border:1px solid ${sem(m, 'border/default', mode)};border-radius:${r.card}px;padding:16px;display:grid;gap:10px">
      <div style="font:600 18px/1.25 ${esc(fam(display, 'Georgia, serif'))}">Book an appointment</div>
      <div style="color:${sem(m, 'text/secondary', mode)};font-size:12px;margin-top:-6px">Choose a time that works for you.</div>
      <div style="border:1px solid ${sem(m, 'border/strong', mode)};border-radius:${r.control}px;padding:8px 10px;font-size:12px">Tue, 12 Jan · 10:30</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span style="background:${sem(m, 'action/primary', mode)};color:${sem(m, 'on-action/primary', mode)};border-radius:${r.control}px;padding:7px 14px;font:600 12px Inter">Confirm</span><span style="border:1px solid ${sem(m, 'border/strong', mode)};border-radius:${r.control}px;padding:7px 14px;font:600 12px Inter">Cancel</span><span style="color:${sem(m, 'text/link', mode)};text-decoration:underline;font-size:12px">Learn more</span></div>
      <div style="background:${sem(m, 'fill/accent', mode)};color:${sem(m, 'text/accent', mode)};border-radius:8px;padding:7px 10px;font:500 12px Inter">New: video visits available</div>
    </div></div>`;
}

export function color(p: Project, out: Outcome, ui: UIState): View {
  if (out.kind !== 'ok') return needsModel(out);
  const r = out.res;
  const m = r.model;
  const ramps = [...new Set(m.tokens.primitives.filter((x) => x.ramp !== 'base').map((x) => x.ramp))];
  const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  const ratio = (t: SemanticToken, mode: ModeId) => {
    const v = t.contrast?.[mode];
    const min = MIN_RATIO[t.usage];
    return v === undefined || min === undefined ? '<span class="faint">—</span>' : badge(v >= min ? (v >= 7 ? 'ok' : 'ok') : 'bad', `${v.toFixed(1)}${v >= 7 ? ' AAA' : v >= min ? ' AA' : ''}`);
  };
  const blockers = failed(r, (id) => id.startsWith('wcag22.1.4.3') || id === 'wcag22.1.4.11');
  const textPairs = m.tokens.semantic.filter((t) => t.contrast);
  const passAA = textPairs.flatMap((t) => (['light', 'dark'] as ModeId[]).map((md) => (t.contrast?.[md] ?? 0) >= (MIN_RATIO[t.usage] ?? 0))).filter(Boolean).length;
  return {
    main: `<div class="hrow"><h2 class="t">Color</h2>${seg('previewMode', [['light', 'Light'], ['dark', 'Dark']], ui.previewMode)}</div>
      <div class="hrow" style="justify-content:flex-start">${seg('chroma', [['natural', 'Natural'], ['vivid', 'Vivid'], ['muted', 'Muted']], p.chroma)}<label class="sl" style="min-width:200px"><span class="ends"><span>Neutral tint</span><span>${Math.round(p.neutralTint * 100)}%</span></span><input type="range" min="0" max="0.05" step="0.005" value="${p.neutralTint}" data-k="neutralTint"></label></div>
      <div class="card"><h3>Primitive ramps <span class="faint">· OKLCH · brand colors outlined and pinned</span></h3><div class="scroll"><div style="min-width:520px;display:grid;gap:4px">
        <div style="display:grid;grid-template-columns:84px repeat(11,minmax(0,1fr));gap:4px"><span></span>${steps.map((s) => `<span class="faint" style="text-align:center">${s}</span>`).join('')}</div>
        ${ramps
          .map((rp) => {
            const ps = m.tokens.primitives.filter((x) => x.ramp === rp);
            const gen = ps.every((x) => x.origin === 'generated');
            return `<div style="display:grid;grid-template-columns:84px repeat(11,minmax(0,1fr));gap:4px;align-items:center"><span><b style="font-size:13px">${rp}</b>${gen ? '<br><span class="warn" style="font-size:11px">generated</span>' : ''}</span>${ps.map((x) => `<span class="sw" title="${x.name} ${x.hex}" style="height:34px;background:${x.hex};${x.pinned ? 'outline:2px solid var(--ink);outline-offset:1px' : ''}"></span>`).join('')}</div>`;
          })
          .join('')}</div></div></div>
      <div class="card pad0"><div class="scroll"><table><thead><tr><th>Token</th><th>Light</th><th>Dark</th><th>Contrast L</th><th>Contrast D</th></tr></thead><tbody>${m.tokens.semantic
        .map((t) => `<tr><td><b>${t.name}</b></td><td><span style="display:inline-flex;gap:6px;align-items:center;white-space:nowrap">${swatch(hexOf(m, t.modes.light), 16, 4)}${t.modes.light}</span></td><td><span style="display:inline-flex;gap:6px;align-items:center;white-space:nowrap">${swatch(hexOf(m, t.modes.dark), 16, 4)}${t.modes.dark}</span></td><td>${ratio(t, 'light')}</td><td>${ratio(t, 'dark')}</td></tr>`)
        .join('')}</tbody></table></div></div>`,
    panel: `<div class="hrow"><h3 style="font:600 16px/24px Inter;margin:0">Live preview</h3>${badge('neutral', ui.previewMode === 'light' ? 'Light' : 'Dark')}</div>
      ${preview(m, ui.previewMode)}
      <div class="btns">${badge(passAA === textPairs.length * 2 ? 'ok' : 'bad', `${passAA}/${textPairs.length * 2} pairs pass`)}${p.channels.includes('email') ? badge('info', 'Email palette ready') : ''}</div>
      <div class="note">${icon('sparkles', 16)}<span><b>Why it looks like this</b><br>${m.tokens.semantic.filter((t) => t.rationale).map((t) => `${esc(t.name)}: ${esc(t.rationale)}`).join('<br>') || 'No automatic fixes were needed.'}</span></div>
      <div class="grow"></div>
      ${approveBlock(p.fApproved.includes('color'), 'approve-tab', 'color', 'Approve Color', blockers)}`,
  };
}

export function type(p: Project, out: Outcome): View {
  if (out.kind !== 'ok') return needsModel(out);
  const r = out.res;
  const m = r.model;
  const chans = m.project.channels.map((c) => c.id);
  const primary = p.primary;
  const faces = m.brand.dna?.typefaces ?? [];
  const typeRules = ['web.body-min-16', 'email.safe-fonts', 'email.max-display', 'ios.dynamic-type', 'brand.typeface-license'];
  const checks = typeRules.map((id) => {
    const fs = r.report.findings.filter((f) => f.ruleId === id);
    const bad = fs.filter((f) => !f.passed);
    const rule = fs[0];
    return { id, n: fs.length, bad, label: rule?.citation ?? id };
  }).filter((c) => c.n > 0);
  const titles: Record<string, string> = { 'web.body-min-16': 'Body ≥ 16px on web', 'email.safe-fonts': 'Email-safe font stack', 'email.max-display': 'Email headlines ≤ 32px', 'ios.dynamic-type': 'iOS Dynamic Type mapped', 'brand.typeface-license': 'Typeface licenses' };
  const fb = (f: string) => (f === faces.find((x) => x.role === 'display')?.family ? 'Georgia, serif' : 'Inter, sans-serif');
  return {
    main: `<div class="hrow"><h2 class="t">Type</h2><div class="btns">${seg('typeRatio', [['1.2', '1.200'], ['1.25', '1.250'], ['1.333', '1.333']], String(p.typeRatio))}${seg('typeBase', [['14', '14'], ['15', '15'], ['16', '16'], ['17', '17']], String(p.typeBase))}</div></div>
      <div class="g3">${faces.map((f) => `<div class="card" style="padding:14px"><span class="faint">${f.role === 'ui' ? 'UI & body' : f.role === 'display' ? 'Display' : 'Email'}</span><div style="font:600 18px/26px ${esc(fam(f.family, fb(f.family)))}">${esc(f.family)}</div>${f.license === 'ok' ? badge('ok', 'Licensed') : badge('warn', 'License: needs client')}</div>`).join('')}</div>
      <div class="card pad0"><div class="scroll"><table><thead><tr><th>Token</th>${chans.map((c) => `<th>${esc(channelLabel(c))}</th>`).join('')}</tr></thead><tbody>${m.type
        .map((t) => `<tr><td><b>${t.name}</b><br><span class="faint">${t.weight}</span></td>${chans.map((c) => { const v = t.perChannel[c]; return `<td>${v ? `<span style="white-space:nowrap">${v.display} / ${v.lineHeight}</span>${v.platformStyle ? `<br><span class="faint">${esc(v.platformStyle)}</span>` : ''}<br><span class="faint">${esc(v.family)}</span>` : '<span class="faint">adapter later</span>'}</td>`; }).join('')}</tr>`)
        .join('')}</tbody></table></div></div>
      <div class="card"><h3>Specimen · ${esc(channelLabel(primary))}</h3>${m.type
        .map((t) => { const v = t.perChannel[primary]; return v ? `<div style="display:grid;grid-template-columns:96px minmax(0,1fr);gap:12px;align-items:baseline;border-top:1px solid var(--line);padding:8px 0"><span class="faint">${t.name}<br>${v.size}/${v.lineHeight}</span><span style="font:${t.weight} ${v.size}px/${v.lineHeight}px ${esc(fam(v.family, fb(v.family)))};letter-spacing:${t.tracking / 100}em;overflow-wrap:anywhere">${t.role === 'body' || t.role === 'caption' ? 'Your appointments, reminders and results in one place.' : t.role === 'label' ? 'Reschedule visit' : 'Care that feels close'}</span></div>` : ''; })
        .join('')}</div>`,
    panel: `<h3 style="font:600 16px/24px Inter;margin:0">Checks</h3>
      ${checks.map((c) => `<div class="hrow"><span>${esc(titles[c.id] ?? c.id)}</span>${c.bad.length ? badge(sevTone(c.bad[0] as Finding), c.bad[0]?.severity === 'error' ? `${c.bad.length} fail` : 'Needs client') : badge('ok', 'Pass')}</div>`).join('')}
      <div class="note">${icon('sparkles', 16)}<span><b>How channels were derived</b><br>iOS uses the matching Dynamic Type style so text scales with user settings; email caps headlines at 32px and uses ${esc(p.fonts.email)}.</span></div>
      <div class="grow"></div>
      ${approveBlock(p.fApproved.includes('type'), 'approve-tab', 'type', 'Approve Type', checks.flatMap((c) => c.bad))}`,
  };
}

export function space(p: Project, out: Outcome): View {
  if (out.kind !== 'ok') return needsModel(out);
  const r = out.res;
  const s = r.model.scales;
  if (!s) return needsModel(out);
  const max = Math.max(...s.space);
  const hMax = Math.max(48, ...Object.values(s.controlHeight).map((v) => v ?? 0));
  const target = r.report.findings.filter((f) => f.ruleId.includes('target') || f.ruleId.startsWith('wcag22.2.5'));
  const blockers = target.filter((f) => !f.passed && f.severity === 'error');
  return {
    main: `<h2 class="t">Space</h2>
      <div class="card"><h3>Spacing scale</h3>${s.space.map((v, i) => `<div style="display:grid;grid-template-columns:80px minmax(0,1fr) 48px;gap:12px;align-items:center;margin-top:8px"><span class="faint">space/${i + 1}</span>${bar(v, max)}<span style="text-align:right;font-variant-numeric:tabular-nums">${v}px</span></div>`).join('')}</div>
      <div class="card"><h3>Minimum control height per channel</h3>${Object.entries(s.controlHeight).map(([c, v]) => `<div style="display:grid;grid-template-columns:120px minmax(0,1fr) 48px;gap:12px;align-items:center;margin-top:8px"><span>${esc(channelLabel(c))}</span>${bar(v ?? 0, hMax)}<span style="text-align:right">${v}px</span></div>`).join('')}</div>`,
    panel: `<h3 style="font:600 16px/24px Inter;margin:0">Checks</h3>
      ${target.filter((f) => f.severity !== 'info').map((f) => `<div class="hrow"><span>${esc(channelLabel(f.channel ?? ''))} · ${esc(f.ruleId.startsWith('wcag') ? 'WCAG 2.5.8' : 'platform')}</span>${f.passed ? badge('ok', 'Pass') : badge(sevTone(f), 'Fail')}</div>`).join('')}
      <div class="note">${icon('sparkles', 16)}<span>${esc(s.rationale[1] ?? '')}</span></div><div class="grow"></div>
      ${approveBlock(p.fApproved.includes('space'), 'approve-tab', 'space', 'Approve Space', blockers)}`,
  };
}

export function shape(p: Project, out: Outcome): View {
  if (out.kind !== 'ok') return needsModel(out);
  const m = out.res.model;
  const s = m.scales;
  if (!s) return needsModel(out);
  return {
    main: `<h2 class="t">Shape</h2>
      <div class="g3">${[['Controls', s.radius.control], ['Cards', s.radius.card], ['Pills', 999]].map(([l, v]) => `<div class="card" style="display:grid;gap:12px;justify-items:start"><span class="faint">${l} · radius/${String(l).toLowerCase().replace(/s$/, '')}</span><span style="width:120px;height:72px;border:2px solid ${sem(m, 'action/primary', 'light')};background:${sem(m, 'fill/accent', 'light')};border-radius:${v}px"></span><b>${v === 999 ? 'Full' : `${v}px`}</b></div>`).join('')}</div>
      <div class="card"><h3>In use</h3>${preview(m, 'light')}</div>`,
    panel: `<h3 style="font:600 16px/24px Inter;margin:0">Why these values</h3><div class="note">${icon('sparkles', 16)}<span>${esc(s.rationale[0] ?? '')}. Change Formal ↔ Friendly in Brand DNA to adjust.</span></div><div class="grow"></div>
      ${approveBlock(p.fApproved.includes('shape'), 'approve-tab', 'shape', 'Approve Shape', [])}`,
  };
}

export function motion(p: Project, out: Outcome): View {
  if (out.kind !== 'ok') return needsModel(out);
  const s = out.res.model.scales;
  if (!s) return needsModel(out);
  return {
    main: `<h2 class="t">Motion</h2>
      <div class="g3">${[['Fast', `${s.motion.fastMs}ms`], ['Base', `${s.motion.baseMs}ms`], ['Easing', s.motion.easing.includes('1.15') ? 'Slight overshoot' : 'Ease-out']].map(([a, b]) => `<div class="card"><span class="faint">${a}</span><div style="font:600 20px/28px Inter">${esc(b)}</div></div>`).join('')}</div>
      <div class="card"><h3>Try it</h3><div class="btns" style="align-items:center">${btn('sec', 'Play', { 'data-action': 'play' }, 'play')}<span id="track" style="position:relative;flex:1;min-width:220px;height:40px;border-radius:999px;background:var(--subtle)"><i style="position:absolute;top:8px;left:8px;width:24px;height:24px;border-radius:50%;background:var(--brand);transition:left ${s.motion.baseMs}ms ${esc(s.motion.easing)}"></i></span></div><p class="faint">${esc(s.motion.easing)}</p></div>
      <div class="card motion-use"><h3>Where it’s used</h3>${(
        [
          ['Fast', s.motion.fastMs, 'Button hover and press · focus ring · checkbox and switch'],
          ['Base', s.motion.baseMs, 'Menus and popovers · dialog and sheet enter · toast'],
          ['None', 0, 'With “reduce motion” on, everything switches instantly'],
        ] as const
      )
        .map(([k, ms, where]) => `<div style="display:grid;grid-template-columns:70px 60px minmax(0,1fr);gap:12px;padding:8px 0;border-top:1px solid var(--line)"><b style="font-weight:500">${k}</b><span class="faint">${ms}ms</span><span class="faint">${where}</span></div>`)
        .join('')}</div>`,
    panel: `<h3 style="font:600 16px/24px Inter;margin:0">Why these values</h3><div class="note">${icon('sparkles', 16)}<span>${esc(s.rationale[2] ?? '')}. Change Calm ↔ Energetic in Brand DNA to adjust.</span></div><div class="grow"></div>
      ${approveBlock(p.fApproved.includes('motion'), 'approve-tab', 'motion', 'Approve Motion', [])}
      ${p.approved.includes('foundations') ? btn('pri', 'Continue to handoff', { 'data-route': 'handoff' }) : ''}`,
  };
}

// ---------------------------------------------------------------- 07–09 phase 2
// ---------------------------------------------------------------- 10 handoff
export function handoff(p: Project, out: Outcome): View {
  if (out.kind !== 'ok') return needsModel(out);
  const r = out.res;
  const m = r.model;
  exportText.ops = JSON.stringify(r.ops, null, 2);
  exportText.css = toCSS(m);
  exportText.tokens = JSON.stringify(toDTCG(m), null, 2);
  exportText.report = reportToMarkdown(r.report, `${m.project.client} — standards report`);
  const ops = r.ops.batches.flatMap((b) => b.ops);
  const count = (pred: (o: (typeof ops)[number]) => boolean) => ops.filter(pred).length;
  const vars = (c: string) => count((o) => o.op === 'ensureVariable' && o.collection === c);
  const flags = r.report.findings.filter((f) => !f.passed && f.severity !== 'info');
  return {
    main: `<div class="hrow"><div><h2 class="t">${p.published ? 'Published v1.0' : 'Ready to publish v1.0'}</h2><p class="lead">Apply to your Figma library with the DS Studio plugin — it verifies by re-reading the file.</p></div>${p.published ? badge('ok', 'Published') : badge('brand', 'Ready')}</div>
      ${
        p.published
          ? stageBanner('approved', `${p.client} v1.0 published`, 'The library, tokens and docs site are live for the client team. Editing anything starts v1.1.')
          : r.report.summary.errors
            ? stageBanner('blocked', `${r.report.summary.errors} standards error${r.report.summary.errors === 1 ? '' : 's'} block publishing`, r.report.findings.find((f) => !f.passed && f.severity === 'error')?.message ?? 'Fix the errors in the report first.')
            : stageBanner('ready', 'Ready to publish', `${r.ops.summary.total} operations · ${r.docs.counts.pages} docs pages · ${flags.length} open flag${flags.length === 1 ? '' : 's'}.`, btn('pri', 'Publish v1.0', { 'data-action': 'publish' }))
      }
      ${
        p.published
          ? `<div class="card whats-next" style="display:grid;gap:10px"><h3 style="margin:0">What’s next</h3><div class="g3">${(
              [
                ['share', 'Share the docs site', `ds.${p.client.toLowerCase().replace(/\W+/g, '')}.com with the client team`, 'soon'],
                ['refresh', 'Uplift another library', 'Scan an existing Figma file and fix it in verified batches', 'new'],
                ['grid', 'Back to clients', 'See what else is waiting on you', 'home'],
              ] as const
            )
              .map(([ic, t, d, a]) => `<button type="button" class="opt" style="flex-direction:column;gap:8px" ${a === 'new' ? 'data-route="new"' : `data-action="${a}"`}>${iconBox(ic)}<b>${t}</b><span class="faint">${esc(d)}</span></button>`)
              .join('')}</div></div>`
          : ''
      }
      <div class="card" style="display:grid;gap:12px"><div class="hrow"><b>Figma library</b><span class="faint">${r.ops.batches.length} batch · ${r.ops.summary.total} operations · undo included</span></div>${bar(1, 1, 'var(--ok)')}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px">${[[vars('Primitives'), 'primitive colors'], [vars('Color'), 'semantic colors · Light/Dark'], [vars('Type'), `type variables · ${m.project.channels.length} channel modes`], [count((o) => o.op === 'ensureTextStyle'), 'text styles'], [vars('Scales'), 'space, radius, height'], [vars('Component'), 'component tokens · Light/Dark'], [ops.reduce((n, o) => n + (o.op === 'ensureComponentSet' ? o.variants.length : 0), 0), `variants in ${count((o) => o.op === 'ensureComponentSet')} component sets`]].map(([a, b]) => `<div><div style="font:600 20px/28px Inter">${a}</div><span class="faint">${b}</span></div>`).join('')}</div></div>
      <div class="g4">
        <div class="card" style="display:grid;gap:10px;align-content:start;justify-items:start">${iconBox('layers')}<b>Figma library</b><span class="faint">Copy, then paste into the DS Studio plugin and Apply &amp; verify. Includes the approved Button sets with bound component tokens.</span>${btn('pri', 'Copy Figma ops', { 'data-action': 'copy', 'data-arg': 'ops' }, 'copy')}</div>
        <div class="card" style="display:grid;gap:10px;align-content:start;justify-items:start">${iconBox('share')}<b>Token export</b><span class="faint">Web CSS variables (light + dark) and DTCG-style JSON.</span><div class="btns">${btn('sec', 'Copy CSS', { 'data-action': 'copy', 'data-arg': 'css' })}${btn('sec', 'Copy JSON', { 'data-action': 'copy', 'data-arg': 'tokens' })}</div></div>
        <div class="card" style="display:grid;gap:10px;align-content:start;justify-items:start">${iconBox('file')}<b>Standards report</b><span class="faint">${r.report.summary.errors} errors · ${r.report.summary.warnings} warnings · with citations.</span>${btn('sec', 'Copy report', { 'data-action': 'copy', 'data-arg': 'report' })}</div>
        <div class="card" style="display:grid;gap:10px;align-content:start;justify-items:start">${iconBox('globe')}<b>Docs site</b><span class="faint">ds.${esc(p.client.toLowerCase().replace(/\W+/g, ''))}.com · ${r.docs.counts.pages} pages · ${r.docs.voice} voice</span>${p.approved.includes('docs') ? badge('ok', 'Approved') : badge('warn', 'Docs not approved')}</div>
      </div>
      ${flags.length ? `<div class="note warn" style="display:block"><b>${icon('alert', 16)} Carried into the client report · ${flags.length} flag${flags.length > 1 ? 's' : ''}</b>${flags.map((f) => `<div style="margin-top:6px">• ${esc(f.message)} <span class="faint">(${esc(f.citation)})</span></div>`).join('')}</div>` : ''}
      <pre id="copyout" style="display:none"></pre>`,
    panel: `<h3 style="font:600 16px/24px Inter;margin:0">White-label</h3>
      ${field('wl-a', 'Agency logo', 'studio-nord.svg', { readonly: true })}${field('wl-c', 'Client logo', `${p.client.toLowerCase().replace(/\W+/g, '-')}-logo.svg`, { readonly: true })}${field('wl-d', 'Docs domain', `ds.${p.client.toLowerCase().replace(/\W+/g, '')}.com`, { readonly: true })}
      <div class="card" style="background:var(--subtle);border:0;padding:12px"><b>Release notes · v1.0</b><p class="faint" style="margin:6px 0 0">Brand DNA, ${F_TABS.length} foundations and ${r.plan.counts.total} components (${r.plan.counts.core} core + ${r.plan.counts.channel} channel) across ${m.project.channels.map((c) => channelLabel(c.id)).join(', ')}. ${r.report.summary.errors} errors, ${flags.length} open flags.</p></div>
      <div class="grow"></div>
      <div class="btns">${btn('sec', 'Activity', { 'data-action': 'activity' })}${btn('pri', p.published ? 'Published ✓' : 'Publish v1.0', { 'data-action': 'publish', disabled: p.published || r.report.summary.errors > 0 })}</div>`,
  };
}

// ---------------------------------------------------------------- activity drawer
export function activity(p: Project, out: Outcome): string {
  const hist = out.kind === 'ok' ? out.res.store.history : [];
  const tone = (a: string) => (a.startsWith('designer') ? 'ok' : a.startsWith('agent') ? 'brand' : 'neutral');
  return `<div class="scrim" data-action="activity-close"></div><aside class="drawer" aria-label="Activity"><div class="hrow" style="margin-bottom:16px"><h2 class="t">Activity</h2>${btn('ghost', 'Close', { 'data-action': 'activity-close' }, 'x')}</div>
    <div class="card" style="margin-bottom:16px"><h3>Your approvals</h3>${p.approved.length || p.fApproved.length ? [...p.approved.map((s) => `Approved ${s}`), ...p.fApproved.map((t) => `Approved foundations · ${t}`), ...(p.published ? ['Published v1.0'] : [])].map((x) => `<div class="faint" style="margin-top:6px">✓ ${esc(x)}</div>`).join('') : '<span class="faint">Nothing approved yet.</span>'}</div>
    <div class="card"><h3>Engine run · ${hist.length} model versions</h3>${hist.map((v) => `<div style="display:grid;grid-template-columns:36px auto;gap:8px;padding:8px 0;border-top:1px solid var(--line)"><b>v${v.version}</b><span>${badge(tone(v.patch?.author ?? 'system'), v.patch?.author ?? 'system')}<br><span class="faint">${esc(v.patch?.reason ?? 'Project created')}</span></span></div>`).join('')}</div></aside>`;
}
