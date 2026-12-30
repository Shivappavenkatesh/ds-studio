/** Playground state and fictional sample brands. */

import type { ChannelId } from '#model';
import type { BrandInput } from '#pipeline';

export interface PlayState {
  preset: string;
  client: string;
  project: string;
  summary: string;
  channels: ChannelId[];
  primary: ChannelId;
  colors: { primary: string; accent: string; neutral: string; ink: string };
  /** What the client's website uses for the primary color (a second, lower-ranked source). */
  webPrimary: string;
  fonts: { display: string; displayMin: number; displayLicense: 'ok' | 'needs-client' | 'unknown'; ui: string; email: string };
  personality: { formalFriendly: number; calmEnergetic: number; classicModern: number; denseSpacious: number };
  typeBase: number;
  typeRatio: number;
  chroma: 'natural' | 'vivid' | 'muted';
  neutralTint: number;
  resolutions: Record<string, string>;
  allowFailures: boolean;
  /** Address of the client website (the rank-2 source). */
  siteUrl?: string;
  /** The uploaded brand guidelines file (the rank-1 source). */
  bookFile?: FileMeta;
  /** Further sources the designer added: brand books, sites, old UI kits, inspirations. */
  sources?: ExtraSource[];
}

export interface FileMeta {
  name: string;
  size: number;
  type: string;
}

export type ExtraKind = 'brandbook' | 'website' | 'uikit' | 'inspiration';

/** What an inspiration is liked for. */
export const LIKES = ['Color', 'Typography', 'Layout', 'Imagery', 'Motion', 'Tone'] as const;

export interface ExtraSource {
  id: string;
  kind: ExtraKind;
  /** File name, page title or URL host: how the source is listed. */
  name: string;
  url?: string;
  file?: FileMeta;
  /** Small image preview (data URL) for uploaded images. */
  thumb?: string;
  /** Designer's note: context, or what the client likes about an inspiration. */
  note?: string;
  likes?: string[];
  /** Values read from the source. Phase 0: typed by the designer; Phase 1: extracted. */
  signals?: { primary?: string; accent?: string; display?: string; ui?: string };
}

const MODEL_KIND = { brandbook: 'pdf', website: 'url', uikit: 'uikit', inspiration: 'inspiration' } as const;
const BASE_CONFIDENCE = { brandbook: 0.9, website: 0.8, uikit: 0.7, inspiration: 0 } as const;

/**
 * Trust order of every source. The brand book and the client website keep ranks 1 and 2;
 * added brand sources follow in the order the designer set. Inspirations are listed after
 * every brand source: they never supply brand values.
 */
export function rankedSources(s: PlayState): { id: string; kind: ExtraKind; name: string; rank: number | null; extra?: ExtraSource }[] {
  const extra = s.sources ?? [];
  let next = 3;
  return [
    { id: 'src-book', kind: 'brandbook' as const, name: s.bookFile?.name ?? `${s.client} brand guidelines`, rank: 1 },
    { id: 'src-web', kind: 'website' as const, name: s.siteUrl ? hostOf(s.siteUrl) : 'Client website', rank: 2 },
    ...extra.filter((x) => x.kind !== 'inspiration').map((x) => ({ id: x.id, kind: x.kind, name: x.name, rank: next++, extra: x })),
    ...extra.filter((x) => x.kind === 'inspiration').map((x) => ({ id: x.id, kind: x.kind, name: x.name, rank: null, extra: x })),
  ];
}

/** "Acme brand guidelines · rank 1": how a conflict candidate says where it came from. */
export function sourceLabel(s: PlayState, id: string): string {
  const x = rankedSources(s).find((r) => r.id === id);
  return x ? `${x.name}${x.rank ? ` · rank ${x.rank}` : ''}` : id;
}

/** A typed link as an http(s) URL ("acme.com" → "https://acme.com/"), or null if it is not a web address. */
export function normalizeUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.href : null;
  } catch {
    return null;
  }
}

