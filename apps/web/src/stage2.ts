/**
 * Screens 07–09 of "DS Studio — Product UI · Build new":
 * 07 Components — plan by channel · 08 Components — golden review (Button) · 09 Docs — review generated pages.
 * All three render engine output (planComponents, reviewGolden, generateDocs) for the current project.
 */

import type { ChannelId, ComponentSpec, DSModel, ModeId } from '#model';
import { applyTerminology, BUTTON_STATES, BUTTON_VARIANTS, VARIANT_LABEL, type CellStyle, type DocPage, type DocSet, type GoldenReview } from '#engines';
import { badge, btn, esc, icon, seg, stageBanner, swatch, type Tone } from './ui.ts';
import type { Outcome } from './engine.ts';
import { CHANNEL_META, channelLabel, type Project } from './state.ts';
import { fam, needsModel, type UIState, type View } from './screens.ts';

const shortCh = (c: ChannelId) => ({ web: 'Web', desktop: 'Desktop', ios: 'iOS', android: 'Android', website: 'Website', email: 'Email' })[c as string] ?? channelLabel(c);
const chIcon = (c: ChannelId, size = 13) => icon(CHANNEL_META[c]?.icon ?? 'box', size);
const panelTitle = (t: string) => `<h3 style="font:600 16px/24px Inter;margin:0">${esc(t)}</h3>`;
const kv = (k: string, v: string) => `<div class="hrow"><span class="muted" style="font-size:13px">${esc(k)}</span><b style="font-weight:500;font-size:13px">${esc(v)}</b></div>`;
const hexOf = (m: DSModel, name?: string) => m.tokens.primitives.find((p) => p.name === name)?.hex ?? '#FFFFFF';
const semHex = (m: DSModel, token: string, mode: ModeId) => hexOf(m, m.tokens.semantic.find((t) => t.name === token)?.modes[mode]);
const uiFont = (m: DSModel) => fam(m.brand.dna?.typefaces.find((t) => t.role === 'ui')?.family ?? 'Inter', 'Inter, sans-serif');

// ---------------------------------------------------------------- 07 component plan
const GROUPS: [ComponentSpec['group'][], string][] = [
  [['golden'], 'TIER 0 · GOLDEN'],
  [['controls'], 'TIER 1 · CONTROLS'],
  [['core'], 'TIER 2–3 · CORE'],
  [['channel'], 'CHANNEL-SPECIFIC'],
];

function variantCell(spec: ComponentSpec, ch: ChannelId): string {
  const k = spec.variants[ch];
  if (!k) return '<span class="faint">—</span>';
  if (k === 'shared') return `<span style="color:var(--ok)">${icon('check', 16)}</span>`;
  return badge(k === 'native' || k === 'material' ? 'brand' : 'info', VARIANT_LABEL[k]);
}

