/**
 * Review B on the Components screen: the reference matcher's call for every component, the designer's decisions,
 * and the confirmation that hands the matched set to the component builder.
 */
import { agentState } from './agents.ts';
import type { Discovery } from './discovery.ts';
import { when } from './guestPage.ts';
import { CALL_LABEL, LOOK_LABEL, matches, matchesLocked, matchesOpen, type Call, type LookChoice, type Match } from './matcher.ts';
import type { MvpState } from './mvp.ts';
import { FILL_KIND_LABEL, FILL_STATUS_LABEL, PREBUILT, fillStatus, fills, type FillStatus } from './fills.ts';
import { badge, btn, esc, icon, type Tone } from './ui.ts';

const TONE: Record<Call, Tone> = { matched: 'ok', extend: 'warn', new: 'info' };
const h3 = (t: string) => `<h3 style="font:600 16px/24px Inter;margin:0">${esc(t)}</h3>`;

function callCell(x: Match, locked: boolean): string {
  if (locked) return badge(TONE[x.call], CALL_LABEL[x.call]);
  const canLib = !!x.proposal.spec || !!x.spec;
  const opts = (['matched', 'extend', 'new'] as Call[]).filter((c) => c === 'new' || canLib);
  const sel = `<select data-match="${esc(x.comp.id)}" aria-label="${esc(`Call for ${x.comp.name}`)}">${opts.map((c) => `<option value="${c}"${c === x.call ? ' selected' : ''}>${CALL_LABEL[c]}</option>`).join('')}</select>`;
  const changed = x.decision && (x.decision.call !== x.proposal.call || x.decision.spec !== x.proposal.spec);
  const who = x.decision ? `<span class="faint" style="font-size:12px">${changed ? `Proposed ${esc(CALL_LABEL[x.proposal.call])} · ` : ''}${esc(x.decision.by)}</span>` : `<span class="faint" style="font-size:12px">As proposed</span>`;
  return `<div style="display:grid;gap:4px">${sel}${who}</div>`;
}
function looksCell(x: Match, locked: boolean): string {
  if (x.call !== 'extend' || !x.looks.length) return '';
  return `<div style="display:grid;gap:6px;margin-top:8px">${x.looks.map((l) => locked
    ? `<span style="font-size:13px">“${esc(l.role)}”: ${esc(l.choice ? LOOK_LABEL[l.choice] : 'not decided')}</span>`
    : `<label style="display:flex;gap:8px;align-items:center;font-size:13px">“${esc(l.role)}” <select data-match-look="${esc(`${x.comp.id}|${l.role}`)}" aria-label="${esc(`What “${l.role}” becomes in ${x.comp.name}`)}"><option value=""${l.choice ? '' : ' selected'}>Choose…</option>${(['nearest', 'add'] as LookChoice[]).map((c) => `<option value="${c}"${l.choice === c ? ' selected' : ''}>${LOOK_LABEL[c]}</option>`).join('')}</select></label>`).join('')}</div>`;
}

/** The Review B card, once consolidation is confirmed. */
export function reviewB(m: MvpState, d: Discovery): string {
  if (!m.consolidated) return '';
  const st = agentState(m, 6);
  const head = `<div style="padding:16px 18px 0"><div class="hrow">${h3('Review B · library matches')}${matchesLocked(m) ? badge('ok', 'Confirmed') : badge('warn', 'Waiting on the designer')}</div>
    <p class="faint" style="margin:4px 0 0">The reference matcher sets each component against DS Studio’s own library. <b>Matched</b>: built from a library component as it is. <b>Extend</b>: built from one, with looks it doesn’t have yet. <b>New</b>: built on its own. Only structure is reused; every value comes from this project’s foundations.</p></div>`;
  if (!st.run) return `<div class="card pad0">${head}<div style="padding:12px 18px 16px" class="hrow"><span class="faint">${esc(st.status === 'blocked' ? (st.waitingFor ?? '') : 'The reference matcher hasn’t run yet.')}</span>${st.status === 'ready' ? btn('pri', 'Run the reference matcher', { 'data-action': 'agent-run', 'data-arg': 6 }, 'play') : ''}</div></div>`;
  const locked = matchesLocked(m);
  const xs = matches(m, d);
  const rows = xs.map((x) => `<tr><td><b style="font-weight:500">${esc(x.comp.name)}</b><br><span class="faint" style="font-size:12px">${x.comp.variants.length ? `${x.comp.variants.length} found variant${x.comp.variants.length === 1 ? '' : 's'}` : 'Added by the team'}</span></td>
    <td>${x.spec ? esc(x.spec.name) : x.proposal.spec && x.call === 'new' ? `<span class="faint">Own component</span>` : '<span class="faint">Nothing in the library</span>'}</td>
    <td>${callCell(x, locked)}</td>
    <td style="font-size:13px">${esc(x.proposal.reasons.join(' '))}${looksCell(x, locked)}</td></tr>`).join('');
  const k = (c: Call) => xs.filter((x) => x.call === c).length;
  const open = matchesOpen(m, d);
  const stale = st.status === 'out-of-date';
  const foot = locked
    ? `<div class="hrow"><span class="faint">${icon('check', 14)} Confirmed by ${esc(m.matches?.lockedBy ?? '')}, ${esc(when(m.matches?.lockedAt ?? ''))}.</span>${btn('ghost', 'Reopen', { 'data-action': 'matches-reopen' })}</div>`
    : `<div class="hrow"><span class="faint">${stale ? 'The components changed since the matcher ran: run it again before confirming.' : open.length ? esc(open.join(' ')) : `${k('matched')} Matched · ${k('extend')} Extend · ${k('new')} New. Calls nobody changed are confirmed as proposed.`}</span>${stale ? btn('sec', 'Run it again', { 'data-action': 'agent-run', 'data-arg': 6 }, 'play') : btn('pri', 'Confirm library matches', { 'data-action': 'matches-lock', disabled: open.length > 0 }, 'check')}</div>`;
  return `<div class="card pad0" id="review-b">${head}<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Component</th><th>Library</th><th>Call</th><th>Why</th></tr></thead><tbody>${rows}</tbody></table></div><div style="padding:12px 18px 16px">${foot}</div></div>`;
}

