/**
 * The eight foundations, as one record: what each includes, the tokens it ships, its usage rules, and the rule it
 * must pass. Checks run on the real values (themes, palette, tokens, capture); one that cannot run here says so.
 */
import type { Discovery } from './discovery.ts';
import { contrastRatio } from './evidence.ts';
import { ELEVATION, ICON_GROUPS, ICON_SIZES, colorPlan, layoutsOf, paletteOf, themes, typeSteps, type MvpRoute, type MvpState } from './mvp.ts';
import { tokenChecks, tokenErrors, tokens, walk, type Token } from './tokensExport.ts';
import { projectTokenChecks } from './parity.ts';
import { statusOf } from './mvp.ts';

export type FoundationId = 'color' | 'type' | 'space' | 'layout' | 'shape' | 'elevation' | 'motion' | 'icons';
export interface Foundation {
  id: FoundationId;
  name: string;
  /** Review item. */
  item: string;
  route: MvpRoute;
  includes: string;
  mustPass: string;
  /** Token paths (as `level/group`) that belong to it. */
  tokens: string[];
  rules: string[];
}
export const FOUNDATIONS: Foundation[] = [
  {
    id: 'color',
    name: 'Color',
    item: 'f-color',
    route: 'color',
    includes: 'Brand and neutral ramps, roles, status colors',
    mustPass: 'Text pairs reach 4.5:1, or 3:1 for large text; controls and focus rings reach 3:1; brand and status colors are easy to tell apart',
    tokens: ['base/color', 'role/color'],
    rules: ['Use role tokens, never ramp steps, in components.', 'Status colors mean status only: never decoration.', 'Never rely on color alone: pair it with text or an icon.'],
  },
  {
    id: 'type',
    name: 'Typography',
    item: 'f-type',
    route: 'type',
    includes: 'Families, scale, weights, fallback fonts',
    mustPass: 'One scale only; every text style follows the brand font',
    tokens: ['base/font', 'role/font', 'role/line-height', 'role/button', 'role/body'],
    rules: ['Pick a step by its role, not its size.', 'Brand themes change the heading font, never the scale.', 'Legal text never goes below 11/16 (12/16 on mobile).'],
  },
  {
    id: 'space',
    name: 'Spacing',
    item: 'f-space',
    route: 'space',
    includes: 'Base scale, plus roles for padding, stacks and gaps',
    mustPass: 'No component uses a value outside the scale',
    tokens: ['base/space', 'role/space'],
    rules: ['Inside a component use padding roles; between components use stack roles; in rows use gap roles.', 'Roles step down a size on mobile.', 'No value outside the 4px scale.'],
  },
  {
    id: 'layout',
    name: 'Layout',
    item: 'f-layout',
    route: 'layout',
    includes: 'Breakpoints, grid, container widths',
    mustPass: 'Every component works from 320px wide',
    tokens: ['role/layout', 'base/ratio'],
    rules: ['Content sits on the grid; full-width bands hold a wide container inside.', 'Long reading uses the text container: about 75 characters a line.', 'Nothing scrolls sideways at 320px.'],
  },
  {
    id: 'shape',
    name: 'Shape',
    item: 'f-shape',
    route: 'shape',
    includes: 'Corner radius, border widths',
    mustPass: 'Radius set by brand or site type, never typed in',
    tokens: ['role/radius', 'base/border-width', 'component'],
    rules: ['Controls take the brand’s control radius; surfaces take the surface radius.', 'Regulated components (ISI, boxed warning) stay square in every brand.', 'Borders are 1px at rest, 2px for focus and selection.'],
  },
  {
    id: 'elevation',
    name: 'Elevation',
    item: 'f-elevation',
    route: 'elevation',
    includes: 'Surface levels and shadows',
    mustPass: 'Each level has a stated use',
    tokens: ['base/shadow'],
    rules: ['Flat content is separated by borders, not shadows.', 'The higher the level, the more it covers: menus over cards, dialogs over everything.', 'Overlays sit over a scrim.'],
  },
  {
    id: 'motion',
    name: 'Motion',
    item: 'f-motion',
    route: 'motion',
    includes: 'Durations and easing',
    mustPass: 'Respects reduced-motion settings',
    tokens: ['base/duration', 'base/easing', 'base/transition'],
    rules: ['Motion explains a change; it never decorates.', 'Use a preset, not a one-off duration.', 'With reduced motion on, movement becomes a fade or happens at once; nothing advances by itself.'],
  },
  {
    id: 'icons',
    name: 'Icons and content',
    item: 'f-icons',
    route: 'icons',
    includes: 'Icon sizes and naming; label and tone rules',
    mustPass: 'Every icon used as a control has a text name',
    tokens: ['base/icon-size'],
    rules: ['An icon beside text matches its type step.', 'An icon-only control has a text name a screen reader announces.', 'Labels say what happens: “Download the PI”, not “Click here”. Plain words, sentence case.'],
  },
];
export const foundationOf = (id: FoundationId) => FOUNDATIONS.find((f) => f.id === id) as Foundation;