export function components(p: Project, out: Outcome, ui?: UIState): View {
  if (out.kind !== 'ok') return needsModel(out);
  const { plan, golden } = out.res;
  const chans = plan.channels;
  const approved = p.approved.includes('components');
  const cols = `minmax(150px,1.6fr) 56px ${chans.map(() => 'minmax(70px,1fr)').join(' ')}`;
  const row = (inner: string, extra = '') => `<div style="display:grid;grid-template-columns:${cols};gap:6px;align-items:center;padding:8px 12px;border-top:1px solid var(--line);${extra}">${inner}</div>`;
  const rows = GROUPS.map(([groups, label]) => {
    const list = plan.components.filter((c) => groups.includes(c.group));
    if (!list.length) return '';
    return `<div style="padding:6px 12px;background:var(--canvas);border-top:1px solid var(--line)"><span class="ov" style="padding:0">${label} · ${list.length}</span></div>${list
      .map((c) => row(`<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="font-weight:500;font-size:13px">${esc(c.name)}</b>${c.group === 'golden' ? badge('brand', 'Golden') : ''}</span><span>${c.group === 'channel' ? '<span class="faint">—</span>' : `<span style="color:var(--ok)">${icon('check', 16)}</span>`}</span>${chans.map((ch) => `<span>${variantCell(c, ch)}</span>`).join('')}`, c.group === 'golden' ? 'background:var(--brandSoft)' : ''))
      .join('')}`;
  }).join('');
  const setLabel = plan.set[0]?.toUpperCase() + plan.set.slice(1);
  const later = ['Components', 'Docs', ...(p.approved.includes('handoff') || p.published ? ['Handoff'] : [])];
  const banner = ui?.working
    ? stageBanner('working', 'Building the golden Button…', `Generating ${golden.spec.channels.length} channel variants and running the evaluator.`, '', 60)
    : approved
      ? stageBanner('approved', 'Components approved', `Button is locked; the other ${plan.counts.total - 1} build in batches. Reopening also reopens ${later.slice(1).join(' and ')}.`, btn('sec', 'Reopen', { 'data-action': 'reopen-components' }))
      : p.planApproved
        ? stageBanner('ready', 'Button is ready for review', 'Approve it to lock heights, padding, radius and focus for every control.', btn('pri', 'Open Button review', { 'data-route': 'golden' }))
        : stageBanner('empty', 'No components built yet', `Check the plan, then start with Button — approving it sets the rules for the other ${plan.counts.total - 1}.`, btn('pri', 'Start with Button', { 'data-action': 'start-golden' }));
  const confirm =
    approved && ui?.confirmReopen
      ? `<div class="card confirm" role="alertdialog" aria-label="Reopen components" style="display:grid;gap:10px;border-color:var(--warn)"><b>Reopen Components?</b><span class="faint">These steps go back to review: ${later.map(esc).join(' · ')}. Your choices stay as they are.</span><div class="btns">${btn('sec', 'Cancel', { 'data-action': 'reopen-cancel' })}${btn('pri', 'Reopen', { 'data-action': 'reopen-confirm' })}</div></div>`
      : '';
  return {
    main: `<div class="hrow"><div><h2 class="t">Component plan</h2><p class="lead">Recommended “${esc(setLabel)}” set from your sources, extended for ${chans.length} channel${chans.length === 1 ? '' : 's'}.</p></div>${seg('componentSet', [['starter', 'Starter'], ['product', 'Product'], ['enterprise', 'Enterprise']], plan.set)}</div>
      ${banner}${confirm}
      <div class="card pad0"><div class="scroll"><div style="min-width:${260 + chans.length * 90}px">
        ${row(`<span class="faint" style="font-weight:500">Component</span><span class="faint" style="font-weight:500">Core</span>${chans.map((ch) => `<span class="faint" style="font-weight:500;display:flex;gap:5px;align-items:center">${chIcon(ch)}${esc(shortCh(ch))}</span>`).join('')}`, 'background:var(--subtle);border-top:0')}
        ${rows}
      </div></div></div>
      <p class="faint" style="margin:0">✓ = shared spec · Native / Material = channel variant generated from the shared spec · Bulletproof = table-based button that renders in every email client · Table-safe = layout built from tables for email · — = not needed on that channel.</p>`,
    panel: `${panelTitle('Run plan')}
      ${kv('Components', `${plan.counts.core} core + ${plan.counts.channel} channel`)}
      ${kv('Channel variants', String(plan.counts.variants))}
      ${kv('Estimated time', `${plan.estimate.label} · background`)}
      ${kv('Model mix', 'Opus plan · Sonnet build')}
      ${kv('Credits', `≈ ${plan.estimate.credits} of 2,000`)}
      ${kv('Review', plan.review)}
      <div class="note" style="display:block">${icon('sparkles', 14)} <b style="color:var(--brand)">Why a golden component</b><p style="margin:6px 0 0">Button sets heights, padding, radius, focus ring and label style for every channel. Approving it once locks those decisions for ${golden.propagates.controls} controls × ${golden.propagates.channels} channel${golden.propagates.channels === 1 ? '' : 's'}.</p></div>
      <div class="card" style="padding:14px;display:grid;gap:8px"><b style="font-weight:500">Notify me</b>${seg('notify', [['batch', 'Each batch'], ['done', 'When all done']], 'batch')}<span class="faint">Email + Slack #${esc(p.client.toLowerCase().split(/\s+/)[0] ?? 'client')}-ds <span class="faint">(sample)</span></span></div>
      <div class="grow"></div>
      ${approved ? `<div class="note info">${icon('check', 16)}<span><b>Approved.</b> Changing the set reopens Components.</span></div>` : ''}
      <div class="btns">${btn('sec', 'Edit set', { 'data-action': 'soon' })}${btn('pri', approved || p.planApproved ? 'Open Button review' : 'Start with Button', { 'data-action': approved || p.planApproved ? undefined : 'start-golden', 'data-route': approved || p.planApproved ? 'golden' : undefined, disabled: ui?.working })}</div>`,
  };
}

