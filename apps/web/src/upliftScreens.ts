/**
 * Screens of the Uplift flow, matching row F of "DS Studio — Journey prototype" in Figma:
 * U1 Connect + scan · U2 Gap report · U3 Plan · U4 Apply · U5 Verify, plus the choose-mode
 * screen that starts any new client project. Data comes from uplift.ts (a sample scan in Phase 0).
 */

import { badge, btn, esc, icon, iconBox, seg, stageBanner, swatch } from './ui.ts';
import type { View } from './screens.ts';
import type { Mode, Project } from './state.ts';
import {
  AGENCY_BASELINE,
  SAMPLE_SCAN,
  batchLog,
  healthScore,
  migrationLog,
  planCounts,
  progress,
  projectedScore,
  resolved,
  scoreLabel,
  type Mapping,
  type UpliftState,
} from './uplift.ts';

export interface UpUI {
  newMode: Mode;
  /** Scan progress 0–100 while a scan runs, else null. */
  scanPct: number | null;
  planFilter: 'all' | 'needs' | 'auto';
}
type UP = Project & { uplift: UpliftState };

export const upExport: Record<string, string> = {};
const scan = SAMPLE_SCAN;
const title = (t: string) => `<h3 style="font:600 16px/24px Inter;margin:0">${esc(t)}</h3>`;
const kv = (k: string, v: string) => `<div class="hrow"><span class="muted" style="font-size:13px">${esc(k)}</span><b style="font-weight:500;font-size:13px">${esc(v)}</b></div>`;
const tone = (n: number) => (n >= AGENCY_BASELINE ? 'ok' : n >= 50 ? 'warn' : 'bad');
const sampleNote = `<p class="faint" style="margin:0">Phase 0 shows a sample scan (fictional Northwind data) — the Figma scanner arrives with the plugin.</p>`;

function meter(before: number, after?: number, color?: string): string {
  const a = after === undefined ? '' : `<i style="position:absolute;inset:0 auto 0 0;width:${after}%;border-radius:4px;background:var(--okBg)"></i>`;
  return `<span style="position:relative;display:block;height:8px;border-radius:4px;background:var(--subtle)">${a}<i style="position:absolute;inset:0 auto 0 0;width:${before}%;border-radius:4px;background:${color ?? `var(--${tone(before)})`}"></i></span>`;
}

// ---------------------------------------------------------------- choose mode (#/new)
export function chooseMode(ui: UpUI): View {
  const opt = (m: Mode, ic: string, t: string, d: string, steps: string) =>
    `<button type="button" class="opt ${ui.newMode === m ? 'on' : ''}" data-action="new-mode" data-arg="${m}" aria-pressed="${ui.newMode === m}" style="flex-direction:column;gap:10px;padding:20px">${iconBox(ic, 40)}<b style="font-size:16px">${t}</b><span class="faint">${d}</span><span class="faint" style="font-size:12px">${steps}</span></button>`;
  return {
    main: `<div class="card" style="max-width:760px;width:100%;justify-self:center;display:grid;gap:22px;padding:32px;box-shadow:var(--shadow)">
      <div><h2 class="t">New client project</h2><p class="lead">Start a design system from the brand, or uplift a library the client already has.</p></div>
      <div class="fld"><label for="new-client">Client</label><input type="text" id="new-client" placeholder="Client name, like Northwind" data-enter="create" autocomplete="off"></div>
      <div class="g2">${opt('build', 'sparkles', 'Build new', 'Brand book and sites in, a complete multi-channel system out.', 'Setup · Intake · Brand DNA · Foundations · Components · Docs · Handoff')}${opt('uplift', 'refresh', 'Uplift existing', 'Scan their Figma library, score it and fix it in safe, verified batches.', 'Connect + scan · Gap report · Plan · Apply · Verify')}</div>
      <div class="hrow"><span class="faint">${ui.newMode === 'uplift' ? 'Works on a duplicate — the client’s file is never changed.' : 'You can change everything later.'}</span><div class="btns">${btn('sec', 'Cancel', { 'data-route': 'projects' })}${btn('pri', ui.newMode === 'uplift' ? 'Create and connect' : 'Create project', { 'data-action': 'create' })}</div></div>
    </div>`,
  };
}

