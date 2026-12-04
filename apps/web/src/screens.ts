/**
 * Screens of the Build New flow, matching "DS Studio — Product UI · Build new" in Figma:
 * 01 Details · 02 Channels · 03 Intake · 04 Brand DNA · 05 Color · 06 Type · Space/Shape/Motion
 * · 07–09 Components/Docs (Phase 2) · 10 Handoff, plus the dashboard and activity drawer.
 */

import type { ChannelId, DSModel, ModeId, SemanticToken } from '#model';
import { MIN_RATIO } from '#engines';
import { reportToMarkdown, type Finding } from '#knowledge';
import { toCSS, toDTCG, type BuildResult } from '#pipeline';
import { badge, btn, checkbox, colorInput, esc, field, icon, iconBox, seg, slider, swatch } from './ui.ts';
import { runProject, type Outcome } from './engine.ts';
import { CHANNEL_META, F_TABS, channelLabel, stageProgress, type AppState, type FTab, type Project } from './state.ts';

export interface View {
  main: string;
  panel?: string;
  sub?: string;
}
export interface UIState {
  previewMode: ModeId;
}

export const exportText: Record<string, string> = {};
const FIGMA_URL = 'https://www.figma.com/design/vvr3NnmnUBh5qZPG7GrxHs/Local-BIOGEN-DS-SANDBOX?node-id=29046-2';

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
const fam = (f: string, fb: string) => `'${f.replace(/'/g, '')}', ${fb}`;
const pct = (v: number, max: number) => `${Math.max(2, Math.min(100, (v / max) * 100))}%`;
const failed = (r: BuildResult, ids: (id: string) => boolean): Finding[] => r.report.findings.filter((f) => !f.passed && ids(f.ruleId));
const sevTone = (f: Finding) => (f.severity === 'error' ? 'bad' : f.severity === 'warning' ? 'warn' : 'neutral') as 'bad' | 'warn' | 'neutral';
const needsModel = (out: Outcome): View => ({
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
export function dashboard(s: AppState): View {
  const rows = s.projects.map((p) => ({ p, out: runProject(p), prog: stageProgress(p) }));
  const errs = rows.reduce((n, r) => n + (r.out.kind === 'ok' ? r.out.res.report.summary.errors : 0), 0);
  const waiting = rows.filter((r) => !r.p.published).length;
  const card = ({ p, out, prog }: (typeof rows)[number]) => {
    const st = out.kind === 'ok' ? out.res.report.summary : null;
    const status = out.kind === 'intake' ? badge('warn', 'Needs your decision') : p.published ? badge('ok', 'Published') : st && st.errors ? badge('bad', `${st.errors} errors`) : badge('ok', 'On track');
    return `<button type="button" class="card" data-action="open" data-arg="${esc(p.id)}" style="text-align:left;cursor:pointer;display:grid;gap:12px">
      <div class="hrow"><span style="display:flex;gap:10px;align-items:center"><span class="cl" style="background:${esc(p.colors.primary)}">${esc(p.client.slice(0, 1))}</span><b style="font-size:16px">${esc(p.client)}</b></span>${badge('brand', 'Build new')}</div>
      <span class="muted">Stage ${prog.done}/${prog.total} · ${esc(prog.label)}</span>
      ${bar(prog.done, prog.total)}
      <span class="hrow"><span class="faint">${p.channels.length} channels · updated ${esc(p.updated)}</span>${status}</span></button>`;
  };
  return {
    main: `<div class="hrow"><div><h2 class="t">Clients</h2><p class="lead">${s.projects.length} design systems · Studio Nord · sample clients are fictional</p></div>${btn('pri', 'New client project', { 'data-action': 'new' }, 'plus')}</div>
    <div class="g4">${[
      ['Active projects', String(s.projects.length), ''],
      ['Awaiting your approval', String(waiting), 'warn'],
      ['Standards errors', String(errs), errs ? 'bad' : 'ok'],
      ['Published', String(s.projects.filter((p) => p.published).length), 'ok'],
    ]
      .map(([l, v, c]) => `<div class="card"><span class="muted" style="font-size:13px">${l}</span><div class="${c}" style="font:600 32px/40px Inter">${v}</div></div>`)
      .join('')}</div>
    <div class="g3">${rows.map(card).join('')}</div>`,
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
export function intake(p: Project, out: Outcome): View {
  const conflicts = out.kind === 'intake' || out.kind === 'ok' ? out.conflicts : [];
  const open = out.kind === 'intake' ? out.conflicts.length : 0;
  const sourceCard = (rank: number, ic: string, name: string, meta: string, inner: string) =>
    `<div class="card" style="display:grid;gap:14px"><div class="hrow"><span style="display:flex;gap:10px;align-items:center"><span class="faint">⋮⋮</span><span class="av" style="background:var(--subtle);color:var(--ink2);width:22px;height:22px">${rank}</span>${iconBox(ic)}<span><b>${esc(name)}</b><br><span class="faint">${esc(meta)}</span></span></span>${badge('ok', 'Read')}</div>${inner}</div>`;
  const book = `<div class="g2">${(['primary', 'accent', 'neutral', 'ink'] as const).map((k) => `<div class="fld"><span class="lbl">${k[0]?.toUpperCase()}${k.slice(1)}</span>${colorInput(`colors.${k}`, p.colors[k], k)}</div>`).join('')}</div>
    <div class="g2">${field('fd', 'Display typeface', p.fonts.display, { 'data-k': 'fonts.display' })}${field('fu', 'UI & body typeface', p.fonts.ui, { 'data-k': 'fonts.ui' })}</div>`;
  const web = `<div class="fld"><span class="lbl">Primary color used on the site</span>${colorInput('webPrimary', p.webPrimary, 'website primary')}</div>`;
  const notes = out.kind === 'ok' ? out.res.notes.filter((n) => n.includes('merged')) : [];
  const conflictCard = (c: (typeof conflicts)[number]) => {
    const chosen = p.resolutions[c.id] ?? c.resolved;
    return `<div class="card" style="display:grid;gap:10px;padding:14px;${chosen ? '' : 'border-color:var(--warn)'}"><div class="hrow"><b>${c.kind === 'color' ? 'Color' : 'Typeface'} · ${esc(c.role)}</b>${chosen ? badge('ok', 'Resolved') : badge('warn', 'Decide')}</div>
      <div style="display:grid;gap:8px">${c.candidates
        .map((x) => {
          const on = (chosen ?? '').toUpperCase() === x.value.toUpperCase();
          return `<button type="button" class="opt ${on ? 'on' : ''}" style="align-items:center;padding:10px" data-action="resolve" data-arg="${esc(c.id)}|${esc(x.value)}">${checkbox(on)}${c.kind === 'color' ? swatch(x.value, 28, 6) : `<b style="font:600 18px ${esc(fam(x.value, 'Georgia, serif'))}">Aa</b>`}<span><b>${esc(x.value)}</b><br><span class="faint">${x.sourceId === 'src-book' ? 'Brand guidelines · rank 1' : 'Client website · rank 2'}</span></span></button>`;
        })
        .join('')}</div><span class="faint">${esc(c.note ?? '')}</span></div>`;
  };
  return {
    main: `<div class="hrow"><div><h2 class="t">Brand sources</h2><p class="lead">Ranked by trust. Higher sources win conflicts automatically.</p></div></div>
      <div class="note info">${icon('upload', 16)}<span><b>Phase 0:</b> type the values the PDF and website parsers will extract in Phase 1. Every change re-runs intake.</span></div>
      ${sourceCard(1, 'file', `${p.client} brand guidelines.pdf`, 'Extracted signals', book)}
      ${sourceCard(2, 'globe', 'Client website', 'Captured pages', web)}
      <div class="card" style="display:flex;gap:14px;align-items:center">${iconBox('message')}<span style="flex:1"><b>Questionnaire · answered</b><br><span class="faint">${p.channels.map(channelLabel).join(' · ')} · WCAG AA · Light + Dark · Single brand</span></span>${btn('ghost', 'Edit', { 'data-route': 'channels' })}</div>`,
    panel: `<div class="hrow"><h3 style="font:600 16px/24px Inter;margin:0">Needs your decision</h3>${open ? badge('warn', `${open} left`) : badge('ok', 'All clear')}</div>
      ${conflicts.length ? conflicts.map(conflictCard).join('') : '<p class="faint">No conflicts between sources.</p>'}
      ${notes.length ? `<div class="card" style="background:var(--subtle);border:0;padding:14px"><b>Handled automatically · ${notes.length}</b>${notes.map((n) => `<div class="faint" style="margin-top:6px">✓ ${esc(n)}</div>`).join('')}</div>` : ''}
      <div class="grow"></div>
      ${open ? `<span class="faint">Resolve ${open} more decision${open > 1 ? 's' : ''} to continue</span>` : ''}
      <div class="btns">${btn('pri', 'Continue to Brand DNA', { 'data-action': 'approve-intake', disabled: out.kind !== 'ok' })}</div>`,
  };
}

// ---------------------------------------------------------------- 04 brand DNA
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
      <div class="card"><h3>Try it</h3><div class="btns" style="align-items:center">${btn('sec', 'Play', { 'data-action': 'play' }, 'play')}<span id="track" style="position:relative;flex:1;min-width:220px;height:40px;border-radius:999px;background:var(--subtle)"><i style="position:absolute;top:8px;left:8px;width:24px;height:24px;border-radius:50%;background:var(--brand);transition:left ${s.motion.baseMs}ms ${esc(s.motion.easing)}"></i></span></div><p class="faint">${esc(s.motion.easing)}</p></div>`,
    panel: `<h3 style="font:600 16px/24px Inter;margin:0">Why these values</h3><div class="note">${icon('sparkles', 16)}<span>${esc(s.rationale[2] ?? '')}. Change Calm ↔ Energetic in Brand DNA to adjust.</span></div><div class="grow"></div>
      ${approveBlock(p.fApproved.includes('motion'), 'approve-tab', 'motion', 'Approve Motion', [])}
      ${p.approved.includes('foundations') ? btn('pri', 'Continue to handoff', { 'data-route': 'handoff' }) : ''}`,
  };
}

// ---------------------------------------------------------------- 07–09 phase 2
export function later(kind: 'components' | 'docs'): View {
  const t = kind === 'components'
    ? ['Components arrive in Phase 2', 'Golden component (Button) first, then tiered builds with an evaluator loop and batch review — 28 core components plus channel variants.']
    : ['Docs arrive in Phase 2', 'Usage guidance generated from the model and Brand DNA, editable inline, published as a white-label docs site.'];
  return {
    main: `<div class="card" style="max-width:640px;justify-self:center;text-align:center;display:grid;gap:12px;justify-items:center;padding:40px">${iconBox('lock', 48)}<h2 class="t">${t[0]}</h2><p class="muted">${t[1]}</p><p class="faint">Phase 0 skips ahead to Handoff so you can take the foundations into Figma now.</p><div class="btns"><a class="btn" href="${FIGMA_URL}" target="_blank" rel="noopener">See the designs in Figma</a>${btn('pri', 'Go to handoff', { 'data-route': 'handoff' })}</div></div>`,
  };
}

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
      <div class="card" style="display:grid;gap:12px"><div class="hrow"><b>Figma library</b><span class="faint">${r.ops.batches.length} batch · ${r.ops.summary.total} operations · undo included</span></div>${bar(1, 1, 'var(--ok)')}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px">${[[vars('Primitives'), 'primitive colors'], [vars('Color'), 'semantic colors · Light/Dark'], [vars('Type'), `type variables · ${m.project.channels.length} channel modes`], [count((o) => o.op === 'ensureTextStyle'), 'text styles'], [vars('Scales'), 'space, radius, height']].map(([a, b]) => `<div><div style="font:600 20px/28px Inter">${a}</div><span class="faint">${b}</span></div>`).join('')}</div></div>
      <div class="g4">
        <div class="card" style="display:grid;gap:10px;align-content:start;justify-items:start">${iconBox('layers')}<b>Figma library</b><span class="faint">Copy, then paste into the DS Studio plugin and Apply &amp; verify.</span>${btn('pri', 'Copy Figma ops', { 'data-action': 'copy', 'data-arg': 'ops' }, 'copy')}</div>
        <div class="card" style="display:grid;gap:10px;align-content:start;justify-items:start">${iconBox('share')}<b>Token export</b><span class="faint">Web CSS variables (light + dark) and DTCG-style JSON.</span><div class="btns">${btn('sec', 'Copy CSS', { 'data-action': 'copy', 'data-arg': 'css' })}${btn('sec', 'Copy JSON', { 'data-action': 'copy', 'data-arg': 'tokens' })}</div></div>
        <div class="card" style="display:grid;gap:10px;align-content:start;justify-items:start">${iconBox('file')}<b>Standards report</b><span class="faint">${r.report.summary.errors} errors · ${r.report.summary.warnings} warnings · with citations.</span>${btn('sec', 'Copy report', { 'data-action': 'copy', 'data-arg': 'report' })}</div>
        <div class="card" style="display:grid;gap:10px;align-content:start;justify-items:start;opacity:.75">${iconBox('globe')}<b>Docs site</b><span class="faint">White-label docs from the model.</span>${badge('neutral', 'Phase 2')}</div>
      </div>
      ${flags.length ? `<div class="note warn" style="display:block"><b>${icon('alert', 16)} Carried into the client report · ${flags.length} flag${flags.length > 1 ? 's' : ''}</b>${flags.map((f) => `<div style="margin-top:6px">• ${esc(f.message)} <span class="faint">(${esc(f.citation)})</span></div>`).join('')}</div>` : ''}
      <pre id="copyout" style="display:none"></pre>`,
    panel: `<h3 style="font:600 16px/24px Inter;margin:0">White-label</h3>
      ${field('wl-a', 'Agency logo', 'studio-nord.svg', { readonly: true })}${field('wl-c', 'Client logo', `${p.client.toLowerCase().replace(/\W+/g, '-')}-logo.svg`, { readonly: true })}${field('wl-d', 'Docs domain', `ds.${p.client.toLowerCase().replace(/\W+/g, '')}.com`, { readonly: true })}
      <div class="card" style="background:var(--subtle);border:0;padding:12px"><b>Release notes · v1.0</b><p class="faint" style="margin:6px 0 0">Brand DNA and ${F_TABS.length} foundations across ${m.project.channels.map((c) => channelLabel(c.id)).join(', ')}. ${r.report.summary.errors} errors, ${flags.length} open flags.</p></div>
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
