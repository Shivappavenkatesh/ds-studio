/**
 * DS Studio UI kit for the web — mirrors the Figma components (DSS/Button, DSS/Badge,
 * DSS/Step, DSS/Checkbox, DSS/Input, DSS/Icon/*). Each helper returns an HTML string;
 * the app re-renders on state change and binds events by delegation.
 * In Phase 1 these map 1:1 to React components in the Next.js app.
 */

export const esc = (v: unknown): string =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Attribute string from a record; values are escaped. */
export const attrs = (a: Record<string, string | number | boolean | undefined> = {}): string =>
  Object.entries(a)
    .filter(([, v]) => v !== undefined && v !== false)
    .map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`))
    .join(' ');

// Lucide geometry (ISC licence), same set as the Figma kit.
const ICONS: Record<string, string> = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  smartphone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  tablet: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M12 18h.01"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  presentation: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
  printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  frame: '<path d="M22 6H2M22 18H2M6 2v20M18 2v20"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  play: '<path d="m6 3 14 9-14 9V3z"/>',
  grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
  'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
  'arrow-up': '<path d="m5 12 7-7 7 7M12 19V5"/>',
  'arrow-down': '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
};

export function icon(name: string, size = 20, extra = ''): string {
  const p = ICONS[name] ?? ICONS.box;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${p}</svg>`;
}

export type BtnKind = 'pri' | 'sec' | 'ghost';
export function btn(kind: BtnKind, label: string, a: Record<string, string | number | boolean | undefined> = {}, ic?: string): string {
  return `<button type="button" class="btn ${kind === 'sec' ? '' : kind}" ${attrs(a)}>${ic ? icon(ic, 16) : ''}${esc(label)}</button>`;
}

export type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'bad' | 'info';
export const badge = (tone: Tone, label: string): string => `<span class="badge ${tone === 'neutral' ? '' : tone}">${esc(label)}</span>`;

export const checkbox = (on: boolean): string => `<span class="cb ${on ? 'on' : ''}">${on ? icon('check', 12, 'stroke-width="3"') : ''}</span>`;

export const iconBox = (name: string, size = 32): string => `<span class="ib" style="width:${size}px;height:${size}px">${icon(name, Math.round(size / 2))}</span>`;

export function seg(key: string, opts: [string, string][], value: string): string {
  return `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-seg="${esc(key)}" data-v="${esc(v)}" aria-pressed="${v === value}">${esc(l)}</button>`).join('')}</div>`;
}

export function field(id: string, label: string, value: string | number, a: Record<string, string | number | boolean | undefined> = {}, type = 'text'): string {
  return `<div class="fld"><label for="${esc(id)}">${esc(label)}</label><input type="${type}" id="${esc(id)}" value="${esc(value)}" ${attrs(a)}></div>`;
}

export function slider(key: string, a: string, b: string, value: number): string {
  return `<div class="sl"><div class="ends"><span>${esc(a)}</span><span>${esc(b)}</span></div><input type="range" min="0" max="100" value="${value}" data-k="${esc(key)}" aria-label="${esc(a)} to ${esc(b)}"></div>`;
}

export function colorInput(key: string, value: string, label: string): string {
  const id = `c-${key.replace(/\W/g, '-')}`;
  return `<div class="colr"><input type="color" data-k="${esc(key)}" value="${esc(value.toLowerCase())}" aria-label="${esc(label)}"><input type="text" id="${id}" data-k="${esc(key)}" value="${esc(value)}" maxlength="7" spellcheck="false" aria-label="${esc(label)} hex"></div>`;
}

export const swatch = (hex: string, size = 24, r = 6): string => `<span class="sw" style="display:inline-block;width:${size}px;height:${size}px;border-radius:${r}px;background:${esc(hex)}"></span>`;

/** The five states every stage shows above its content (DSS/StageBanner in Figma). */
export type StageState = 'empty' | 'working' | 'ready' | 'blocked' | 'approved';
const STATE_ICON: Record<StageState, string> = { empty: 'sparkles', working: 'refresh', ready: 'check', blocked: 'alert', approved: 'lock' };
export function stageBanner(state: StageState, title: string, desc: string, actions = '', progress?: number): string {
  const bar = progress === undefined ? '' : `<span class="sbar" role="progressbar" aria-valuenow="${Math.round(progress)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.max(2, Math.min(100, progress))}%"></i></span>`;
  return `<div class="stb ${state}" role="${state === 'blocked' ? 'alert' : 'status'}"><span class="ib">${icon(STATE_ICON[state], 18)}</span><span class="stt"><b>${esc(title)}</b><span>${esc(desc)}</span>${bar}</span>${actions ? `<span class="btns">${actions}</span>` : ''}</div>`;
}
