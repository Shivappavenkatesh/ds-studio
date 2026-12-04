/**
 * Semantic token engine: maps primitives to roles (text/primary, action/primary…)
 * for light and dark modes, and automatically moves along a ramp until each pair
 * meets its WCAG contrast target. Every automatic move is recorded as a rationale.
 */

import type { ModeId, PrimitiveToken, SemanticToken, SemanticUsage } from '#model';
import { contrastRatio, round2, RAMP_STEPS } from './color.ts';

/** Minimum ratios per usage (WCAG 2.2: 1.4.3 text, 1.4.11 non-text). */
export const MIN_RATIO: Partial<Record<SemanticUsage, number>> = {
  text: 4.5,
  'large-text': 3,
  'non-text': 3,
  'on-action': 4.5,
  action: 3,
};

export interface SemanticSpec {
  name: string;
  usage: SemanticUsage;
  /** ramp.step per mode, e.g. { light: 'neutral.900', dark: 'neutral.50' } */
  prefer: Record<ModeId, string>;
  against?: string;
}

/** The default semantic layer. Agencies can override this per house kit. */
export const DEFAULT_SEMANTICS: SemanticSpec[] = [
  { name: 'surface/page', usage: 'surface', prefer: { light: 'neutral.50', dark: 'neutral.950' } },
  { name: 'surface/raised', usage: 'surface', prefer: { light: 'base.white', dark: 'neutral.900' } },
  { name: 'text/primary', usage: 'text', prefer: { light: 'neutral.900', dark: 'neutral.50' }, against: 'surface/page' },
  { name: 'text/secondary', usage: 'text', prefer: { light: 'neutral.600', dark: 'neutral.300' }, against: 'surface/page' },
  { name: 'text/link', usage: 'text', prefer: { light: 'primary.@anchor', dark: 'primary.300' }, against: 'surface/page' },
  { name: 'text/accent', usage: 'text', prefer: { light: 'accent.@anchor', dark: 'accent.300' }, against: 'surface/page' },
  { name: 'border/default', usage: 'border', prefer: { light: 'neutral.200', dark: 'neutral.800' } },
  { name: 'border/strong', usage: 'non-text', prefer: { light: 'neutral.400', dark: 'neutral.600' }, against: 'surface/page' },
  { name: 'action/primary', usage: 'action', prefer: { light: 'primary.@anchor', dark: 'primary.300' }, against: 'surface/page' },
  { name: 'on-action/primary', usage: 'on-action', prefer: { light: 'base.white', dark: 'neutral.950' }, against: 'action/primary' },
  { name: 'focus/ring', usage: 'non-text', prefer: { light: 'primary.400', dark: 'primary.300' }, against: 'surface/page' },
  { name: 'fill/accent', usage: 'surface', prefer: { light: 'accent.100', dark: 'accent.900' } },
  { name: 'feedback/success', usage: 'text', prefer: { light: 'success.600', dark: 'success.300' }, against: 'surface/page' },
  { name: 'feedback/danger', usage: 'text', prefer: { light: 'danger.600', dark: 'danger.300' }, against: 'surface/page' },
];

export interface SemanticResult {
  tokens: SemanticToken[];
  /** Primitives that had to be added (e.g. base.white). */
  extraPrimitives: PrimitiveToken[];
}