// ---------------------------------------------------------------- 08 golden review
const STATE_LABEL: Record<string, string> = { default: 'Default', hover: 'Hover', pressed: 'Pressed', focus: 'Focus', disabled: 'Disabled', loading: 'Loading' };

function statesFor(ch: ChannelId): Set<string> {
  if (ch === 'email') return new Set(['default', 'disabled']);
  if (ch === 'ios' || ch === 'android') return new Set(['default', 'pressed', 'focus', 'disabled', 'loading']);
  return new Set(BUTTON_STATES);
}

export function buttonHTML(c: CellStyle, g: GoldenReview, page: string, font: string, label: string, height?: number): string {
  const ring = c.ring ? `box-shadow:0 0 0 ${g.focusOffset}px ${page},0 0 0 ${g.focusOffset + 3}px ${c.ring};` : '';
  const h = height ? `height:${height}px;padding:0 ${Math.round(height / 2.6)}px;font-size:${height >= 48 ? 15 : height <= 32 ? 12 : 13}px;` : 'padding:6px 10px;font-size:12px;';
  return `<span style="display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;${h}line-height:16px;font-weight:500;font-family:${esc(font)};border-radius:${g.radius}px;background:${c.fill ?? 'transparent'};color:${c.label};border:1px solid ${c.border ?? c.fill ?? 'transparent'};${ring}">${esc(label)}</span>`;
}

const checkTone = (s: 'pass' | 'warn' | 'fail'): Tone => (s === 'pass' ? 'ok' : s === 'warn' ? 'warn' : 'bad');
const checkLabel = (id: string, s: 'pass' | 'warn' | 'fail') => (s === 'pass' ? 'Pass' : s === 'fail' ? 'Fail' : id === 'size-s' ? 'Dense only' : 'Review');

