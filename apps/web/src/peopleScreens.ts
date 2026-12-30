/**
 * People: owners and admins invite people, set each person's workspace role, raise or lower their access on one
 * project, reset passwords and remove accounts. Every change is written to the people log, shown here.
 * Talks to the DS Studio server: GET and POST /api/people (serve.mjs); the rules are in roles.ts.
 */
import { badge, btn, esc } from './ui.ts';
import { APPROVALS, LEVELS, ROLES, roleOf, levelFor, canApprove, type Level, type Person, type Role } from './roles.ts';
import { title, type View } from './mvpScreens.ts';

export interface PeopleData {
  me: string;
  people: (Person & { created: string | null; changed: number | null; devices: number })[];
  projects: { id: string; client: string; project: string }[];
  log: { at: string; by: string; text: string }[];
}
export interface PeopleUI {
  data: PeopleData | null;
  error: string | null;
  /** A password just made for someone: shown once, then gone. */
  shown: { name: string; password: string; added: boolean } | null;
  /** The person whose project access is open. */
  open: string | null;
}
export const peopleUI = (): PeopleUI => ({ data: null, error: null, shown: null, open: null });

const when = (iso: string) => iso.slice(0, 16).replace('T', ' ');
const roleSelect = (id: string, value: Role, attrs: string, label: string) =>
  `<select id="${esc(id)}" ${attrs} aria-label="${esc(label)}">${ROLES.map((r) => `<option value="${r.id}" ${r.id === value ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}</select>`;

function accessTable(d: PeopleData, p: PeopleData['people'][number]): string {
  const def = roleOf(p.role).level;
  const rows = d.projects.map((pr) => {
    const own = p.access?.[pr.id];
    const lvl = levelFor(p, pr.id);
    const gates = APPROVALS.filter((a) => canApprove(p, pr.id, a.id)).map((a) => a.label.split(' · ')[0]?.split(':')[0]).join(', ');
    return `<tr><td><b style="font-weight:500">${esc(pr.client)}</b><br><span class="faint">${esc(pr.project)}</span></td>
      <td><select data-people-access="${esc(`${p.name}|${pr.id}`)}" aria-label="${esc(`${p.name}’s access to ${pr.client}`)}"><option value="" ${own ? '' : 'selected'}>Role default (${esc(LEVELS.find((l) => l.id === def)?.label ?? def)})</option>${LEVELS.map((l) => `<option value="${l.id}" ${own === l.id ? 'selected' : ''}>${esc(l.label)}</option>`).join('')}</select></td>
      <td class="muted">${lvl === 'none' ? 'Can’t see it' : gates || 'Approves nothing'}</td></tr>`;
  }).join('');
  return `<div class="scroll"><table><thead><tr><th>Project</th><th>Access</th><th>Can approve</th></tr></thead><tbody>${rows || '<tr><td colspan="3" class="faint">No projects yet.</td></tr>'}</tbody></table></div>`;
}

export function peopleView(ui: PeopleUI, served: boolean): View {
  if (!served) return { main: `<div><h2 class="t">People</h2><p class="lead">People and roles need the DS Studio server: run <code>npm.cmd run web:serve</code>.</p></div>` };
  if (ui.error) return { main: `<div><h2 class="t">People</h2></div><p class="msg err" role="alert">${esc(ui.error)}</p>` };
  const d = ui.data;
  if (!d) return { main: `<div><h2 class="t">People</h2><p class="lead" role="status">Loading…</p></div>` };
  const shown = ui.shown
    ? `<div class="card" role="status" style="display:grid;gap:8px;border-color:var(--ok)">${title(ui.shown.added ? `Account created for ${ui.shown.name}` : `New password for ${ui.shown.name}`)}<p style="margin:0">Password: <code style="font-size:15px">${esc(ui.shown.password)}</code></p><p class="faint" style="margin:0">Shown once. Pass it on privately; they can change it on their Profile page.</p><div class="btns">${btn('sec', 'Copy password', { 'data-action': 'people-copy' }, 'copy')}${btn('ghost', 'Done', { 'data-action': 'people-hide' })}</div></div>`
    : '';
  const rows = d.people.map((p) => {
    const self = p.name === d.me;
    const r = roleOf(p.role);
    const overrides = Object.keys(p.access ?? {}).filter((id) => d.projects.some((x) => x.id === id)).length;
    const open = ui.open === p.name;
    return `<tr><td><b style="font-weight:500">${esc(p.name)}</b>${self ? ` ${badge('brand', 'You')}` : ''}<br><span class="faint">${p.devices ? `Signed in on ${p.devices} device${p.devices === 1 ? '' : 's'}` : 'Not signed in'}</span></td>
      <td>${self ? `<b style="font-weight:500">${esc(r.label)}</b><br><span class="faint">You can’t change your own role</span>` : roleSelect(`role-${p.name}`, r.id, `data-people-role="${esc(p.name)}"`, `${p.name}’s role`)}</td>
      <td><button type="button" class="lnk" data-action="people-open" data-arg="${esc(p.name)}" aria-expanded="${open}">${overrides ? `${overrides} project${overrides === 1 ? '' : 's'} changed` : `${esc(LEVELS.find((l) => l.id === r.level)?.label ?? r.level)} on all projects`}</button></td>
      <td><span class="btns" style="justify-content:flex-end">${btn('ghost', 'Reset password', { 'data-action': 'people-reset', 'data-arg': p.name })}${self ? '' : btn('ghost', 'Remove', { 'data-action': 'people-remove', 'data-arg': p.name })}</span></td></tr>
      ${open ? `<tr><td colspan="4" style="background:var(--subtle)">${accessTable(d, p)}</td></tr>` : ''}`;
  }).join('');
  const roles = ROLES.map((r) => `<tr><td><b style="font-weight:500">${esc(r.label)}</b></td><td class="muted">${esc(r.desc)}</td><td>${esc(LEVELS.find((l) => l.id === r.level)?.label ?? '')}</td><td class="muted">${r.approves.length ? r.approves.map((a) => esc(APPROVALS.find((x) => x.id === a)?.label.split(':')[0] ?? a)).join(', ') : '—'}</td></tr>`).join('');
  return {
    main: `<div><h2 class="t">People</h2><p class="lead">Each person has one role for the workspace. Their access to a single project can be raised or lowered. Approving is separate from editing: someone can edit a project without being able to approve its gates.</p></div>
      ${shown}
      <div class="card" style="display:grid;gap:10px">${title('Add a person')}
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end"><div class="fld" style="flex:1;min-width:180px"><label for="pp-name">Username</label><input id="pp-name" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="e.g. jordan.lee"></div><div class="fld"><label for="pp-role">Role</label>${roleSelect('pp-role', 'designer', '', 'Role')}</div>${btn('pri', 'Add person', { 'data-action': 'people-add' }, 'plus')}</div>
        <p class="faint" style="margin:0">DS Studio makes a password and shows it once.</p></div>
      <div class="card pad0"><div style="padding:16px 18px 0">${title(`People · ${d.people.length}`)}</div><div class="scroll"><table><thead><tr><th>Person</th><th>Role</th><th>Project access</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>
      <div class="card pad0"><div style="padding:16px 18px 0">${title('Roles')}<p class="faint" style="margin:4px 0 0">Guest reviewers (client and MLR) come with secure review links, later.</p></div><div class="scroll"><table><thead><tr><th>Role</th><th>What they do</th><th>Default access</th><th>Approves</th></tr></thead><tbody>${roles}</tbody></table></div></div>`,
    panel: `${title('Access levels')}<ul style="margin:0;padding-left:18px;font-size:13px;display:grid;gap:4px">${LEVELS.map((l: { id: Level; label: string; desc: string }) => `<li><b style="font-weight:500">${esc(l.label)}</b>: ${esc(l.desc)}</li>`).join('')}</ul>
      ${title('Changes')}${d.log.length ? `<ul style="margin:0;padding:0;list-style:none;display:grid;gap:8px">${d.log.slice(0, 30).map((e) => `<li style="font-size:13px">${esc(e.text)}<br><span class="faint">${esc(e.by)} · ${esc(when(e.at))}</span></li>`).join('')}</ul>` : '<p class="faint" style="margin:0;font-size:13px">No changes yet.</p>'}`,
  };
}
