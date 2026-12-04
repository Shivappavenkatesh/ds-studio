/**
 * Color engine: sRGB ⇄ OKLab/OKLCH, WCAG contrast, ΔE, gamut mapping and ramps.
 * Deterministic and dependency-free. The LLM never does color math.
 *
 * OKLab conversion matrices: Björn Ottosson, "A perceptual color space for image
 * processing" (2020), public domain.
 */

import type { PrimitiveToken } from '#model';

export type RGB = [number, number, number]; // 0–1, gamma-encoded sRGB
export type OKLab = [number, number, number];
export type OKLCH = [number, number, number]; // L 0–1, C ≥ 0, H degrees

// ---------- parsing ----------

export function normalizeHex(hex: string): string {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`Invalid hex color: ${hex}`);
  return '#' + h.toUpperCase();
}

export function hexToRgb(hex: string): RGB {
  const h = normalizeHex(hex).slice(1);
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const c = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0');
  return ('#' + c(r) + c(g) + c(b)).toUpperCase();
}

// ---------- sRGB ⇄ linear ----------

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

// ---------- OKLab ----------

export function rgbToOklab([R, G, B]: RGB): OKLab {
  const r = toLinear(R), g = toLinear(G), b = toLinear(B);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Returns linear-free gamma sRGB; values may fall outside 0–1 if out of gamut. */
export function oklabToRgbUnclamped([L, a, b]: OKLab): RGB {
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const enc = (x: number) => (x < 0 ? -fromLinear(-x) : fromLinear(x));
  return [enc(r), enc(g), enc(bb)];
}

export function oklabToOklch([L, a, b]: OKLab): OKLCH {
  const C = Math.sqrt(a * a + b * b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [L, C, C < 1e-6 ? 0 : H];
}

export function oklchToOklab([L, C, H]: OKLCH): OKLab {
  const rad = (H * Math.PI) / 180;
  return [L, C * Math.cos(rad), C * Math.sin(rad)];
}

export const hexToOklch = (hex: string): OKLCH => oklabToOklch(rgbToOklab(hexToRgb(hex)));

const EPS = 1e-4;
function inGamut([r, g, b]: RGB): boolean {
  return r >= -EPS && r <= 1 + EPS && g >= -EPS && g <= 1 + EPS && b >= -EPS && b <= 1 + EPS;
}

/** Converts OKLCH to hex, reducing chroma (keeping L and H) until it fits sRGB. */
export function oklchToHex(lch: OKLCH): string {
  const [L, C, H] = lch;
  const Lc = Math.min(1, Math.max(0, L));
  let rgb = oklabToRgbUnclamped(oklchToOklab([Lc, C, H]));
  if (inGamut(rgb)) return rgbToHex(rgb);
  let lo = 0, hi = C;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklabToRgbUnclamped(oklchToOklab([Lc, mid, H])))) lo = mid;
    else hi = mid;
  }
  rgb = oklabToRgbUnclamped(oklchToOklab([Lc, lo, H]));
  return rgbToHex(rgb);
}

// ---------- perceptual difference ----------

/** ΔE in OKLab, scaled ×100 so ~2 is "barely noticeable". */
export function deltaE(hexA: string, hexB: string): number {
  const [L1, a1, b1] = rgbToOklab(hexToRgb(hexA));
  const [L2, a2, b2] = rgbToOklab(hexToRgb(hexB));
  return Math.sqrt((L1 - L2) ** 2 + (a1 - a2) ** 2 + (b1 - b2) ** 2) * 100;
}

// ---------- WCAG 2.x contrast ----------

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(toLinear) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fg: string, bg: string): number {
  const a = relativeLuminance(fg), b = relativeLuminance(bg);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------- ramps ----------

export const RAMP_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type RampStep = (typeof RAMP_STEPS)[number];

/** Target OKLCH lightness per step before anchoring. */
const L_TARGETS = [0.97, 0.93, 0.87, 0.79, 0.7, 0.62, 0.54, 0.46, 0.38, 0.3, 0.24];

export type ChromaCurve = 'natural' | 'vivid' | 'muted';

export interface RampOptions {
  /** Force the anchor color onto this step. Default: the step whose lightness is closest. */
  anchorStep?: RampStep;
  /** Total hue rotation in degrees from lightest to darkest step. */
  hueShift?: number;
  curve?: ChromaCurve;
  /** Upper bound on chroma (used for neutrals). */
  maxChroma?: number;
  origin?: 'dna' | 'generated';
}

const CURVE_FACTOR: Record<ChromaCurve, number> = { natural: 1, vivid: 1.15, muted: 0.7 };
const chromaProfile = (t: number) => 0.3 + 0.7 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.92 + 0.04))), 0.8);

/**
 * Generates an 11-step ramp. The anchor (brand) color lands exactly on one step and is
 * marked pinned; other steps are perceptually spaced around it in OKLCH.
 */
export function generateRamp(name: string, anchorHex: string, opts: RampOptions = {}): PrimitiveToken[] {
  const anchor = normalizeHex(anchorHex);
  const [aL, aC, aH] = hexToOklch(anchor);
  const n = RAMP_STEPS.length;
  const ai = opts.anchorStep !== undefined
    ? RAMP_STEPS.indexOf(opts.anchorStep)
    : L_TARGETS.reduce((best, t, i) => (Math.abs(t - aL) < Math.abs((L_TARGETS[best] as number) - aL) ? i : best), 0);

  const offset = aL - (L_TARGETS[ai] as number);
  const span = Math.max(ai, n - 1 - ai) || 1;
  const Ls = L_TARGETS.map((t, i) => t + offset * Math.max(0, 1 - Math.abs(i - ai) / span));
  // keep strictly decreasing
  for (let i = 1; i < n; i++) if ((Ls[i] as number) >= (Ls[i - 1] as number) - 0.015) Ls[i] = (Ls[i - 1] as number) - 0.015;

  const tOf = (i: number) => i / (n - 1);
  const factor = CURVE_FACTOR[opts.curve ?? 'natural'];
  const baseProfile = chromaProfile(tOf(ai));

  return RAMP_STEPS.map((step, i): PrimitiveToken => {
    if (i === ai) {
      return { name: `${name}.${step}`, ramp: name, step, hex: anchor, oklch: [aL, aC, aH].map(round4) as OKLCH, origin: opts.origin ?? 'dna', pinned: true };
    }
    let C = (aC * chromaProfile(tOf(i))) / baseProfile * factor;
    if (opts.maxChroma !== undefined) C = Math.min(C, opts.maxChroma);
    const H = (aH + (opts.hueShift ?? 0) * (tOf(i) - tOf(ai)) + 360) % 360;
    const hex = oklchToHex([Ls[i] as number, C, H]);
    return { name: `${name}.${step}`, ramp: name, step, hex, oklch: hexToOklch(hex).map(round4) as OKLCH, origin: 'generated' };
  });
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;

/** Default hues for status ramps when the brand does not define them. */
export const STATUS_DEFAULTS: Record<'success' | 'warning' | 'danger' | 'info', string> = {
  success: '#2F8F5B',
  warning: '#B7791F',
  danger: '#C73838',
  info: '#2B7A9B',
};
