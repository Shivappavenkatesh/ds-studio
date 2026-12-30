/**
 * Profile: who is signed in, changing your own password, and signing out (here or on your other devices).
 * Talks to the DS Studio server (serve.mjs): GET /api/me, POST /api/account/password, POST /api/account/sign-out-others.
 * The form is a real <form> with username/current-password/new-password autocomplete, so password managers work.
 */
import { badge, btn, esc, icon } from './ui.ts';

export interface Me {
  name: string | null;
  accounts: boolean;
  created?: string | null;
  changed?: number | null;
  devices?: number;
  minPassword?: number;
  /** Workspace role and per-project access (src/roles.ts). */
  role?: import('./roles.ts').Role;
  access?: Record<string, import('./roles.ts').Level>;
}
export interface ProfileUI {
  busy: boolean;
  show: boolean;
  msg: { tone: 'ok' | 'bad'; text: string; field?: string } | null;
}
export const profileUI = (): ProfileUI => ({ busy: false, show: false, msg: null });

const day = 24 * 60 * 60 * 1000;
function ago(ms: number, now = Date.now()): string {
  const d = Math.floor((now - ms) / day);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 60) return `${d} days ago`;
  return `${Math.round(d / 30)} months ago`;
}
const date = (iso: string | number) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const initials = (name: string) => name.split(/[._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || name.slice(0, 2).toUpperCase();

/** The live checks under "New password". Kept separate so typing can update them without a re-render. */
export function pwChecks(name: string, min: number, next: string, again: string): { id: string; label: string; ok: boolean }[] {
  return [
    { id: 'len', label: `At least ${min} characters`, ok: next.length >= min },
    { id: 'name', label: 'Doesn’t contain your username', ok: next.length > 0 && !next.toLowerCase().includes(name.toLowerCase()) },
    { id: 'match', label: 'Both new passwords match', ok: next.length > 0 && next === again },
  ];
}
export const checkRow = (c: { id: string; label: string; ok: boolean }) =>
  `<li data-check="${c.id}" class="${c.ok ? 'ok' : ''}">${icon(c.ok ? 'check' : 'x', 14, 'stroke-width="2.5"')}<span>${esc(c.label)}</span><span class="sr">${c.ok ? ' — done' : ' — not yet'}</span></li>`;

function pwField(id: string, name: string, label: string, auto: string, show: boolean, msg: ProfileUI['msg'], extra = ''): string {
  const bad = msg?.tone === 'bad' && msg.field === name;
  return `<div class="fld"><label for="${id}">${esc(label)}</label><input type="${show ? 'text' : 'password'}" id="${id}" name="${name}" autocomplete="${auto}" required spellcheck="false" autocapitalize="none" ${bad ? 'aria-invalid="true" aria-describedby="pw-msg"' : ''} ${extra}></div>`;
}

export function profileView(me: Me | null, pui: ProfileUI, served: boolean): { main: string; panel?: string; sub?: string } {
  const head = `<div><h2 class="t">Profile</h2><p class="lead">Your DS Studio sign-in.</p></div>`;
  const wrap = (inner: string): { main: string; panel?: string; sub?: string } => ({ main: `<div class="prof">${head}${inner}</div>` });
  if (!served)
    return wrap(`<div class="note">${icon('alert', 18)}<span>Profiles need the DS Studio server. Start it with <code>npm.cmd run web:serve</code> and open <b>http://localhost:5173</b>.</span></div>`);
  if (!me) return wrap(`<div class="card"><span class="faint">Loading your profile…</span></div>`);
  if (!me.accounts || !me.name)
    return wrap(`<div class="card"><h3>Sign-in is off</h3><p class="muted" style="margin:0 0 12px">With no accounts, DS Studio only answers this computer, so nobody else can reach it. To share it, create an account for yourself and each designer, then sign in:</p>
      <pre class="cmd">npm.cmd run web:user -- add your-name</pre><p class="faint" style="margin:12px 0 0">The command prints a password once. After that you change it here. See docs/SHARING.md for Tailscale.</p></div>`);

  const name = me.name;
  const min = me.minPassword ?? 12;
  const n = me.devices ?? 1;
  const others = Math.max(0, n - 1);
  const checks = pwChecks(name, min, '', '');
  const msg = pui.msg ? `<p id="pw-msg" class="note ${pui.msg.tone}" role="${pui.msg.tone === 'ok' ? 'status' : 'alert'}" style="margin:0">${icon(pui.msg.tone === 'ok' ? 'check' : 'alert', 16)}<span>${esc(pui.msg.text)}</span></p>` : '<p id="pw-msg" hidden></p>';
  return wrap(`
    <section class="card pid" aria-label="Account">
      <span class="av big" aria-hidden="true">${esc(initials(name))}</span>
      <div style="min-width:0;flex:1"><div class="hrow" style="justify-content:flex-start;gap:8px"><b class="pname">${esc(name)}</b>${badge('ok', 'Signed in')}</div>
        <dl class="kvs" style="margin-top:8px">
          <dt>Username</dt><dd>${esc(name)}</dd>
          ${me.created ? `<dt>Member since</dt><dd>${esc(date(me.created))}</dd>` : ''}
          ${me.changed ? `<dt>Password changed</dt><dd>${esc(ago(me.changed))} <span class="faint">(${esc(date(me.changed))})</span></dd>` : ''}
          <dt>Signed in on</dt><dd>${n === 1 ? 'this device only' : `${n} devices, including this one`}</dd>
        </dl></div>
    </section>

    <section class="card" aria-labelledby="pw-h">
      <h3 id="pw-h">Change password</h3>
      <form id="pw-form" class="pwform" novalidate>
        <input type="text" name="username" value="${esc(name)}" autocomplete="username" hidden readonly>
        ${pwField('pw-current', 'current', 'Current password', 'current-password', pui.show, pui.msg)}
        ${pwField('pw-next', 'next', 'New password', 'new-password', pui.show, pui.msg, `minlength="${min}" aria-describedby="pw-checks"`)}
        ${pwField('pw-again', 'again', 'New password again', 'new-password', pui.show, pui.msg)}
        <ul id="pw-checks" class="pwchecks" aria-live="polite" data-min="${min}" data-name="${esc(name)}">${checks.map(checkRow).join('')}</ul>
        <label class="showpw"><input type="checkbox" data-action="pw-show" ${pui.show ? 'checked' : ''}> Show passwords</label>
        ${msg}
        <div class="hrow"><span class="faint">Changing it signs you out on your other devices.</span>
          <button type="submit" class="btn pri" ${pui.busy ? 'disabled' : ''}>${icon('lock', 16)}${pui.busy ? 'Changing…' : 'Change password'}</button></div>
      </form>
    </section>

    <section class="card" aria-labelledby="so-h">
      <h3 id="so-h">Sign out</h3>
      <p class="muted" style="margin:0 0 14px">${others ? `You’re also signed in on ${others} other device${others === 1 ? '' : 's'}. Sign them out if you used a shared computer or lost a device.` : 'You’re not signed in anywhere else.'}</p>
      <div class="btns">${btn('sec', 'Sign out of other devices', { 'data-action': 'sign-out-others', disabled: !others }, 'monitor')}<a class="btn ghost" href="/logout">Sign out</a></div>
    </section>
    <p class="faint" style="margin:0">Forgot a password? Whoever runs DS Studio can reset it with <code>npm.cmd run web:user -- reset ${esc(name)}</code>.</p>`);
}
