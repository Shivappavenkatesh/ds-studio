/**
 * The eight documentation pages of a system component: Overview, Anatomy, Style, Tokens, Usage, Accessibility, Handoff,
 * Evidence. Four are partly written by people (Usage, Accessibility, Handoff, Evidence); the rest are drawn whole. Every fact on
 * them is read from the spec and the tokens file, so a changed value changes every page. People write the judgment
 * (when to use it, notes for developers, screen reader notes, why this design) and sign the checks only a person can do.
 */
import type { Discovery } from './discovery.ts';
import { hostOf } from './discovery.ts';
import {
  DOC_PAGES,
  WRITTEN_PAGES,
  WIDTHS,
  brandCtxs,
  builders,
  chainOf,
  checklist,
  coveredBy,
  handoffRecord,
  pagesStatus,
  backlog,
  phase3Gate,
  phase4Gate,
  platformMap,
  specEvidence,
  specLifecycle,
  specProof,
  specValues,
  type ChecklistRow,
  type DocPage,
  type StressRun,
} from './componentDocs.ts';
import { NOT_RUN } from './evidence.ts';
import { ORIGIN_LABEL, statusOf, systemSpecs, type Origin } from './mvp.ts';
import { BUTTON_LABEL, drawSpec, looksOf, stressCases, type DrawOpts, type Vals, type Width } from './specPreview.ts';
import { FLEX_HELP, FLEX_LABEL, PROOF_IDS, SAFETY_IDS, SPECS, STATE_LABEL, inPart, optionFor, specById, specFor, tokenPath, type Part, type Spec, type SpecLook, type SpecToken } from './specs.ts';
import { EXT, cssNameOf, tokens } from './tokensExport.ts';
import { badge, btn, esc, icon } from './ui.ts';
import { evidenceCard, fItem, lifeBadge, n, statusBadge, tick, title, type View } from './mvpScreens.ts';
import type { MP } from './state.ts';