export function golden(p: Project, out: Outcome, ui: UIState): View {
  if (out.kind !== 'ok') return needsModel(out);
  const { golden: g, plan, model: m } = out.res;
  const chans = g.spec.channels;
  const ch = ui.goldenChannel && chans.includes(ui.goldenChannel) ? ui.goldenChannel : chans.includes(p.primary) ? p.primary : (chans[0] as ChannelId);
  const mode = ui.previewMode;
  const page = semHex(m, 'surface/page', mode);
  const font = uiFont(m);
  const allowed = statesFor(ch);
  const approved = p.approved.includes('components');
  const fails = g.checks.filter((c) => c.status === 'fail');
  const cols = `90px repeat(${BUTTON_STATES.length},minmax(84px,1fr))`;

  const matrix = `<div class="card pad0" style="background:${page};${mode === 'dark' ? 'border-color:#333' : ''}"><div class="scroll"><div style="min-width:640px">
      <div style="display:grid;grid-template-columns:${cols};gap:4px;padding:8px 12px;background:${mode === 'dark' ? 'rgba(255,255,255,.06)' : 'var(--subtle)'}"><span></span>${BUTTON_STATES.map((s) => `<span class="faint" style="font-weight:500;color:${mode === 'dark' ? '#B8BAC2' : '#5C5F66'}">${STATE_LABEL[s]}</span>`).join('')}</div>
      ${BUTTON_VARIANTS.map((v) => `<div style="display:grid;grid-template-columns:${cols};gap:4px;padding:12px;align-items:center;border-top:1px solid ${mode === 'dark' ? 'rgba(255,255,255,.08)' : 'var(--line)'}"><b style="font-weight:500;font-size:13px;color:${mode === 'dark' ? '#F3F3F5' : '#17181C'}">${v[0]?.toUpperCase()}${v.slice(1)}</b>${BUTTON_STATES.map((s) => `<span>${allowed.has(s) ? buttonHTML(g.matrix[mode][v][s], g, page, font, s === 'loading' ? '◌ Saving' : 'Confirm') : `<span class="faint" title="Not used on ${esc(shortCh(ch))}">—</span>`}</span>`).join('')}</div>`).join('')}
    </div></div></div>`;

  const anatomy = `<div class="card"><h3>Anatomy</h3><div class="btns">${g.spec.anatomy.map((a, i) => badge('neutral', `${i + 1} · ${a}`)).join('')}</div>
      <h3 style="margin-top:16px">Properties</h3>${g.spec.props.map((pr) => `<div class="hrow" style="border-top:1px solid var(--line);padding:8px 0"><b style="font-weight:500">${esc(pr.name)}</b><span class="faint">${esc(pr.type)}${pr.values ? ` · ${esc(pr.values.join(' / '))}` : ''}</span></div>`).join('')}</div>`;

  const sizes = `<div class="card" style="background:${page}"><h3 style="color:${mode === 'dark' ? '#F3F3F5' : '#17181C'}">Sizes on ${esc(shortCh(ch))}</h3><div style="display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap">${g.sizes
      .filter((s) => !s.channels || s.channels.includes(ch))
      .map((s) => `<div style="display:grid;gap:8px;justify-items:start">${buttonHTML(g.matrix[mode].primary.default, g, page, font, 'Book visit', s.height)}<span class="faint">${s.name} · ${s.height}px${s.note ? ` · ${esc(s.note)}` : ''}</span></div>`)
      .join('')}</div><p class="faint" style="margin:12px 0 0">Minimum target on ${esc(shortCh(ch))}: ${m.scales?.controlHeight[ch] ?? '—'}${ch === 'ios' ? 'pt' : ch === 'android' ? 'dp' : 'px'}.</p></div>`;

  const tokens = `<div class="card pad0"><div class="scroll"><table><thead><tr><th>Part</th><th>Semantic token</th><th>Light</th><th>Dark</th></tr></thead><tbody>${Object.entries(g.spec.bindings)
      .map(([part, tok]) => {
        const t = m.tokens.semantic.find((x) => x.name === tok);
        return `<tr><td><b style="font-weight:500">${esc(part)}</b></td><td>${esc(tok)}</td>${(['light', 'dark'] as ModeId[]).map((md) => `<td><span style="display:inline-flex;gap:6px;align-items:center">${swatch(hexOf(m, t?.modes[md]), 16, 4)}<span class="faint">${esc(t?.modes[md] ?? '—')}</span></span></td>`).join('')}</tr>`;
      })
      .join('')}</tbody></table></div></div>`;

  const a11y = `<div class="card">${g.checks.map((c) => `<div style="border-top:1px solid var(--line);padding:10px 0"><div class="hrow"><b style="font-weight:500">${esc(c.title)}</b>${badge(checkTone(c.status), checkLabel(c.id, c.status))}</div><span class="faint">${esc(c.detail)}</span></div>`).join('')}</div>`;

  const body = { matrix, anatomy, sizes, tokens, a11y }[ui.goldenTab] ?? matrix;

  return {
    sub: `<span class="ov">COMPONENTS · ${plan.counts.total}</span>${plan.components
      .slice(0, 12)
      .map((c) => `<button type="button" class="nav ${c.id === 'button' ? 'on' : ''}" ${c.id === 'button' ? '' : 'data-action="soon"'}>${icon('box', 14)}<span>${esc(c.name)}</span>${c.id === 'button' ? (approved ? `<span class="ok" style="color:var(--ok)">${icon('check', 14)}</span>` : '<span style="color:var(--brand)">●</span>') : `<span class="faint">${approved ? 'building' : 'queued'}</span>`}</button>`)
      .join('')}<span class="faint" style="padding:6px 10px">+ ${Math.max(0, plan.counts.total - 12)} more</span>`,
    main: `<div class="hrow"><div class="btns"><h2 class="t">Button</h2>${badge('brand', 'Golden')}${fails.length ? badge('bad', `${fails.length} check${fails.length > 1 ? 's' : ''} failing`) : badge('ok', `Evaluator passed · ${Math.max(1, g.iterations.length - 1)} fixes`)}</div>
        <div class="btns">${seg('goldenChannel', chans.map((c) => [c, shortCh(c)] as [string, string]), ch)}${seg('previewMode', [['light', 'Light'], ['dark', 'Dark']], mode)}</div></div>
      ${
        approved
          ? stageBanner('approved', 'Button approved', `Locked for ${g.propagates.controls} controls × ${g.propagates.channels} channel${g.propagates.channels === 1 ? '' : 's'}. The other ${plan.counts.total - 1} components build in the background.`, btn('sec', 'Open docs', { 'data-route': 'docs' }))
          : fails.length
            ? stageBanner('blocked', `${fails.length} check${fails.length > 1 ? 's' : ''} failing`, fails.map((c) => `${c.title}: ${c.detail}`).join(' · '), btn('pri', 'Edit in Foundations · Color', { 'data-route': 'color' }))
            : stageBanner('ready', 'Button is ready to approve', g.propagates.summary)
      }
      ${seg('goldenTab', [['matrix', 'Variants × states'], ['anatomy', 'Anatomy'], ['sizes', 'Sizes'], ['tokens', 'Tokens'], ['a11y', 'Accessibility']], ui.goldenTab)}
      ${body}
      <div class="card"><h3>How Button adapts per channel</h3>${chans.map((c) => `<div style="display:grid;grid-template-columns:20px 80px minmax(0,1fr);gap:10px;align-items:center;padding:6px 0;${c === ch ? 'font-weight:500' : ''}"><span class="muted">${chIcon(c, 16)}</span><b style="font-weight:500;font-size:13px">${esc(shortCh(c))}</b><span class="faint">${esc(g.adaptations[c] ?? '')}</span></div>`).join('')}</div>`,
    panel: `${panelTitle('Checks')}
      ${g.checks.map((c) => `<div class="hrow" title="${esc(c.detail)}"><span style="font-size:13px">${esc(c.title)}</span>${badge(checkTone(c.status), checkLabel(c.id, c.status))}</div>`).join('')}
      <div class="note" style="display:block">${icon('sparkles', 14)} <b style="color:var(--brand)">Evaluator · ${g.iterations.length} step${g.iterations.length === 1 ? '' : 's'}</b>${g.iterations.map((it, i) => `<div style="margin-top:6px;font-size:12px;line-height:16px">${i + 1}. ${esc(it)}</div>`).join('')}</div>
      <div class="card" style="padding:14px;border-color:var(--brand)"><b style="color:var(--brand);font-size:12px;font-weight:500">Approving propagates to</b><p class="faint" style="margin:6px 0 0">${esc(g.propagates.summary)}</p></div>
      <div class="grow"></div>
      ${approved ? `<div class="note info">${icon('check', 16)}<span><b>Approved.</b> The other ${plan.counts.total - 1} components build in the background, batch by batch.</span></div>` : `<div class="note warn"><span class="av" style="width:24px;height:24px;font-size:10px">RM</span><span>Rohan Mehta co-approves <span class="faint">(sample)</span></span></div>`}
      ${fails.length && !approved ? `<div class="note bad">${icon('alert', 16)}<span><b>${fails.length} failing check${fails.length > 1 ? 's' : ''}</b> block approval.</span></div>` : ''}
      <div class="btns">${btn('sec', 'Request changes', { 'data-action': 'soon' })}${btn('pri', approved ? 'Approved ✓' : 'Approve Button', { 'data-action': 'approve-golden', disabled: approved || fails.length > 0 })}</div>`,
  };
}

