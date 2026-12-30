/**
 * Discover, without (or as well as) a crawl: designers upload screenshots of the components they want, tagged as
 * library components, and pick library presets to start from. Both become variants that go through the capture
 * review like anything the crawl found (see manualVariants in mvp.ts).
 */
import { SPECS, type Spec } from './specs.ts';
import { captureLocked, manualOf, type MvpState } from './mvp.ts';
import { badge, btn, esc, icon } from './ui.ts';

const n = (x: number, one: string, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;
const title = (t: string) => `<h3 style="font:600 16px/24px Inter;margin:0">${esc(t)}</h3>`;
const LAYERS: { id: Spec['layer']; label: string }[] = [
  { id: 'core', label: 'Core' },
  { id: 'pharma', label: 'Pharma' },
];
/** Library components to tag a screenshot with, grouped by layer. */
export const specOptions = (selected = '') =>
  LAYERS.map((l) => `<optgroup label="${esc(l.label)}">${SPECS.filter((s) => s.layer === l.id).map((s) => `<option value="${esc(s.id)}" ${s.id === selected ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`).join('');
/** Screenshots a project may hold: they are kept in the project, so each is shrunk and the count is capped. */
export const MAX_UPLOADS = 40;

function uploadsCard(m: MvpState, locked: boolean): string {
  const ups = manualOf(m).uploads;
  const tiles = ups
    .map(
      (u) => `<figure class="upt"><img src="${esc(u.image)}" alt="${esc(`Screenshot: ${u.name}`)}">
      <figcaption><b style="font-weight:500;overflow-wrap:anywhere">${esc(u.name)}</b>
        ${locked ? `<span class="faint">${esc(SPECS.find((s) => s.id === u.spec)?.name ?? u.spec)}</span>` : `<select data-retag="${esc(u.id)}" aria-label="Library component for ${esc(u.name)}">${specOptions(u.spec)}</select>`}
        ${u.note ? `<span class="faint">${esc(u.note)}</span>` : ''}
        <span class="hrow" style="gap:6px"><span class="sws">${u.colors.map((h) => `<i style="background:${esc(h)}" title="${esc(h)}"></i>`).join('')}</span><span class="faint" style="font-size:12px">${esc(u.by)}</span></span>
        ${locked ? '' : btn('ghost', 'Remove', { 'data-action': 'upload-remove', 'data-arg': u.id, 'aria-label': `Remove ${u.name}`, style: 'height:28px;padding:0 8px;justify-self:start' }, 'x')}</figcaption></figure>`,
    )
    .join('');
  const full = ups.length >= MAX_UPLOADS;
  return `<div class="card" style="display:grid;gap:12px">
    <div class="hrow">${title('Upload component screenshots')}${ups.length ? badge('brand', n(ups.length, 'screenshot')) : badge('neutral', 'Optional')}</div>
    <p class="faint" style="margin:0">A picture of each component you want: from the brand book, a competitor, an old design file or a sketch. Say which library component it is; DS Studio keeps the picture as evidence and reads its main colors.</p>
    ${locked ? '' : `<div class="upform">
      <div class="fld"><label for="up-spec">Which library component is it?</label><select id="up-spec">${specOptions()}</select></div>
      <div class="fld"><label for="up-name">Name <span class="faint">(optional)</span></label><input type="text" id="up-name" placeholder="Like Primary CTA on the dosing page"></div>
      <div class="fld"><label for="up-note">Note <span class="faint">(optional)</span></label><input type="text" id="up-note" placeholder="What to keep from it"></div>
      <div><label class="btn ${ups.length ? '' : 'pri'}" ${full ? 'aria-disabled="true" style="opacity:.45"' : ''}>${icon('upload', 16)}Upload screenshots${full ? '' : `<input type="file" accept="image/png,image/jpeg,image/webp" multiple data-upload="shot" style="position:absolute;inset:0;opacity:0;cursor:pointer" aria-label="Upload component screenshots">`}</label></div>
    </div>
    <span class="faint" style="font-size:12px">PNG, JPEG or WebP. Several at once is fine: each is tagged with the component chosen above, and you can change it after. Up to ${MAX_UPLOADS} per project.</span>`}
    ${tiles ? `<div class="upgrid">${tiles}</div>` : '<span class="faint">No screenshots yet.</span>'}
  </div>`;
}

function presetsCard(m: MvpState, locked: boolean): string {
  const picked = manualOf(m).presets;
  const tile = (s: Spec) => {
    const on = picked.includes(s.id);
    return `<label class="card opt ${on ? 'on' : ''}" style="display:flex;gap:10px;align-items:flex-start;padding:12px;cursor:${locked ? 'default' : 'pointer'}"><input type="checkbox" data-action="preset" data-arg="${esc(s.id)}" ${on ? 'checked' : ''} ${locked ? 'disabled' : ''} style="margin-top:3px"><span style="display:grid;gap:2px;min-width:0"><b style="font-weight:500">${esc(s.name)}</b><span class="faint" style="font-size:12px">${esc(s.purpose)}</span></span></label>`;
  };
  return `<div class="card" style="display:grid;gap:12px">
    <div class="hrow">${title('Start from library presets')}${picked.length ? badge('brand', `${picked.length} of ${SPECS.length} picked`) : badge('neutral', 'Optional')}</div>
    <p class="faint" style="margin:0">Components from the DS Studio library, built to the same standard as everything else and drawn in this client’s brand. Pick the ones this client needs, whether or not a site has them.</p>
    ${locked ? '' : `<div class="btns">${btn('sec', 'Pick all core', { 'data-action': 'preset-bulk', 'data-arg': 'core' })}${btn('sec', 'Pick all pharma', { 'data-action': 'preset-bulk', 'data-arg': 'pharma' })}${picked.length ? btn('ghost', 'Clear', { 'data-action': 'preset-bulk', 'data-arg': 'none' }) : ''}</div>`}
    ${LAYERS.map((l) => `<div style="display:grid;gap:8px"><span class="lbl">${esc(l.label)} <span class="faint">· ${SPECS.filter((s) => s.layer === l.id && picked.includes(s.id)).length} of ${SPECS.filter((s) => s.layer === l.id).length}</span></span><div class="g3">${SPECS.filter((s) => s.layer === l.id).map(tile).join('')}</div></div>`).join('')}
  </div>`;
}

/**
 * The two cards, and how they reach the report. `build`: offer to build the report from them alone (no capture yet).
 * Once the capture is approved they are shown read-only.
 */
export function manualSources(m: MvpState, o: { build: boolean; buildLabel?: string }): string {
  const locked = captureLocked(m);
  const ms = manualOf(m);
  const count = ms.uploads.length + ms.presets.length;
  const build = o.build && !locked
    ? `<div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:220px"><b style="font-weight:500">${count ? `${n(ms.uploads.length, 'screenshot')} and ${n(ms.presets.length, 'preset')} ready` : 'Add a screenshot or pick a preset first'}</b><br><span class="faint">They go to the capture review, where the team confirms each before anything is built.</span></span>${btn('pri', o.buildLabel ?? 'Build the discovery report', { 'data-action': 'manual-build', disabled: !count }, 'arrow-right')}</div>`
    : '';
  return `${uploadsCard(m, locked)}${presetsCard(m, locked)}${build}`;
}
