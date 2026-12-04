/**
 * DS Studio Playground — runs the Phase 0 engine (the same packages as the CLI) in the
 * browser. Inputs on the left build a BrandInput; every change re-runs the Build New
 * pipeline and redraws the result.
 */

import { buildNew, GateBlockedError, toCSS, toDTCG, type BuildResult } from '#pipeline';
import { STARTER_RULES, type Finding } from '#knowledge';
import { MIN_RATIO } from '#engines';
import type { ChannelId, Conflict, DSModel, ModeId, SemanticToken } from '#model';
import { CHANNEL_OPTIONS, PRESETS, PRESET_LABELS, toInput, type PlayState } from './presets.ts';

const STORE_KEY = 'ds-studio-playground-v1';
const TABS = ['color', 'type', 'scales', 'standards', 'history', 'export'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { color: 'Color', type: 'Type', scales: 'Scales', standards: 'Standards', history: 'History', export: 'Export' };

type Outcome =
  | { kind: 'ok'; res: BuildResult; blocked?: { stage: string; message: string } }
  | { kind: 'intake'; conflicts: Conflict[]; message: string }
  | { kind: 'error'; stage: string; message: string };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (v: unknown) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const HEX = /^#[0-9a-fA-F]{6}$/;

let state: PlayState = load();
let tab: Tab = 'color';
let onlyFailed = true;
let last: Outcome | null = null;

function load(): PlayState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return { ...clone(PRESETS.acme as PlayState), ...(JSON.parse(raw) as PlayState) };
  } catch {
    /* storage unavailable */
  }
  return clone(PRESETS.acme as PlayState);
}
function save(): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------- engine
function run(): Outcome {
  const input = toInput(state);
  try {
    return { kind: 'ok', res: buildNew(input, { rules: STARTER_RULES, allowFailures: state.allowFailures }) };
  } catch (e) {
    if (e instanceof GateBlockedError) {
      if (e.stage === 'intake') return { kind: 'intake', conflicts: e.details as Conflict[], message: e.message };
      if (e.stage === 'foundations') {
        try {
          return { kind: 'ok', res: buildNew(input, { rules: STARTER_RULES, allowFailures: true }), blocked: { stage: e.stage, message: e.message } };
        } catch (e2) {
          return { kind: 'error', stage: 'foundations', message: String(e2) };
        }
      }
      return { kind: 'error', stage: e.stage, message: e.message };
    }
    return { kind: 'error', stage: 'engine', message: e instanceof Error ? e.message : String(e) };
  }
}