// ---------------------------------------------------------------- 09 docs
export function docSet(p: Project, docs: DocSet): DocSet {
  let set = docs;
  for (const t of p.terms ?? []) set = applyTerminology(set, t.from, t.to).set;
  return set;
}

export function termCount(p: Project, from: string): number {
  const out = runProjectCache.get(p.id);
  return out ? applyTerminology(docSet(p, out), from, '·').changes : 0;
}
/** Last rendered doc set per project, so the terminology action can report what it changed. */
const runProjectCache = new Map<string, DocSet>();

const pageDone = (pg: DocPage) => Object.values(pg.checklist).every(Boolean);

function liveExample(pg: DocPage, m: DSModel, g: GoldenReview, spec?: ComponentSpec): string {
  const page = semHex(m, 'surface/page', 'light');
  const font = uiFont(m);
  if (pg.component === 'button') {
    const l = g.matrix.light;
    return `<div style="display:flex;gap:10px;flex-wrap:wrap;padding:16px;border-radius:10px;background:${page}">${buttonHTML(l.primary.default, g, page, font, 'Book visit')}${buttonHTML(l.secondary.default, g, page, font, 'Reschedule')}${buttonHTML(l.tertiary.default, g, page, font, 'Learn more')}${buttonHTML(l.danger.default, g, page, font, 'Cancel visit')}</div>`;
  }
  if (spec) {
    return `<div style="display:flex;gap:8px;flex-wrap:wrap;padding:14px;border-radius:10px;background:${page}">${Object.entries(spec.bindings)
      .map(([part, tok]) => `<span style="display:inline-flex;gap:6px;align-items:center;padding:4px 8px;border-radius:6px;background:#fff;border:1px solid var(--line)">${swatch(semHex(m, tok, 'light'), 14, 3)}<span class="faint">${esc(part)} → ${esc(tok)}</span></span>`)
      .join('')}</div>`;
  }
  if (pg.id === 'color') return `<div class="btns">${(m.brand.dna?.colors ?? []).map((c) => `<span style="display:inline-flex;gap:6px;align-items:center">${swatch(c.hex, 28, 6)}<span class="faint">${esc(c.role)}<br>${esc(c.hex)}</span></span>`).join('')}</div>`;
  return '';
}

