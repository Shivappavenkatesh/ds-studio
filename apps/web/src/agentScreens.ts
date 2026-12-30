/**
 * The Agents screen: the orchestrator's view of the pipeline (who is waiting on what), each agent's contract,
 * its last run with findings, evidence and confidence, and the agents' audit log.
 */

import { badge, btn, esc, stageBanner, type Tone } from './ui.ts';
import { AGENTS, LOW_CONFIDENCE, STATUS_LABEL, agentOf, agentState, agentsOf, blockingQuestions, needsReview, nextStep, pipelineState, type AgentId, type AgentState, type AgentStatus, type Evidence, type Finding } from './agents.ts';
import { n, title, type View } from './mvpScreens.ts';
import type { MP } from './state.ts';

const STATUS_TONE: Record<AgentStatus, Tone> = { 'not-built': 'neutral', blocked: 'neutral', ready: 'info', 'out-of-date': 'warn', waiting: 'warn', done: 'ok' };
const statusBadge = (s: AgentStatus) => badge(STATUS_TONE[s], STATUS_LABEL[s]);
const when = (iso: string) => iso.slice(0, 16).replace('T', ' ');
const STAGES: { id: (typeof AGENTS)[number]['stage']; label: string }[] = [
  { id: 'sources', label: 'Read the sources' },
  { id: 'review', label: 'Reviews A and B' },
  { id: 'gates', label: 'Gates 1–3' },
  { id: 'check', label: 'Checks' },
  { id: 'after', label: 'After approval' },
];

function evidenceLink(e: Evidence): string {
  if (e.href) return `<a href="${esc(e.href)}" target="_blank" rel="noopener noreferrer">${esc(e.label)}</a>`;
  if (e.comp) return `<button type="button" class="lnk" data-action="open-comp" data-arg="${esc(e.comp)}">${esc(e.label)}</button>`;
  if (e.route) return `<button type="button" class="lnk" data-route="${esc(e.route)}">${esc(e.label)}</button>`;
  return esc(e.label);
}
const confCell = (f: Finding) => `${Math.round(f.confidence * 100)}%${needsReview(f) ? ` ${badge('warn', 'Check')}` : ''}`;
const findingRow = (f: Finding) => `<tr><td><b style="font-weight:500">${esc(f.title)}</b><br><span class="faint">${esc(f.detail)}</span></td><td style="white-space:nowrap">${confCell(f)}</td><td>${f.evidence.map(evidenceLink).join('<br>') || '<span class="faint">—</span>'}</td></tr>`;

function actions(s: AgentState): string {
  const id = s.agent.id;
  const out: string[] = [];
  if (s.status === 'ready') out.push(btn('pri', 'Run', { 'data-action': 'agent-run', 'data-arg': id }, 'play'));
  if (s.status === 'out-of-date') out.push(btn('pri', 'Run again', { 'data-action': 'agent-run', 'data-arg': id }, 'refresh'));
  if (s.status === 'waiting' && s.approval) out.push(s.approval.route ? btn('pri', s.approval.label, { 'data-route': s.approval.route }, 'arrow-right') : btn('pri', s.approval.label, { 'data-action': 'agent-approve', 'data-arg': id }, 'check'));
  if (s.status === 'done') out.push(btn('sec', 'Run again', { 'data-action': 'agent-run', 'data-arg': id }, 'refresh'));
  return out.join('');
}

