/**
 * Proof components drawn from their spec. Every value comes from `vals`: the spec's component tokens resolved for one
 * brand, layout and audience (componentDocs.ts `specValues`). Nothing here is typed in except structure. Pure HTML
 * strings, so tests can read them. Content is placeholder: never a realistic claim, never safety wording.
 */
import { specById, type Spec, type StateId } from './specs.ts';

export type Vals = Record<string, string>;
export type Width = 'desktop' | 'tablet' | 'mobile';
export interface DrawOpts {
  choice?: Record<string, string>;
  state?: StateId;
  /** Field values; a field missing here is drawn with its placeholder, one set to '' is left out. */
  content?: Record<string, string>;
  /** Actions and media for the Hero. */
  slots?: { actions?: string[]; media?: boolean };
  /** Text enlargement: 2 draws every font size and line height at 200%. */
  scale?: number;
  width?: Width;
  /** Button values, for buttons drawn inside another component's slot. */
  button?: Vals;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const font = (weight: string, size: string, line: string, family: string, scale = 1) => `font-weight:${weight};font-size:${scale === 1 ? size : `calc(${size} * ${scale})`};line-height:${scale === 1 ? line : `calc(${line} * ${scale})`};font-family:${family}`;
const ICON: Record<string, string> = {
  leading: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>',
  trailing: '<path d="M5 12h14m0 0-5-5m5 5-5 5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  dash: '<path d="M6 12h12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  success: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  warning: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>',
  danger: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
};
const svg = (which: string, size: string, color = 'currentColor', part = '') => `<svg ${part ? `data-anatomy="${part}" ` : ''}aria-hidden="true" viewBox="0 0 24 24" style="width:${size};height:${size};flex:none;color:${color}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[which] ?? ''}</svg>`;

export const BUTTON_LABEL: Record<string, string> = { primary: '[Primary action]', secondary: '[Secondary action]', tertiary: '[Tertiary action]', danger: 'Report an adverse event' };

/** One button, from Button's values. `over` replaces its background and label colors (a button on a dark hero). */
export function drawButton(v: Vals, o: DrawOpts = {}, over?: { bg: string; fg: string }): string {
  const em = o.choice?.emphasis ?? 'primary';
  const size = o.choice?.size ?? 'md';
  const icon = o.choice?.icon ?? 'none';
  const st = o.state ?? 'default';
  const scale = o.scale ?? 1;
  const hover = st === 'hover';
  const pressed = st === 'pressed';
  let bg = 'transparent';
  let fg = v['primary.label'] as string;
  let border = 'none';
  let deco = 'none';
  if (st === 'disabled') {
    bg = em === 'tertiary' ? 'transparent' : (v['disabled.background'] as string);
    fg = v['disabled.label'] as string;
  } else if (em === 'primary' || em === 'danger') {
    bg = (pressed ? v[`${em}.background-pressed`] : hover ? v[`${em}.background-hover`] : v[`${em}.background`]) as string;
    fg = v[`${em}.label`] as string;
  } else if (em === 'secondary') {
    bg = (hover || pressed ? v['secondary.background-hover'] : v['secondary.background']) as string;
    fg = (pressed ? v['secondary.label-pressed'] : hover ? v['secondary.label-hover'] : v['secondary.label']) as string;
    border = `${v['border-width']} solid ${pressed ? v['secondary.label-pressed'] : hover ? v['secondary.label-hover'] : v['secondary.border']}`;
  } else {
    bg = hover || pressed ? (v['tertiary.background-hover'] as string) : 'transparent';
    fg = (hover || pressed ? v['tertiary.label-hover'] : v['tertiary.label']) as string;
    deco = 'underline';
  }
  if (over) [bg, fg] = [over.bg, over.fg];
  const h = v[`height.${size}`] as string;
  const lh = v[`line-height.${size}`] as string;
  const focus = st === 'focus' ? `;outline:${v['focus.width']} solid ${v['focus.ring']};outline-offset:${v['focus.offset']}` : '';
  const label = o.content?.label ?? BUTTON_LABEL[em] ?? '[Action]';
  const iconSize = v[`icon-size.${size === 'sm' ? 'sm' : 'md'}`] as string;
  const ic = icon !== 'none' ? svg(icon, scale === 1 ? iconSize : `calc(${iconSize} * ${scale})`, 'currentColor', 'icon') : '';
  // Vertical padding centres one line in the height; a second line grows the button instead of clipping the label.
  return `<span data-part="button" data-anatomy="container" style="display:inline-flex;align-items:center;justify-content:center;gap:${v.gap};box-sizing:border-box;max-width:100%;min-height:${h};padding:calc((${h} - ${lh} * ${scale}) / 2) ${v[`padding.${size}`]};border-radius:${v.radius};background:${bg};color:${fg};border:${border};text-decoration:${deco};text-align:center;overflow-wrap:anywhere;${font(v['font-weight'] as string, v[`font-size.${size}`] as string, lh, v['font-family'] as string, scale)}${focus}">${icon === 'leading' ? ic : ''}<span data-anatomy="label">${esc(label)}</span>${icon === 'trailing' ? ic : ''}</span>`;
}

export const HERO_TEXT: Record<string, string> = { eyebrow: '[For adults with the condition]', heading: '[Hero heading]', text: '[Supporting text: one or two sentences of approved copy]', disclaimer: '[Actor portrayal]', alt: '' };

function drawHero(v: Vals, o: DrawOpts): string {
  const surface = o.choice?.surface ?? 'light';
  const split = (o.choice?.layout ?? 'split') === 'split';
  const mobile = o.width === 'mobile';
  const scale = o.scale ?? 1;
  const c = (k: string) => (o.content?.[k] ?? HERO_TEXT[k]) || '';
  const actions = o.slots?.actions ?? ['Button: Primary', 'Button: Secondary'];
  const media = o.slots?.media ?? true;
  const b = o.button;
  const btn = (a: string, i: number) => {
    if (!b) return '';
    const em = /Secondary/.test(a) ? 'secondary' : 'primary';
    const dark = surface === 'dark';
    const over = dark ? (em === 'primary' ? { bg: v['on-dark.button-background'] as string, fg: v['on-dark.button-label'] as string } : { bg: 'transparent', fg: v['heading.dark'] as string }) : undefined;
    const html = drawButton(b, { choice: { emphasis: em, size: 'lg' }, scale, content: { label: i ? '[Second action]' : '[Main action]' } }, over);
    return dark && em === 'secondary' ? html.replace(/border:[^;]*;/, `border:${b['border-width']} solid ${v['heading.dark']};`) : html;
  };
  const text = `<div style="display:grid;gap:${v.gap};max-width:${v['text-width']};min-width:0">
    ${c('eyebrow') ? `<span data-part="eyebrow" style="overflow-wrap:anywhere;color:${v[`eyebrow.${surface}`]};${font(v['heading-weight'] as string, v['eyebrow-size'] as string, v['eyebrow-line-height'] as string, v['text-family'] as string, scale)}">${esc(c('eyebrow'))}</span>` : ''}
    <span data-part="heading" role="heading" aria-level="1" style="color:${v[`heading.${surface}`]};overflow-wrap:anywhere;${font(v['heading-weight'] as string, v['heading-size'] as string, v['heading-line-height'] as string, v['heading-family'] as string, scale)}">${esc(c('heading'))}</span>
    ${c('text') ? `<span data-part="text" style="overflow-wrap:anywhere;color:${v[`text.${surface}`]};${font('400', v['text-size'] as string, v['text-line-height'] as string, v['text-family'] as string, scale)}">${esc(c('text'))}</span>` : ''}
    ${actions.length && b ? `<span data-part="actions" style="display:flex;flex-wrap:wrap;gap:${v['actions-gap']};${mobile ? 'flex-direction:column;align-items:stretch' : ''}">${actions.slice(0, 2).map(btn).join('')}</span>` : ''}
    ${c('disclaimer') ? `<span data-part="disclaimer" style="overflow-wrap:anywhere;color:${v[`eyebrow.${surface}`]};${font('400', v['eyebrow-size'] as string, v['eyebrow-line-height'] as string, v['text-family'] as string, scale)}">${esc(c('disclaimer'))}</span>` : ''}
  </div>`;
  const pic = media ? `<div data-part="media" role="img" aria-label="Placeholder image" style="aspect-ratio:${v['media-ratio']};border-radius:${v['media-radius']};border:1px dashed ${v[`eyebrow.${surface}`]};display:grid;place-items:center;color:${v[`eyebrow.${surface}`]};min-width:0;${font('400', v['eyebrow-size'] as string, v['eyebrow-line-height'] as string, v['text-family'] as string)}">[Image]</div>` : '';
  const cols = split && media && !mobile ? 'grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center' : '';
  const order = split && mobile ? pic + text : text + pic;
  return `<section data-anatomy="surface" style="display:grid;${cols};gap:${v['column-gap']};padding:${v['padding-block']} ${v['padding-inline']};background:${v[`surface.${surface}`]}">${order}</section>`;
}

export const ISI_TEXT: Record<string, string> = {
  heading: 'Important Safety Information',
  indication: '[Placeholder: the approved indication, word for word.]',
  body: '[Placeholder: the client’s approved ISI goes here, word for word. DS Studio never writes, edits or shortens it.]',
};
function drawIsi(v: Vals, o: DrawOpts): string {
  const pinned = (o.choice?.placement ?? 'inline') === 'pinned';
  const st = o.state ?? 'default';
  const open = st === 'open';
  const scale = o.scale ?? 1;
  const c = (k: string) => (o.content?.[k] ?? ISI_TEXT[k]) || '';
  const para = (k: string) => (c(k) ? `<p data-part="${k}" style="margin:0;overflow-wrap:anywhere;${font('400', v['text-size'] as string, v['text-line-height'] as string, v['font-family'] as string, scale)}">${esc(c(k))}</p>` : '');
  const toggle = pinned ? `<span data-part="toggle" style="display:inline-flex;align-items:center;min-height:${v['toggle-height']};color:${v.toggle};text-decoration:${st === 'hover' ? 'underline' : 'none'};${st === 'focus' ? `outline:${v['focus.width']} solid ${v['focus.ring']};outline-offset:2px;` : ''}${font(v['heading-weight'] as string, v['text-size'] as string, v['text-line-height'] as string, v['font-family'] as string, scale)}">${open ? 'Collapse' : 'Expand'}</span>` : '';
  const body = `<div ${pinned && !open ? `data-clip-ok style="display:grid;gap:${v.gap};max-height:calc(${v['text-line-height']} * ${3 * scale});overflow:hidden"` : `style="display:grid;gap:${v.gap}"`}>${para('indication')}${para('body')}</div>`;
  return `<section data-anatomy="surface" style="display:grid;gap:${v.gap};padding:${v['padding-block']} ${v['padding-inline']};background:${v.background};color:${v.text};border-top:${v['rule-width']} solid ${v.rule};border-radius:${v.radius};${pinned ? `box-shadow:${v.shadow}` : ''}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:${v.gap};flex-wrap:wrap"><span data-part="heading" role="heading" aria-level="2" style="overflow-wrap:anywhere;${font(v['heading-weight'] as string, v['heading-size'] as string, v['heading-line-height'] as string, v['font-family'] as string, scale)}">${esc(c('heading'))}</span>${toggle}</div>${body}</section>`;
}

// ---------------------------------------------------------------- the other 22 components
type C = (k: string) => string;
type Draw = (v: Vals, o: DrawOpts, c: C) => string;
const S = (o: DrawOpts) => o.scale ?? 1;
/** A size token, enlarged with the text (icons beside text grow with it). */
const sz = (v: Vals, o: DrawOpts, k: string) => (S(o) === 1 ? (v[k] as string) : `calc(${v[k]} * ${S(o)})`);
/** A text part in one of the spec's text styles (`<name>-size`, `<name>-line-height`). Left out when empty. */
function tx(v: Vals, o: DrawOpts, part: string, text: string, color: string, name: string, x: { weight?: string; family?: string; tag?: string; style?: string } = {}): string {
  if (!text) return '';
  const tag = x.tag ?? 'span';
  return `<${tag} data-part="${part}" style="margin:0;min-width:0;overflow-wrap:anywhere;color:${color};${font(x.weight ?? '400', v[`${name}-size`] as string, v[`${name}-line-height`] as string, x.family ?? (v['font-family'] as string), S(o))};${x.style ?? ''}">${esc(text)}</${tag}>`;
}
const ring = (v: Vals, on: boolean, color = v['focus.ring']) => (on ? `outline:${v['focus.width']} solid ${color};outline-offset:${v['focus.offset'] ?? '2px'};` : '');
const onPage = (v: Vals, inner: string) => `<div style="display:grid;gap:12px;padding:12px;background:${v.page ?? 'transparent'}">${inner}</div>`;
/** Buttons in another component's slot: Button's own values when Button is in the system. */
function actionRow(o: DrawOpts, list: [string, string][], stack: boolean): string {
  const b = o.button;
  if (!b || !list.length) return '';
  return `<span data-anatomy="actions" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:flex-end;${stack ? 'flex-direction:column;align-items:stretch' : ''}">${list.map(([em, label]) => drawButton(b, { choice: { emphasis: em }, scale: S(o), content: { label } })).join('')}</span>`;
}

const iconButton: Draw = (v, o, c) => {
  const em = o.choice?.emphasis ?? 'tertiary';
  const size = o.choice?.size ?? 'md';
  const st = o.state ?? 'default';
  const hp = st === 'hover' || st === 'pressed';
  let bg = 'transparent';
  let fg = v[`${em}.icon`] as string;
  let border = 'none';
  if (st === 'disabled') [bg, fg] = [em === 'tertiary' ? 'transparent' : (v['disabled.background'] as string), v['disabled.icon'] as string];
  else if (em === 'primary') bg = (st === 'pressed' ? v['primary.background-pressed'] : st === 'hover' ? v['primary.background-hover'] : v['primary.background']) as string;
  else if (em === 'secondary') [bg, border] = [hp ? (v['secondary.background-hover'] as string) : 'transparent', `${v['border-width']} solid ${v['secondary.border']}`];
  else if (hp) [bg, fg] = [v['tertiary.background-hover'] as string, v['tertiary.icon-hover'] as string];
  const d = v[`size.${size}`] as string;
  return onPage(v, `<span><span data-anatomy="container" role="button" aria-label="${esc(c('label'))}" style="display:inline-grid;place-items:center;box-sizing:border-box;width:${d};height:${d};border-radius:${v.radius};background:${bg};color:${fg};border:${border};${ring(v, st === 'focus')}">${svg('menu', sz(v, o, size === 'sm' ? 'icon.sm' : 'icon.md'), 'currentColor', 'icon')}</span></span>`);
};

const link: Draw = (v, o, c) => {
  const st = o.state ?? 'default';
  const standalone = o.choice?.context === 'standalone';
  const ext = o.choice?.external === 'yes';
  const color = (st === 'pressed' ? v['color-pressed'] : st === 'hover' ? v['color-hover'] : v.color) as string;
  const icons = `${standalone ? svg('trailing', sz(v, o, 'icon'), 'currentColor', 'icon') : ''}${ext ? svg('external', sz(v, o, 'icon'), 'currentColor', standalone ? '' : 'icon') : ''}`;
  const a = `<span style="${standalone ? `display:inline-flex;align-items:center;gap:${v.gap};max-width:100%;` : ''}color:${color};${ring(v, st === 'focus')}">${tx(v, o, 'text', c('text'), color, 'text', { weight: standalone ? (v['weight-standalone'] as string) : '400', style: `text-decoration:underline;text-decoration-thickness:${st === 'hover' ? v['underline-hover'] : v.underline};text-underline-offset:0.2em` })}${icons}</span>`;
  return onPage(v, standalone ? `<span>${a}</span>` : `<p style="margin:0;overflow-wrap:anywhere;color:${v.text};${font('400', v['text-size'] as string, v['text-line-height'] as string, v['font-family'] as string, S(o))}">[A sentence with] ${a} [in it.]</p>`);
};

function field(v: Vals, o: DrawOpts, c: C, kind: 'text' | 'select'): string {
  const st = o.state ?? 'default';
  const err = st === 'error';
  const dis = st === 'disabled';
  const bc = err ? v['border-error'] : st === 'focus' ? v['border-focus'] : st === 'hover' ? v['border-hover'] : v.border;
  const bw = err || st === 'focus' ? v['border-width-focus'] : v['border-width'];
  const short = o.choice?.width === 'short';
  const value = kind === 'select' ? tx(v, o, 'value', '[Chosen option]', dis ? (v['disabled.text'] as string) : (v.value as string), 'value', { style: 'flex:1' }) : tx(v, o, 'placeholder', c('placeholder'), dis ? (v['disabled.text'] as string) : (v.hint as string), 'value', { style: 'flex:1' });
  const chevron = kind === 'select' ? svg('chevron', sz(v, o, 'chevron-size'), v.chevron, 'chevron') : '';
  const box = `<div data-anatomy="field" style="display:flex;align-items:center;gap:8px;box-sizing:border-box;min-height:${v.height};padding:0 ${v.padding};border:${bw} solid ${bc};border-radius:${v.radius};background:${dis ? v['disabled.background'] : v.background};${ring(v, st === 'focus')}${short ? 'max-width:12em;' : ''}">${value}${chevron}</div>`;
  const opt = (label: string, i: number) => `<div style="display:flex;align-items:center;gap:8px;min-height:${v.height};padding:0 ${v.padding};background:${i === 1 ? v['option-hover'] : 'transparent'}">${tx(v, o, i ? `option${i}` : 'option', label, (i === 0 ? v['option-selected'] : v.value) as string, 'value', { style: 'flex:1' })}${i === 0 ? svg('check', sz(v, o, 'chevron-size'), v['option-selected']) : ''}</div>`;
  const menu = kind === 'select' && st === 'open' ? `<div style="display:grid;padding:4px 0;background:${v['menu.background']};box-shadow:${v['menu.shadow']};border-radius:${v['menu.radius']}">${['[Chosen option]', '[Option under the pointer]', '[Another option]'].map(opt).join('')}</div>` : '';
  const error = err && c('error') ? `<span style="display:flex;gap:4px;align-items:flex-start;color:${v.error}">${svg('danger', sz(v, o, 'hint-line-height'), v.error)}${tx(v, o, 'error', c('error'), v.error as string, 'hint')}</span>` : '';
  return onPage(v, `<div style="display:grid;gap:${v.gap}">${tx(v, o, 'label', c('label'), (dis ? v['disabled.text'] : v.label) as string, 'label', { weight: v['label-weight'] as string })}${tx(v, o, 'hint', c('hint'), v.hint as string, 'hint')}${box}${menu}${error}</div>`);
}

function toggle(v: Vals, o: DrawOpts, c: C, radio: boolean): string {
  const st = o.state ?? 'default';
  const dis = st === 'disabled';
  const err = st === 'error';
  const hover = st === 'hover';
  const row = (value: string, label: string, first: boolean) => {
    const on = value === 'checked' || value === 'selected' || value === 'mixed';
    const fill = dis ? (on ? v['disabled.text'] : v['disabled.background']) : on ? (hover && first ? v['checked-hover'] : v.checked) : 'transparent';
    const edge = dis ? v['disabled.text'] : on ? fill : err ? v.error : hover && first ? v['border-hover'] : v.border;
    const mark = on ? (radio ? `<span data-anatomy="mark" style="width:40%;height:40%;border-radius:50%;background:${v.mark}"></span>` : svg(value === 'mixed' ? 'dash' : 'check', '80%', v.mark, 'mark')) : '';
    const box = `<span ${first ? 'data-anatomy="box" ' : ''}style="flex:none;display:grid;place-items:center;box-sizing:border-box;width:${v.box};height:${v.box};margin-top:calc((${v['label-line-height']} * ${S(o)} - ${v.box}) / 2);border-radius:${v.radius};border:${v['border-width']} solid ${edge};background:${fill};${ring(v, st === 'focus' && first)}">${mark}</span>`;
    const text = first ? tx(v, o, 'label', label, (dis ? v['disabled.text'] : v.label) as string, 'label') : `<span style="min-width:0;overflow-wrap:anywhere;color:${dis ? v['disabled.text'] : v.label};${font('400', v['label-size'] as string, v['label-line-height'] as string, v['font-family'] as string, S(o))}">${esc(label)}</span>`;
    return `<span style="display:flex;gap:${v.gap};align-items:flex-start;min-height:${v.target}">${box}${text}</span>`;
  };
  const value = o.choice?.value ?? (radio ? 'selected' : 'checked');
  const indent = `padding-left:calc(${v.box} + ${v.gap})`;
  return onPage(v, `<div style="display:grid;gap:4px">${row(value, c('label'), true)}${row(radio ? 'unselected' : 'unchecked', '[Another option]', false)}${tx(v, o, 'hint', c('hint'), v.hint as string, 'hint', { style: indent })}${err ? tx(v, o, 'error', c('error'), v.error as string, 'hint', { style: indent }) : ''}</div>`);
}

const search: Draw = (v, o, c) => {
  const st = o.state ?? 'default';
  const size = o.choice?.size ?? 'md';
  const bc = st === 'focus' ? v['border-focus'] : st === 'hover' ? v['border-hover'] : v.border;
  const go = (o.choice?.button ?? 'icon') === 'icon' ? `<span data-anatomy="button" role="button" aria-label="Search" style="flex:none;display:grid;place-items:center">${svg('trailing', sz(v, o, 'icon-size'), v.icon)}</span>` : '';
  const label = size === 'lg' ? tx(v, o, 'label', c('label'), v.value as string, 'value', { weight: '600' }) : '';
  return onPage(v, `<div role="search" aria-label="${esc(c('label'))}" style="display:grid;gap:8px">${label}<div data-anatomy="field" style="display:flex;align-items:center;gap:${v.gap};box-sizing:border-box;min-height:${v[`height.${size}`]};padding:0 ${v.padding};border:${v['border-width']} solid ${bc};border-radius:${v.radius};background:${v.background};${ring(v, st === 'focus')}">${svg('search', sz(v, o, 'icon-size'), v.icon, 'icon')}${tx(v, o, 'placeholder', c('placeholder'), v.placeholder as string, 'value', { style: 'flex:1' })}${go}</div></div>`);
};

const card: Draw = (v, o, c) => {
  const type = o.choice?.type ?? 'content';
  const linked = o.choice?.linked === 'yes';
  const st = o.state ?? 'default';
  const media = (o.slots?.media ?? true) && type !== 'reference';
  const pic = media ? `<div data-part="media" role="img" aria-label="Placeholder image" style="aspect-ratio:16/9;border:1px dashed ${v.label};border-radius:${v.radius};display:grid;place-items:center;color:${v.label};${font('400', v['label-size'] as string, v['label-line-height'] as string, v['font-family'] as string)}">[Image]</div>` : '';
  const action = !linked && (o.slots?.actions ?? ['Link']).length ? tx(v, o, 'link', c('link'), v.link as string, 'text', { weight: '600', style: `text-decoration:underline;${ring(v, st === 'focus')}` }) : '';
  return onPage(v, `<article data-anatomy="container" style="display:grid;gap:${v.gap};box-sizing:border-box;max-width:360px;padding:${v.padding};background:${v.background};border:${v['border-width']} solid ${v.border};${type === 'feature' ? `border-top:${v['accent-width']} solid ${v.accent};` : ''}border-radius:${v.radius};box-shadow:${linked && st === 'hover' ? v['shadow-hover'] : 'none'};${ring(v, linked && st === 'focus')}">${pic}${tx(v, o, 'label', c('label'), v.label as string, 'label')}${tx(v, o, 'title', c('title'), v.title as string, 'title', { weight: v['title-weight'] as string, family: v['title-family'] as string, style: linked ? 'text-decoration:underline' : '' })}${tx(v, o, 'text', c('text'), v.text as string, 'text')}${action}</article>`);
};

const accordion: Draw = (v, o, c) => {
  const st = o.state ?? 'default';
  const section = (heading: string, i: number) => {
    const open = i === 0 && st === 'open';
    const head = i === 0 ? tx(v, o, 'heading', heading, v.heading as string, 'heading', { weight: v['heading-weight'] as string, style: 'flex:1' }) : `<span style="flex:1;min-width:0;overflow-wrap:anywhere;color:${v.heading};${font(v['heading-weight'] as string, v['heading-size'] as string, v['heading-line-height'] as string, v['font-family'] as string, S(o))}">${esc(heading)}</span>`;
    return `<div style="border-bottom:${v['divider-width']} solid ${v.divider}"><div ${i === 0 ? 'data-anatomy="header" ' : ''}role="button" aria-expanded="${open}" style="display:flex;align-items:center;gap:12px;box-sizing:border-box;min-height:${v['min-height']};padding:8px ${v.padding};background:${i === 0 && st === 'hover' ? v['heading-hover'] : 'transparent'};${ring(v, i === 0 && st === 'focus')}">${head}${svg(open ? 'minus' : 'plus', sz(v, o, 'icon-size'), v.icon, i === 0 ? 'icon' : '')}</div>${open ? `<div data-anatomy="panel" style="display:grid;gap:${v.gap};padding:0 ${v.padding} ${v.padding}">${tx(v, o, 'panel', c('panel'), v.panel as string, 'panel', { tag: 'p' })}</div>` : ''}</div>`;
  };
  return onPage(v, `<div style="border-top:${v['divider-width']} solid ${v.divider}">${[c('heading'), '[Another question]', '[A third question]'].map(section).join('')}</div>`);
};

const tabs: Draw = (v, o, c) => {
  const pill = o.choice?.style === 'pill';
  const st = o.state ?? 'default';
  const tab = (label: string, i: number) => {
    const sel = i === 0;
    const color = (pill ? (sel ? v['pill.label-selected'] : v.label) : sel ? v['label-selected'] : v.label) as string;
    const bg = pill ? (sel ? v['pill.selected'] : i === 1 && st === 'hover' ? v.hover : v['pill.background']) : i === 1 && st === 'hover' ? v.hover : 'transparent';
    const text = sel ? tx(v, o, 'label', label, color, 'label', { weight: v.weight as string, style: 'white-space:nowrap' }) : `<span style="white-space:nowrap;color:${color};${font(v.weight as string, v['label-size'] as string, v['label-line-height'] as string, v['font-family'] as string, S(o))}">${esc(label)}</span>`;
    return `<span ${sel ? 'data-anatomy="tab" ' : ''}role="tab" aria-selected="${sel}" style="flex:none;display:inline-flex;align-items:center;box-sizing:border-box;min-height:${v.height};padding:0 ${v.padding};background:${bg};${pill ? `border-radius:${v['pill.radius']};` : `border-bottom:${v['indicator-width']} solid ${sel ? v.indicator : 'transparent'};`}${ring(v, sel && st === 'focus')}">${text}</span>`;
  };
  return onPage(v, `<div data-anatomy="tablist" role="tablist" style="display:flex;gap:${v.gap};overflow-x:auto;padding:2px;${pill ? '' : `border-bottom:${v['divider-width']} solid ${v.divider}`}">${[c('label'), '[Tab two]', '[Tab three]'].map(tab).join('')}</div><p data-anatomy="panel" style="margin:0;color:${v.label};${font('400', v['label-size'] as string, v['label-line-height'] as string, v['font-family'] as string, S(o))}">[The selected tab’s panel]</p>`);
};

const table: Draw = (v, o, c) => {
  const comparison = o.choice?.type === 'comparison';
  const stripes = o.choice?.stripes === 'yes';
  const st = o.state ?? 'default';
  const f = (w: string) => font(w, v['cell-size'] as string, v['cell-line-height'] as string, v['font-family'] as string, S(o));
  const cols = ['[Measure]', '[Option A]', '[Option B]'];
  const rows = [[c('cells'), '[Value]', '[Value]'], ['[Row label]', '[Value]', '[Value]'], ['[Row label]', '[Value]', '[Value]']];
  const bgOf = (r: number, i: number) => (comparison && i === 2 ? v.highlight : stripes && r % 2 ? v.stripe : 'transparent');
  const th = cols.map((h, i) => `<th scope="col" style="padding:${v.padding};text-align:${i ? 'right' : 'left'};vertical-align:bottom;border-bottom:${v['header-rule-width']} solid ${v['header-rule']};color:${v.header};background:${bgOf(0, i)};${f(v['header-weight'] as string)}">${esc(h)}</th>`).join('');
  const tr = rows.map((r, ri) => `<tr>${r.map((x, i) => `<td style="padding:${v.padding};text-align:${i ? 'right' : 'left'};font-variant-numeric:tabular-nums;border-bottom:${v['border-width']} solid ${v.border};color:${v.cell};background:${bgOf(ri, i)};${f('400')}">${ri === 0 && i === 0 ? tx(v, o, 'cells', x, v.cell as string, 'cell') : esc(x)}</td>`).join('')}</tr>`).join('');
  return onPage(v, `<div data-anatomy="region" role="region" tabindex="0" aria-label="Table" style="overflow-x:auto;${ring(v, st === 'focus')}"><table style="border-collapse:collapse;width:100%;min-width:${o.width === 'mobile' ? '480px' : '0'}"><caption style="caption-side:top;text-align:left;padding-bottom:8px">${tx(v, o, 'caption', c('caption'), v.caption as string, 'caption')}</caption><thead data-anatomy="header"><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`);
};

const alert: Draw = (v, o, c) => {
  const tone = o.choice?.tone ?? 'info';
  const st = o.state ?? 'default';
  const close = o.choice?.dismissible === 'yes' ? `<span data-anatomy="close" role="button" aria-label="Close" style="flex:none;display:grid;place-items:center;min-width:${v['close-size']};min-height:${v['close-size']};color:${v.text}">${svg('close', sz(v, o, 'icon-size'))}</span>` : '';
  return `<div style="padding:12px"><div data-anatomy="container" role="${tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}" style="display:flex;gap:${v.gap};align-items:flex-start;padding:${v.padding};background:${v[`${tone}.surface`]};border-left:${v['bar-width']} solid ${v[`${tone}.bar`]};border-radius:${v.radius}">${svg(tone, sz(v, o, 'icon-size'), v[`${tone}.bar`], 'icon')}<div style="display:grid;gap:4px;flex:1;min-width:0">${tx(v, o, 'title', c('title'), v.text as string, 'text', { weight: v['title-weight'] as string })}${tx(v, o, 'message', c('message'), v.text as string, 'text')}${tx(v, o, 'link', c('link'), v.link as string, 'text', { style: `text-decoration:underline;${ring(v, st === 'focus')}` })}</div>${close}</div></div>`;
};

/** A dialog surface over a scrim: Dialog, HCP Gate and the Exit-Site Notice share it. */
function overlay(v: Vals, o: DrawOpts, width: string, inner: string, closeBtn = ''): string {
  const mobile = o.width === 'mobile';
  return `<div data-anatomy="scrim" style="display:grid;place-items:center;box-sizing:border-box;padding:${mobile ? '0' : '48px 24px'};background:${v.scrim}"><div data-anatomy="surface" role="dialog" aria-modal="true" style="display:grid;gap:${v.gap};box-sizing:border-box;width:100%;max-width:${mobile ? 'none' : width};padding:${v.padding};background:${v.surface};border-radius:${mobile ? '0' : v.radius};box-shadow:${v.shadow}">${closeBtn}${inner}</div></div>`;
}
const titleOf = (v: Vals, o: DrawOpts, c: C, style = '') => tx(v, o, 'title', c('title'), v.title as string, 'title', { weight: v['title-weight'] as string, family: v['title-family'] as string, style });

const dialog: Draw = (v, o, c) => {
  const st = o.state ?? 'default';
  const head = `<div style="display:flex;gap:12px;align-items:flex-start">${titleOf(v, o, c, 'flex:1')}<span data-anatomy="close" role="button" aria-label="Close" style="flex:none;display:grid;place-items:center;min-width:${v['close-size']};min-height:${v['close-size']};color:${v.close};${ring(v, st === 'focus')}">${svg('close', sz(v, o, 'title-line-height'))}</span></div>`;
  const acts = (o.slots?.actions ?? ['Button: Secondary', 'Button: Primary']).map((a, i): [string, string] => [/Primary/.test(a) ? 'primary' : 'secondary', i ? '[Confirm]' : '[Cancel]']);
  return overlay(v, o, v[`width.${o.choice?.size ?? 'sm'}`] as string, `${head}${tx(v, o, 'message', c('message'), v.text as string, 'text', { tag: 'p' })}${actionRow(o, acts, o.width === 'mobile')}`);
};

const header: Draw = (v, o, c) => {
  const portal = o.choice?.site === 'portal';
  const mobile = o.width === 'mobile';
  const st = o.state ?? 'default';
  const bg = (portal ? v['portal.background'] : v.background) as string;
  const link = (portal ? v['portal.link'] : v.link) as string;
  const fr = portal ? v['focus.ring-dark'] : v['focus.ring'];
  const item = (label: string, i: number) => {
    const color = i === 0 && st === 'hover' && !portal ? (v['link-hover'] as string) : link;
    return i === 0 ? tx(v, o, 'items', label, color, 'link', { weight: v.weight as string, style: ring(v, st === 'focus', fr) }) : `<span style="color:${link};overflow-wrap:anywhere;${font(v.weight as string, v['link-size'] as string, v['link-line-height'] as string, v['font-family'] as string, S(o))}">${esc(label)}</span>`;
  };
  const nav = mobile
    ? `<span role="button" aria-label="Open the menu" aria-expanded="${st === 'open'}" style="flex:none;display:grid;place-items:center;min-width:${v['menu-size']};min-height:${v['menu-size']};color:${link}">${svg(st === 'open' ? 'close' : 'menu', sz(v, o, 'link-line-height'))}</span>`
    : `<nav data-anatomy="nav" aria-label="Main" style="display:flex;flex-wrap:wrap;align-items:center;gap:${v.gap};min-width:0">${[c('items'), '[Section]', '[Section]', '[Section]'].map(item).join('')}</nav>`;
  const logo = `<span data-anatomy="logo" role="img" aria-label="${esc(c('logo'))}" style="flex:none;color:${portal ? link : v.brand};${font('700', v['link-size'] as string, v['link-line-height'] as string, v['font-family'] as string, S(o))}">[Logo]</span>`;
  const menu = mobile && st === 'open' ? `<nav aria-label="Main" style="display:grid;gap:12px;padding:12px ${v['padding-inline']};background:${bg}">${[c('items'), '[Section]', '[Section]'].map(item).join('')}</nav>` : '';
  return `<header data-anatomy="bar" style="background:${bg};border-bottom:${v['border-width']} solid ${portal ? bg : v.border}"><div style="display:flex;align-items:center;justify-content:space-between;gap:${v.gap};box-sizing:border-box;min-height:${v.height};padding:8px ${v['padding-inline']}">${logo}${nav}</div>${menu}</header>`;
};

const footer: Draw = (v, o, c) => {
  const mobile = o.width === 'mobile';
  const st = o.state ?? 'default';
  const l = (label: string, first: boolean) => (first ? tx(v, o, 'links', label, v.link as string, 'link', { style: `text-decoration:${st === 'hover' ? 'underline' : 'none'};${ring(v, st === 'focus')}` }) : `<span style="color:${v.link};overflow-wrap:anywhere;${font('400', v['link-size'] as string, v['link-line-height'] as string, v['font-family'] as string, S(o))}">${esc(label)}</span>`);
  const groups = [0, 1, 2].map((g) => `<div style="display:grid;gap:${v.gap};align-content:start;min-width:0">${[g === 0 ? c('links') : '[Link]', '[Link]', '[Link]'].map((x, i) => l(x, g === 0 && i === 0)).join('')}</div>`).join('');
  return `<footer data-anatomy="surface" style="display:grid;gap:${v['column-gap']};padding:${v['padding-block']} ${v['padding-inline']};background:${v.background};color:${v.text}"><nav data-anatomy="groups" aria-label="Footer" style="display:grid;grid-template-columns:${mobile ? 'minmax(0,1fr)' : 'repeat(3,minmax(0,1fr))'};gap:${v['column-gap']}">${groups}</nav>${tx(v, o, 'ae', c('ae'), v.text as string, 'link', { weight: v.weight as string, tag: 'p' })}${tx(v, o, 'legal', c('legal'), v.text as string, 'legal', { tag: 'p' })}</footer>`;
};

// Pharma
const boxedWarning: Draw = (v, o, c) =>
  `<div style="padding:12px;background:${v.background}"><section data-anatomy="box" style="display:grid;gap:${v.gap};padding:${v.padding};border:${v['border-width']} solid ${v.border};border-radius:${v.radius};background:${v.background}">${tx(v, o, 'heading', c('heading'), v.text as string, 'heading', { weight: v['heading-weight'] as string, tag: 'h2' })}${tx(v, o, 'body', c('body'), v.text as string, 'text', { tag: 'p' })}</section></div>`;

const safetyCallout: Draw = (v, o, c) => {
  const st = o.state ?? 'default';
  const linkOut = (o.slots?.actions ?? ['Link']).length ? `<span data-anatomy="link" style="color:${v.link};text-decoration:underline;overflow-wrap:anywhere;${ring(v, st === 'focus')}${font('400', v['text-size'] as string, v['text-line-height'] as string, v['font-family'] as string, S(o))}">See the full Important Safety Information</span>` : '';
  return `<div style="padding:12px"><aside data-anatomy="container" style="display:flex;gap:${v.gap};align-items:flex-start;padding:${v.padding};background:${v.surface};border-left:${v['bar-width']} solid ${v.bar};border-radius:${v.radius}">${svg('warning', sz(v, o, 'icon-size'), v.bar, 'icon')}<div style="display:grid;gap:4px;flex:1;min-width:0">${tx(v, o, 'heading', c('heading'), v.text as string, 'text', { weight: v['heading-weight'] as string })}${tx(v, o, 'body', c('body'), v.text as string, 'text', { tag: 'p' })}${linkOut}</div></aside></div>`;
};

const references: Draw = (v, o, c) => {
  const collapsed = o.choice?.display === 'collapsed' && o.state !== 'open';
  const st = o.state ?? 'default';
  const head = tx(v, o, 'heading', c('heading'), v.heading as string, 'text', { weight: v['heading-weight'] as string, style: 'flex:1' });
  const li = (x: string, i: number) => `<li style="display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px"><span ${i === 0 ? 'data-anatomy="number" ' : ''}style="color:${v.number};${font('400', v['text-size'] as string, v['text-line-height'] as string, v['font-family'] as string, S(o))}">${i + 1}.</span>${i === 0 ? tx(v, o, 'items', x, v.text as string, 'text') : `<span style="color:${v.text};overflow-wrap:anywhere;${font('400', v['text-size'] as string, v['text-line-height'] as string, v['font-family'] as string, S(o))}">${esc(x)}</span>`}</li>`;
  const list = collapsed ? '' : `<ol style="margin:0;padding:0;list-style:none;display:grid;gap:${v.gap}">${[c('items'), '[Reference from the approved list]', '[Reference from the approved list]'].map(li).join('')}</ol>`;
  const toggleable = o.choice?.display === 'collapsed';
  return onPage(v, `<div style="display:grid;gap:8px;padding-top:${v['padding-block']};border-top:${v['divider-width']} solid ${v.divider}"><div ${toggleable ? `role="button" aria-expanded="${!collapsed}"` : ''} style="display:flex;align-items:center;gap:8px;${ring(v, st === 'focus' && toggleable)}">${head}${toggleable ? svg('chevron', sz(v, o, 'text-line-height'), v.heading) : ''}</div>${list}</div>`);
};

const footnote: Draw = (v, o, c) => {
  const st = o.state ?? 'default';
  const f = font('400', v['text-size'] as string, v['text-line-height'] as string, v['font-family'] as string, S(o));
  return onPage(v, `<p style="margin:0;overflow-wrap:anywhere;color:${v.marker};${f}">[The claim it qualifies]<sup data-anatomy="marker" style="${ring(v, st === 'focus')}">${esc(c('marker'))}</sup></p><p style="margin:0;display:flex;gap:4px;color:${v.text};${f}"><span style="flex:none">${esc(c('marker'))}</span>${tx(v, o, 'text', c('text'), v.text as string, 'text')}</p>`);
};

const dataCallout: Draw = (v, o, c) => {
  const tint = o.choice?.surface === 'tint';
  return onPage(v, `<div data-anatomy="surface" style="display:grid;gap:${v.gap};padding:${v.padding};background:${tint ? v['surface.tint'] : v['surface.plain']};border-radius:${tint ? v.radius : '0'}">${tx(v, o, 'value', c('value'), v.value as string, 'value', { weight: v['value-weight'] as string, family: v['value-family'] as string })}${tx(v, o, 'label', c('label'), v.label as string, 'label')}${tx(v, o, 'source', c('source'), v.source as string, 'source')}</div>`);
};

const hcpGate: Draw = (v, o, c) => overlay(v, o, v.width as string, `${titleOf(v, o, c)}${tx(v, o, 'text', c('text'), v.text as string, 'text', { tag: 'p' })}${actionRow(o, [['primary', c('yes')], ['secondary', c('no')]], true)}`);

const exitNotice: Draw = (v, o, c) =>
  overlay(v, o, v.width as string, `${titleOf(v, o, c)}${tx(v, o, 'text', c('text'), v.text as string, 'text', { tag: 'p' })}<span data-anatomy="destination" style="color:${v.destination};overflow-wrap:anywhere;${font('400', v['text-size'] as string, v['text-line-height'] as string, v['font-family'] as string, S(o))}">[https://another-site.example]</span>${actionRow(o, [['secondary', c('cancel')], ['primary', c('continue')]], o.width === 'mobile')}`);

const DRAWS: Record<string, Draw> = {
  'icon-button': iconButton,
  link,
  'text-field': (v, o, c) => field(v, o, c, 'text'),
  select: (v, o, c) => field(v, o, c, 'select'),
  checkbox: (v, o, c) => toggle(v, o, c, false),
  radio: (v, o, c) => toggle(v, o, c, true),
  search,
  card,
  accordion,
  tabs,
  table,
  alert,
  dialog,
  header,
  footer,
  'boxed-warning': boxedWarning,
  'safety-callout': safetyCallout,
  references,
  footnote,
  'data-callout': dataCallout,
  'hcp-gate': hcpGate,
  'exit-notice': exitNotice,
};
/** Sample text where a plain “[Field name]” wouldn't do. Safety wording is always an obvious placeholder. */
const SAMPLE: Record<string, Record<string, string>> = {
  'icon-button': { label: 'Open the menu' },
  link: { text: '[Link text that says where it goes]' },
  'text-field': { label: '[Email address]', hint: '[What to enter, or the format]', error: '[Error: what went wrong and how to fix it]', placeholder: '[name@example.com]' },
  select: { label: '[Specialty]', hint: '[Hint]', error: '[Error: choose an option]' },
  checkbox: { label: '[Option label]', hint: '[Hint]', error: '[Error: choose at least one]' },
  radio: { label: '[Option label]', hint: '[Hint]', error: '[Error: choose one]' },
  search: { label: 'Search the site', placeholder: '[Dosing guide]' },
  card: { label: '[Category]', title: '[Card title]', text: '[One or two sentences of approved copy]', link: '[Read the guide]' },
  accordion: { heading: '[A question people ask]', panel: '[The approved answer]' },
  tabs: { label: '[Tab one]' },
  table: { caption: '[What the table shows]', cells: '[Row label]' },
  alert: { title: '[Alert title]', message: '[What happened and what to do]', link: '[Next step]' },
  dialog: { title: '[Dialog title]', message: '[What happens next]' },
  header: { logo: '[Brand name]', items: '[Section]' },
  footer: { links: '[Link]', ae: '[Placeholder: the approved adverse event reporting line]', legal: '[Placeholder: the client’s approved legal text, word for word]' },
  'boxed-warning': { heading: 'WARNING: [APPROVED HEADING FROM THE LABEL]', body: '[Placeholder: the boxed warning from the approved label, word for word. DS Studio never writes or shortens it.]' },
  'safety-callout': { heading: '[Approved heading]', body: '[Placeholder: the approved safety statement, word for word.]' },
  references: { heading: 'References', items: '[Reference from the approved list]' },
  footnote: { marker: '*', text: '[Placeholder: the approved footnote, word for word.]' },
  'data-callout': { value: '[XX%]', label: '[What it measures, from the approved claim]', source: '[Study name and reference marker]' },
  'hcp-gate': { title: '[This site is for healthcare professionals]', text: '[Approved audience question]', yes: 'I am a healthcare professional', no: 'Take me to the patient site' },
  'exit-notice': { title: 'You are leaving this site', text: '[Placeholder: the approved exit notice]', continue: 'Continue', cancel: 'Stay on this site' },
};

/** Draws a system component in one choice and state. */
export function drawSpec(s: Pick<Spec, 'id'>, v: Vals, o: DrawOpts = {}): string {
  if (s.id === 'button') return `<div style="padding:12px;background:${v.page}">${drawButton(v, o)}</div>`;
  if (s.id === 'hero') return drawHero(v, o);
  if (s.id === 'isi') return drawIsi(v, o);
  const draw = DRAWS[s.id];
  const spec = specById(s.id);
  if (!draw || !spec) return '';
  const c: C = (k) => o.content?.[k] ?? SAMPLE[s.id]?.[k] ?? `[${spec.fields.find((f) => f.id === k)?.label ?? k}]`;
  return draw(v, o, c);
}
/** The looks a spec is drawn in: its own list, or each option of its first choice. */
export function looksOf(s: Spec): NonNullable<Spec['looks']> {
  if (s.looks?.length) return s.looks;
  const first = s.choices[0];
  return first ? first.options.map((x) => ({ label: x.label.toLowerCase(), choice: { [first.id]: x.id } })) : [{ label: 'default' }];
}
// ---------------------------------------------------------------- long content, missing content, enlarged text
export interface StressCase {
  id: string;
  label: string;
  opts: DrawOpts;
}
/** Placeholder text that runs to `max` characters, with one long word, as real copy sometimes has. */
export const longText = (max: number) => {
  const words = ['[Placeholder', 'pharmacokinetically', 'long', 'wording', 'that', 'fills', 'the', 'field]'];
  let out = '';
  for (let i = 0; out.length < max; i++) out += `${out ? ' ' : ''}${words[i % words.length]}`;
  return out.slice(0, max);
};
/** Content at every field's maximum. Safety text has no maximum, so it is drawn long. */
function longContent(s: Spec): Record<string, string> {
  return Object.fromEntries(s.fields.filter((f) => f.type !== 'icon' && f.type !== 'link').map((f) => [f.id, longText(f.max ?? 900)]));
}
/** Only the required fields; optional fields and slots left empty. */
function missingContent(s: Spec): Record<string, string> {
  return Object.fromEntries(s.fields.filter((f) => f.required !== true).map((f) => [f.id, '']));
}
/** The cases the browser check draws at 320px for each spec, in its most demanding choices. */
export function stressCases(id: string): StressCase[] {
  const s = specById(id);
  if (!s) return [];
  const looks: { label: string; opts: DrawOpts }[] = looksOf(s).map((l) => ({ label: l.label, opts: { ...(l.choice ? { choice: l.choice } : {}), ...(l.state ? { state: l.state } : {}) } }));
  const out: StressCase[] = [];
  for (const l of looks) {
    out.push({ id: `long|${l.label}`, label: `Longest content · ${l.label}`, opts: { ...l.opts, width: 'mobile', content: longContent(s) } });
    out.push({ id: `missing|${l.label}`, label: `Optional content left out · ${l.label}`, opts: { ...l.opts, width: 'mobile', content: missingContent(s), slots: { actions: [], media: false } } });
    out.push({ id: `zoom|${l.label}`, label: `Text at 200% · ${l.label}`, opts: { ...l.opts, width: 'mobile', content: longContent(s), scale: 2 } });
  }
  return out;
}
