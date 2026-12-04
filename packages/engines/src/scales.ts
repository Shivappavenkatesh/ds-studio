/**
 * Space, shape and motion derived from Brand DNA personality, plus per-channel
 * minimum control heights. Every value carries a rationale that cites the DNA.
 */

import type { ChannelId, Personality, Scales } from '#model';

/** Minimum interactive heights (px-equivalent) per channel. */
export const CONTROL_HEIGHT: Partial<Record<ChannelId, number>> = {
  web: 40,
  desktop: 32,
  website: 48,
  ios: 44,
  android: 48,
  email: 44,
};

export function buildScales(p: Personality, channels: ChannelId[]): Scales {
  const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
  const control = clamp(Math.round((2 + p.formalFriendly * 0.1) / 2) * 2, 2, 12);
  const card = control + 4;
  const spacious = p.denseSpacious >= 50;
  const space = spacious ? [4, 8, 12, 16, 24, 32, 48, 64, 96] : [2, 4, 8, 12, 16, 24, 32, 48, 64];
  const baseMs = Math.round((260 - p.calmEnergetic * 1.2) / 10) * 10;
  const fastMs = Math.round((baseMs * 0.6) / 10) * 10;
  const easing = p.calmEnergetic >= 70 ? 'cubic-bezier(0.3, 0, 0, 1.15)' : 'cubic-bezier(0.2, 0, 0, 1)';

  const controlHeight: Partial<Record<ChannelId, number>> = {};
  for (const c of channels) {
    const h = CONTROL_HEIGHT[c];
    if (h !== undefined) controlHeight[c] = h;
  }

  return {
    spaceBase: 4,
    space,
    radius: { control, card, pill: 999 },
    controlHeight,
    motion: { fastMs, baseMs, easing },
    rationale: [
      `Radius ${control}/${card} ← Friendly ${p.formalFriendly}`,
      `${spacious ? '8pt rhythm, comfortable' : '4pt rhythm, compact'} ← Spacious ${p.denseSpacious}`,
      `Motion ${fastMs}/${baseMs}ms, ${p.calmEnergetic >= 70 ? 'slight overshoot' : 'ease-out, no bounce'} ← Energetic ${p.calmEnergetic}`,
    ],
  };
}