function detail(p: MP, id: AgentId): string {
  const s = agentState(p.mvp, id);
  const a = s.agent;
  const run = s.run;
  const queue = run?.findings.filter(needsReview) ?? [];
  const rest = run?.findings.filter((f) => !needsReview(f)) ?? [];
  const table = (fs: Finding[]) => `<div class="scroll"><table><thead><tr><th>Finding</th><th>Confidence</th><th>Evidence</th></tr></thead><tbody>${fs.map(findingRow).join('')}</tbody></table></div>`;
  return `<section class="card" style="display:grid;gap:14px" aria-labelledby="agent-h">
    <span class="hrow"><h2 id="agent-h" class="t" style="margin:0">${a.id} · ${esc(a.name)}</h2>${statusBadge(s.status)}</span>
    <p class="muted" style="margin:0">${esc(a.job)}. ${esc(a.produces)}.</p>
    ${s.waitingFor ? `<p style="margin:0"><b style="font-weight:500">Waiting for:</b> ${esc(s.waitingFor)}</p>` : ''}
    ${s.approval?.by ? `<p class="faint" style="margin:0">Approved by ${esc(s.approval.by.by)} on ${esc(when(s.approval.by.at))}.</p>` : ''}
    ${actions(s) ? `<div class="btns">${actions(s)}</div>` : ''}
    ${run ? `<p style="margin:0"><b style="font-weight:500">Last run:</b> ${esc(run.summary)} <span class="faint">${esc(when(run.at))} · started by ${esc(run.by)} · version ${esc(run.version)}</span></p>` : a.build === 'code' ? '<p class="faint" style="margin:0">Not run yet.</p>' : ''}
    ${queue.length ? `<div style="display:grid;gap:8px">${title(`Review queue · ${n(queue.length, 'find')}`)}<p class="faint" style="margin:0">Confidence below ${LOW_CONFIDENCE * 100}%: never accepted automatically. A person checks each one.</p>${table(queue)}</div>` : ''}
    ${rest.length ? `<div style="display:grid;gap:8px">${title(`Findings · ${rest.length}`)}${table(rest)}</div>` : ''}
    ${run?.notMeasured.length ? `<div style="display:grid;gap:6px">${title('Not measured')}<ul style="margin:0;padding-left:20px">${run.notMeasured.map((x) => `<li class="muted">${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${a.aiSlots.length ? `<div style="display:grid;gap:6px">${title('AI steps, not run')}<p class="faint" style="margin:0">These need an AI model. Until one is connected they don’t run, and nothing is shown as if they had.</p><ul style="margin:0;padding-left:20px">${a.aiSlots.map((x) => `<li class="muted">${esc(x)}</li>`).join('')}</ul></div>` : ''}
  </section>`;
}

function contract(id: AgentId): string {
  const a = agentOf(id);
  const kv = (k: string, v: string) => `<div style="display:grid;gap:2px"><span class="faint" style="font-size:12px">${esc(k)}</span><span style="font-size:13px">${esc(v)}</span></div>`;
  return `${title('Contract')}
    ${kv('Reads', a.reads)}${kv('Produces', a.produces)}${kv('Approved by', a.approvedBy)}${kv('When it can’t finish', a.ifStuck)}
    ${kv('Hands off to', a.handsOffTo.length ? a.handsOffTo.map((x) => agentOf(x).name).join(', ') : '—')}${kv('Owned by', a.ownedBy)}
    <div style="display:grid;gap:2px"><span class="faint" style="font-size:12px">Must never</span><ul style="margin:0;padding-left:18px;font-size:13px">${a.mustNever.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}

export function agents(p: MP, selected: AgentId | null): View {
  const m = p.mvp;
  const states = pipelineState(m);
  const qs = blockingQuestions(m);
  const next = nextStep(m);
  const runnable = states.filter((s) => s.status === 'ready' || s.status === 'out-of-date').length;
  const row = (s: AgentState) => `<tr${s.agent.id === selected ? ' aria-current="true" style="background:var(--subtle);box-shadow:inset 3px 0 0 var(--brand)"' : ''}><td style="width:32px" class="faint">${s.agent.id}</td><td><button type="button" class="lnk" data-action="agent-open" data-arg="${s.agent.id}"><b style="font-weight:500">${esc(s.agent.name)}</b></button><br><span class="faint">${esc(s.agent.job)}</span></td><td>${statusBadge(s.status)}</td><td class="muted">${esc(s.run && s.status === 'done' ? s.run.summary : (s.waitingFor ?? s.run?.summary ?? ''))}</td><td class="faint" style="white-space:nowrap">${s.run ? esc(when(s.run.at)) : '—'}</td></tr>`;
  const body = STAGES.map((st) => {
    const xs = states.filter((s) => s.agent.stage === st.id);
    return xs.length ? `<tr><th colspan="5" style="background:transparent;padding-top:14px">${esc(st.label)}</th></tr>${xs.map(row).join('')}` : '';
  }).join('');
  const banner = qs.length
    ? stageBanner('blocked', `${n(qs.length, 'question')} before the agents can start`, 'Asked once, at the start. Everything else waits until these are answered.')
    : stageBanner(runnable ? 'ready' : 'working', 'Next', next.text, [runnable ? btn('pri', `Run ${n(runnable, 'ready agent')}`, { 'data-action': 'agents-run-ready' }, 'play') : '', next.route ? btn('sec', 'Go there', { 'data-route': next.route }, 'arrow-right') : next.agent !== undefined && next.agent !== selected ? btn('sec', `Open ${agentOf(next.agent).name.toLowerCase()}`, { 'data-action': 'agent-open', 'data-arg': next.agent }) : ''].join(''));
  const log = agentsOf(m).log.slice(-15).reverse();
  const count = (st: AgentStatus) => states.filter((s) => s.status === st).length;
  return {
    main: `<div><h2 class="t">Agents</h2><p class="lead">Agents measure and propose; people approve. Every finding shows its evidence and how sure the agent is, and every run is logged.</p></div>
      ${banner}
      ${qs.length ? `<div class="card" style="display:grid;gap:10px">${title('Blocking questions')}${qs.map((q) => `<div class="hrow"><span>${esc(q.q)}</span>${btn('sec', 'Answer', { 'data-route': q.route })}</div>`).join('')}</div>` : ''}
      ${selected !== null ? detail(p, selected) : ''}
      <div class="card pad0"><div style="padding:16px 18px 0">${title('Pipeline')}<p class="faint" style="margin:4px 0 0">${count('done')} done · ${count('waiting')} waiting on a person · ${count('not-built')} not built yet. Agents marked Not built yet appear for the full picture; they don’t run.</p></div><div class="scroll"><table><thead><tr><th>#</th><th>Agent</th><th>Status</th><th>Result or what it waits for</th><th>Last run</th></tr></thead><tbody>${body}</tbody></table></div></div>`,
    panel: `${selected !== null ? contract(selected) : `${title('Orchestrator')}<p class="muted" style="margin:0;font-size:13px">Runs the agents in order, asks only blocking questions, and routes each decision to the person who approves it. It never approves anything itself.</p>`}
      ${title('Audit log')}
      ${log.length ? `<ul style="margin:0;padding:0;list-style:none;display:grid;gap:8px">${log.map((e) => `<li style="font-size:13px"><b style="font-weight:500">${esc(agentOf(e.agent).name)}</b> · ${esc(e.action)} <span class="faint">v${esc(e.version)} · ${esc(e.by)} · ${esc(when(e.at))}</span><br><span class="muted">${esc(e.text)}</span></li>`).join('')}</ul>` : '<p class="faint" style="margin:0;font-size:13px">No agent has run yet.</p>'}`,
  };
}