// ---------------------------------------------------------------- inputs
function seg(key: string, opts: [string, string][], value: string): string {
  return `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-seg="${key}" data-v="${v}" aria-pressed="${v === value}">${l}</button>`).join('')}</div>`;
}
function colorRow(key: string, label: string, value: string): string {
  return `<div class="f"><label for="t-${key}">${label}</label><div class="colr"><input type="color" id="c-${key}" data-k="${key}" value="${value}" aria-label="${label} picker"><input type="text" id="t-${key}" data-k="${key}" value="${value}" maxlength="7" spellcheck="false"></div></div>`;
}
function slider(key: string, a: string, b: string, value: number): string {
  return `<div class="slider"><div class="ends"><span>${a}</span><span>${b}</span></div><input type="range" id="s-${key}" data-k="${key}" min="0" max="100" value="${value}" aria-label="${a} to ${b}"></div>`;
}

function renderAside(): void {
  const s = state;
  $('aside').innerHTML = `
    <h2>Project</h2>
    <div class="f"><label for="client">Client</label><input type="text" id="client" data-k="client" value="${esc(s.client)}"></div>
    <div class="f"><label for="summary">Brand in a sentence</label><input type="text" id="summary" data-k="summary" value="${esc(s.summary)}"></div>
    <h2>Channels</h2>
    <div class="chips" id="chips">${CHANNEL_OPTIONS.map((c) => `<label class="chip${s.channels.includes(c.id) ? ' on' : ''}"><input type="checkbox" data-ch="${c.id}" ${s.channels.includes(c.id) ? 'checked' : ''}>${c.label}${c.ready ? '' : ' · later'}</label>`).join('')}</div>
    <div class="f"><label for="primary">Primary channel</label><select id="primary" data-k="primary">${s.channels.map((c) => `<option value="${c}" ${c === s.primary ? 'selected' : ''}>${esc(CHANNEL_OPTIONS.find((o) => o.id === c)?.label ?? c)}</option>`).join('')}</select></div>
    <h2>Brand colors</h2>
    ${colorRow('colors.primary', 'Primary', s.colors.primary)}
    ${colorRow('colors.accent', 'Accent', s.colors.accent)}
    ${colorRow('colors.neutral', 'Neutral', s.colors.neutral)}
    ${colorRow('colors.ink', 'Ink', s.colors.ink)}
    ${colorRow('webPrimary', 'Primary on the client’s website', s.webPrimary)}
    <p class="hint">A second, lower-ranked source. Close to the brand primary → merged automatically. Far from it → intake asks you to decide.</p>
    <h2>Typefaces</h2>
    <div class="row2"><div class="f"><label for="fd">Display</label><input type="text" id="fd" data-k="fonts.display" value="${esc(s.fonts.display)}"></div>
    <div class="f"><label for="fm">Display from (px)</label><input type="number" id="fm" data-k="fonts.displayMin" value="${s.fonts.displayMin}" min="12" max="64"></div></div>
    <div class="f"><label for="fl">Display license</label><select id="fl" data-k="fonts.displayLicense">${(['ok', 'needs-client', 'unknown'] as const).map((v) => `<option value="${v}" ${v === s.fonts.displayLicense ? 'selected' : ''}>${v === 'ok' ? 'Licensed for all channels' : v === 'needs-client' ? 'Needs client confirmation' : 'Unknown'}</option>`).join('')}</select></div>
    <div class="row2"><div class="f"><label for="fu">UI & body</label><input type="text" id="fu" data-k="fonts.ui" value="${esc(s.fonts.ui)}"></div>
    <div class="f"><label for="fe">Email</label><input type="text" id="fe" data-k="fonts.email" value="${esc(s.fonts.email)}"></div></div>
    <h2>Personality</h2>
    ${slider('personality.formalFriendly', 'Formal', 'Friendly', s.personality.formalFriendly)}
    ${slider('personality.calmEnergetic', 'Calm', 'Energetic', s.personality.calmEnergetic)}
    ${slider('personality.classicModern', 'Classic', 'Modern', s.personality.classicModern)}
    ${slider('personality.denseSpacious', 'Dense', 'Spacious', s.personality.denseSpacious)}
    <h2>Foundations</h2>
    <div class="f"><span class="lbl">Type scale ratio</span>${seg('typeRatio', [['1.2', '1.200'], ['1.25', '1.250'], ['1.333', '1.333']], String(s.typeRatio))}</div>
    <div class="f"><span class="lbl">Base size</span>${seg('typeBase', [['14', '14'], ['15', '15'], ['16', '16'], ['17', '17']], String(s.typeBase))}</div>
    <div class="f"><span class="lbl">Color chroma</span>${seg('chroma', [['natural', 'Natural'], ['vivid', 'Vivid'], ['muted', 'Muted']], s.chroma)}</div>
    <div class="f"><label for="s-nt">Neutral tint</label><input type="range" id="s-nt" data-k="neutralTint" min="0" max="0.05" step="0.005" value="${s.neutralTint}"></div>
    <label class="chip" style="margin-top:6px"><input type="checkbox" id="af" data-k="allowFailures" ${s.allowFailures ? 'checked' : ''}>Continue past standards errors</label>`;
}

function setPath(path: string, value: unknown): void {
  const keys = path.split('.');
  let o = state as unknown as Record<string, unknown>;
  for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
  o[keys[keys.length - 1] as string] = value;
}

// ---------------------------------------------------------------- output helpers
const hexOf = (m: DSModel, primitive: string) => m.tokens.primitives.find((p) => p.name === primitive)?.hex ?? '#FF00FF';
const semHex = (m: DSModel, name: string, mode: ModeId) => {
  const t = m.tokens.semantic.find((x) => x.name === name);
  return t ? hexOf(m, t.modes[mode]) : '#FF00FF';
};
const textOn = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const l = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return l > 0.55 ? '#000' : '#fff';
};
const font = (family: string, fallback: string) => `'${family.replace(/'/g, '')}', ${fallback}`;