// ---------------------------------------------------------------- U1 connect + scan
export function connect(p: UP, ui: UpUI): View {
  const u = p.uplift;
  const scanning = ui.scanPct !== null;
  const banner = u.scanned
    ? stageBanner('approved', 'Scan complete', `${scan.pages} pages · ${scan.layers.toLocaleString('en')} layers read from ${u.file}.`, btn('pri', 'Open gap report', { 'data-route': 'report' }))
    : scanning
      ? stageBanner('working', `Scanning ${u.file}…`, ui.scanPct! < 40 ? 'Reading pages and layers' : ui.scanPct! < 80 ? 'Collecting colors, text styles and components' : 'Scoring against the standards', '', ui.scanPct!)
      : stageBanner('empty', 'Not scanned yet', 'Connect the client’s library. DS Studio reads it, then works only on a duplicate.', btn('pri', 'Start scan', { 'data-action': 'start-scan' }, 'play'));
  const checks: [string, string, boolean][] = [
    ['Read the library', 'Pages, layers, styles, variables and components', true],
    ['Duplicate before any change', `Edits go to “${u.duplicate}”`, true],
    ['Never publish without you', 'You approve the plan and the final library', true],
  ];
  return {
    main: `<div><h2 class="t">Connect + scan</h2><p class="lead">Point DS Studio at the library to uplift.</p></div>
      ${banner}
      <div class="card" style="display:grid;gap:14px">
        <div class="fld"><label for="up-file">Figma file</label><input type="text" id="up-file" value="${esc(u.file)}" data-up="file" ${u.scanned || scanning ? 'readonly' : ''}></div>
        ${checks.map(([t, d, on]) => `<div class="hrow" style="justify-content:flex-start;gap:10px"><span style="color:var(--${on ? 'ok' : 'ink3'})">${icon('check', 16)}</span><span><b style="font-weight:500">${t}</b><br><span class="faint">${esc(d)}</span></span></div>`).join('')}
      </div>
      ${sampleNote}`,
    panel: `${title('What the scan reads')}
      ${kv('Pages', String(scan.pages))}${kv('Layers', scan.layers.toLocaleString('en'))}${kv('Checks', `${scan.categories.length} categories`)}${kv('Time', 'about 2 minutes')}
      <div class="note">${icon('lock', 16)}<span>Read-only until you approve a plan. Undo is kept for every batch.</span></div>`,
  };
}

// ---------------------------------------------------------------- U2 gap report
export function report(p: UP): View {
  const before = healthScore(scan);
  const after = projectedScore(scan);
  const sev = { high: 'bad', medium: 'warn', low: 'neutral' } as const;
  return {
    main: `<div class="hrow"><div><h2 class="t">Gap report</h2><p class="lead">${esc(p.uplift.file)} · ${scan.pages} pages · ${scan.layers.toLocaleString('en')} layers</p></div>${btn('pri', p.uplift.planApproved ? 'Open plan' : 'Create uplift plan', { 'data-route': 'plan' }, 'sparkles')}</div>
      <div class="g3">
        <div class="card"><span class="faint">Health score</span><div class="${tone(before)}" style="font:600 40px/48px Inter" data-score="${before}">${before}</div><span>${badge(tone(before) as 'ok', scoreLabel(before))} <span class="faint">agency baseline ${AGENCY_BASELINE}</span></span></div>
        <div class="card"><span class="faint">After uplift</span><div class="ok" style="font:600 40px/48px Inter">${after}</div><span class="faint">+${after - before} once all ${scan.phases.length} phases are applied</span></div>
        <div class="card"><span class="faint">Findings</span><div style="font:600 40px/48px Inter">${scan.findings.length}</div><span class="faint">${scan.findings.filter((f) => f.severity === 'high').length} high · ${scan.findings.filter((f) => f.severity === 'medium').length} medium</span></div>
      </div>
      <div class="card" style="display:grid;gap:12px">${title('By category')}${scan.categories
        .map((c) => `<div style="display:grid;grid-template-columns:170px minmax(0,1fr) 72px;gap:12px;align-items:center"><span style="font-size:13px">${esc(c.label)}</span>${meter(c.score, c.after)}<span class="faint" style="text-align:right">${c.score} → <b class="ok" style="font-weight:500">${c.after}</b></span></div>`)
        .join('')}<span class="faint" style="font-size:12px">Bar = today · green = after uplift</span></div>
      ${sampleNote}`,
    panel: `${title('Top findings')}
      ${scan.findings.map((f) => `<div style="display:grid;gap:4px;border-top:1px solid var(--line);padding-top:10px"><span class="hrow"><b style="font-weight:500;font-size:13px">${esc(f.title)}</b>${badge(sev[f.severity], f.severity)}</span><span class="faint">${esc(f.category)}${f.layers ? ` · ${f.layers.toLocaleString('en')} layers` : ''}</span></div>`).join('')}
      <div class="grow"></div>${btn('sec', 'Copy report', { 'data-action': 'soon' }, 'copy')}`,
  };
}