export function buildSemanticTokens(primitives: PrimitiveToken[], specs: SemanticSpec[] = DEFAULT_SEMANTICS): SemanticResult {
  const extra: PrimitiveToken[] = [];
  const all = new Map(primitives.map((p) => [p.name, p]));
  if (!all.has('base.white')) {
    const white: PrimitiveToken = { name: 'base.white', ramp: 'base', step: 0, hex: '#FFFFFF', oklch: [1, 0, 0], origin: 'generated' };
    all.set(white.name, white);
    extra.push(white);
  }
  const hexOf = (name: string): string => {
    const p = all.get(name);
    if (!p) throw new Error(`Unknown primitive ${name}`);
    return p.hex;
  };

  const resolved = new Map<string, Record<ModeId, string>>();
  const tokens: SemanticToken[] = [];

  /** Walks a ramp from the preferred step toward more contrast until `min` is met. */
  const fix = (pref: string, bgHex: string, min: number): { name: string; moved: boolean } => {
    const [ramp, stepStr] = pref.split('.') as [string, string];
    if (ramp === 'base') return { name: pref, moved: false };
    const steps = [...RAMP_STEPS] as number[];
    let i = steps.indexOf(Number(stepStr));
    const fgHex = hexOf(pref);
    if (contrastRatio(fgHex, bgHex) >= min) return { name: pref, moved: false };
    // Move away from the background's lightness.
    const bgIsLight = contrastRatio('#000000', bgHex) > contrastRatio('#FFFFFF', bgHex);
    const dir = bgIsLight ? 1 : -1;
    while (i + dir >= 0 && i + dir < steps.length) {
      i += dir;
      const cand = `${ramp}.${steps[i]}`;
      if (all.has(cand) && contrastRatio(hexOf(cand), bgHex) >= min) return { name: cand, moved: true };
    }
    // Fall back to the extreme of the ramp; the rules engine will flag it if still failing.
    return { name: `${ramp}.${steps[i]}`, moved: true };
  };

  /** "primary.@anchor" → the pinned (brand) step of that ramp, so actions use the real brand color. */
  const anchorOf = (ref: string): string => {
    const [ramp, step] = ref.split('.') as [string, string];
    if (step !== '@anchor') return ref;
    const pinned = primitives.find((p) => p.ramp === ramp && p.pinned);
    return pinned ? pinned.name : `${ramp}.600`;
  };

  for (const spec of specs) {
    const min = MIN_RATIO[spec.usage];
    const modes = { light: anchorOf(spec.prefer.light), dark: anchorOf(spec.prefer.dark) };
    const contrast: Partial<Record<ModeId, number>> = {};
    const notes: string[] = [];
    for (const mode of ['light', 'dark'] as ModeId[]) {
      if (spec.against && min !== undefined) {
        const bg = resolved.get(spec.against)?.[mode];
        if (!bg) throw new Error(`${spec.name} is drawn on ${spec.against}, which must be defined first`);
        const bgHex = hexOf(bg);
        const res = fix(modes[mode], bgHex, min);
        if (res.moved) notes.push(`${mode}: ${modes[mode]} → ${res.name} to reach ${min}:1 on ${spec.against}`);
        modes[mode] = res.name;
        contrast[mode] = round2(contrastRatio(hexOf(res.name), bgHex));
      }
    }
    resolved.set(spec.name, modes);
    tokens.push({
      name: spec.name,
      usage: spec.usage,
      modes,
      ...(spec.against ? { against: spec.against } : {}),
      ...(Object.keys(contrast).length ? { contrast } : {}),
      ...(notes.length ? { rationale: notes.join('; ') } : {}),
    });
  }

  // Actions carry text: if on-action text fails, darken/lighten the action itself.
  const onAction = tokens.find((t) => t.name === 'on-action/primary');
  const action = tokens.find((t) => t.name === 'action/primary');
  if (onAction && action) {
    for (const mode of ['light', 'dark'] as ModeId[]) {
      const textHex = hexOf(onAction.modes[mode]);
      if ((onAction.contrast?.[mode] ?? 0) >= 4.5) continue;
      const [ramp, stepStr] = action.modes[mode].split('.') as [string, string];
      const steps = [...RAMP_STEPS] as number[];
      let i = steps.indexOf(Number(stepStr));
      const dir = mode === 'light' ? 1 : -1;
      while (i + dir >= 0 && i + dir < steps.length) {
        i += dir;
        const cand = `${ramp}.${steps[i]}`;
        if (contrastRatio(textHex, hexOf(cand)) >= 4.5) {
          action.rationale = [action.rationale, `${mode}: ${action.modes[mode]} → ${cand} so on-action text reaches 4.5:1`].filter(Boolean).join('; ');
          action.modes[mode] = cand;
          const pageBg = resolved.get('surface/page')?.[mode];
          if (pageBg) action.contrast = { ...action.contrast, [mode]: round2(contrastRatio(hexOf(cand), hexOf(pageBg))) };
          onAction.contrast = { ...onAction.contrast, [mode]: round2(contrastRatio(textHex, hexOf(cand))) };
          break;
        }
      }
    }
  }

  return { tokens, extraPrimitives: extra };
}

/** Resolves a semantic token to hex for a mode. */
export function resolveSemantic(token: SemanticToken, mode: ModeId, primitives: PrimitiveToken[]): string {
  const p = primitives.find((x) => x.name === token.modes[mode]);
  if (!p) throw new Error(`Unresolved primitive ${token.modes[mode]} for ${token.name}`);
  return p.hex;
}
