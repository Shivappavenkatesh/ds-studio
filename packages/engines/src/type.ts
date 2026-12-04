/**
 * Type engine: one modular scale, translated per channel.
 *   web      → rem            ios     → nearest Dynamic Type style (pt)
 *   android  → sp             website → larger display ratio (px)
 *   email    → px, capped, email-safe family
 *   desktop  → px
 * Channels without an adapter yet are skipped and reported.
 */

import type { ChannelId, ChannelTypeValue, Typeface, TypeRole, TypeToken } from '#model';

interface TokenDef {
  name: string;
  role: TypeRole;
  /** Exponent on the scale ratio relative to the base size. */
  exp: number;
  weight: number;
  tracking: number;
}

export const TYPE_TOKENS: TokenDef[] = [
  { name: 'display/lg', role: 'display', exp: 4, weight: 600, tracking: -1.5 },
  { name: 'heading/1', role: 'heading', exp: 3, weight: 600, tracking: -1 },
  { name: 'heading/2', role: 'heading', exp: 2, weight: 600, tracking: -0.5 },
  { name: 'heading/3', role: 'heading', exp: 1, weight: 600, tracking: 0 },
  { name: 'body/lg', role: 'body', exp: 0.5, weight: 400, tracking: 0 },
  { name: 'body/md', role: 'body', exp: 0, weight: 400, tracking: 0 },
  { name: 'label/md', role: 'label', exp: -0.5, weight: 500, tracking: 0.5 },
  { name: 'caption', role: 'caption', exp: -1, weight: 400, tracking: 1 },
];

/** Apple Dynamic Type (default "Large" content size): style → [size, leading] in pt. */
export const IOS_DYNAMIC_TYPE: [string, number, number][] = [
  ['Large Title', 34, 41],
  ['Title 1', 28, 34],
  ['Title 2', 22, 28],
  ['Title 3', 20, 25],
  ['Body', 17, 22],
  ['Callout', 16, 21],
  ['Subheadline', 15, 20],
  ['Footnote', 13, 18],
  ['Caption 1', 12, 16],
  ['Caption 2', 11, 13],
];

export const SUPPORTED_TYPE_CHANNELS: ChannelId[] = ['web', 'desktop', 'website', 'ios', 'android', 'email'];

export interface TypeOptions {
  base: number;
  ratio: number;
  typefaces: Typeface[];
  channels: ChannelId[];
  /** Display ratio used for marketing websites (bigger headlines). */
  websiteRatio?: number;
  /** Max size allowed in email. */
  emailMax?: number;
}

export interface TypeResult {
  tokens: TypeToken[];
  skippedChannels: ChannelId[];
}

const evenRound = (x: number) => (x > 12 ? Math.round(x / 2) * 2 : Math.round(x));
const toGrid = (x: number, grid = 4) => Math.round(x / grid) * grid;

function lineHeight(role: TypeRole, size: number): number {
  const r = role === 'display' || role === 'heading' ? 1.2 : role === 'label' ? 1.4 : role === 'caption' ? 1.34 : 1.5;
  return Math.max(size + 2, toGrid(size * r));
}

/** Design-token → iOS text style, the way iOS designers map them (Body is the platform default). */
const IOS_STYLE_FOR: Record<string, string> = {
  'display/lg': 'Large Title',
  'heading/1': 'Title 1',
  'heading/2': 'Title 2',
  'heading/3': 'Title 3',
  'body/lg': 'Body',
  'body/md': 'Body',
  'label/md': 'Subheadline',
  caption: 'Caption 1',
};

function familyFor(role: TypeRole, size: number, faces: Typeface[], channel: ChannelId): string {
  const find = (r: Typeface['role']) => faces.find((f) => f.role === r);
  if (channel === 'email') return (find('email') ?? find('ui'))?.family ?? 'Arial';
  const display = find('display');
  const ui = find('ui');
  if ((role === 'display' || role === 'heading') && display && size >= (display.minSize ?? 0)) return display.family;
  return ui?.family ?? 'Inter';
}

function iosStyle(tokenName: string, size: number): [string, number, number] {
  const mapped = IOS_DYNAMIC_TYPE.find(([n]) => n === IOS_STYLE_FOR[tokenName]);
  if (mapped) return mapped;
  // Unknown tokens fall back to the nearest size.
  return IOS_DYNAMIC_TYPE.reduce((best, cur) => (Math.abs(cur[1] - size) < Math.abs(best[1] - size) ? cur : best));
}

export function buildTypeScale(opts: TypeOptions): TypeResult {
  const skipped = opts.channels.filter((c) => !SUPPORTED_TYPE_CHANNELS.includes(c));
  const channels = opts.channels.filter((c) => SUPPORTED_TYPE_CHANNELS.includes(c));
  const webRatio = opts.websiteRatio ?? Math.max(opts.ratio, 1.333);
  const emailMax = opts.emailMax ?? 32;

  const tokens = TYPE_TOKENS.map((def): TypeToken => {
    const baseSize = evenRound(opts.base * Math.pow(opts.ratio, def.exp));
    const perChannel: Partial<Record<ChannelId, ChannelTypeValue>> = {};
    for (const ch of channels) {
      let size = baseSize;
      let lh = lineHeight(def.role, size);
      let unit: ChannelTypeValue['unit'] = 'px';
      let display = `${size}px`;
      let platformStyle: string | undefined;
      switch (ch) {
        case 'web':
          unit = 'rem';
          display = `${+(size / 16).toFixed(3)}rem`;
          break;
        case 'ios': {
          const [style, s, l] = iosStyle(def.name, size);
          size = s;
          lh = l;
          unit = 'pt';
          display = `${s}pt`;
          platformStyle = style;
          break;
        }
        case 'android':
          unit = 'sp';
          display = `${size}sp`;
          break;
        case 'website':
          if (def.exp > 0) {
            size = evenRound(opts.base * Math.pow(webRatio, def.exp));
            lh = lineHeight(def.role, size);
            display = `${size}px`;
          }
          break;
        case 'email':
          size = Math.min(emailMax, Math.max(13, size));
          lh = lineHeight(def.role, size);
          display = `${size}px`;
          break;
        default:
          break;
      }
      perChannel[ch] = { size, lineHeight: lh, unit, display, family: familyFor(def.role, size, opts.typefaces, ch), ...(platformStyle ? { platformStyle } : {}) };
    }
    return { name: def.name, role: def.role, weight: def.weight, tracking: def.tracking, perChannel };
  });

  return { tokens, skippedChannels: skipped };
}