/** "figma.com/file/abc…" — a link short enough to list. */
export function shortUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname === '/' ? '' : u.pathname.replace(/\/$/, '');
    const s = u.host.replace(/^www\./, '') + path;
    return s.length > 48 ? `${s.slice(0, 47)}…` : s;
  } catch {
    return url;
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(/^[a-z]+:\/\//i.test(url) ? url : `https://${url}`).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const HEX = /^#[0-9A-F]{6}$/i;

export const CHANNEL_OPTIONS: { id: ChannelId; label: string; ready: boolean }[] = [
  { id: 'web', label: 'Web app', ready: true },
  { id: 'website', label: 'Website', ready: true },
  { id: 'desktop', label: 'Desktop', ready: true },
  { id: 'ios', label: 'iOS', ready: true },
  { id: 'android', label: 'Android', ready: true },
  { id: 'email', label: 'Email', ready: true },
  { id: 'icva', label: 'iCVA', ready: false },
];

export const PRESETS: Record<string, PlayState> = {
  acme: {
    preset: 'acme',
    client: 'Acme Health',
    project: 'Design system 1.0',
    summary: 'Warm, assured healthcare. Calm surfaces, one confident blue for action, orange used sparingly.',
    channels: ['web', 'ios', 'android', 'website', 'email'],
    primary: 'web',
    colors: { primary: '#2B59C3', accent: '#E86F14', neutral: '#F4EFE8', ink: '#1D2433' },
    webPrimary: '#2D5BC5',
    fonts: { display: 'Fraunces', displayMin: 24, displayLicense: 'needs-client', ui: 'Inter', email: 'Arial' },
    personality: { formalFriendly: 65, calmEnergetic: 30, classicModern: 70, denseSpacious: 62 },
    typeBase: 16,
    typeRatio: 1.25,
    chroma: 'natural',
    neutralTint: 0.02,
    resolutions: {},
    allowFailures: false,
  },
  northwind: {
    preset: 'northwind',
    client: 'Northwind Bank',
    project: 'Banking design system',
    summary: 'Precise, trustworthy retail banking. Dense data, restrained color, teal for positive money moments.',
    channels: ['web', 'desktop', 'email'],
    primary: 'web',
    colors: { primary: '#1F3A68', accent: '#00A3A1', neutral: '#F2F4F7', ink: '#0B1B33' },
    webPrimary: '#22406F',
    fonts: { display: 'Source Serif 4', displayMin: 24, displayLicense: 'ok', ui: 'IBM Plex Sans', email: 'Arial' },
    personality: { formalFriendly: 25, calmEnergetic: 20, classicModern: 45, denseSpacious: 35 },
    typeBase: 15,
    typeRatio: 1.2,
    chroma: 'muted',
    neutralTint: 0.01,
    resolutions: {},
    allowFailures: false,
  },
  lumen: {
    preset: 'lumen',
    client: 'Lumen Retail',
    project: 'Commerce design system',
    summary: 'Bold, playful fashion retail. Big headlines, saturated magenta, sunny yellow for deals.',
    channels: ['website', 'web', 'ios', 'android', 'email'],
    primary: 'website',
    colors: { primary: '#C2185B', accent: '#FFC400', neutral: '#FFF8F0', ink: '#2A1A12' },
    webPrimary: '#E91E63',
    fonts: { display: 'Poppins', displayMin: 20, displayLicense: 'ok', ui: 'Inter', email: 'Arial' },
    personality: { formalFriendly: 85, calmEnergetic: 80, classicModern: 85, denseSpacious: 55 },
    typeBase: 16,
    typeRatio: 1.333,
    chroma: 'vivid',
    neutralTint: 0.03,
    resolutions: {},
    allowFailures: false,
  },
};

export const PRESET_LABELS: Record<string, string> = { acme: 'Acme Health', northwind: 'Northwind Bank', lumen: 'Lumen Retail (has a conflict)' };

/** Turns playground state into the same intake input the CLI and the product use. */
export function toInput(s: PlayState): BrandInput {
  const cite = (ref: string) => ({ source: `${s.client} brand guidelines`, ref });
  return {
    project: { id: `${s.preset}-playground`, tenantId: 'playground', name: s.project, client: s.client, channels: s.channels.map((id) => ({ id, primary: id === s.primary })) },
    designer: 'you',
    sources: rankedSources(s).map((x, i) => ({ id: x.id, kind: MODEL_KIND[x.kind], name: x.name, rank: x.rank ?? 100 + i })),
    signals: [
      ...(s.sources ?? []).flatMap((x) => {
        if (x.kind === 'inspiration' || !x.signals) return [];
        const c = BASE_CONFIDENCE[x.kind];
        const citation = { source: x.name };
        const out = [];
        for (const role of ['primary', 'accent'] as const) {
          const v = x.signals[role];
          if (v && HEX.test(v)) out.push({ id: `${x.id}-${role}`, sourceId: x.id, type: 'color' as const, role, value: v.toUpperCase(), confidence: c, citation });
        }
        for (const role of ['display', 'ui'] as const) {
          const v = x.signals[role]?.trim();
          if (v) out.push({ id: `${x.id}-${role}`, sourceId: x.id, type: 'font' as const, role, value: v, confidence: c, citation });
        }
        return out;
      }),
      { id: 'c1', sourceId: 'src-book', type: 'color', role: 'primary', value: s.colors.primary, confidence: 0.95, citation: cite('p.12') },
      { id: 'c2', sourceId: 'src-web', type: 'color', role: 'primary', value: s.webPrimary, confidence: 0.8 },
      { id: 'c3', sourceId: 'src-book', type: 'color', role: 'accent', value: s.colors.accent, confidence: 0.95, citation: cite('p.14') },
      { id: 'c4', sourceId: 'src-book', type: 'color', role: 'neutral', value: s.colors.neutral, confidence: 0.9, citation: cite('p.13') },
      { id: 'c5', sourceId: 'src-book', type: 'color', role: 'ink', value: s.colors.ink, confidence: 0.9, citation: cite('p.13') },
      { id: 'f1', sourceId: 'src-book', type: 'font', role: 'display', value: s.fonts.display, confidence: 0.95, citation: cite('p.18') },
      { id: 'f2', sourceId: 'src-book', type: 'font', role: 'ui', value: s.fonts.ui, confidence: 0.95, citation: cite('p.18') },
    ],
    resolutions: s.resolutions,
    dna: {
      summary: s.summary,
      personality: s.personality,
      constraints: ['WCAG AA everywhere'],
      typefaces: [
        { role: 'display', fallbacks: ['Georgia', 'serif'], license: s.fonts.displayLicense, minSize: s.fonts.displayMin },
        { role: 'ui', fallbacks: ['Arial', 'sans-serif'], license: 'ok' },
        { role: 'email', family: s.fonts.email, fallbacks: ['Helvetica', 'sans-serif'], license: 'ok' },
      ],
    },
    foundations: { typeBase: s.typeBase, typeRatio: s.typeRatio, chroma: s.chroma, neutralTint: s.neutralTint },
  };
}
