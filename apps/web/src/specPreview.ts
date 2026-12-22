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
};
const svg = (which: string, size: string) => `<svg aria-hidden="true" viewBox="0 0 24 24" style="width:${size};height:${size};flex:none" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[which] ?? ''}</svg>`;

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
  const ic = icon !== 'none' ? svg(icon, scale === 1 ? iconSize : `calc(${iconSize} * ${scale})`) : '';
  // Vertical padding centres one line in the height; a second line grows the button instead of clipping the label.
  return `<span data-part="button" style="display:inline-flex;align-items:center;justify-content:center;gap:${v.gap};box-sizing:border-box;max-width:100%;min-height:${h};padding:calc((${h} - ${lh} * ${scale}) / 2) ${v[`padding.${size}`]};border-radius:${v.radius};background:${bg};color:${fg};border:${border};text-decoration:${deco};text-align:center;overflow-wrap:anywhere;${font(v['font-weight'] as string, v[`font-size.${size}`] as string, lh, v['font-family'] as string, scale)}${focus}">${icon === 'leading' ? ic : ''}<span>${esc(label)}</span>${icon === 'trailing' ? ic : ''}</span>`;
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
  return `<section style="display:grid;${cols};gap:${v['column-gap']};padding:${v['padding-block']} ${v['padding-inline']};background:${v[`surface.${surface}`]}">${order}</section>`;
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
  return `<section style="display:grid;gap:${v.gap};padding:${v['padding-block']} ${v['padding-inline']};background:${v.background};color:${v.text};border-top:${v['rule-width']} solid ${v.rule};border-radius:${v.radius};${pinned ? `box-shadow:${v.shadow}` : ''}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:${v.gap};flex-wrap:wrap"><span data-part="heading" role="heading" aria-level="2" style="overflow-wrap:anywhere;${font(v['heading-weight'] as string, v['heading-size'] as string, v['heading-line-height'] as string, v['font-family'] as string, scale)}">${esc(c('heading'))}</span>${toggle}</div>${body}</section>`;
}

/** Draws a proof component in one choice and state. */
export function drawSpec(s: Pick<Spec, 'id'>, v: Vals, o: DrawOpts = {}): string {
  if (s.id === 'button') return `<div style="padding:12px;background:${v.page}">${drawButton(v, o)}</div>`;
  if (s.id === 'hero') return drawHero(v, o);
  return drawIsi(v, o);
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
  const looks: { label: string; opts: DrawOpts }[] =
    s.id === 'button'
      ? ['primary', 'secondary', 'tertiary', 'danger'].map((em) => ({ label: em, opts: { choice: { emphasis: em, size: 'lg', icon: 'trailing' } } }))
      : s.id === 'hero'
        ? [{ label: 'split, dark', opts: { choice: { layout: 'split', surface: 'dark' } } }, { label: 'stacked, light', opts: { choice: { layout: 'stacked', surface: 'light' } } }]
        : [{ label: 'in the page', opts: { choice: { placement: 'inline' } } }, { label: 'pinned, open', opts: { choice: { placement: 'pinned' }, state: 'open' } }];
  const out: StressCase[] = [];
  for (const l of looks) {
    out.push({ id: `long|${l.label}`, label: `Longest content · ${l.label}`, opts: { ...l.opts, width: 'mobile', content: longContent(s) } });
    out.push({ id: `missing|${l.label}`, label: `Optional content left out · ${l.label}`, opts: { ...l.opts, width: 'mobile', content: missingContent(s), slots: { actions: [], media: false } } });
    out.push({ id: `zoom|${l.label}`, label: `Text at 200% · ${l.label}`, opts: { ...l.opts, width: 'mobile', content: longContent(s), scale: 2 } });
  }
  return out;
}