const FILL_TONE: Record<FillStatus, Tone> = { open: 'warn', approved: 'ok', rejected: 'bad', changed: 'warn' };
/** Review B, second half: every Pre-built fill, approved or rejected one by one. */
export function reviewBFills(m: MvpState, d: Discovery): string {
  if (!m.consolidated) return '';
  const st = agentState(m, 7);
  const head = `<div style="padding:16px 18px 0"><div class="hrow">${h3(`Review B · ${PREBUILT} fills`)}${st.status === 'done' ? badge('ok', 'All decided') : st.run ? badge('warn', 'Waiting on the designer') : ''}</div>
    <p class="faint" style="margin:4px 0 0">What the client’s sources didn’t give, filled from DS Studio’s library and tagged ${esc(PREBUILT)}. Nothing here is used until you approve it: an item can’t be marked ready or approved while one of its fills waits. Reject a fill to supply the values yourself.</p></div>`;
  if (!st.run) return `<div class="card pad0">${head}<div style="padding:12px 18px 16px" class="hrow"><span class="faint">${esc(st.status === 'blocked' ? (st.waitingFor ?? '') : 'The gap filler hasn’t run yet.')}</span>${st.status === 'ready' ? btn('pri', 'Run the gap filler', { 'data-action': 'agent-run', 'data-arg': 7 }, 'play') : ''}</div></div>`;
  const fs = fills(m, d);
  if (!fs.length) return `<div class="card pad0">${head}<p style="padding:12px 18px 16px;margin:0" class="faint">Nothing to fill: the sources gave every value and state the system uses.</p></div>`;
  const rows = fs.map((f) => {
    const s = fillStatus(m, f);
    const dec = m.fills?.decisions[f.id];
    const shown = f.lines.slice(0, 30).map((l) => `<code style="display:block;font-size:12px;white-space:pre-wrap">${esc(l)}</code>`).join('');
    const acts = s === 'approved' ? `<span class="faint" style="font-size:12px">${esc(dec?.by ?? '')}, ${esc(when(dec?.at ?? ''))}</span>`
      : `<div style="display:grid;gap:6px"><input id="fn-${esc(f.id)}" placeholder="If you reject it: what you’ll use instead" aria-label="${esc(`Why ${f.name} is rejected`)}" style="min-width:200px"><div class="btns">${btn('pri', 'Approve', { 'data-action': 'fill-ok', 'data-arg': f.id }, 'check')}${btn('ghost', 'Reject', { 'data-action': 'fill-no', 'data-arg': f.id })}</div></div>`;
    return `<tr><td>${badge('neutral', PREBUILT)}<br><b style="font-weight:500">${esc(f.name)}</b><br><span class="faint" style="font-size:12px">${esc(FILL_KIND_LABEL[f.kind])}</span></td>
      <td style="font-size:13px">${esc(f.summary)}<details style="margin-top:6px"><summary class="faint" style="cursor:pointer;font-size:12px">What is filled (${f.lines.length})</summary>${shown}${f.lines.length > 30 ? `<span class="faint" style="font-size:12px">and ${f.lines.length - 30} more, in the token export</span>` : ''}</details>${s === 'rejected' && dec?.note ? `<p class="faint" style="font-size:12px;margin:6px 0 0">Rejected by ${esc(dec.by)}: ${esc(dec.note)}</p>` : ''}</td>
      <td>${badge(FILL_TONE[s], FILL_STATUS_LABEL[s])}</td><td>${acts}</td></tr>`;
  }).join('');
  const open = fs.filter((f) => ['open', 'changed'].includes(fillStatus(m, f))).length;
  const foot = `<div class="hrow"><span class="faint">${open ? `${open} of ${fs.length} waiting.` : `All ${fs.length} decided.`}${st.status === 'out-of-date' ? ' The fills changed since the gap filler ran: run it again.' : ''}</span>${st.status === 'out-of-date' ? btn('sec', 'Run it again', { 'data-action': 'agent-run', 'data-arg': 7 }, 'play') : open ? btn('sec', `Approve all ${open} waiting`, { 'data-action': 'fills-ok-all' }, 'check') : ''}</div>`;
  return `<div class="card pad0" id="review-b-fills">${head}<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Fill</th><th>What and why</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div><div style="padding:12px 18px 16px">${foot}</div></div>`;
}
