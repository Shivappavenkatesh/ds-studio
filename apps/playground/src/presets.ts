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
}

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
    sources: [
      { id: 'src-book', kind: 'pdf', name: `${s.client} brand guidelines`, rank: 1 },
      { id: 'src-web', kind: 'url', name: 'Client website', rank: 2 },
    ],
    signals: [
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
