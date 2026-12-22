/** What the capture holds for a component: pure HTML strings, no DOM, so tests can check them too. */
import { esc, icon } from './ui.ts';
import { placesOf, type Discovery, type ShotState, type Variant } from './discovery.ts';
import { roleName, shortPath } from './mvp.ts';

const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;
const title = (t: string) => `<h3 style="font:600 16px/24px Inter;margin:0">${esc(t)}</h3>`;
const STATE_LABEL: Record<ShotState, string> = { hover: 'Hover', focus: 'Keyboard focus', open: 'Open', mobile: 'Mobile (375 wide)' };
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
    const states = (v.states ?? []).map((st) => (sh[st] ? fig(sh[st], STATE_LABEL[st]) : `<figure><span class="missing">Not captured</span><figcaption>${esc(STATE_LABEL[st])}</figcaption></figure>`)).join('');
    const places = placesOf(d, v.id);
    const styles = Object.entries(v.styles ?? {}).map(([k, val]) => `<dt>${esc(k)}</dt><dd><code>${esc(val)}</code></dd>`).join('');
    return `<div style="display:grid;gap:12px;padding:14px 18px;border-top:1px solid var(--line)">
      <div class="hrow"><b style="font-weight:500"><code>${esc(v.id)}</code> ${esc(roleName(v.kind, v.role))}</b><span class="faint" style="font-size:12px">${n(v.uses, 'use')} on ${n(v.pages, 'page')}</span></div>
      ${sh.default ? `<div class="shots">${fig(sh.default, 'As found')}${states}</div>` : `<span class="faint">No picture: the capture’s picture budget ran out before this variant, or it was not visible.</span>`}
      <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start"><dl class="kvs" style="flex:1;min-width:260px">
        <dt>Accessible name</dt><dd>${v.name ? esc(v.name) : v.name === '' ? '<span class="bad">None: a screen reader announces no name</span>' : '<span class="faint">Not recorded</span>'}</dd>
        ${v.html ? `<dt>HTML</dt><dd><code>${esc(v.html)}</code></dd>` : ''}
        ${styles}
        <dt>Captured</dt><dd>${esc(date)}, from <a href="${esc(v.example)}" target="_blank" rel="noopener">${esc(shortPath(v.example))}</a></dd>
        <dt>Found on</dt><dd>${places.slice(0, 12).map((u) => esc(shortPath(u))).join(', ')}${places.length > 12 ? `, and ${places.length - 12} more` : ''}</dd>
      </dl>${sh.context ? `<div class="shots">${fig(sh.context, 'On the page', 'ctx')}</div>` : ''}</div></div>`;
  };
  const shown = vs.slice(0, 6);
  return `<div class="card pad0"><div style="padding:16px 18px 12px">${title('What the capture holds')}<p class="faint" style="margin:4px 0 0">The evidence for each variant it replaces, as found on the live pages.</p></div>${shown.map(one).join('')}${vs.length > shown.length ? `<div class="faint" style="padding:0 18px 14px">and ${n(vs.length - shown.length, 'more variant')}</div>` : ''}</div>`;
}