// ---------------------------------------------------------------- U3 plan
function mapRow(m: Mapping, u: UpliftState): string {
  const r = resolved(m, u.decisions);
  const locked = u.planApproved;
  const conf = m.confidence === 'high' ? badge('ok', 'High') : m.confidence === 'medium' ? badge('info', 'Medium') : badge('warn', 'Low');
  let action: string;
  if (locked) action = r === null ? badge('neutral', 'Unchanged') : r === 'keep' ? badge('neutral', 'Kept') : badge('ok', 'Mapped');
  else if (m.confidence === 'low' && !u.decisions[m.id])
    action = `<span class="btns">${[{ to: m.to, role: m.role }, ...(m.options ?? [])].map((o) => btn('sec', o.to, { 'data-action': 'map-pick', 'data-arg': `${m.id}|${o.to}`, title: o.role, style: 'height:28px' })).join('')}${btn('ghost', 'Keep', { 'data-action': 'map-pick', 'data-arg': `${m.id}|keep`, style: 'height:28px' })}</span>`;
  else if (u.decisions[m.id]) action = `<span class="btns">${badge(r === 'keep' ? 'neutral' : 'ok', r === 'keep' ? 'Kept' : 'Decided')}${btn('ghost', 'Change', { 'data-action': 'map-reset', 'data-arg': m.id, style: 'height:28px' })}</span>`;
  else action = `<span class="btns">${badge('brand', 'Auto')}${btn('ghost', 'Keep', { 'data-action': 'map-pick', 'data-arg': `${m.id}|keep`, style: 'height:28px' })}</span>`;
  const target = r === null ? `<span class="warn">Needs you</span>` : r === 'keep' ? '<span class="faint">Keep as is</span>' : `<b style="font-weight:500">${esc(r)}</b> <span class="faint">${esc([m, ...(m.options ?? [])].find((o) => o.to === r)?.role ?? '')}</span>`;
  return `<tr data-map="${m.id}"><td><span style="display:inline-flex;gap:8px;align-items:center">${swatch(m.from, 18, 4)}<code>${esc(m.from)}</code></span></td><td>${m.used}</td><td>${target}</td><td>${conf}</td><td>${action}</td></tr>`;
}

export function plan(p: UP, ui: UpUI): View {
  const u = p.uplift;
  const c = planCounts(scan, u.decisions);
  const list = scan.mappings.filter((m) => (ui.planFilter === 'needs' ? m.confidence === 'low' : ui.planFilter === 'auto' ? m.confidence !== 'low' : true));
  const banner = u.planApproved
    ? stageBanner('approved', 'Plan approved', `${c.mapped} values map to ${c.tokens} tokens. Applying runs on ${u.duplicate}.`, btn('pri', 'Open apply', { 'data-route': 'apply' }))
    : c.needs
      ? stageBanner('ready', `${c.auto} values mapped automatically`, `${c.needs} low-confidence value${c.needs === 1 ? '' : 's'} need${c.needs === 1 ? 's' : ''} you. Decide now, or approve and leave them unchanged.`)
      : stageBanner('ready', 'Every value has a decision', 'Approve the plan to start applying in batches.');
  return {
    main: `<div class="hrow"><div><h2 class="t">Uplift plan</h2><p class="lead">${scan.phases.length} phases · ${scan.phases.reduce((n, x) => n + x.batches, 0)} batches · applied to a duplicate, one verified batch at a time.</p></div>${seg('planFilter', [['all', `All ${c.values}`], ['needs', `Needs you`], ['auto', 'Auto']], ui.planFilter)}</div>
      ${banner}
      <div class="g4">${scan.phases.map((ph, i) => `<div class="card" style="display:grid;gap:4px"><span class="faint">Phase ${i + 1} · ${ph.batches} batches</span><b>${esc(ph.label)}</b><span class="faint" style="font-size:12px">${esc(ph.summary)}</span></div>`).join('')}</div>
      <div class="card pad0"><div class="scroll"><table><thead><tr><th>Value</th><th>Layers</th><th>Token</th><th>Confidence</th><th></th></tr></thead><tbody>${list.map((m) => mapRow(m, u)).join('')}</tbody></table></div></div>
      <p class="faint" style="margin:0">Colors are shown; type, spacing and component phases follow the same rules.</p>`,
    panel: `${title('Consolidation')}
      ${kv('Hard-coded values', String(c.values))}${kv('Become tokens', String(c.tokens))}${kv('Mapped automatically', String(c.auto))}${kv('Need a decision', String(c.needs))}${kv('Kept as is', String(c.kept))}${kv('Layers updated', c.layers.toLocaleString('en'))}
      <div class="note">${icon('sparkles', 16)}<span>Low confidence means two tokens fit. Undecided values stay unchanged and are flagged in the migration log.</span></div>
      <div class="grow"></div>
      <div class="btns">${btn('pri', u.planApproved ? 'Approved ✓' : c.needs ? `Approve ${c.values - c.needs} · decide ${c.needs} later` : 'Approve plan', { 'data-action': 'approve-plan', disabled: u.planApproved })}</div>`,
  };
}