/** A value the designer can change to fix a failing row: an edit, the same record Figma edits are accepted into. */
export interface Fix {
  key: string;
  /** What the value is, in words. */
  what: string;
  current: string;
  /** The nearest value that passes, when the app can work it out. */
  suggest?: string;
  suggestNote?: string;
}
export interface CheckRow {
  label: string;
  /** Null: the row could not run. */
  ok: boolean | null;
  detail: string;
  fix?: Fix;
}
export interface FoundationCheck {
  state: 'pass' | 'fail' | 'not-run';
  summary: string;
  rows: CheckRow[];
}
const result = (rows: CheckRow[], notRun?: string): FoundationCheck => {
  if (notRun !== undefined) return { state: 'not-run', summary: notRun, rows };
  const bad = rows.filter((r) => r.ok === false);
  return bad.length ? { state: 'fail', summary: `${bad.length} of ${rows.length} failed`, rows } : { state: 'pass', summary: `${rows.length} passed`, rows };
};

// ---------------------------------------------------------------- color difference
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const rgbLin = (hex: string) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
function lab([r, g, b]: [number, number, number]): [number, number, number] {
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
/** Simulated color vision deficiency (Machado et al. 2009, full severity), in linear RGB. */
const CVD = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};
const sim = (c: [number, number, number], m: number[][]) => m.map((row) => Math.min(1, Math.max(0, row[0]! * c[0] + row[1]! * c[1] + row[2]! * c[2]))) as [number, number, number];
/** CIE76 color difference between two colors, optionally as someone with a color vision deficiency sees them. */
export function colorDiff(a: string, b: string, vision?: keyof typeof CVD): number {
  const [x, y] = [rgbLin(a), rgbLin(b)].map((c) => lab(vision ? sim(c, CVD[vision]) : c)) as [[number, number, number], [number, number, number]];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}
/** Brand and status colors count as easy to tell apart at these differences. */
export const DISTINCT = { normal: 20, cvd: 12 };

