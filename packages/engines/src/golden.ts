/**
 * Golden component review: the Button spec resolved to real colours for every
 * variant × state, adapted per channel, and checked by an evaluator loop that
 * fixes what it can before a designer sees it.
 *
 * Approving the golden component locks height, padding, radius, focus ring and label
 * style for every Tier 1 control on every channel, so this review states that
 * propagation up front.
 */

import type { ChannelId, ComponentSize, ComponentSpec, DSModel, ModeId, PrimitiveToken } from '#model';
import { contrastRatio, RAMP_STEPS, round2 } from './color.ts';
import { COMPONENT_CATALOG, specFromCatalog } from './components.ts';
import { CONTROL_HEIGHT } from './scales.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';
export type ButtonState = 'default' | 'hover' | 'pressed' | 'focus' | 'disabled' | 'loading';
export const BUTTON_VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'tertiary', 'danger'];
export const BUTTON_STATES: ButtonState[] = ['default', 'hover', 'pressed', 'focus', 'disabled', 'loading'];

export interface CellStyle {
  /** Fill hex, or null for transparent (drawn on the page surface). */
  fill: string | null;
  label: string;
  border?: string;
  ring?: string;
  /** Primitive names, for traceability. */
  tokens: { fill?: string; label: string; border?: string; ring?: string };
}

