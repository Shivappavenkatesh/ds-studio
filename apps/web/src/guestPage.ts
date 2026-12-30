/**
 * The page a client reviewer opens from their secure link. Rendered on the server, so the reviewer receives only
 * their own items: real previews, drawn from the approved tokens in each brand, on desktop and on a phone.
 *
 * No script: the desktop/phone switch is CSS, and each decision is a plain form post. Works on any phone.
 */
import { themes, type MvpState } from './mvp.ts';
import type { Discovery } from './discovery.ts';
import { tokens } from './tokensExport.ts';
import { specById, type Spec } from './specs.ts';
import { specValues, type Ctx } from './componentDocs.ts';
import { drawSpec, looksOf, type Width } from './specPreview.ts';
import { guestLabel, linkItems, linkState, type GuestLink, type ItemStand, type LinkItem } from './guest.ts';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** 30 Dec 2026, 10:42 UTC: unambiguous for reviewers anywhere. */
export const when = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
};
/** FNV-1a: a short fingerprint of what the reviewer was shown. */
export function fingerprint(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** The brands a reviewer sees: those named in their scope, or every brand. */
function brandsFor(m: MvpState, link: GuestLink): { id: string; name: string }[] {
  const scope = m.reviewers.find((r) => r.id === link.reviewer)?.scope ?? [];
  const named = m.brands.filter((b) => scope.includes(b.id));
  return (named.length ? named : m.brands).map((b) => ({ id: b.id, name: b.name }));
}
const layoutOf = (w: Width): Ctx['layout'] => (w === 'mobile' ? 'mobile' : 'desktop');
function drawComponent(t: unknown, s: Spec, brand: string, w: Width): string {
  const looks = looksOf(s).slice(0, 4);
  const v = (c: Ctx) => specValues(t, s, c);
  return looks.map((l) => `<figure><div class="draw">${drawSpec(s, v({ brand, layout: layoutOf(w), audience: 'hcp' }), { choice: l.choice, state: l.state, width: w })}</div><figcaption>${esc(l.label)}</figcaption></figure>`).join('');
}
/** The item as the reviewer sees it, in one width. */
function drawItem(m: MvpState, d: Discovery, t: unknown, link: GuestLink, id: string, w: Width): string {
  if (id.startsWith('b-')) {
    const th = themes(m, d).find((x) => `b-${x.brand.id}` === id);
    if (!th) return '';
    const b = th.brand.id;
    const button = specById('button');
    const hero = specById('hero');
    return `<div class="dna"><span class="sw" style="background:${esc(th.primary)}"></span><span><b>Primary color</b><br><code>${esc(th.primary.toUpperCase())}</code></span><span><b>Heading font</b><br><span style="font-family:${esc(th.heading)},sans-serif;font-size:20px">${esc(th.heading)}</span></span><span><b>Corner radius</b><br>${esc(th.radius)} px</span></div>
      ${button ? drawComponent(t, button, b, w) : ''}${hero ? `<figure><div class="draw">${drawSpec(hero, specValues(t, hero, { brand: b, layout: layoutOf(w), audience: 'hcp' }), { choice: looksOf(hero)[0]?.choice, width: w })}</div><figcaption>hero</figcaption></figure>` : ''}`;
  }
  const s = specById(id.replace(/^c-/, ''));
  if (!s) return '';
  return brandsFor(m, link).map((b) => `<section class="brand"><h4>${esc(b.name)}</h4>${drawComponent(t, s, b.id, w)}</section>`).join('');
}
export interface Preview {
  desktop: string;
  phone: string;
  fp: string;
}
export function previewOf(m: MvpState, d: Discovery, link: GuestLink, id: string, t: unknown = tokens(m, d)): Preview {
  const desktop = drawItem(m, d, t, link, id, 'desktop');
  const phone = drawItem(m, d, t, link, id, 'mobile');
  return { desktop, phone, fp: fingerprint(desktop + phone) };
}

const STAND: Record<ItemStand, { label: string; tone: string }> = {
  waiting: { label: 'Waiting for you', tone: 'brand' },
  changed: { label: 'Changed: please look again', tone: 'brand' },
  approved: { label: 'Approved', tone: 'ok' },
  changes: { label: 'Changes requested', tone: 'warn' },
  revising: { label: 'Being revised', tone: 'neutral' },
  gone: { label: 'No longer in the system', tone: 'neutral' },
};
const ORDER: ItemStand[] = ['changed', 'waiting', 'changes', 'revising', 'approved', 'gone'];

const CSS = `:root{color-scheme:light dark;--canvas:light-dark(#F7F7F8,#111214);--surface:light-dark(#FFFFFF,#1A1B1F);--line:light-dark(#E7E7EA,#2D2E35);--line2:light-dark(#D4D5DA,#3A3C44);--ink:light-dark(#17181C,#EDEDF0);--ink2:light-dark(#5C5F66,#A8AAB1);--brand:light-dark(#5B4BDB,#8C80F2);--brandSoft:light-dark(#EFEDFF,#272347);--ok:light-dark(#16835A,#4CC38A);--okBg:light-dark(#E7F5EE,#14291F);--warn:light-dark(#9A5B00,#F0B357);--warnBg:light-dark(#FFF4E0,#33260F);--bad:light-dark(#C0362C,#F07167);--badBg:light-dark(#FDECEA,#3A1A18)}
*{box-sizing:border-box}body{margin:0;background:var(--canvas);color:var(--ink);font:15px/22px Inter,system-ui,sans-serif}
.wrap{max-width:1180px;margin:0 auto;padding:24px 16px 64px;display:grid;gap:20px}
header{display:grid;gap:6px}.logo{display:flex;gap:10px;align-items:center;font-weight:600}.logo i{width:28px;height:28px;border-radius:8px;background:var(--brand);color:#fff;display:grid;place-items:center;font-style:normal;font-size:13px}
h1{margin:0;font:600 24px/32px Inter,system-ui,sans-serif}h2{margin:0;font:600 18px/26px Inter,system-ui,sans-serif}h4{margin:0 0 8px;font:600 13px/18px Inter,system-ui,sans-serif;color:var(--ink2);text-transform:uppercase;letter-spacing:.04em}
.sub{margin:0;color:var(--ink2)}.card{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:20px;display:grid;gap:14px}
.row{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.badge{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:500;background:var(--brandSoft);color:var(--brand)}.badge.ok{background:var(--okBg);color:var(--ok)}.badge.warn{background:var(--warnBg);color:var(--warn)}.badge.neutral{background:var(--line);color:var(--ink2)}
.msg{margin:0;padding:10px 14px;border-radius:8px}.msg.ok{background:var(--okBg);color:var(--ok)}.msg.err{background:var(--badBg);color:var(--bad)}.msg.note{background:var(--brandSoft);color:var(--brand)}
.switch{display:flex;gap:4px;padding:4px;border:1px solid var(--line);border-radius:10px;background:var(--surface);width:max-content}.switch label{padding:6px 14px;border-radius:7px;cursor:pointer;font-weight:500;font-size:14px}
#w-d:checked~.wrap label[for=w-d],#w-p:checked~.wrap label[for=w-p]{background:var(--brandSoft);color:var(--brand)}
.vh{position:absolute;opacity:0;pointer-events:none}#w-d:focus-visible~.wrap label[for=w-d],#w-p:focus-visible~.wrap label[for=w-p]{outline:2px solid var(--brand);outline-offset:2px}
#w-d:checked~.wrap .pv-p,#w-p:checked~.wrap .pv-d{display:none}
.pv-p{max-width:390px}.pv{display:grid;gap:12px;overflow:auto}
figure{margin:0;display:grid;gap:4px}figcaption{font-size:12px;color:var(--ink2)}.draw{border:1px solid var(--line);border-radius:8px;overflow:auto;background:#fff}
.brand{display:grid;gap:10px}.dna{display:flex;gap:20px;flex-wrap:wrap;align-items:center}.sw{width:48px;height:48px;border-radius:10px;border:1px solid var(--line)}
form{display:grid;gap:10px}textarea,input[type=text]{width:100%;border:1px solid var(--line2);border-radius:8px;background:var(--surface);color:inherit;padding:10px 12px;font:15px/22px Inter,system-ui,sans-serif}
.btns{display:flex;gap:8px;flex-wrap:wrap}button{height:40px;padding:0 16px;border-radius:8px;border:1px solid var(--line2);background:var(--surface);color:var(--ink);font:500 14px Inter,system-ui,sans-serif;cursor:pointer}button.pri{background:var(--brand);border-color:var(--brand);color:#fff}
button:focus-visible,textarea:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.prev{padding:10px 14px;border-left:3px solid var(--warn);background:var(--warnBg);border-radius:0 8px 8px 0}.faint{color:var(--ink2);font-size:13px}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:8px 6px;border-top:1px solid var(--line);vertical-align:top}th{color:var(--ink2);font-weight:500}
details summary{cursor:pointer;font-weight:500}code{font:13px ui-monospace,monospace}`;

export function shell(title: string, inner: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title><style>${CSS}</style></head><body>${inner}</body></html>`;
}
/** A page with only a message: an unknown, expired or ended link. */
export const notice = (title: string, text: string) => shell(`DS Studio · ${title}`, `<div class="wrap" style="max-width:560px"><header><div class="logo"><i aria-hidden="true">◆</i>DS Studio</div></header><div class="card"><h1>${esc(title)}</h1><p class="sub">${esc(text)}</p></div></div>`);

export interface PageOpts {
  /** After a post: what happened, shown at the top. */
  msg?: { tone: 'ok' | 'err' | 'note'; text: string };
  /** The colleague's new link, shown once after passing the review on. */
  passed?: { name: string; url: string };
  now?: number;
}
/** The review page for one link. `action` is where its forms post: the link's own address. */
export function guestPage(client: string, m: MvpState, link: GuestLink, action: string, o: PageOpts = {}): string {
  const d = m.discovery;
  const state = linkState(link, o.now);
  const rows = linkItems(m, link).sort((a, b) => ORDER.indexOf(a.stand) - ORDER.indexOf(b.stand));
  const open = rows.filter((r) => r.stand === 'waiting' || r.stand === 'changed');
  const t = d ? tokens(m, d) : null;
  const card = (r: LinkItem) => {
    const st = STAND[r.stand];
    const pv = d && t && r.stand !== 'gone' ? previewOf(m, d, link, r.item.id, t) : null;
    const decide = state === 'live' && (r.stand === 'waiting' || r.stand === 'changed') && pv;
    const prev = r.last && !r.last.ok ? `<div class="prev"><b>You asked for changes</b> ${esc(when(r.last.at))}:<br>${esc(r.last.note)}${r.stand === 'changed' ? (r.last.fp === pv?.fp ? '<br><span class="faint">The preview looks the same as when you asked: check the details.</span>' : '<br><span class="faint">The designer revised it since: this is the new version.</span>') : ''}</div>` : '';
    const form = decide
      ? `<form method="post" action="${esc(action)}"><input type="hidden" name="op" value="decide"><input type="hidden" name="item" value="${esc(r.item.id)}"><input type="hidden" name="fp" value="${esc(pv.fp)}">
        <label for="n-${esc(r.item.id)}" class="faint">Note for the designer (needed if you ask for changes)</label><textarea id="n-${esc(r.item.id)}" name="note" rows="2" maxlength="2000"></textarea>
        <div class="btns"><button class="pri" name="decision" value="ok">Approve</button><button name="decision" value="no">Request changes</button></div></form>`
      : r.last ? `<p class="faint" style="margin:0">${r.last.ok ? 'You approved this' : 'You asked for changes'} ${esc(when(r.last.at))}.${r.last.ok && r.last.note ? ` Your note: ${esc(r.last.note)}` : ''}</p>` : '';
    const body = pv && (decide || r.stand === 'approved' || r.stand === 'changes') ? `<div class="pv pv-d">${pv.desktop}</div><div class="pv pv-p">${pv.phone}</div>` : '';
    return `<section class="card" id="i-${esc(r.item.id)}"><div class="row"><h2>${esc(guestLabel(r.item))}</h2><span class="badge ${st.tone}">${esc(st.label)}</span></div>${r.item.area === 'brands' ? '<p class="sub">The brand’s DNA: its color, type and shape, drawn on real components.</p>' : ''}${prev}${decide || r.stand === 'approved' ? body : r.stand === 'changes' ? `<details><summary>See the version you reviewed</summary>${body}</details>` : ''}${form}</section>`;
  };
  const record = rows.filter((r) => r.last).map((r) => `<tr><td>${esc(guestLabel(r.item))}</td><td>${r.last!.ok ? 'Approved' : 'Changes requested'}</td><td>${esc(r.last!.by)}</td><td>${esc(when(r.last!.at))}</td><td><code>${esc(r.last!.fp)}</code></td></tr>`).join('');
  const banner = o.msg ? `<p class="msg ${o.msg.tone}" role="${o.msg.tone === 'err' ? 'alert' : 'status'}">${esc(o.msg.text)}</p>` : '';
  const passed = o.passed ? `<div class="card"><h2>Send this link to ${esc(o.passed.name)}</h2><p class="sub">It works once you send it: copy it into an email to them. This page won’t show it again.</p><input type="text" readonly value="${esc(o.passed.url)}" aria-label="Link for ${esc(o.passed.name)}"></div>` : '';
  const ended = state === 'expired' ? `This link expired ${when(link.expires)}. Ask ${link.by} for a new one.` : state === 'revoked' ? `This link no longer works. Ask ${link.by} for a new one.` : state === 'delegated' ? `You passed this review to ${link.delegated?.to} ${when(link.delegated?.at ?? '')}.` : '';
  const delegateForm = state === 'live' && rows.some((r) => r.stand !== 'approved' && r.stand !== 'gone')
    ? `<details class="card"><summary>Pass this review to a colleague</summary><form method="post" action="${esc(action)}"><input type="hidden" name="op" value="delegate"><label for="dg" class="faint">Their name: their decisions are recorded under it</label><input type="text" id="dg" name="name" maxlength="80" required><div class="btns"><button>Make their link</button></div><p class="faint" style="margin:0">Your link stops working, and theirs covers what you haven’t approved yet.</p></form></details>`
    : '';
  return shell(`Review for ${client}`, `<input type="radio" name="w" id="w-d" class="vh" checked><input type="radio" name="w" id="w-p" class="vh">
    <div class="wrap"><header><div class="logo"><i aria-hidden="true">◆</i>DS Studio</div><h1>${esc(client)}: design system review</h1><p class="sub">For ${esc(link.name)} · sent by ${esc(link.by)} · ${state === 'live' ? `this link works until ${esc(when(link.expires))}` : 'this link has ended'}</p></header>
    ${banner}${passed}${ended ? `<p class="msg note">${esc(ended)}</p>` : ''}
    <div class="row"><span>${open.length ? `${open.length} item${open.length === 1 ? '' : 's'} waiting for you` : 'Nothing is waiting for you right now.'}</span><div class="switch" role="group" aria-label="Preview size"><label for="w-d">Desktop</label><label for="w-p">Phone</label></div></div>
    ${rows.map(card).join('')}
    ${record ? `<section class="card"><h2>Your sign-off record</h2><p class="sub">Each decision is kept with your name, the time and the version you saw.</p><div style="overflow:auto"><table><thead><tr><th>Item</th><th>Decision</th><th>By</th><th>When</th><th>Version</th></tr></thead><tbody>${record}</tbody></table></div></section>` : ''}
    ${delegateForm}
    <p class="faint">Samples use placeholder text. Safety and medical text is never generated: it comes only from approved sources.</p></div>`);
}