function statusHTML(out: Outcome): string {
  const stages = ['Setup', 'Intake', 'Brand DNA', 'Foundations'];
  let done = 0;
  let blockedAt = -1;
  if (out.kind === 'intake') {
    done = 1;
    blockedAt = 1;
  } else if (out.kind === 'error') {
    blockedAt = out.stage === 'setup' ? 0 : 3;
    done = blockedAt;
  } else {
    done = out.blocked ? 3 : 4;
    if (out.blocked) blockedAt = 3;
  }
  const gates = stages.map((s, i) => (i < done ? `<span class="gate done">✓ ${s}</span>` : i === blockedAt ? `<span class="gate block">✋ ${s}</span>` : `<span class="gate">${s}</span>`)).join('');
  let figs = '';
  if (out.kind === 'ok') {
    const r = out.res;
    const s = r.report.summary;
    figs = `<div class="figs">
      <div class="fig2"><b class="${s.errors ? 'bad' : 'ok'}">${s.errors}</b><span>standards errors</span></div>
      <div class="fig2"><b class="${s.warnings ? 'warn' : ''}">${s.warnings}</b><span>warnings</span></div>
      <div class="fig2"><b>${r.store.history.length}</b><span>model versions</span></div>
      <div class="fig2"><b>${r.ops.summary.total}</b><span>Figma operations</span></div></div>`;
  }
  return `<section class="status"><div><h2 class="client">${esc(state.client)}</h2><p class="sum">${esc(state.summary)}</p><div class="gates">${gates}</div></div>${figs}</section>`;
}

function rampsHTML(m: DSModel): string {
  const ramps = [...new Set(m.tokens.primitives.filter((p) => p.ramp !== 'base').map((p) => p.ramp))];
  return `<div class="card"><h3>Primitive ramps · OKLCH, brand colors pinned (outlined)</h3><div class="scroll">${ramps
    .map((r) => {
      const ps = m.tokens.primitives.filter((p) => p.ramp === r);
      const gen = ps.every((p) => p.origin === 'generated');
      return `<div class="ramp"><b>${r}${gen ? '<small>generated</small>' : ''}</b>${ps.map((p) => `<div class="sw${p.pinned ? ' pin' : ''}" style="background:${p.hex};color:${textOn(p.hex)}" title="${p.name} ${p.hex}">${p.step}</div>`).join('')}</div>`;
    })
    .join('')}</div></div>`;
}

function previewHTML(m: DSModel): string {
  const display = m.brand.dna?.typefaces.find((t) => t.role === 'display')?.family ?? 'Georgia';
  const ui = m.brand.dna?.typefaces.find((t) => t.role === 'ui')?.family ?? 'Inter';
  const r = m.scales?.radius ?? { control: 8, card: 12 };
  const card = (mode: ModeId) => `<div class="ui" style="background:${semHex(m, 'surface/page', mode)};color:${semHex(m, 'text/primary', mode)};font-family:${esc(font(ui, 'Inter, sans-serif'))}">
    <span class="mode">${mode}</span>
    <div class="panel" style="background:${semHex(m, 'surface/raised', mode)};border-color:${semHex(m, 'border/default', mode)};border-radius:${r.card}px">
      <div style="font:600 22px/1.2 ${esc(font(display, 'Georgia, serif'))}">Book an appointment</div>
      <div style="color:${semHex(m, 'text/secondary', mode)};margin-top:4px">Choose a time that works for you.</div>
      <div class="in" style="border-color:${semHex(m, 'border/strong', mode)};border-radius:${r.control}px">Tue, 12 Jan · 10:30</div>
      <div class="btns"><span class="b" style="background:${semHex(m, 'action/primary', mode)};color:${semHex(m, 'on-action/primary', mode)};border-radius:${r.control}px">Confirm</span>
      <span class="b" style="border:1px solid ${semHex(m, 'border/strong', mode)};border-radius:${r.control}px">Cancel</span>
      <span style="color:${semHex(m, 'text/link', mode)};text-decoration:underline">Learn more</span></div>
      <div class="note2" style="background:${semHex(m, 'fill/accent', mode)};color:${semHex(m, 'text/accent', mode)}">New: video visits available</div>
      <div style="margin-top:10px;font-size:13px"><span style="color:${semHex(m, 'feedback/success', mode)}">● Confirmed</span> &nbsp; <span style="color:${semHex(m, 'feedback/danger', mode)}">● Payment failed</span></div>
    </div></div>`;
  return `<div class="card"><h3>Live preview · semantic tokens in use</h3><div class="pv">${card('light')}${card('dark')}</div></div>`;
}