// ---------------------------------------------------------------- U4 apply
export function apply(p: UP): View {
  const u = p.uplift;
  const pr = progress(scan, u.applied);
  const log = batchLog(scan, u.applied);
  const banner = pr.finished
    ? stageBanner('ready', `All ${pr.total} batches applied and verified`, 'Check the result and publish the library.', btn('pri', 'Open verify', { 'data-route': 'verify' }))
    : u.paused
      ? stageBanner('empty', `Paused at batch ${pr.applied + 1} of ${pr.total}`, 'Nothing is half-applied: each batch finishes and verifies before a pause.', btn('pri', 'Resume', { 'data-action': 'apply-pause' }, 'play'), pr.pct)
      : stageBanner('working', `Applying ${pr.current?.label ?? ''} · batch ${pr.batch}/${pr.current?.batches ?? 0}`, `${pr.applied} of ${pr.total} batches verified · ${pr.pct}%`, btn('sec', 'Pause', { 'data-action': 'apply-pause' }), pr.pct);
  let seen = 0;
  const phases = scan.phases
    .map((ph) => {
      const start = seen;
      seen += ph.batches;
      const n = Math.max(0, Math.min(ph.batches, u.applied - start));
      const st = n === ph.batches ? badge('ok', 'Verified') : n > 0 || (pr.current?.id === ph.id && !u.paused) ? badge('brand', `${n}/${ph.batches}`) : badge('neutral', 'Queued');
      return `<div style="display:grid;grid-template-columns:120px minmax(0,1fr) 90px;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)"><b style="font-weight:500">${esc(ph.label)}</b>${meter(Math.round((n / ph.batches) * 100), undefined, n === ph.batches ? 'var(--ok)' : 'var(--brand)')}<span style="text-align:right">${st}</span></div>`;
    })
    .join('');
  return {
    main: `<div><h2 class="t">Apply</h2><p class="lead">Working on <b style="font-weight:500">${esc(u.duplicate)}</b>. The client’s original file is untouched.</p></div>
      ${banner}
      <div class="card">${title('Phases')}${phases}</div>
      <div class="card"><div class="hrow">${title('Batch log')}<span class="faint">${log.length} verified</span></div>${log.length ? log.slice(-6).reverse().map((l) => `<div class="faint" style="padding:6px 0;border-top:1px solid var(--line)">${icon('check', 14)} ${esc(l.text)}</div>`).join('') : '<p class="faint">No batches yet.</p>'}</div>`,
    panel: `${title('Safety')}
      ${kv('Mode', 'Duplicate file')}${kv('Batch size', '≤ 400 layers')}${kv('Verify', 'Re-read after every batch')}${kv('Skipped and flagged', String(scan.skipped.length))}
      <div class="note">${icon('refresh', 16)}<span>Undo rolls back the last verified batch and pauses.</span></div>
      <div class="grow"></div>
      <div class="btns">${btn('sec', 'Undo last batch', { 'data-action': 'apply-undo', disabled: u.applied === 0 })}${pr.finished ? btn('pri', 'Verify', { 'data-route': 'verify' }) : btn('pri', u.paused ? 'Resume' : 'Pause', { 'data-action': 'apply-pause' })}</div>`,
  };
}