function doDont(pg: DocPage, m: DSModel, g: GoldenReview): string {
  if (!pg.dos.length && !pg.donts.length) return '';
  const page = semHex(m, 'surface/page', 'light');
  const font = uiFont(m);
  const ex = (kind: 'do' | 'dont') => {
    if (pg.component !== 'button') return '';
    const l = g.matrix.light;
    return `<div style="display:flex;gap:8px;padding:12px;border-radius:8px;background:#fff">${buttonHTML(l.primary.default, g, page, font, 'Confirm')}${kind === 'do' ? buttonHTML(l.secondary.default, g, page, font, 'Back') : buttonHTML(l.primary.default, g, page, font, 'Pay now')}</div>`;
  };
  return `<div class="g2">
    <div style="background:var(--okBg, #E6F5EE);border-radius:10px;padding:14px;display:grid;gap:8px;align-content:start"><b style="color:var(--ok);display:flex;gap:6px;align-items:center">${icon('check', 14)} Do</b>${ex('do')}${pg.dos.map((d) => `<span class="faint" style="color:var(--ink2)">${esc(d)}</span>`).join('')}</div>
    <div style="background:var(--badBg);border-radius:10px;padding:14px;display:grid;gap:8px;align-content:start"><b style="color:var(--bad);display:flex;gap:6px;align-items:center">${icon('x', 14)} Don’t</b>${ex('dont')}${pg.donts.map((d) => `<span class="faint" style="color:var(--ink2)">${esc(d)}</span>`).join('')}</div>
  </div>`;
}