function semanticHTML(m: DSModel): string {
  const chip = (t: SemanticToken, mode: ModeId) => `<span class="tok"><span class="dot" style="background:${hexOf(m, t.modes[mode])}"></span>${t.modes[mode]}</span>`;
  const ratio = (t: SemanticToken, mode: ModeId) => {
    const v = t.contrast?.[mode];
    const min = MIN_RATIO[t.usage];
    if (v === undefined || min === undefined) return '<span class="why">—</span>';
    return `<span class="badge ${v >= min ? 'ok' : 'bad'}">${v.toFixed(2)}</span>`;
  };
  return `<div class="card"><h3>Semantic tokens · light / dark, with contrast against their background</h3><div class="scroll"><table><thead><tr><th>Token</th><th>Light</th><th>Dark</th><th>Light</th><th>Dark</th><th>Why</th></tr></thead><tbody>${m.tokens.semantic
    .map((t) => `<tr><td><b>${t.name}</b>${t.against ? `<div class="why">on ${t.against}</div>` : ''}</td><td>${chip(t, 'light')}</td><td>${chip(t, 'dark')}</td><td>${ratio(t, 'light')}</td><td>${ratio(t, 'dark')}</td><td class="why">${esc(t.rationale ?? '')}</td></tr>`)
    .join('')}</tbody></table></div></div>`;
}

function typeHTML(m: DSModel): string {
  const chans = m.project.channels.map((c) => c.id);
  const label = (c: ChannelId) => CHANNEL_OPTIONS.find((o) => o.id === c)?.label ?? c;
  const table = `<div class="card"><h3>One scale, translated per channel</h3><div class="scroll"><table><thead><tr><th>Token</th>${chans.map((c) => `<th>${label(c)}</th>`).join('')}</tr></thead><tbody>${m.type
    .map(
      (t) =>
        `<tr><td><b>${t.name}</b><div class="why">${t.weight}</div></td>${chans
          .map((c) => {
            const v = t.perChannel[c];
            return `<td>${v ? `<span style="white-space:nowrap">${v.display} / ${v.lineHeight}</span>${v.platformStyle ? `<div class="why">${v.platformStyle}</div>` : ''}<div class="why">${esc(v.family)}</div>` : '<span class="why">adapter later</span>'}</td>`;
          })
          .join('')}</tr>`,
    )
    .join('')}</tbody></table></div></div>`;
  const primary = m.project.channels.find((c) => c.primary)?.id ?? 'web';
  const fallback = (fam: string) => (fam === m.brand.dna?.typefaces.find((t) => t.role === 'display')?.family ? 'Georgia, serif' : 'Inter, sans-serif');
  const spec = `<div class="card"><h3>Specimen · ${esc(label(primary))} (primary channel)</h3><div class="spec">${m.type
    .map((t) => {
      const v = t.perChannel[primary];
      if (!v) return '';
      return `<div class="ln"><span class="why">${t.name}<br>${v.size}/${v.lineHeight}</span><span class="t" style="font:${t.weight} ${v.size}px/${v.lineHeight}px ${esc(font(v.family, fallback(v.family)))};letter-spacing:${t.tracking / 100}em">${t.role === 'body' || t.role === 'caption' ? 'Your appointments, reminders and results in one place.' : t.role === 'label' ? 'Reschedule visit' : 'Care that feels close'}</span></div>`;
    })
    .join('')}</div></div>`;
  return table + spec;
}

function scalesHTML(m: DSModel): string {
  const s = m.scales;
  if (!s) return '';
  const maxH = Math.max(...Object.values(s.controlHeight).map((v) => v ?? 0), 48);
  return `<div class="card"><h3>Why these values</h3>${s.rationale.map((r) => `<div>${esc(r)}</div>`).join('')}</div>
  <div class="card"><h3>Radius</h3><div class="radii">${Object.entries(s.radius)
    .filter(([k]) => k !== 'pill')
    .map(([k, v]) => `<div style="border-radius:${v}px">${k} · ${v}px</div>`)
    .join('')}<div style="border-radius:999px">pill</div></div></div>
  <div class="card"><h3>Minimum control height per channel</h3><div class="bars">${Object.entries(s.controlHeight)
    .map(([c, v]) => `<div class="bar"><span>${esc(CHANNEL_OPTIONS.find((o) => o.id === c)?.label ?? c)}</span><i style="width:${((v ?? 0) / maxH) * 100}%"></i><span class="num">${v}px</span></div>`)
    .join('')}</div></div>
  <div class="card"><h3>Spacing</h3><div class="bars">${s.space.map((v, i) => `<div class="bar"><span>space/${i + 1}</span><i style="width:${(v / (s.space[s.space.length - 1] ?? 1)) * 100}%"></i><span class="num">${v}px</span></div>`).join('')}</div></div>
  <div class="card"><h3>Motion · ${s.motion.baseMs}ms, ${esc(s.motion.easing)}</h3><div class="motion"><button class="btn" type="button" id="play">Play</button><div class="track" id="track"><span style="transition:left ${s.motion.baseMs}ms ${esc(s.motion.easing)}"></span></div></div></div>`;
}