// ---------------------------------------------------------------- U5 verify
export function verify(p: UP): View {
  const u = p.uplift;
  const log = migrationLog(scan, u.decisions);
  upExport.migration = [`# ${u.duplicate} — migration log`, `Health ${log.before} → ${log.after}`, '', ...log.lines.map(([a, b]) => `- ${a}: ${b}`), '', '## Flagged', ...log.flagged.map((f) => `- ${f.where}: ${f.why}`)].join('\n');
  return {
    main: `<div class="hrow"><div><h2 class="t">Verify</h2><p class="lead">Every batch re-read and checked. Review the result before publishing.</p></div>${u.published ? badge('ok', 'Published') : badge('brand', 'Ready')}</div>
      ${u.published ? stageBanner('approved', `${u.duplicate} published`, 'Library published to the team. The migration log is in the client report.') : stageBanner('ready', 'Verified — ready to publish', `${log.flagged.length} item${log.flagged.length === 1 ? '' : 's'} flagged for follow-up; nothing else changed.`)}
      <div class="g3">
        <div class="card"><span class="faint">Health before</span><div class="${tone(log.before)}" style="font:600 40px/48px Inter">${log.before}</div><span class="faint">${scoreLabel(log.before)}</span></div>
        <div class="card"><span class="faint">Health after</span><div class="ok" style="font:600 40px/48px Inter" data-score="${log.after}">${log.after}</div><span class="faint">${scoreLabel(log.after)} · baseline ${AGENCY_BASELINE}</span></div>
        <div class="card"><span class="faint">Flagged</span><div class="${log.flagged.length ? 'warn' : 'ok'}" style="font:600 40px/48px Inter">${log.flagged.length}</div><span class="faint">left unchanged, listed below</span></div>
      </div>
      <div class="card">${title('Migration log')}${log.lines.map(([a, b]) => `<div style="display:grid;grid-template-columns:120px minmax(0,1fr);gap:12px;padding:8px 0;border-top:1px solid var(--line)"><b style="font-weight:500">${esc(a)}</b><span class="faint">${esc(b)}</span></div>`).join('')}</div>
      ${log.flagged.length ? `<div class="note warn" style="display:block"><b>${icon('alert', 16)} Flagged · ${log.flagged.length}</b>${log.flagged.map((f) => `<div style="margin-top:6px">• ${esc(f.where)} — ${esc(f.why)}</div>`).join('')}</div>` : ''}`,
    panel: `${title('Publish')}
      ${kv('Library', u.duplicate)}${kv('Batches', String(progress(scan, u.applied).total))}${kv('Health', `${log.before} → ${log.after}`)}
      ${btn('sec', 'Copy migration log', { 'data-action': 'copy', 'data-arg': 'migration' }, 'copy')}
      <div class="grow"></div>
      <div class="btns">${btn('pri', u.published ? 'Published ✓' : 'Publish library', { 'data-action': 'up-publish', disabled: u.published })}</div>`,
  };
}

// ---------------------------------------------------------------- activity (uplift)
export function activity(p: UP): string {
  const u = p.uplift;
  const log = batchLog(scan, u.applied);
  const events = [
    u.scanned ? `Scanned ${u.file}` : '',
    u.planApproved ? `Approved plan · ${Object.keys(u.decisions).length} decisions` : '',
    ...log.map((l) => l.text),
    u.published ? `Published ${u.duplicate}` : '',
  ].filter(Boolean);
  return `<div class="scrim" data-action="activity-close"></div><aside class="drawer" aria-label="Activity"><div class="hrow" style="margin-bottom:16px"><h2 class="t">Activity</h2>${btn('ghost', 'Close', { 'data-action': 'activity-close' }, 'x')}</div>
    <div class="card">${events.length ? events.reverse().map((x) => `<div class="faint" style="padding:6px 0;border-top:1px solid var(--line)">✓ ${esc(x)}</div>`).join('') : '<span class="faint">Nothing yet.</span>'}</div></aside>`;
}