export function docs(p: Project, out: Outcome, ui: UIState): View {
  if (out.kind !== 'ok') return needsModel(out);
  const { model: m, golden: g, plan } = out.res;
  const set = docSet(p, out.res.docs);
  runProjectCache.set(p.id, out.res.docs);
  const pg = set.pages.find((x) => x.id === ui.docPage) ?? set.pages.find((x) => x.component === 'button') ?? (set.pages[0] as DocPage);
  const spec = plan.components.find((c) => c.id === pg.component);
  const approved = p.approved.includes('docs');
  const chans = m.project.channels.map((c) => c.id);
  const chFilter = ui.docChannel !== 'all' && chans.includes(ui.docChannel) ? ui.docChannel : 'all';
  const notes = pg.channelNotes.filter((n) => chFilter === 'all' || n.channel === chFilter);
  const complete = set.pages.filter(pageDone).length;

  const sections = ['Get started', 'Foundations', 'Components', 'Channels'] as const;
  const sub = sections
    .map((sec) => {
      const list = set.pages.filter((x) => x.section === sec);
      const shown = sec === 'Components' ? list.slice(0, 8) : list;
      return `<span class="ov" style="margin-top:6px">${sec.toUpperCase()}</span>${shown
        .map((x) => `<button type="button" class="nav ${x.id === pg.id ? 'on' : ''}" data-action="doc-page" data-arg="${esc(x.id)}"><span style="flex:1">${esc(x.title)}</span>${x.id === pg.id ? '<span style="color:var(--brand)">●</span>' : pageDone(x) ? `<span style="color:var(--ok)">${icon('check', 14)}</span>` : '<span class="faint">○</span>'}</button>`)
        .join('')}${list.length > shown.length ? `<span class="faint" style="padding:4px 10px">+ ${list.length - shown.length} more components</span>` : ''}`;
    })
    .join('');

  const checklist: [keyof DocPage['checklist'], string][] = [['usage', 'Usage'], ['doDont', 'Do / don’t'], ['accessibility', 'Accessibility'], ['channelNotes', 'Channel notes'], ['example', 'Real example screenshot']];
  const voice = p.voice ?? set.voice;
  return {
    sub,
    main: `<div class="hrow">${seg('docChannel', [['all', 'All channels'], ...chans.map((c) => [c, shortCh(c)] as [string, string])], chFilter)}${seg('voice', [['friendly', 'Friendly'], ['neutral', 'Neutral'], ['technical', 'Technical']], voice)}</div>
      <article class="card" style="padding:28px;display:grid;gap:16px">
        <span class="ov" style="padding:0">${esc(pg.section.toUpperCase())}</span>
        <h2 style="font:600 28px/36px ${esc(fam(m.brand.dna?.typefaces.find((t) => t.role === 'display')?.family ?? 'Inter', 'Georgia, serif'))};letter-spacing:-.4px;margin:0">${esc(pg.title)}</h2>
        <div style="border:1.5px solid var(--brand);border-radius:8px;padding:12px;display:grid;gap:6px"><span class="btns">${badge('brand', 'Generated')}<span class="faint">${esc(voice)} voice · edit inline in Phase 1</span></span><p style="margin:0;font-size:14px;line-height:20px">${esc(pg.intro)}</p></div>
        ${liveExample(pg, m, g, spec)}
        ${pg.body.map((b) => `<p class="muted" style="margin:0;font-size:13px;line-height:18px">${esc(b)}</p>`).join('')}
        ${doDont(pg, m, g)}
        ${pg.accessibility.length ? `<div><h3 style="font:600 16px/24px Inter;margin:0 0 6px">Accessibility</h3>${pg.accessibility.map((a) => `<div class="muted" style="font-size:13px">• ${esc(a)}</div>`).join('')}</div>` : ''}
        ${notes.length ? `<div><h3 style="font:600 16px/24px Inter;margin:0 0 6px">Channel notes</h3>${notes.map((n) => `<div class="muted" style="font-size:13px;display:flex;gap:6px;align-items:center;margin-top:4px">${chIcon(n.channel)}<b style="font-weight:500">${esc(shortCh(n.channel))}</b> — ${esc(n.note)}</div>`).join('')}</div>` : chFilter !== 'all' && pg.section === 'Components' ? `<p class="faint" style="margin:0">No ${esc(shortCh(chFilter))}-specific notes: the shared spec applies.</p>` : ''}
      </article>`,
    panel: `${panelTitle('Page checklist')}
      ${checklist.map(([k, l]) => `<div class="hrow"><span style="font-size:13px">${l}</span>${pg.checklist[k] ? `<span style="color:var(--ok)">${icon('check', 16)}</span>` : badge('warn', 'Needs client')}</div>`).join('')}
      <div class="card" style="padding:14px;display:grid;gap:8px"><b style="font-weight:500">Terminology</b><span class="faint">One scoped change across every page, e.g. “visit” → “appointment”.</span>
        <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:6px;align-items:center"><input id="term-from" placeholder="visit" aria-label="Replace" style="min-width:0;height:32px;border:1px solid var(--line2);border-radius:8px;padding:0 8px"><span class="faint">→</span><input id="term-to" placeholder="appointment" aria-label="With" style="min-width:0;height:32px;border:1px solid var(--line2);border-radius:8px;padding:0 8px"></div>
        <div class="btns">${btn('sec', 'Apply to all docs', { 'data-action': 'apply-term' })}</div>
        ${(p.terms ?? []).map((t, i) => `<div class="hrow"><span class="faint">“${esc(t.from)}” → “${esc(t.to)}”</span>${btn('ghost', 'Undo', { 'data-action': 'undo-term', 'data-arg': String(i) })}</div>`).join('')}</div>
      <div class="note" style="display:block">${icon('sparkles', 14)} <b style="color:var(--brand)">Voice</b><p style="margin:6px 0 0;font-size:12px;line-height:16px">Written in “${esc(voice[0]?.toUpperCase() + voice.slice(1))}” ${p.voice ? '(chosen by you)' : 'from the Brand DNA personality'}: ${esc(m.brand.dna?.summary ?? '')}</p></div>
      <div class="card" style="padding:12px"><b style="font-size:12px">${complete} of ${set.counts.pages} pages complete</b><p class="faint" style="margin:4px 0 0">${set.counts.needsExample} component pages wait for a real product screenshot from the client.</p></div>
      <div class="grow"></div>
      ${approved ? `<div class="note info">${icon('check', 16)}<span><b>Approved.</b> Changing voice or terminology reopens Docs.</span></div>` : ''}
      <div class="btns">${btn('sec', 'Preview site', { 'data-action': 'soon' })}${btn('pri', approved ? 'Approved ✓' : 'Approve docs', { 'data-action': 'approve-docs', disabled: approved })}</div>`,
  };
}