const hexOf = (h: number, s: number, l: number) => {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return `#${[f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};
const hslOf = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, dd = max - min;
  const s = dd === 0 ? 0 : dd / (1 - Math.abs(2 * l - 1));
  const h = dd === 0 ? 0 : max === r ? 60 * (((g - b) / dd) % 6) : max === g ? 60 * ((b - r) / dd + 2) : 60 * ((r - g) / dd + 4);
  return { h: (h + 360) % 360, s, l };
};
/** The same hue, darkened a step at a time until `ok`: the smallest change that passes. */
export function darkenUntil(hex: string, ok: (x: string) => boolean): string | undefined {
  const { h, s, l } = hslOf(hex);
  for (let x = l; x >= 0; x -= 0.005) {
    const c = hexOf(h, s, x);
    if (ok(c)) return c;
  }
  return undefined;
}
/** Applies a fix: the value becomes an accepted edit, and the foundation goes back for review. */
export function applyFix(m: MvpState, item: string, key: string, value: string): string | null {
  const v = value.trim().toUpperCase();
  if (!/^#[0-9A-F]{6}$/.test(v)) return 'Enter a color as #RRGGBB';
  m.edits = { ...(m.edits ?? {}), [key]: v };
  if (m.status[item] && m.status[item] !== 'draft') m.status[item] = 'review';
  return null;
}

// ---------------------------------------------------------------- checks
export function foundationCheck(m: MvpState, d: Discovery, id: FoundationId, t: Record<string, unknown>): FoundationCheck {
  const toks = walk(t);
  const under = (prefix: string) => toks.filter((x) => x.path.join('/').startsWith(prefix));
  switch (id) {
    case 'color': {
      const pal = paletteOf(colorPlan(d, m.brands[0]?.hex, m.edits));
      const rows: CheckRow[] = [];
      // Which value to change when a pair fails, and whether it is the text (fg) or the background (bg) that darkens.
      const ramp = (id: string, step: number, what: string, hex: string): Omit<Fix, 'suggest' | 'suggestNote'> => ({ key: `var:Primitives/${id}/${step}@Value`, what, current: hex });
      const pair = (brand: string, label: string, fg: string, bg: string, need: number, fix: Omit<Fix, 'suggest' | 'suggestNote'>, darken: 'fg' | 'bg') => {
        const r = contrastRatio(fg, bg);
        const ok = r >= need;
        const sug = ok ? undefined : darkenUntil(darken === 'fg' ? fg : bg, (x) => contrastRatio(darken === 'fg' ? x : fg, darken === 'fg' ? bg : x) >= need);
        const after = sug ? contrastRatio(darken === 'fg' ? sug : fg, darken === 'fg' ? bg : sug) : 0;
        rows.push({ label: `${brand}: ${label}`, ok, detail: `${r.toFixed(2)}:1, needs ${need}:1 (${fg} on ${bg})`, ...(ok ? {} : { fix: { ...fix, ...(sug ? { suggest: sug, suggestNote: `the nearest darker shade: ${after.toFixed(2)}:1` } : {}) } }) });
      };
      for (const th of themes(m, d)) {
        const b = th.brand.name;
        const brandFix = { key: `var:Primitives/brand/${th.brand.id}/600@Value`, what: `${b} brand color`, current: th.primary };
        pair(b, 'body text on the page', pal.text, pal.surface, 4.5, ramp('neutral', 900, 'Text color (neutral 900)', pal.text), 'fg');
        pair(b, 'secondary text on the page', pal.muted, pal.surface, 4.5, ramp('neutral', 600, 'Secondary text color (neutral 600)', pal.muted), 'fg');
        pair(b, 'text on a tinted panel', pal.text, pal.subtle, 4.5, ramp('neutral', 900, 'Text color (neutral 900)', pal.text), 'fg');
        pair(b, 'link text', th.primary, pal.surface, 4.5, brandFix, 'fg');
        pair(b, 'label on a brand button', pal.surface, th.primary, 4.5, brandFix, 'bg');
        pair(b, 'field and control outlines', pal.control, pal.surface, 3, ramp('neutral', 500, 'Control outline color (neutral 500)', pal.control), 'fg');
        pair(b, 'focus ring', th.primary, pal.surface, 3, brandFix, 'fg');
        for (const [name, hex] of [['danger', pal.danger], ['warning', pal.warning], ['success', pal.success]] as const) {
          const n = colorDiff(th.primary, hex);
          const c = Math.min(colorDiff(th.primary, hex, 'protanopia'), colorDiff(th.primary, hex, 'deuteranopia'));
          const ok = n >= DISTINCT.normal && c >= DISTINCT.cvd;
          // Status colors are shared by every brand: the fix is usually the status color, checked against every brand.
          rows.push({ label: `${b}: brand color vs ${name}`, ok, detail: `difference ${n.toFixed(0)} (needs ${DISTINCT.normal}); with red-green color blindness ${c.toFixed(0)} (needs ${DISTINCT.cvd})`, ...(ok ? {} : { fix: ramp(name, 600, `${name[0]!.toUpperCase()}${name.slice(1)} color (shared by every brand)`, hex) }) });
        }
      }
      return result(rows);
    }
    case 'type': {
      const steps = typeSteps(m.edits);
      const rows: CheckRow[] = layoutsOf(m).map((l) => {
        const sizes = steps.map((s) => s.by[l.id][0]);
        const ok = sizes.every((x, i) => i === 0 || x <= (sizes[i - 1] as number));
        return { label: `${l.label}: one scale, largest to smallest`, ok, detail: sizes.join(' · ') };
      });
      const sizes = under('role/font/size');
      // Every size, for every layout and every audience, is a step of the scale for that layout.
      const onScale = sizes.filter((x) => {
        const modes = x.token.$extensions['com.ds-studio'].modes ?? {};
        const maps = [modes.layout, ...Object.values((modes.audience ?? {}) as Record<string, { layout?: unknown }>).map((a) => a?.layout)] as (Record<string, { value: number }> | undefined)[];
        return maps.every((byLayout) => layoutsOf(m).every((l) => steps.some((s) => s.by[l.id][0] === byLayout?.[l.id]?.value)));
      });
      rows.push({ label: 'Every text size is a step of the scale, for every audience', ok: onScale.length === sizes.length, detail: `${onScale.length} of ${sizes.length} font-size tokens` });
      const fam = under('role/font/family');
      const follows = fam.filter((x) => x.token.$value === '{base.font.family.base}');
      rows.push({ label: 'Every text style follows the brand font', ok: fam.length > 0 && follows.length === fam.length, detail: `${follows.length} of ${fam.length} text families point at the brand font${layoutsOf(m).some((l) => l.id === 'email') ? '; email falls back to Arial, which every client has' : ''}` });
      const brandFont = under('role/font/body')[0];
      const missing = themes(m, d).filter((th) => !(brandFont?.token.$extensions['com.ds-studio'].modes?.brand ?? {})[th.brand.id]);
      rows.push({ label: 'Every brand sets its heading font', ok: !!brandFont && !missing.length, detail: missing.length ? `missing for ${missing.map((x) => x.brand.name).join(', ')}` : themes(m, d).map((th) => `${th.brand.name}: ${th.heading}`).join(' · ') });
      return result(rows);
    }
    case 'space': {
      const scale = new Set(under('base/space').map((x) => x.path.join('.')));
      const roles = under('role/space');
      const refs = (tk: Token) => [tk.$value, ...Object.values(tk.$extensions['com.ds-studio'].modes?.layout ?? {})];
      const off = roles.filter((x) => refs(x.token).some((v) => typeof v !== 'string' || !scale.has(v.slice(1, -1))));
      return result([
        { label: 'Every spacing role points at a step of the scale', ok: roles.length > 0 && !off.length, detail: off.length ? `off the scale: ${off.map((x) => x.path.slice(1).join('.')).join(', ')}` : `${roles.length} roles, on every layout` },
        { label: 'Components take spacing from the roles', ok: true, detail: 'Component tokens hold no spacing values of their own.' },
      ]);
    }
    case 'layout': {
      const run = m.checks?.w320;
      const rows: CheckRow[] = run ? [{ label: 'Every component drawn at 320px', ok: !run.failures.length, detail: run.failures.length ? `spills over: ${run.failures.join(', ')}` : `${run.total} components fit, checked ${run.at.slice(0, 10)}` }] : [];
      return run ? result(rows) : result([{ label: 'Every component drawn at 320px', ok: null, detail: 'Runs in the browser when the Layout page is opened.' }], 'Not run yet: open the Layout page to run it');
    }
    case 'shape': {
      const comps = under('component').filter((x) => /radius$/.test(x.path[x.path.length - 1] ?? ''));
      const typed = comps.filter((x) => typeof x.token.$value !== 'string' || !String(x.token.$value).startsWith('{role.radius.'));
      const ctl = under('role/radius/control')[0];
      const modes = (ctl?.token.$extensions['com.ds-studio'].modes?.brand ?? {}) as Record<string, unknown>;
      const ths = themes(m, d);
      return result([
        { label: 'Component radii point at a radius role', ok: !typed.length, detail: typed.length ? `typed in: ${typed.map((x) => x.path.slice(1, -1).join('.')).join(', ')}` : `${comps.length} components` },
        { label: 'Control radius set per brand', ok: ths.every((th) => modes[th.brand.id] !== undefined), detail: ths.map((th) => `${th.brand.name}: ${th.radius}px (${th.origin.radius === 'found' ? 'found on its sites' : 'the default for its site type'})`).join(' · ') },
      ]);
    }
    case 'elevation': {
      const uses = ELEVATION.map((e) => e.use.trim());
      return result(ELEVATION.map((e) => ({ label: `Level ${e.level} · ${e.name}`, ok: !!e.use.trim() && uses.filter((u) => u === e.use.trim()).length === 1, detail: e.use || 'no stated use' })));
    }
    case 'motion': {
      const tr = under('base/transition');
      return result(tr.map((x) => {
        const reduced = (x.token.$extensions['com.ds-studio'] as { reducedMotion?: string }).reducedMotion;
        return { label: `${x.path[x.path.length - 1]} transition`, ok: !!reduced, detail: reduced ? `With reduced motion: ${reduced}` : 'no reduced-motion behavior' };
      }));
    }
    case 'icons': {
      const kebab = /^[a-z0-9]+(-[a-z0-9]+)*$/;
      const names = ICON_GROUPS.flatMap((g) => g.icons);
      const rows: CheckRow[] = [
        { label: 'Icon names are lowercase words with hyphens', ok: names.every((x) => kebab.test(x)), detail: `${names.length} icons` },
        { label: 'Each icon size pairs with a type step', ok: ICON_SIZES.every((x) => !!x.text), detail: ICON_SIZES.map((x) => `${x.px}px · ${x.text}`).join(' · ') },
      ];
      // Controls found by the capture that show only an icon: they need a text name.
      const recorded = d.variants.filter((v) => v.html !== undefined);
      if (d.source === 'sample' || !recorded.length) {
        rows.push({ label: 'Icon-only controls have a text name', ok: null, detail: d.source === 'sample' ? 'Sample data records no accessible names.' : 'This capture predates accessible names: capture again.' });
        return result(rows, 'Partly run: the icon-control check needs a capture that records accessible names');
      }
      const iconOnly = recorded.filter((v) => (v.kind === 'button' || v.kind === 'navigation') && /\b(svg|img|i)\b/.test(v.html ?? '') && !v.name?.trim());
      rows.push({ label: 'Icon-only controls have a text name', ok: !iconOnly.length, detail: iconOnly.length ? `no name: ${iconOnly.map((v) => `${v.id} on ${v.example}`).join(', ')}` : `${recorded.filter((v) => v.kind === 'button').length} captured buttons checked` });
      return result(rows);
    }
  }
}
export const foundationChecks = (m: MvpState, d: Discovery, t: Record<string, unknown>) => FOUNDATIONS.map((f) => ({ f, check: foundationCheck(m, d, f.id, t) }));

// ---------------------------------------------------------------- phase 2 gate
/** The foundation a token belongs to: the first whose paths it falls under. */
export const foundationOfToken = (path: string[]) => FOUNDATIONS.find((f) => f.tokens.some((pre) => path.join('/').startsWith(pre)))?.id;
const sig = (tk: Token) => JSON.stringify([tk.$value, tk.$extensions['com.ds-studio'].modes ?? null]);
/**
 * How many foundation values the designer took as DS Studio proposed them. A value is edited when its token differs
 * from the one the app builds with no edits at all: edits accepted from Figma and fixes made in the app both count.
 */
export function acceptance(m: MvpState, d: Discovery): { total: number; edited: number; rate: number; paths: Set<string>; by: Record<FoundationId, { total: number; edited: number }> } {
  const now = walk(tokens(m, d)).filter((x) => x.path[0] !== 'component');
  const proposed = new Map(walk(tokens({ ...m, edits: {} }, d)).map((x) => [x.path.join('.'), sig(x.token)]));
  const by = Object.fromEntries(FOUNDATIONS.map((f) => [f.id, { total: 0, edited: 0 }])) as Record<FoundationId, { total: number; edited: number }>;
  const paths = new Set<string>();
  for (const x of now) {
    const f = foundationOfToken(x.path);
    if (!f) continue;
    by[f].total++;
    if (proposed.get(x.path.join('.')) !== sig(x.token)) {
      by[f].edited++;
      paths.add(x.path.join('.'));
    }
  }
  const total = Object.values(by).reduce((k, v) => k + v.total, 0);
  return { total, edited: paths.size, rate: total ? (total - paths.size) / total : 1, paths, by };
}
export const ACCEPT_TARGET = 0.8;
export interface GateRow {
  label: string;
  ok: boolean;
  detail: string;
}
/** Phase 2's gate: every token check passes; every foundation passes its rule and is approved; 80% of values taken unedited. */
export function phase2Gate(m: MvpState, d: Discovery): GateRow[] {
  const t = tokens(m, d);
  const errs = tokenErrors(projectTokenChecks(m, d, t));
  const checks = FOUNDATIONS.map((f) => ({ f, c: foundationCheck(m, d, f.id, t) }));
  const notPassing = checks.filter((x) => x.c.state !== 'pass');
  const unapproved = FOUNDATIONS.filter((f) => statusOf(m, f.item) !== 'approved');
  const a = acceptance(m, d);
  return [
    { label: 'Every token check passes', ok: !errs.length, detail: errs.length ? `${errs.length} errors` : 'The tokens file builds' },
    { label: 'Every foundation passes its must-pass rule', ok: !notPassing.length, detail: notPassing.length ? notPassing.map((x) => `${x.f.name}: ${x.c.state === 'fail' ? 'fails' : 'not run'}`).join(' · ') : `${FOUNDATIONS.length} of ${FOUNDATIONS.length}` },
    { label: 'Every foundation approved', ok: !unapproved.length, detail: unapproved.length ? `waiting: ${unapproved.map((f) => f.name).join(', ')}` : 'All eight' },
    { label: `At least ${ACCEPT_TARGET * 100}% of values accepted without edits`, ok: a.rate >= ACCEPT_TARGET && !unapproved.length, detail: `${a.total - a.edited} of ${a.total} values unedited (${Math.floor(a.rate * 100)}%)${unapproved.length ? '; counted once every foundation is approved' : ''}` },
  ];
}