const area = 'width:100%;min-height:72px;border:1px solid var(--line2);border-radius:6px;padding:8px;background:var(--surface);font:14px/20px Inter;color:var(--ink);box-sizing:border-box';
const input = 'height:32px;border:1px solid var(--line2);border-radius:6px;padding:0 8px;background:var(--surface);min-width:0';
const card = (head: string, body: string, note = '') => `<div class="card" style="display:grid;gap:12px">${head}${note ? `<p class="faint" style="margin:0">${note}</p>` : ''}${body}</div>`;
const tableCard = (head: string, cols: string[], rows: string[][], note = '') =>
  `<div class="card pad0"><div style="padding:16px 18px 0;display:grid;gap:4px">${head}${note ? `<p class="faint" style="margin:0">${note}</p>` : ''}</div><div class="scroll"><table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
const code = (x: string) => `<code style="font-size:12px">${esc(x)}</code>`;
/** Three states: done, failing, or waiting (on a person, or a check that hasn't run). */
export const mark = (ok: boolean | null) => (ok === true ? `<span class="ok">${icon('check', 16)}</span>` : ok === false ? `<span class="bad">${icon('x', 16)}</span>` : `<span class="faint">${icon('alert', 16)}</span>`);
/** A drawing at a layout's real width, scaled to fit. */
const frame = (html: string, width: number, zoom: number, label = '') =>
  `<figure style="margin:0;display:grid;gap:4px"><div style="width:${Math.round(width * zoom)}px;max-width:100%;overflow:hidden;border:1px solid var(--line);border-radius:6px"><div style="width:${width}px;zoom:${zoom}">${html}</div></div>${label ? `<figcaption class="faint">${esc(label)}</figcaption>` : ''}</figure>`;
const lines = (x?: string) => (x ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
const docText = (s: Spec, key: string, label: string, value: string | undefined, placeholder: string) =>
  `<label style="display:grid;gap:4px"><span style="font-weight:500;font-size:13px">${esc(label)}</span><textarea id="doc-${key}-${s.id}" placeholder="${esc(placeholder)}" style="${area}">${esc(value ?? '')}</textarea></label>`;
const written = (who: string) => `<span class="faint">${esc(who)}</span>`;

interface Ctx {
  p: MP;
  d: Discovery;
  s: Spec;
  t: Record<string, unknown>;
  brands: { id: string; name: string }[];
  vals: (brand: string, width?: Width) => Vals;
  button: (brand: string, width?: Width) => Vals | undefined;
}
function ctxOf(p: MP, s: Spec): Ctx {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const t = tokens(m, d);
  const btnSpec = specById('button') as Spec;
  const inSystem = systemSpecs(m, d).includes(btnSpec);
  return {
    p, d, s, t,
    brands: brandCtxs(m, d),
    vals: (brand, width = 'desktop') => specValues(t, s, { brand, layout: width, audience: 'hcp' }),
    button: (brand, width = 'desktop') => (inSystem ? specValues(t, btnSpec, { brand, layout: width, audience: 'hcp' }) : undefined),
  };
}
const draw = (c: Ctx, brand: string, o: DrawOpts = {}) => drawSpec(c.s, c.vals(brand, o.width), { ...o, button: c.button(brand, o.width) });

// ---------------------------------------------------------------- the page
export function specPage(p: MP, s: Spec, tab: DocPage): View {
  const m = p.mvp;
  const c = ctxOf(p, s);
  const item = `c-${s.id}`;
  const life = specLifecycle(m, c.d, s, c.t);
  const found = coveredBy(m, c.d, s);
  const pages = pagesStatus(m, s);
  const tabs = `<div class="seg" role="tablist" aria-label="Documentation pages">${DOC_PAGES.map((x) => {
    const w = pages.find((y) => y.id === x.id)?.written;
    return `<button type="button" role="tab" data-action="doc-tab" data-arg="${x.id}" aria-selected="${x.id === tab}" aria-pressed="${x.id === tab}">${esc(x.label)}${w ? ` <span class="ok">${icon('check', 12)}</span>` : ''}</button>`;
  }).join('')}</div>`;
  const PAGES: Record<DocPage, (c: Ctx) => string> = { overview, anatomy, style, tokens: tokensPage, usage, accessibility, handoff, evidence };
  const body = (PAGES[tab] ?? overview)(c);
  const reader = DOC_PAGES.find((x) => x.id === tab)?.reader ?? '';
  return {
    main: `<div>${btn('ghost', '← All components', { 'data-route': 'components', style: 'padding:0' })}</div>
    ${fItem(p, item)}
    <div class="hrow" style="align-items:flex-start"><div style="display:grid;gap:4px"><h2 class="t">${esc(s.name)}</h2><p class="lead" style="margin:0">${esc(s.purpose)}</p><span class="faint">${esc(s.group)} · permanent ID ${code(s.uid)}${found.length ? ` · replaces ${esc(found.map((x) => x.name).join(', '))}` : ''}</span></div><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${s.layer === 'pharma' ? badge('info', 'Pharma layer') : badge('neutral', 'Core')}${lifeBadge(life)}</span></div>
    <div class="hrow" style="flex-wrap:wrap;gap:8px">${tabs}<span class="faint">For ${esc(reader)}</span></div>
    ${body}`,
    panel: panel(c, life),
  };
}

// ---------------------------------------------------------------- Overview
const lookOpts = (l?: SpecLook): DrawOpts => ({ ...(l?.choice ? { choice: l.choice } : {}), ...(l?.state ? { state: l.state } : {}), ...(l?.content ? { content: l.content } : {}) });
const cap = (x: string) => (x[0]?.toUpperCase() ?? '') + x.slice(1);
function overview(c: Ctx): string {
  const { s, p, d } = c;
  const m = p.mvp;
  const b0 = c.brands[0]?.id ?? '';
  const looks: SpecLook[] = s.id === 'hero' ? ['light', 'dark'].flatMap((surface) => ['split', 'stacked'].map((layout) => ({ label: `${layout}, ${surface}`, choice: { layout, surface } }))) : looksOf(s);
  // Variants down, states across. Page-wide components show their default (and open) look only, scaled down.
  const states = s.states.filter((x) => x.applies && (s.canvas === 'inline' || x.id === 'default' || x.id === 'open')).map((x) => x.id);
  const cell = (l: SpecLook, st: string) => {
    const o: DrawOpts = { ...lookOpts(l), state: (l.state && st === 'default' ? l.state : st) as DrawOpts['state'] };
    return s.canvas === 'page' ? frame(draw(c, b0, o), 1440, 0.25) : `<div style="width:300px">${draw(c, b0, o)}</div>`;
  };
  const grid = `<div class="scroll"><table><thead><tr><th>Variant</th>${states.map((x) => `<th>${esc(STATE_LABEL[x])}</th>`).join('')}</tr></thead><tbody>${looks.map((l) => `<tr><td style="vertical-align:top"><b style="font-weight:500">${esc(cap(l.label))}</b></td>${states.map((st) => `<td style="vertical-align:top">${cell(l, st)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const found = coveredBy(m, d, s);
  const facts: [string, string][] = [
    ['Group', `${s.group} · ${s.layer === 'pharma' ? 'pharma layer' : 'core'}`],
    ['Permanent ID', code(s.uid)],
    ['Freedom', esc(s.freedom)],
    ['Reviewed by', s.mlr ? 'A named reviewer who didn’t build it, and the client’s MLR reviewer' : 'A named reviewer who didn’t build it'],
  ];
  return `${card(title('At a glance'), `<div style="display:grid;grid-template-columns:140px 1fr;gap:6px 12px;font-size:13px">${facts.map(([k, v]) => `<span class="faint">${k}</span><span>${v}</span>`).join('')}</div>`)}
    <div class="card pad0"><div style="padding:16px 18px 0;display:grid;gap:4px">${title('Variants and states')}<p class="faint" style="margin:0">Each variant in every state that applies, drawn from its tokens in the ${esc(c.brands[0]?.name ?? '')} theme. Content is placeholder.${s.canvas === 'page' ? ' Page-wide: hover, focus and the rest are on the Style page.' : ''}</p></div>${grid}</div>
    ${s.choices.length ? tableCard(title('Choices'), ['Choice', 'Options', 'Default'], s.choices.map((ch) => [`<b style="font-weight:500">${esc(ch.label)}</b>`, ch.options.map((o) => `<b style="font-weight:500">${esc(o.label)}</b> <span class="faint">${esc(o.use)}</span>`).join('<br>'), esc(ch.options.find((o) => o.id === ch.default)?.label ?? ch.default)]), 'Brand, light or dark, and screen size are token modes, not variants. A new variant only for a different structure or purpose.') : card(title('Choices'), '<span class="faint">None: one fixed form.</span>')}
    ${found.length ? tableCard(title('What it replaces'), ['Found on the sites', 'Becomes', 'Variants', 'Pages'], found.map((f) => {
      const o = optionFor(s, f.role);
      return [`<b style="font-weight:500">${esc(f.name)}</b>`, o ? `${esc(o.choice.label)}: ${esc(o.option.label)}` : esc(s.name), String(f.variants.length), String(f.pages)];
    })) : ''}`;
}

// ---------------------------------------------------------------- Anatomy
function anatomy(c: Ctx): string {
  const { s } = c;
  const b0 = c.brands[0]?.id ?? '';
  const parts = s.parts ?? [];
  const drawn = parts.filter((x) => x.drawn !== false);
  const o = lookOpts(s.anatomyLook ?? looksOf(s)[0]);
  const pic = s.canvas === 'page' ? frame(draw(c, b0, o), 1440, 0.5) : `<div style="width:420px;max-width:100%">${draw(c, b0, o)}</div>`;
  // main.ts numbers each drawn part on the picture, in this order.
  const figure = `<div data-anatomy-figure="${esc(JSON.stringify(drawn.map((x) => x.id)))}" style="position:relative;display:inline-block;padding:44px 14px 14px 44px">${pic}</div>`;
  const num = (x: Part) => (x.drawn === false ? '<span class="faint">—</span>' : `<span style="display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#E5007E;color:#fff;font-size:11px;font-weight:600">${drawn.indexOf(x) + 1}</span>`);
  const req = (x: Part) => (x.required === true ? 'Always' : x.required === false ? 'Optional' : esc(x.required));
  const toks = (x: Part) => s.tokens.filter((y) => inPart(x, y.name)).map((y) => code(y.name));
  const rows = parts.map((x) => [num(x), `<b style="font-weight:500">${esc(x.label)}</b>${x.drawn === false ? '<br><span class="faint">Not in the drawing</span>' : ''}`, req(x), `${x.note ? `${esc(x.note)}<br>` : ''}${toks(x).length ? `<span style="font-size:12px">${toks(x).join(' ')}</span>` : ''}`]);
  const v0 = c.vals(b0, 'desktop');
  const vm = c.vals(b0, 'mobile');
  const dims = s.tokens.filter((x) => x.type === 'dimension' && !/size|line-height/.test(x.name));
  return `${card(title('Parts'), `<div style="overflow-x:auto">${figure}</div>`, `${esc(c.brands[0]?.name ?? '')} theme, desktop.${parts.some((x) => x.drawn === false) ? ' Parts shown only in a state or another choice are listed below without a number.' : ''}`)}
    ${tableCard(title('Each part'), ['', 'Part', 'When', 'What sets it'], rows, 'Every token belongs to the part it styles; the Tokens page lists them all with their values.')}
    ${dims.length ? tableCard(title('Spacing and size'), ['Token', 'Desktop', 'Mobile', 'What it is'], dims.map((x) => [code(x.name), esc(v0[x.name] ?? ''), esc(vm[x.name] ?? '') + (vm[x.name] !== v0[x.name] ? ' <span class="faint">changes</span>' : ''), `<span class="faint">${esc(x.purpose)}</span>`])) : ''}`;
}

// ---------------------------------------------------------------- Tokens
function originOf(t: Record<string, unknown>, role: string): Origin | undefined {
  let g: unknown = t;
  for (const k of role.split('.')) g = g && typeof g === 'object' ? (g as Record<string, unknown>)[k] : undefined;
  return (g as { $extensions?: Record<string, { origin?: Origin }> } | undefined)?.$extensions?.[EXT]?.origin;
}
function tokensPage(c: Ctx): string {
  const { s, t, brands } = c;
  const b0 = brands[0]?.id ?? '';
  const desk = brands.map((b) => c.vals(b.id, 'desktop'));
  const mob = c.vals(b0, 'mobile');
  const pat = specValues(t, s, { brand: b0, layout: 'desktop', audience: 'patient' });
  const swatch = (x: SpecToken, v: string) => (x.type === 'color' ? `<span style="display:inline-flex;gap:6px;align-items:center;white-space:nowrap"><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${esc(v)};border:1px solid var(--line)"></span>${esc(v)}</span>` : esc(v.length > 36 ? `${v.slice(0, 36)}…` : v));
  const row = (x: SpecToken) => {
    const path = tokenPath(s, x.name);
    const o = originOf(t, x.role);
    const modes = [mob[x.name] !== desk[0]?.[x.name] ? `Mobile ${esc(mob[x.name] ?? '')}` : '', pat[x.name] !== desk[0]?.[x.name] ? `Patients ${esc(pat[x.name] ?? '')}` : ''].filter(Boolean).join('<br>');
    return [`${code(path)}<br><span class="faint">${esc(x.purpose)}</span>`, code(chainOf(t, path, { brand: b0 }).slice(1).join(' → ')), ...desk.map((v) => swatch(x, v[x.name] ?? '')), modes || '<span class="faint">—</span>', code(cssNameOf(path.split('.'))), '<span class="faint">Phase 5</span>', o ? badge(o === 'found' ? 'ok' : o === 'inferred' ? 'info' : 'neutral', ORIGIN_LABEL[o]) : ''];
  };
  const cols = ['Component token', 'Points at', ...brands.map((b) => b.name), 'Other modes', 'CSS name', 'Figma variable', 'Value from'];
  const groups = [...(s.parts ?? []).map((x) => ({ label: x.label, list: s.tokens.filter((y) => inPart(x, y.name) && !(s.parts ?? []).slice(0, (s.parts ?? []).indexOf(x)).some((z) => inPart(z, y.name))) })), { label: 'The whole component', list: s.tokens.filter((y) => !(s.parts ?? []).some((z) => inPart(z, y.name))) }].filter((g) => g.list.length);
  const counts = (['found', 'inferred', 'default'] as Origin[]).map((o) => [o, new Set(s.tokens.filter((x) => originOf(t, x.role) === o).map((x) => x.role)).size] as const).filter(([, n]) => n);
  return `${card(title('Where the values come from'), `<span style="display:flex;gap:10px;flex-wrap:wrap">${counts.map(([o, n]) => `${badge(o === 'found' ? 'ok' : o === 'inferred' ? 'info' : 'neutral', ORIGIN_LABEL[o])} <span class="faint">${n} role tokens</span>`).join('')}</span>`, `${s.tokens.length} component tokens, each pointing at a role token. Change a role value and every component using it changes. Brand, screen size and audience are modes of the same token, never separate tokens.`)}
    ${groups.map((g) => tableCard(title(g.label), cols, g.list.map(row))).join('')}`;
}

// ---------------------------------------------------------------- Usage
function usage(c: Ctx): string {
  const { s, p } = c;
  const dd = p.mvp.docs?.[s.id] ?? {};
  const b0 = c.brands[0]?.id ?? '';
  const pics = (looks: SpecLook[]) => (s.canvas === 'page' ? looks.map((l) => frame(draw(c, b0, lookOpts(l)), 1440, 0.3)).join('') : `<div style="display:flex;flex-wrap:wrap;align-items:flex-start;border-radius:6px;overflow:hidden;background:${esc(c.vals(b0)['page'] ?? 'transparent')}">${looks.map((l) => `<div style="max-width:340px">${draw(c, b0, lookOpts(l))}</div>`).join('')}</div>`);
  const side = (ok: boolean, x: { looks: SpecLook[]; why: string }) => `<div style="display:grid;gap:8px;align-content:start;padding:12px;border-radius:8px;border:1px solid var(--line);border-top:3px solid ${ok ? 'var(--ok, #1F9D55)' : 'var(--bad, #D14343)'}"><span>${ok ? badge('ok', 'Do') : badge('bad', 'Don’t')}</span>${pics(x.looks)}<span style="font-size:13px">${esc(x.why)}</span></div>`;
  const guidance = (s.guidance ?? []).map((g) => `<div style="display:grid;gap:8px"><b style="font-weight:500">${esc(g.title)}</b><div class="g2">${side(true, g.do)}${side(false, g.dont)}</div></div>`).join('');
  return `${guidance ? card(title('Do and don’t'), `<div style="display:grid;gap:18px">${guidance}</div>`, 'Drawn from the tokens, so they stay right when a value changes.') : ''}
    ${tableCard(title('Flexibility'), ['Level', 'What people can do', 'Here'], s.flex.map((f) => [badge(f.level === 'locked' ? 'neutral' : f.level === 'extend' ? 'warn' : 'info', FLEX_LABEL[f.level]), `<span class="faint">${esc(FLEX_HELP[f.level])}</span>`, esc(f.what)]), esc(s.freedom))}
    ${s.slots.length ? tableCard(title('Slots'), ['Slot', 'Approved content', 'At most'], s.slots.map((x) => [`<b style="font-weight:500">${esc(x.label)}</b><br><span class="faint">${esc(x.note)}</span>`, x.approved.map(esc).join('<br>'), String(x.max)])) : ''}
    ${card(title('Limits'), `<ul style="margin:0;padding-left:18px;display:grid;gap:4px">${s.limits.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`)}
    ${card(`<div class="hrow">${title('Written by the design team')}${written('The app never writes this part')}</div>`,
      `<div class="g2">${docText(s, 'when', 'When to use it', dd.when, 'One reason per line')}${docText(s, 'whenNot', 'When not to use it', dd.whenNot, 'One reason per line, with what to use instead')}${docText(s, 'dos', 'Do', dd.dos, 'One per line')}${docText(s, 'donts', 'Don’t', dd.donts, 'One per line')}</div>
      <div class="btns">${btn('sec', 'Save usage', { 'data-action': 'doc-save', 'data-arg': `${s.id}|usage` }, 'check')}</div>`)}`;
}

// ---------------------------------------------------------------- Style
function style(c: Ctx): string {
  const { s, t, brands } = c;
  const b0 = brands[0]?.id ?? '';
  const isBtn = s.id === 'button';
  const look0 = s.id === 'isi' ? { placement: 'inline' } : (looksOf(s)[0]?.choice ?? {});
  const perBrand = brands
    .map((b) => {
      const widths = isBtn
        ? WIDTHS.map((w) => {
            const v = c.vals(b.id, w.id);
            return `<figure style="margin:0;display:grid;gap:6px"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${['primary', 'secondary', 'tertiary', 'danger'].map((em) => drawSpec(s, v, { choice: { emphasis: em }, width: w.id })).join('')}</div><figcaption class="faint">${esc(w.label)} · ${esc(v['height.md'] ?? '')} tall</figcaption></figure>`;
          }).join('')
        : s.canvas === 'inline'
          ? WIDTHS.map((w) => `<figure style="margin:0;display:grid;gap:4px;width:${w.id === 'mobile' ? 320 : 360}px;max-width:100%">${draw(c, b.id, { width: w.id, choice: look0 })}<figcaption class="faint">${esc(w.label)} values</figcaption></figure>`).join('')
          : WIDTHS.map((w) => frame(draw(c, b.id, { width: w.id, choice: look0 }), w.frame, w.id === 'desktop' ? 0.5 : w.id === 'tablet' ? 0.5 : 0.75, `${w.label} · ${w.frame} wide`)).join('');
      return `<div style="display:grid;gap:8px"><b style="font-weight:500">${esc(b.name)}</b><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start">${widths}</div></div>`;
    })
    .join('<hr style="border:0;border-top:1px solid var(--line);margin:4px 0">');
  const stateRows = s.states.map((st) => {
    const pic = !st.applies
      ? `<span class="faint">Doesn’t apply</span>`
      : isBtn
        ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${['primary', 'secondary', 'tertiary', 'danger'].map((em) => draw(c, b0, { choice: { emphasis: em }, state: st.id, content: { label: BUTTON_LABEL[em] ?? '' } })).join('')}</div>`
        : s.id === 'isi'
          ? frame(draw(c, b0, { choice: { placement: st.id === 'default' ? 'inline' : 'pinned' }, state: st.id }), 1440, 0.4)
          : s.canvas === 'inline'
            ? `<div style="max-width:360px">${draw(c, b0, { choice: look0, state: st.id })}</div>`
            : frame(draw(c, b0, { choice: look0, state: st.id }), 1440, 0.3);
    return [`<b style="font-weight:500">${esc(STATE_LABEL[st.id])}</b>`, pic, `<span class="${st.applies ? '' : 'faint'}">${esc(st.change)}</span>${st.tokens.length ? `<br>${st.tokens.map(code).join(' ')}` : ''}`];
  });
  const v0 = c.vals(b0, 'desktop');
  const vm = c.vals(b0, 'mobile');
  const sizes = s.sizes.length
    ? tableCard(title('Sizes'), ['Size', 'Drawn', 'Desktop', 'Mobile', 'Use'], s.sizes.map((z) => [`<b style="font-weight:500">${esc(z.label)}</b>`, draw(c, b0, { choice: { size: z.id } }), z.tokens.map((k) => `${code(k)} ${esc(v0[k] ?? '')}`).join('<br>'), z.tokens.map((k) => esc(vm[k] ?? '')).join('<br>'), esc(z.use)]))
    : card(title('Sizes'), `<p class="muted" style="margin:0">One size: it adapts per screen width through its tokens (see above).</p>`);
  return `${card(title('In every brand and at three widths'), `<div style="display:grid;gap:14px">${perBrand}</div>`, `${brands.length} ${brands.length === 1 ? 'brand' : 'brands'}, each drawn from its own token values at desktop, tablet and mobile width.`)}
    ${tableCard(title('States'), ['State', `In ${brands[0]?.name ?? ''}`, 'What changes'], stateRows, 'Every state the Stable checklist asks for: designed, or a reason it doesn’t apply.')}
    ${sizes}
    ${card(title('Token values'), `<span class="muted" style="font-size:13px">Every value above comes from its ${s.tokens.length} component tokens. ${btn('ghost', 'Open the Tokens page', { 'data-action': 'doc-tab', 'data-arg': 'tokens', style: 'padding:0' })}</span>`)}`;
}

// ---------------------------------------------------------------- Handoff
function handoff(c: Ctx): string {
  const { s, p, t } = c;
  const m = p.mvp;
  const dd = m.docs?.[s.id] ?? {};
  const approval = m.approvals?.[`c-${s.id}`];
  const log = [...(dd.changelog ?? []), ...(approval ? [{ at: approval.at, what: `Approved by ${approval.by}` }] : [])].sort((a, b) => b.at.localeCompare(a.at));
  const rec = JSON.stringify(handoffRecord(s, t), null, 2);
  return `${tableCard(title('Properties'), ['Property', 'Values', 'Default'], s.choices.map((ch) => [code(ch.id), ch.options.map((o) => code(o.id)).join(' '), code(ch.default)]), 'Choices become props. Brand, audience and screen size are token modes, never props.')}
    ${tableCard(title('Content fields'), ['Field', 'Type', 'Required', 'Max length', 'Note'], s.fields.map((f) => [code(f.id), esc(f.type), f.required === true ? 'Yes' : f.required ? esc(f.required) : 'No', f.max ? String(f.max) : s.mlr && f.type === 'rich text' ? 'None: never shortened' : '—', `<span class="faint">${esc(f.note)}</span>`]))}
    ${s.slots.length ? tableCard(title('Slots'), ['Slot', 'Allowed', 'At most'], s.slots.map((x) => [code(x.id), x.approved.map(esc).join('<br>'), String(x.max)])) : ''}
    ${card(title('Behavior'), `<ul style="margin:0;padding-left:18px;display:grid;gap:4px">${s.behavior.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="faint" style="margin:0">Keyboard: see the Accessibility page.</p>`)}
    ${tableCard(title('Ready for code'), ['Recorded', 'Here', 'Drupal', 'AEM'], platformMap(s).map((r) => [`<b style="font-weight:500">${esc(r.recorded)}</b>`, esc(r.value), esc(r.drupal), esc(r.aem)]), 'No production code in the MVP. A developer from each platform confirms this mapping before phase 7.')}
    ${card(title('Token names'), `<span class="muted" style="font-size:13px">${s.tokens.length} tokens, CSS names <code style="font-size:12px">--ds-${esc(s.id)}-*</code>. ${btn('ghost', 'Names, values and modes on the Tokens page', { 'data-action': 'doc-tab', 'data-arg': 'tokens', style: 'padding:0' })}</span>`)}
    <div class="card"><details><summary style="cursor:pointer"><b>The component record (JSON)</b> <span class="faint">what a Drupal or AEM component is built from</span></summary><pre style="margin:10px 0 0;max-height:360px;overflow:auto;font-size:12px;line-height:16px;background:var(--subtle);padding:10px;border-radius:6px">${esc(rec)}</pre></details></div>
    ${card(title('Changelog'), log.length ? `<div style="display:grid;gap:4px">${log.slice(0, 12).map((x) => `<span style="font-size:13px"><span class="faint">${esc(x.at.slice(0, 10))}</span> ${esc(x.what)}</span>`).join('')}</div>` : '<span class="faint">No changes recorded yet.</span>')}
    ${card(`<div class="hrow">${title('Notes for developers')}${written('Written by the design team')}</div>`, `${docText(s, 'devNotes', 'Notes', dd.devNotes, 'What a developer should know that the record above doesn’t say')}<div class="btns">${btn('sec', 'Save notes', { 'data-action': 'doc-save', 'data-arg': `${s.id}|handoff` }, 'check')}</div>`)}`;
}

// ---------------------------------------------------------------- Accessibility
function accessibility(c: Ctx): string {
  const { s, p, d, t } = c;
  const m = p.mvp;
  const dd = m.docs?.[s.id] ?? {};
  const e = specEvidence(m, d, s, t);
  const st = e.standard.std;
  const proof = specProof(m, d, s, t);
  const checkRow = (x: (typeof proof)[number]['checks'][number]) => `<tr><td>${x.pass ? `<span class="ok">${icon('check', 14)}</span>` : `<span class="bad">${icon('alert', 14)}</span>`} ${esc(x.label)}</td><td class="faint">${esc(x.sc)}</td><td style="white-space:nowrap">${x.unit === ':1' ? `${x.value.toFixed(2)}:1` : `${x.value}px`} <span class="faint">need ${x.unit === ':1' ? `${x.need}:1` : `${x.need}px`}</span></td></tr>`;
  const run = m.checks?.stress?.[s.id] as StressRun | undefined;
  const row = checklist(m, d, s, t).find((r) => r.id === 'content') as ChecklistRow;
  const cases = stressCases(s.id);
  const b0 = c.brands[0]?.id ?? '';
  const visible = cases.map((k) => `<figure style="margin:0;display:grid;gap:4px;align-content:start"><div style="width:322px;max-height:360px;overflow:auto;border:1px solid var(--line);border-radius:6px"><div style="width:320px">${draw(c, b0, k.opts)}</div></div><figcaption class="faint">${esc(k.label)}${run?.failures.some((f) => f.endsWith(k.label)) ? ` ${badge('bad', 'Breaks')}` : ''}</figcaption></figure>`).join('');
  // Measured in every brand: drawn off screen, 320px wide.
  const measured = c.brands.flatMap((b) => cases.map((k) => `<div data-stress="${esc(`${s.id}|${b.name} · ${k.label}`)}" style="width:320px">${draw(c, b.id, k.opts)}</div>`)).join('');
  return `${card(title('Standard'), `<span class="muted" style="font-size:13px">WCAG 2.2: ${st.wcag.map((x) => `${esc(x.sc)} ${esc(x.name)}`).join(' · ')}</span><span class="muted" style="font-size:13px">ARIA pattern: ${st.aria ? `<a href="${esc(st.aria.url)}" target="_blank" rel="noopener">${esc(st.aria.name)}</a>` : 'none applies: native HTML semantics'}</span>`)}
    ${card(title('Contrast and target size'), proof.map((x) => `<details ${x.checks.some((y) => !y.pass) ? 'open' : ''}><summary class="muted" style="cursor:pointer;font-size:13px">${esc(x.theme)} · ${x.checks.filter((y) => y.pass).length} of ${x.checks.length} passed</summary><table><tbody>${x.checks.map(checkRow).join('')}</tbody></table></details>`).join(''), 'Measured on the token values, in every brand. Disabled controls are exempt from contrast minimums (WCAG 1.4.3).')}
    ${tableCard(title('Keyboard'), ['Keys', 'What happens'], s.keyboard.map((k) => [`<kbd>${esc(k.keys)}</kbd>`, esc(k.does)]), st.aria ? `From the ${esc(st.aria.name)} pattern.` : 'No ARIA pattern applies.')}
    ${card(`<div class="hrow">${title('Long content, missing content and enlarged text')}${mark(row.ok)}</div>`, `<div style="display:flex;gap:12px;flex-wrap:wrap">${visible}</div><div aria-hidden="true" style="position:absolute;left:-99999px;top:0">${measured}</div>`, `${esc(row.detail)}. Drawn 320px wide in every brand, measured in this browser: content at every field’s maximum, optional content left out, and text at 200%.`)}
    ${card(title('Not run'), `<span class="faint">${esc(NOT_RUN.filter((x) => !/Long labels/.test(x)).join(' · '))}.</span>`)}
    ${card(`<div class="hrow">${title('Visual check')}${mark(dd.visual ? true : null)}</div>`, dd.visual ? `<span style="font-size:13px">Checked in every brand and width by <b>${esc(dd.visual.by)}</b>, ${esc(dd.visual.at.slice(0, 10))}.</span>` : `<div style="display:flex;gap:8px;flex-wrap:wrap"><input type="text" id="doc-visual-${s.id}" placeholder="Your name" aria-label="Who did the visual check" style="${input}">${btn('sec', 'I checked every brand and width', { 'data-action': 'doc-sign', 'data-arg': `${s.id}|visual` }, 'check')}</div>`, 'A person looks at the Style page drawings. The app never marks this as passed on its own.')}
    ${card(`<div class="hrow">${title('Screen reader notes')}${written('Written by the design team')}</div>`, `${docText(s, 'srNotes', 'Notes', dd.srNotes, 'What a screen reader should announce, and in what order')}<div class="btns">${btn('sec', 'Save notes', { 'data-action': 'doc-save', 'data-arg': `${s.id}|accessibility` }, 'check')}</div>`)}`;
}

// ---------------------------------------------------------------- Evidence
function evidence(c: Ctx): string {
  const { s, p, d, t } = c;
  const m = p.mvp;
  const dd = m.docs?.[s.id] ?? {};
  const e = specEvidence(m, d, s, t);
  const found = coveredBy(m, d, s);
  const needNote = !e.need.pages && !e.need.page && dd.request ? `Requested by ${dd.request.by}: ${dd.request.why}` : !e.need.pages && !e.need.page ? e.need.manual : undefined;
  const request = !found.length || dd.request
    ? card(title('Requested by a reviewer'), dd.request ? `<span style="font-size:13px">${esc(dd.request.by)}: ${esc(dd.request.why)}</span>` : `<div style="display:grid;gap:8px"><input type="text" id="doc-req-by-${s.id}" placeholder="Reviewer’s name" aria-label="Who requested it" style="${input}"><input type="text" id="doc-req-why-${s.id}" placeholder="What the client needs it for" aria-label="Why it is needed" style="${input}"><div>${btn('sec', 'Record the request', { 'data-action': 'doc-request', 'data-arg': s.id }, 'check')}</div></div>`, 'The capture didn’t find it on the client’s sites. A named reviewer’s request counts as Need; “most systems have one” doesn’t.')
    : '';
  const origins = new Map<string, Origin>();
  for (const x of s.tokens) {
    const role = (t as Record<string, unknown>) && x.role;
    let g: unknown = t;
    for (const k of role.split('.')) g = g && typeof g === 'object' ? (g as Record<string, unknown>)[k] : undefined;
    const o = (g as { $extensions?: Record<string, { origin?: Origin }> } | undefined)?.$extensions?.[EXT]?.origin;
    if (o) origins.set(role, o);
  }
  const by = (o: Origin) => [...origins.entries()].filter(([, x]) => x === o).map(([r]) => r);
  return `${request}${evidenceCard(p, { id: s.id, layer: s.layer }, e, specLifecycle(m, d, s, t), needNote)}
    ${found.length ? card(title('Found on the sites'), `<span style="font-size:13px">${n(e.need.pages, 'page')} on ${esc(e.need.sites.map(hostOf).join(', ') || 'no site')}. What each found version becomes is on the Overview page.</span>`) : ''}
    ${card(`<div class="hrow">${title('Why this design was chosen')}${written('Written by the design team')}</div>`, `${docText(s, 'why', 'Reasoning', dd.why, 'What the evidence showed, and the trade-offs you made')}<div class="btns">${btn('sec', 'Save', { 'data-action': 'doc-save', 'data-arg': `${s.id}|evidence` }, 'check')}</div>`)}`;
}

// ---------------------------------------------------------------- the panel: the Stable checklist and sign-offs
function panel(c: Ctx, life: ReturnType<typeof specLifecycle>): string {
  const { s, p, d, t } = c;
  const m = p.mvp;
  const dd = m.docs?.[s.id] ?? {};
  const item = `c-${s.id}`;
  const rows = checklist(m, d, s, t);
  const done = rows.filter((r) => r.ok === true).length;
  const approval = m.approvals?.[item];
  const mlrPeople = m.reviewers.filter((r) => /mlr|medical|legal|regulat/i.test(r.role)).map((r) => r.name);
  return `${title('Stable checklist')}<span class="faint">${done} of ${rows.length} done · ${life === 'stable' ? 'Stable' : 'not Stable yet'}</span>
    <div style="display:grid;gap:10px">${rows.map((r) => `<div style="display:grid;grid-template-columns:18px 1fr;gap:6px;align-items:start">${mark(r.ok)}<span style="display:grid;gap:2px"><span style="font-size:13px;font-weight:500">${esc(r.label)}</span><span class="faint">${esc(r.detail)}</span></span></div>`).join('')}</div>
    ${title('Built by')}${dd.builtBy ? `<span style="font-size:13px">${esc(dd.builtBy)}</span>` : `<span class="faint">Recorded so that someone else approves it.</span><div style="display:flex;gap:6px"><input type="text" id="doc-builtBy-${s.id}" placeholder="Designer’s name" aria-label="Who built it" style="${input};flex:1">${btn('sec', 'Save', { 'data-action': 'doc-built', 'data-arg': s.id })}</div>`}
    ${s.mlr ? `${title('MLR sign-off')}${dd.mlr ? `<span style="font-size:13px">${esc(dd.mlr.by)}, ${esc(dd.mlr.at.slice(0, 10))}</span>` : `<span class="faint">The client’s medical, legal and regulatory reviewer.</span><div style="display:flex;gap:6px"><input type="text" list="mlr-people" id="doc-mlr-${s.id}" placeholder="MLR reviewer’s name" aria-label="MLR reviewer" style="${input};flex:1">${btn('sec', 'Sign', { 'data-action': 'doc-sign', 'data-arg': `${s.id}|mlr` })}</div><datalist id="mlr-people">${mlrPeople.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`}` : ''}
    ${title('Review')}<span>${statusBadge(statusOf(m, item))}</span>${approval ? `<span class="faint">Approved by ${esc(approval.by)}, ${esc(approval.at.slice(0, 10))}</span>` : ''}
    <div class="grow"></div>
    <div class="btns">${statusOf(m, item) === 'draft' ? btn('pri', 'Mark ready', { 'data-action': 'send', 'data-arg': item }) : ''}${btn('sec', 'All components', { 'data-route': 'components' })}</div>`;
}

// ---------------------------------------------------------------- on the Components page
/** The three proof components, and the phase 3 gate with the two reviews by people who didn't build them. */
export function proofSection(p: MP): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const t = tokens(m, d);
  const inSystem = systemSpecs(m, d);
  const tiles = SPECS.filter((s) => PROOF_IDS.includes(s.id)).map((s) => {
    const on = inSystem.includes(s);
    const rows = on ? checklist(m, d, s, t) : [];
    const life = on ? specLifecycle(m, d, s, t) : null;
    const found = coveredBy(m, d, s);
    return `<button type="button" class="card" data-action="open-comp" data-arg="${s.id}" style="display:grid;gap:6px;text-align:left;cursor:pointer;font:inherit;color:inherit">
      <span class="hrow"><b>${esc(s.name)}</b>${life ? lifeBadge(life) : badge('neutral', 'Not in this system')}</span>
      <span class="faint">${esc(s.group)} · ${esc(s.uid)}</span>
      <span class="muted" style="font-size:13px">${found.length ? `Replaces ${esc(found.map((f) => f.name).join(', '))}` : on ? 'Requested by a reviewer' : 'Not found on the sites: open it to record a request'}</span>
      ${on ? `<span class="faint">Stable checklist: ${rows.filter((r) => r.ok === true).length} of ${rows.length} · ${pagesStatus(m, s).filter((x) => x.written).length} of ${WRITTEN_PAGES.length} pages written</span>` : ''}</button>`;
  }).join('');
  const gate = phase3Gate(m, d);
  const pr = m.proofReviews ?? {};
  const built = builders(m);
  const designer = pr.designer
    ? ''
    : `<div style="display:grid;gap:6px"><b style="font-size:13px">Outside designer</b><div style="display:flex;gap:6px;flex-wrap:wrap"><input type="text" id="p3-des-by" placeholder="Name" aria-label="Designer’s name" style="${input}"><input type="text" id="p3-des-page" placeholder="Page they built, like the dosing page" aria-label="Page built" style="${input};flex:1"></div><label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" id="p3-des-ok"> Built it from the docs without asking questions</label><input type="text" id="p3-des-notes" placeholder="Where they got stuck, if anywhere" aria-label="Notes" style="${input}"><div>${btn('sec', 'Record', { 'data-action': 'p3-designer' }, 'check')}</div></div>`;
  const developer = pr.developer
    ? ''
    : `<div style="display:grid;gap:6px"><b style="font-size:13px">Developer</b><input type="text" id="p3-dev-by" placeholder="Name" aria-label="Developer’s name" style="${input}"><textarea id="p3-dev-gaps" placeholder="Gaps in the Handoff pages, one per line. Leave empty if there are none." aria-label="Gaps found" style="${area}"></textarea><div>${btn('sec', 'Record', { 'data-action': 'p3-developer' }, 'check')}</div></div>`;
  const done = gate.every((r) => r.ok === true);
  return `<div class="card" style="display:grid;gap:12px"><div class="hrow">${title('Proof components')}${done ? badge('ok', 'Gate passed') : badge('neutral', `${gate.filter((r) => r.ok === true).length} of ${gate.length}`)}</div>
    <p class="faint" style="margin:0">A simple control, a flexible layout and a regulated component. Each has one record that its previews, tokens and eight documentation pages are drawn from.</p>
    <div class="g3">${tiles}</div>
    <div style="display:grid;gap:8px">${gate.map((r) => `<div style="display:grid;grid-template-columns:18px 1fr;gap:6px">${mark(r.ok)}<span><span style="font-size:13px;font-weight:500">${esc(r.label)}</span><br><span class="faint">${esc(r.detail)}</span></span></div>`).join('')}</div>
    ${designer || developer ? `<div class="g2">${designer}${developer}</div><p class="faint" style="margin:0">Neither may have built the components${built.length ? ` (built by ${esc(built.join(', '))})` : ''}.</p>` : ''}</div>`;
}
/** The 25 system components, and the phase 4 gate: at least 21 Stable, every safety component among them. */
export function systemSection(p: MP): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const t = tokens(m, d);
  const inSystem = systemSpecs(m, d);
  const rows = SPECS.map((s) => {
    const on = inSystem.includes(s);
    const found = coveredBy(m, d, s);
    const list = on ? checklist(m, d, s, t) : [];
    const life = on ? specLifecycle(m, d, s, t) : null;
    const written = pagesStatus(m, s).filter((x) => x.written).length;
    return `<tr data-action="open-comp" data-arg="${s.id}" style="cursor:pointer"><td><b style="font-weight:500">${esc(s.name)}</b>${SAFETY_IDS.includes(s.id) ? ` ${badge('warn', 'Safety')}` : ''}<br><span class="faint" style="font-size:12px">${esc(s.group)}</span></td><td class="muted" style="font-size:13px">${found.length ? esc(found.map((f) => f.name).join(', ')) : on ? 'Requested by a reviewer' : '<span class="faint">Not found: open it to record a request</span>'}</td><td style="white-space:nowrap">${life ? lifeBadge(life) : badge('neutral', 'Not in this system')}</td><td>${on ? `${list.filter((r) => r.ok === true).length} of ${list.length}` : '—'}</td><td>${written} of ${WRITTEN_PAGES.length}</td><td>${on ? statusBadge(statusOf(m, `c-${s.id}`)) : ''}</td><td>${icon('chevron-right', 16)}</td></tr>`;
  }).join('');
  const gate = phase4Gate(m, d);
  const done = gate.every((r) => r.ok === true);
  return `<div class="card pad0"><div style="padding:16px 18px 0;display:grid;gap:8px"><div class="hrow">${title(`The ${SPECS.length} components`)}${done ? badge('ok', 'Gate passed') : badge('neutral', `${gate.filter((r) => r.ok === true).length} of ${gate.length}`)}</div>
    <p class="faint" style="margin:0">One record each: tokens, previews, checks and eight documentation pages. Pharma components also need the client’s MLR reviewer to reach Stable.</p>
    <div style="display:grid;gap:8px">${gate.map((r) => `<div style="display:grid;grid-template-columns:18px 1fr;gap:6px">${mark(r.ok)}<span><span style="font-size:13px;font-weight:500">${esc(r.label)}</span><br><span class="faint">${esc(r.detail)}</span></span></div>`).join('')}</div></div>
    <div class="scroll"><table><thead><tr><th>Component</th><th>Replaces</th><th>Lifecycle</th><th>Checklist</th><th>Pages written</th><th>Review</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
/** Found on the sites but not one of the 25: listed with page counts, not built in this release. */
export function backlogSection(p: MP): string {
  const m = p.mvp;
  const d = m.discovery as Discovery;
  const list = backlog(m, d);
  if (!list.length) return '';
  return tableCard(title('Backlog'), ['Found on the sites', 'Pages', 'Variants', 'Why it’s here'], list.map(({ c, why }) => [`<b style="font-weight:500">${esc(c.name)}</b>${c.layer === 'pharma' ? ` ${badge('info', 'Pharma')}` : ''}`, String(c.pages), String(c.variants.length), `<span class="faint">${esc(why)}</span>`]), 'Not built in this release. The page count says which to build next; three or more pages asking for the same one sends it to the system.');
}
/** Found components a system component replaces are listed under it, not on their own. */
export const listedOnTheirOwn = <C extends { kind: Spec['kinds'][number]; role?: string; splitFrom?: string; libSpec?: string }>(cs: C[]) => cs.filter((c) => !specFor(c));
export { lines, tick };