function standardsHTML(r: BuildResult): string {
  const list: Finding[] = r.report.findings.filter((f) => !onlyFailed || !f.passed);
  const sev = (f: Finding) => (f.passed ? '<span class="badge ok">pass</span>' : `<span class="badge ${f.severity === 'error' ? 'bad' : f.severity === 'warning' ? 'warn' : 'info'}">${f.severity}</span>`);
  return `<div class="card"><h3>${r.report.rulesEvaluated.length} rules · ${r.report.summary.passed} checks passed</h3>
  <div style="margin-bottom:12px">${seg('onlyFailed', [['1', 'Open findings'], ['0', 'All checks']], onlyFailed ? '1' : '0')}</div>
  ${list.length ? `<div class="scroll"><table><thead><tr><th>Result</th><th>Rule</th><th>Finding</th><th>Source</th></tr></thead><tbody>${list
    .map((f) => `<tr><td>${sev(f)}</td><td>${esc(f.ruleId)}</td><td>${esc(f.message)}</td><td>${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.citation)}</a>` : esc(f.citation)}</td></tr>`)
    .join('')}</tbody></table></div>` : '<p class="ok">No open findings.</p>'}</div>`;
}

function historyHTML(r: BuildResult): string {
  return `<div class="card"><h3>Every change is a versioned patch with an author and a reason</h3><ul class="hist">${r.store.history
    .map((v) => {
      const who = v.patch?.author ?? 'system';
      const kind = who.split(':')[0] ?? 'system';
      return `<li><b>v${v.version}</b><span class="who ${esc(kind)}">${esc(who)}</span><span class="r">${esc(v.patch?.reason ?? 'Project created')}</span></li>`;
    })
    .join('')}</ul></div>`;
}

const exportText: Record<string, string> = {};
function exportHTML(r: BuildResult): string {
  exportText.ops = JSON.stringify(r.ops, null, 2);
  exportText.css = toCSS(r.model);
  exportText.tokens = JSON.stringify(toDTCG(r.model), null, 2);
  exportText.model = JSON.stringify(r.model, null, 2);
  return `<div class="card"><h3>Take it into Figma</h3>
  <p>Copy the Figma operations, open the DS Studio plugin in a Figma file, paste them and click <b>Apply &amp; verify</b>. ${r.ops.summary.total} operations: ${r.ops.summary.creates} creates.</p>
  <div class="copyrow"><button class="btn pri" type="button" data-copy="ops">Copy Figma ops</button><button class="btn" type="button" data-copy="css">Copy tokens.css</button><button class="btn" type="button" data-copy="tokens">Copy tokens.json</button><button class="btn" type="button" data-copy="model">Copy model.json</button></div>
  <pre id="copyout">${esc(exportText.css)}</pre></div>`;
}

function intakeHTML(out: Extract<Outcome, { kind: 'intake' }>): string {
  return `<div class="banner"><b>Intake gate:</b> ${esc(out.message)}. Pick one value per conflict — the pipeline continues as soon as all are resolved.</div>${out.conflicts
    .map(
      (c) => `<div class="card"><h3>${esc(c.kind === 'color' ? 'Color' : 'Typeface')} · ${esc(c.role)}</h3><div class="why">${esc(c.note ?? '')}</div><div class="cand">${c.candidates
        .map((x) => `<button type="button" data-resolve="${esc(c.id)}" data-v="${esc(x.value)}">${c.kind === 'color' ? `<span class="dot" style="background:${esc(x.value)}"></span>` : ''}<span><b>${esc(x.value)}</b><br><span class="why">${x.sourceId === 'src-book' ? 'Brand guidelines · rank 1' : 'Client website · rank 2'}</span></span></button>`)
        .join('')}</div></div>`,
    )
    .join('')}`;
}

function renderMain(): void {
  const out = (last = run());
  let body = statusHTML(out);
  if (out.kind === 'intake') body += intakeHTML(out);
  else if (out.kind === 'error') body += `<div class="banner"><b>${esc(out.stage)} gate:</b> ${esc(out.message)}</div>`;
  else {
    const r = out.res;
    if (out.blocked) body += `<div class="banner"><b>Foundations gate blocked:</b> ${esc(out.blocked.message)}. The preview below shows the failing result — see Standards.</div>`;
    const notes = r.notes.filter((n) => n.includes('merged') || n.includes('adapters'));
    if (notes.length) body += `<div class="card why" style="padding:10px 14px">${notes.map(esc).join('<br>')}</div>`;
    body += `<nav class="tabs" role="tablist">${TABS.map((t) => `<button type="button" role="tab" data-tab="${t}" aria-selected="${t === tab}">${TAB_LABEL[t]}${t === 'standards' && r.report.summary.errors + r.report.summary.warnings ? ` · ${r.report.summary.errors + r.report.summary.warnings}` : ''}</button>`).join('')}</nav>`;
    const m = r.model;
    body +=
      tab === 'color' ? rampsHTML(m) + previewHTML(m) + semanticHTML(m)
      : tab === 'type' ? typeHTML(m)
      : tab === 'scales' ? scalesHTML(m)
      : tab === 'standards' ? standardsHTML(r)
      : tab === 'history' ? historyHTML(r)
      : exportHTML(r);
  }
  $('main').innerHTML = body;
}

let timer = 0;
const schedule = () => {
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    save();
    renderMain();
  }, 90);
};

// ---------------------------------------------------------------- events
{
  const sel = $<HTMLSelectElement>('preset');
  sel.innerHTML = Object.keys(PRESETS).map((k) => `<option value="${k}">${esc(PRESET_LABELS[k] ?? k)}</option>`).join('');
  sel.value = state.preset;
  sel.addEventListener('change', () => {
    state = clone(PRESETS[sel.value] as PlayState);
    renderAside();
    schedule();
  });
  $('reset').addEventListener('click', () => {
    state = clone(PRESETS[state.preset] as PlayState);
    renderAside();
    schedule();
  });

  const aside = $('aside');
  aside.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    const k = el.dataset.k;
    if (!k) return;
    let v: unknown = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? Number(el.value) : el.value;
    if (k.startsWith('colors.') || k === 'webPrimary') {
      const hex = String(v).trim().toUpperCase();
      if (!HEX.test(hex)) return;
      v = hex;
      const id = k.replace(/\./g, '\\.');
      const pair = aside.querySelector<HTMLInputElement>(el.type === 'color' ? `#t-${id}` : `#c-${id}`);
      if (pair && pair !== el) pair.value = el.type === 'color' ? hex : hex.toLowerCase();
      // a changed color invalidates earlier conflict decisions
      state.resolutions = {};
    }
    if (k === 'fonts.display') state.resolutions = {};
    setPath(k, v);
    schedule();
  });
  aside.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    const ch = el.dataset.ch as ChannelId | undefined;
    if (!ch) return;
    const on = new Set(state.channels);
    if (el.checked) on.add(ch);
    else if (on.size > 1) on.delete(ch);
    else el.checked = true;
    state.channels = CHANNEL_OPTIONS.map((o) => o.id).filter((id) => on.has(id));
    if (!state.channels.includes(state.primary)) state.primary = state.channels[0] as ChannelId;
    renderAside();
    schedule();
  });
  document.addEventListener('click', async (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-seg],[data-tab],[data-resolve],[data-copy],#play');
    if (!t) return;
    if (t.dataset.seg) {
      const k = t.dataset.seg;
      const v = t.dataset.v ?? '';
      if (k === 'onlyFailed') onlyFailed = v === '1';
      else if (k === 'chroma') state.chroma = v as PlayState['chroma'];
      else setPath(k, Number(v));
      t.parentElement?.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === t)));
      schedule();
    } else if (t.dataset.tab) {
      tab = t.dataset.tab as Tab;
      renderMain();
    } else if (t.dataset.resolve) {
      state.resolutions = { ...state.resolutions, [t.dataset.resolve]: t.dataset.v ?? '' };
      schedule();
    } else if (t.dataset.copy) {
      const text = exportText[t.dataset.copy] ?? '';
      const pre = $('copyout');
      pre.textContent = text;
      const label = t.textContent;
      try {
        await navigator.clipboard.writeText(text);
        t.textContent = 'Copied ✓';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const s = window.getSelection();
        s?.removeAllRanges();
        s?.addRange(range);
        t.textContent = 'Selected — press Ctrl/⌘+C';
      }
      setTimeout(() => (t.textContent = label), 1800);
    } else if (t.id === 'play') {
      $('track').classList.toggle('go');
    }
  });
}

renderAside();
renderMain();
void last;
