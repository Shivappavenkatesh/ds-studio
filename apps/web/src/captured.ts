/** What the capture holds for a component: pure HTML strings, no DOM, so tests can check them too. */
import { esc, icon } from './ui.ts';
import { placesOf, type Discovery, type ShotState, type Variant } from './discovery.ts';
import { roleName, shortPath } from './mvp.ts';

const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;
const title = (t: string) => `<h3 style="font:600 16px/24px Inter;margin:0">${esc(t)}</h3>`;
const STATE_LABEL: Record<ShotState, string> = { hover: 'Hover', focus: 'Keyboard focus', open: 'Open', mobile: 'Mobile (375 wide)' };
const heightOf = (v: Variant) => Number(/× (\d+)/.exec(v.styles?.size ?? '')?.[1] ?? NaN);
/** The sizes the capture found, pictured side by side, smallest first: one picture per text size and height. */
export function sizesStrip(vs: Variant[]): string {
  const by = new Map<string, Variant>();
  for (const v of vs) {
    const h = heightOf(v);
    if (!v.shots?.default || Number.isNaN(h)) continue;
    const k = `${v.size ?? ''}|${h}`;
    const prev = by.get(k);
    if (!prev || v.uses > prev.uses) by.set(k, v);
  }
  if (by.size < 2) return '';
  const xs = [...by.values()].sort((a, b) => heightOf(a) - heightOf(b) || (a.size ?? 0) - (b.size ?? 0));
  return `<div style="display:grid;gap:8px;padding:14px 18px;border-top:1px solid var(--line)"><b style="font-weight:500">Sizes found</b>
    <div class="shots" style="align-items:flex-end">${xs.map((v) => `<figure><img src="${esc(v.shots?.default ?? '')}" alt="${esc(`${roleName(v.kind, v.role)}, ${heightOf(v)} tall`)}"><figcaption>${heightOf(v)} tall${v.size ? ` · ${v.size}px text` : ''} · <code>${esc(v.id)}</code> · ${n(v.uses, 'use')}</figcaption></figure>`).join('')}</div></div>`;
}
/**
 * What the capture holds for each variant: the picture, its place on the page, its states and mobile view, the data
 * (accessible name, HTML outline, styles) and the source. States that apply but have no picture say so.
 */
export function capturedCard(d: Discovery, vs: Variant[]): string {
  if (!vs.length) return '';
  if (d.source === 'sample')
    return `<div class="note info">${icon('info', 16)}<span>Sample data has no pictures. A real capture keeps, for each variant: a cropped picture, its place on the page, hover, focus and open states, a mobile view, its accessible name, HTML outline and styles.</span></div>`;
  const date = d.capturedAt ? d.capturedAt.slice(0, 10) : 'unknown date';
  const one = (v: Variant) => {
    const sh = v.shots ?? {};
    const fig = (src: string | undefined, label: string, cls = '') => (src ? `<figure><img class="${cls}" src="${esc(src)}" alt="${esc(`${roleName(v.kind, v.role)}: ${label}`)}"><figcaption>${esc(label)}</figcaption></figure>` : '');
    // A native select's menu is drawn by the browser, outside the page: the capture shows its options as a list.
    const label = (st: ShotState) => (st === 'open' && v.html?.startsWith('select') ? 'Open (options as a list: the browser draws the real menu)' : STATE_LABEL[st]);
    const states = (v.states ?? []).map((st) => (sh[st] ? fig(sh[st], label(st)) : `<figure><span class="missing">Not captured</span><figcaption>${esc(label(st))}</figcaption></figure>`)).join('');
    const places = placesOf(d, v.id);
    const styles = Object.entries(v.styles ?? {}).map(([k, val]) => `<dt>${esc(k)}</dt><dd><code>${esc(val)}</code></dd>`).join('');
    return `<div style="display:grid;gap:12px;padding:14px 18px;border-top:1px solid var(--line)">
      <div class="hrow"><b style="font-weight:500"><code>${esc(v.id)}</code> ${esc(roleName(v.kind, v.role))}</b><span class="faint" style="font-size:12px">${n(v.uses, 'use')} on ${n(v.pages, 'page')}</span></div>
      ${sh.default ? `<div class="shots">${fig(sh.default, v.origin === 'upload' ? 'Uploaded screenshot' : v.opened ? 'Opened by the capture' : 'As found')}${states}</div>${v.opened ? '<span class="faint" style="font-size:12px">Closed on the page: the capture opened it with the button that opens it, photographed it, and closed it again.</span>' : ''}` : `<span class="faint">${v.origin === 'preset' ? 'Library preset: drawn from the DS Studio library, with this client’s tokens.' : 'No picture: the capture’s picture budget ran out before this variant, or it was not visible.'}</span>`}
      <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start"><dl class="kvs" style="flex:1;min-width:260px">
        <dt>Accessible name</dt><dd>${v.name ? esc(v.name) : v.name === '' ? '<span class="bad">None: a screen reader announces no name</span>' : '<span class="faint">Not recorded</span>'}</dd>
        ${v.html ? `<dt>HTML</dt><dd><code>${esc(v.html)}</code></dd>` : ''}
        ${styles}
        ${v.origin ? `<dt>${v.origin === 'upload' ? 'Uploaded' : 'Picked'}</dt><dd>${v.origin === 'upload' ? 'Screenshot' : 'Library preset'}${v.addedBy ? ` by ${esc(v.addedBy)}` : ''}${v.addedAt ? `, ${esc(v.addedAt.slice(0, 10))}` : ''}</dd>${v.note ? `<dt>Note</dt><dd>${esc(v.note)}</dd>` : ''}` : `<dt>Captured</dt><dd>${esc(date)}, from <a href="${esc(v.example)}" target="_blank" rel="noopener">${esc(shortPath(v.example))}</a></dd>
        <dt>Found on</dt><dd>${places.slice(0, 12).map((u) => esc(shortPath(u))).join(', ')}${places.length > 12 ? `, and ${places.length - 12} more` : ''}</dd>`}
      </dl>${sh.context ? `<div class="shots">${fig(sh.context, 'On the page', 'ctx')}</div>` : ''}</div></div>`;
  };
  const shown = vs.slice(0, 6);
  return `<div class="card pad0"><div style="padding:16px 18px 12px">${title('What the capture holds')}<p class="faint" style="margin:4px 0 0">The evidence for each variant it replaces, as found on the live pages.</p></div>${sizesStrip(vs)}${shown.map(one).join('')}${vs.length > shown.length ? `<div class="faint" style="padding:0 18px 14px">and ${n(vs.length - shown.length, 'more variant')}</div>` : ''}</div>`;
}