export interface GoldenCheck {
  id: 'bindings' | 'contrast' | 'focus' | 'targets' | 'size-s';
  title: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface GoldenReview {
  spec: ComponentSpec;
  matrix: Record<ModeId, Record<ButtonVariant, Record<ButtonState, CellStyle>>>;
  sizes: ComponentSize[];
  radius: number;
  focusOffset: number;
  adaptations: Partial<Record<ChannelId, string>>;
  checks: GoldenCheck[];
  iterations: string[];
  propagates: { controls: number; channels: number; summary: string };
}

const MIN_TEXT = 4.5;
const MIN_NON_TEXT = 3;
const MIN_DISABLED = 3;

function primitives(model: DSModel): Map<string, PrimitiveToken> {
  return new Map(model.tokens.primitives.map((p) => [p.name, p]));
}

function semanticPrim(model: DSModel, name: string, mode: ModeId): string | undefined {
  return model.tokens.semantic.find((t) => t.name === name)?.modes[mode];
}

/** Moves a primitive along its ramp; positive = darker in light mode, lighter in dark mode. */
function shift(name: string, by: number, mode: ModeId, prims: Map<string, PrimitiveToken>): string {
  const p = prims.get(name);
  if (!p || p.ramp === 'base') return name;
  const i = RAMP_STEPS.indexOf(p.step as (typeof RAMP_STEPS)[number]);
  const j = Math.max(0, Math.min(RAMP_STEPS.length - 1, i + (mode === 'light' ? by : -by)));
  const cand = `${p.ramp}.${RAMP_STEPS[j]}`;
  return prims.has(cand) ? cand : name;
}

export function reviewGolden(model: DSModel): GoldenReview {
  const entry = COMPONENT_CATALOG.find((e) => e.id === 'button');
  const channels = model.project.channels.map((c) => c.id);
  const spec = entry ? specFromCatalog(entry, channels) : null;
  if (!spec) throw new Error('Button is not in the component catalog');
  const prims = primitives(model);
  const hex = (n: string | undefined): string => (n ? prims.get(n)?.hex ?? '#FF00FF' : '#FF00FF');
  const iterations: string[] = [];
  const scales = model.scales;
  const radius = scales?.radius.control ?? 8;
  let focusOffset = 0;

  // ---- Check 1: every binding resolves to a semantic token that resolves to a primitive.
  const missing = Object.entries(spec.bindings).filter(([, tok]) => (['light', 'dark'] as ModeId[]).some((m) => !prims.has(semanticPrim(model, tok, m) ?? '')));

  const build = (mode: ModeId) => {
    const page = semanticPrim(model, 'surface/page', mode) ?? 'neutral.50';
    const raised = semanticPrim(model, 'surface/raised', mode) ?? 'base.white';
    const action = semanticPrim(model, 'action/primary', mode) ?? 'primary.600';
    const onAction = semanticPrim(model, 'on-action/primary', mode) ?? 'base.white';
    const ring = semanticPrim(model, 'focus/ring', mode) ?? 'primary.400';
    const text = semanticPrim(model, 'text/primary', mode) ?? 'neutral.900';
    const link = semanticPrim(model, 'text/link', mode) ?? action;
    const strong = semanticPrim(model, 'border/strong', mode) ?? 'neutral.400';
    let danger = semanticPrim(model, 'feedback/danger', mode) ?? 'danger.600';
    const primaryRamp = prims.get(action)?.ramp ?? 'primary';
    const neutralRamp = prims.get(page)?.ramp === 'base' ? 'neutral' : prims.get(page)?.ramp ?? 'neutral';
    const n = (step: number) => `${neutralRamp}.${step}`;

    // Danger fill must carry the on-action label; darken until it does.
    for (let k = 0; k < 4 && contrastRatio(hex(onAction), hex(danger)) < MIN_TEXT; k++) {
      const next = shift(danger, 1, mode, prims);
      if (next === danger) break;
      iterations.push(`${mode}: danger fill ${danger} fails ${round2(contrastRatio(hex(onAction), hex(danger)))}:1 with its label → ${next}`);
      danger = next;
    }

    // Disabled label: start soft, raise until it reaches 3:1 on its fill.
    const disabledFill = mode === 'light' ? n(200) : n(800);
    let disabledLabel = mode === 'light' ? n(300) : n(700);
    for (let k = 0; k < 5 && contrastRatio(hex(disabledLabel), hex(disabledFill)) < MIN_DISABLED; k++) {
      const next = shift(disabledLabel, 1, mode, prims);
      if (next === disabledLabel) break;
      if (k === 0) iterations.push(`${mode}: disabled text failed contrast (${round2(contrastRatio(hex(disabledLabel), hex(disabledFill)))}:1) → ${next}`);
      disabledLabel = next;
    }

    // Focus ring must be visible against the page; on a filled button it also needs to separate from the fill.
    if (contrastRatio(hex(ring), hex(action)) < MIN_NON_TEXT && focusOffset === 0) {
      focusOffset = 2;
      iterations.push(`${mode}: focus ring hidden on primary (${round2(contrastRatio(hex(ring), hex(action)))}:1 against the fill) → 2px offset so it sits on the page`);
    }

    const cell = (fill: string | null, label: string, extra: { border?: string; ring?: boolean } = {}): CellStyle => ({
      fill: fill ? hex(fill) : null,
      label: hex(label),
      ...(extra.border ? { border: hex(extra.border) } : {}),
      ...(extra.ring ? { ring: hex(ring) } : {}),
      tokens: { ...(fill ? { fill } : {}), label, ...(extra.border ? { border: extra.border } : {}), ...(extra.ring ? { ring } : {}) },
    });
    const filled = (base: string, label: string): Record<ButtonState, CellStyle> => ({
      default: cell(base, label),
      hover: cell(shift(base, 1, mode, prims), label),
      pressed: cell(shift(base, 2, mode, prims), label),
      focus: cell(base, label, { ring: true }),
      disabled: cell(disabledFill, disabledLabel),
      loading: cell(base, label),
    });
    const tint = (s: number) => `${primaryRamp}.${mode === 'light' ? s : RAMP_STEPS[RAMP_STEPS.length - 1 - RAMP_STEPS.indexOf(s as (typeof RAMP_STEPS)[number])]}`;
    return {
      primary: filled(action, onAction),
      danger: filled(danger, onAction),
      secondary: {
        default: cell(raised, text, { border: strong }),
        hover: cell(mode === 'light' ? n(50) : n(900), text, { border: strong }),
        pressed: cell(mode === 'light' ? n(100) : n(800), text, { border: strong }),
        focus: cell(raised, text, { ring: true }),
        disabled: cell(page, disabledLabel),
        loading: cell(raised, text, { border: strong }),
      },
      tertiary: {
        default: cell(null, link),
        hover: cell(tint(50), link),
        pressed: cell(tint(100), link),
        focus: cell(null, link, { ring: true }),
        disabled: cell(null, disabledLabel),
        loading: cell(null, link),
      },
      _page: hex(page),
    } as Record<ButtonVariant, Record<ButtonState, CellStyle>> & { _page: string };
  };

  const light = build('light');
  const dark = build('dark');
  const pages: Record<ModeId, string> = { light: light._page, dark: dark._page };
  delete (light as Partial<typeof light>)._page;
  delete (dark as Partial<typeof dark>)._page;
  const matrix = { light, dark } as GoldenReview['matrix'];

  // ---- Check 2: label contrast for every enabled cell, both modes.
  const contrastFails: string[] = [];
  let disabledLow = 0;
  for (const mode of ['light', 'dark'] as ModeId[]) {
    for (const v of BUTTON_VARIANTS) {
      for (const s of BUTTON_STATES) {
        const cs = matrix[mode][v][s];
        const r = contrastRatio(cs.label, cs.fill ?? pages[mode]);
        if (s === 'disabled') {
          if (r < MIN_DISABLED) disabledLow++;
        } else if (r < MIN_TEXT) contrastFails.push(`${mode} ${v}/${s} ${round2(r)}:1`);
      }
    }
  }

  // ---- Check 3: focus ring vs page.
  const ringLow = (['light', 'dark'] as ModeId[]).filter((m) => contrastRatio(matrix[m].primary.focus.ring ?? '#000000', pages[m]) < MIN_NON_TEXT);

  // ---- Sizes and channel adaptations.
  const minFor = (ch: ChannelId) => scales?.controlHeight[ch] ?? CONTROL_HEIGHT[ch] ?? 40;
  const sizes: ComponentSize[] = [
    { name: 'S', height: 32, channels: channels.filter((ch) => ch === 'web' || ch === 'desktop'), note: 'Dense tables and toolbars only' },
    { name: 'M', height: 40 },
    { name: 'L', height: 48 },
  ];
  if (channels.includes('website')) sizes.push({ name: 'XL', height: 56, channels: ['website'], note: 'Hero CTAs' });
  const adaptations: Partial<Record<ChannelId, string>> = {};
  const uiFont = model.brand.dna?.typefaces.find((t) => t.role === 'ui')?.family ?? 'the UI typeface';
  for (const ch of channels) {
    const h = minFor(ch);
    adaptations[ch] = {
      web: `${h}px default height · hover and focus-visible ring · ${uiFont} label`,
      desktop: `${h}px default height · pointer-first, hover and focus states`,
      ios: `${h}pt min height · SF Pro label below 24pt · no hover state`,
      android: `${h}dp min height · ripple on press · Material elevation`,
      website: `${h}px default · large size added (56px) for hero CTAs`,
      email: 'Bulletproof table button · no hover/focus · 600px-safe padding',
    }[ch as string] ?? `${h}px minimum height`;
  }
  spec.sizes = sizes;
  spec.adaptations = adaptations;
  // Record what each cell resolved to, per mode, so the op compiler can emit component tokens.
  const stateTokens: Record<string, Record<ModeId, string>> = {};
  for (const v of BUTTON_VARIANTS) {
    for (const s of BUTTON_STATES) {
      for (const part of ['fill', 'label', 'border', 'ring'] as const) {
        const light = matrix.light[v][s].tokens[part];
        const darkTok = matrix.dark[v][s].tokens[part];
        if (light && darkTok) stateTokens[`${v}/${s}/${part}`] = { light, dark: darkTok };
      }
    }
  }
  spec.stateTokens = stateTokens;

  // ---- Check 4: the size each channel defaults to meets its minimum target.
  const targetFails = channels.filter((ch) => ch !== 'email' && Math.max(...sizes.filter((s) => s.name !== 'S' && (!s.channels || s.channels.includes(ch))).map((s) => s.height)) < minFor(ch));
  const mobile = channels.filter((ch) => ch === 'ios' || ch === 'android');

  const checks: GoldenCheck[] = [
    { id: 'bindings', title: 'Token bindings', status: missing.length ? 'fail' : 'pass', detail: missing.length ? `Unresolved: ${missing.map(([k]) => k).join(', ')}` : `${Object.keys(spec.bindings).length} bindings resolve in light and dark` },
    { id: 'contrast', title: 'Contrast · all states', status: contrastFails.length ? 'fail' : disabledLow ? 'warn' : 'pass', detail: contrastFails.length ? contrastFails.join('; ') : `Labels ≥ ${MIN_TEXT}:1 on ${BUTTON_VARIANTS.length * (BUTTON_STATES.length - 1) * 2} enabled cells` },
    { id: 'focus', title: `Focus visible ≥ ${MIN_NON_TEXT}:1`, status: ringLow.length ? 'fail' : 'pass', detail: ringLow.length ? `Ring too faint in ${ringLow.join(', ')}` : focusOffset ? `${focusOffset}px offset keeps the ring on the page surface` : 'Ring separates from fill and page' },
    { id: 'targets', title: mobile.length ? 'Touch targets (iOS/Android)' : 'Target sizes', status: targetFails.length ? 'fail' : 'pass', detail: targetFails.length ? `Too small on ${targetFails.join(', ')}` : channels.filter((c) => c !== 'email').map((c) => `${c} ${minFor(c)}`).join(' · ') },
    { id: 'size-s', title: 'Size S = 32px', status: sizes[0]?.channels?.length ? 'warn' : 'pass', detail: sizes[0]?.channels?.length ? 'Below the 40px web target: approve for dense tables only' : 'Not offered on the selected channels' },
  ];
  const errors = checks.filter((x) => x.status === 'fail').length;
  iterations.push(errors ? `${errors} check(s) still need a designer` : `All checks pass on ${channels.length} channel${channels.length === 1 ? '' : 's'}`);

  const controls = COMPONENT_CATALOG.filter((e) => e.group === 'controls' && e.sets.includes('product')).length;
  return {
    spec,
    matrix,
    sizes,
    radius,
    focusOffset,
    adaptations,
    checks,
    iterations,
    propagates: { controls, channels: channels.length, summary: `${controls} controls × ${channels.length} channels: height ${sizes.filter((s) => s.name !== 'XL').map((s) => s.height).join('/')}, radius ${radius}, focus ring, label style` },
  };
}
