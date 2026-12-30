/**
 * Agent 3's reading rules: what a brand book states, from its text, each fact with its page and the line it came from.
 *
 * Code only. It never invents a value: a colour is reported with the values the book prints, and a screen
 * value is filled in only from the book's own HEX or RGB. A colour the book gives only for print (CMYK) gets a
 * plain conversion that is marked as converted and sent to review; Pantone-only colours get no screen value.
 * Pages without text (pictures, scans) are listed, not guessed: reading them needs an AI model.
 */

import type { PdfText } from './pdfText.ts';

/** Bumped when the reading rules change: the version is kept with each reading. */
export const READER_VERSION = '1';

export type ColorRole = 'primary' | 'secondary' | 'accent' | 'neutral';
export interface BookColor {
  name?: string;
  role?: ColorRole;
  page: number;
  /** The lines the values were read from, exactly as printed. */
  quote: string;
  hex?: string;
  rgb?: [number, number, number];
  cmyk?: [number, number, number, number];
  pantone?: string;
  /** The screen value: the book's HEX, else its RGB, else (marked converted) a plain CMYK conversion. */
  screen?: string;
  /** True when `screen` was worked out from CMYK rather than stated by the book. */
  converted?: boolean;
  /** The book's HEX and RGB for this colour disagree. */
  mismatch?: boolean;
  /** Other pages that print the same colour. */
  alsoOn?: number[];
}
export interface BookFont {
  family: string;
  /** Named in the book's text as a brand typeface. */
  stated: boolean;
  /** Embedded: the book itself is set in it. */
  embedded: boolean;
  role?: 'heading' | 'body';
  pages: number[];
  quote?: string;
}
export type RuleTopic = 'logo' | 'imagery' | 'tone';
export interface BookRule { topic: RuleTopic; page: number; text: string }
export interface BookRead {
  version: string;
  at: string;
  pages: number;
  /** Pages with no readable text: pictures, scans or outlined type. */
  noText: number[];
  colors: BookColor[];
  fonts: BookFont[];
  rules: BookRule[];
  /** Why the book couldn't be read. Set alone, with nothing else read. */
  problem?: string;
}

export const TOPIC_LABEL: Record<RuleTopic, string> = { logo: 'Logo', imagery: 'Imagery', tone: 'Tone of voice' };
export type Covers = 'colors' | 'fonts' | RuleTopic;
export const COVERS_LABEL: Record<Covers, string> = { colors: 'brand colours', fonts: 'typefaces', logo: 'logo rules', imagery: 'imagery or photography', tone: 'tone of voice' };

// ---------------------------------------------------------------- colours
const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
export const rgbHex = ([r, g, b]: [number, number, number]) => `#${hex2(r)}${hex2(g)}${hex2(b)}`.toUpperCase();
/** The plain formula, with no colour profile: good enough to compare, never to ship without the brand lead's say. */
export const cmykHex = ([c, m, y, k]: [number, number, number, number]) => rgbHex([255 * (1 - c / 100) * (1 - k / 100), 255 * (1 - m / 100) * (1 - k / 100), 255 * (1 - y / 100) * (1 - k / 100)]);
const N = String.raw`(\d{1,3}(?:[.,]\d+)?)`;
const SEP = String.raw`\s*[,/|;]?\s*`;
const RE = {
  hex: /(?:#|\bhex(?:adecimal)?\b\s*:?\s*#?)\s?([0-9a-f]{6}|[0-9a-f]{3})\b/gi,
  rgbList: new RegExp(String.raw`\b(?:RGB|sRGB)\b\s*:?\s*\(?\s*${N}${SEP}${N}${SEP}${N}`, 'gi'),
  rgbLetters: new RegExp(String.raw`\bR\s*:?\s*${N}${SEP}G\s*:?\s*${N}${SEP}B\s*:?\s*${N}\b`, 'g'),
  cmykList: new RegExp(String.raw`\bCMYK\b\s*:?\s*\(?\s*${N}%?${SEP}${N}%?${SEP}${N}%?${SEP}${N}%?`, 'gi'),
  cmykLetters: new RegExp(String.raw`\bC\s*:?\s*${N}%?${SEP}M\s*:?\s*${N}%?${SEP}Y\s*:?\s*${N}%?${SEP}K\s*:?\s*${N}%?`, 'g'),
  pantone: /\b(?:PANTONE|Pantone|PMS)®?\s*(\d{3,5}(?:\s?(?:C|U|CP|UP|M)\b)?|[A-Z][a-z]+(?:\s[A-Z][a-z]+)?(?:\s\d{1,2})?\s(?:C|U)\b)/g,
};
const num = (s: string) => Number(s.replace(',', '.'));
interface Values { hex?: string; rgb?: [number, number, number]; cmyk?: [number, number, number, number]; pantone?: string; firstAt: number }
/** Every colour value printed on one line. */
function valuesIn(line: string): Values | null {
  const v: Values = { firstAt: Infinity };
  const at = (i: number) => { v.firstAt = Math.min(v.firstAt, i); };
  for (const m of line.matchAll(RE.hex)) {
    const h = (m[1] as string).toUpperCase();
    v.hex ??= `#${h.length === 3 ? h.split('').map((c) => c + c).join('') : h}`;
    at(m.index ?? 0);
  }
  for (const re of [RE.rgbList, RE.rgbLetters]) {
    for (const m of line.matchAll(re)) {
      const t = [num(m[1] as string), num(m[2] as string), num(m[3] as string)] as [number, number, number];
      if (t.every((x) => x >= 0 && x <= 255 && Number.isInteger(x))) { v.rgb ??= t; at(m.index ?? 0); }
    }
  }
  for (const re of [RE.cmykList, RE.cmykLetters]) {
    for (const m of line.matchAll(re)) {
      const t = [num(m[1] as string), num(m[2] as string), num(m[3] as string), num(m[4] as string)] as [number, number, number, number];
      if (t.every((x) => x >= 0 && x <= 100)) { v.cmyk ??= t; at(m.index ?? 0); }
    }
  }
  for (const m of line.matchAll(RE.pantone)) { v.pantone ??= (m[1] as string).replace(/\s+/g, ' ').trim(); at(m.index ?? 0); }
  return v.firstAt === Infinity ? null : v;
}
const ROLE: [RegExp, ColorRole][] = [
  [/\b(primary|core|main|master)\b/i, 'primary'],
  [/\b(secondary|supporting|complementary)\b/i, 'secondary'],
  [/\b(accent|highlight|tertiary)\b/i, 'accent'],
  [/\b(neutral|neutrals|greys?|grays?)\b/i, 'neutral'],
];
const roleIn = (line: string): ColorRole | undefined => ROLE.find(([re]) => re.test(line))?.[1];
const COLOR_HEAD = /\b(colou?rs?|palette)\b/i;
/** A short line that reads like a colour's name: a few words, no sentence. */
const nameLike = (s: string) => {
  const t = s.trim().replace(/[:–—-]\s*$/, '');
  return t.length >= 2 && t.length <= 32 && t.split(/\s+/).length <= 4 && !/[.!?]$/.test(t) && /[A-Za-z]/.test(t) && !/\b(rgb|cmyk|hex|pantone|pms)\b/i.test(t) && !/^\d/.test(t) ? t : undefined;
};

function readColors(text: PdfText): BookColor[] {
  const out: BookColor[] = [];
  for (const p of text.pages) {
    let role: ColorRole | undefined;
    let cur: (BookColor & { lines: string[] }) | null = null;
    let lastName: string | undefined;
    const close = () => {
      if (cur) {
        const { lines, ...c } = cur;
        out.push({ ...c, quote: lines.join(' · ') });
      }
      cur = null;
    };
    for (const line of p.lines) {
      const v = valuesIn(line);
      if (!v) {
        close();
        if (COLOR_HEAD.test(line) || line.length < 40) role = roleIn(line) ?? role;
        lastName = nameLike(line);
        continue;
      }
      const before = nameLike(line.slice(0, v.firstAt));
      const clash = cur && ((v.hex && cur.hex) || (v.rgb && cur.rgb) || (v.cmyk && cur.cmyk) || (v.pantone && cur.pantone));
      if (!cur || clash || before) {
        close();
        const name = before ?? lastName;
        cur = { page: p.n, lines: [], quote: '', ...(name ? { name } : {}), ...(role ? { role } : {}) };
        lastName = undefined;
      }
      const c = cur as BookColor & { lines: string[] };
      c.lines.push(line);
      if (v.hex) c.hex ??= v.hex;
      if (v.rgb) c.rgb ??= v.rgb;
      if (v.cmyk) c.cmyk ??= v.cmyk;
      if (v.pantone) c.pantone ??= v.pantone;
    }
    close();
  }
  for (const c of out) {
    if (c.hex) c.screen = c.hex;
    else if (c.rgb) c.screen = rgbHex(c.rgb);
    else if (c.cmyk) { c.screen = cmykHex(c.cmyk); c.converted = true; }
    if (c.hex && c.rgb && dist(c.hex, rgbHex(c.rgb)) > 8) c.mismatch = true;
  }
  // the same colour on several pages: keep the first, note the others
  const kept: BookColor[] = [];
  for (const c of out) {
    const key = c.screen ?? `pms:${c.pantone}`;
    const twin = kept.find((k) => (k.screen ?? `pms:${k.pantone}`) === key && !c.converted === !k.converted);
    if (twin) {
      if (twin.page !== c.page && !(twin.alsoOn ?? []).includes(c.page)) (twin.alsoOn ??= []).push(c.page);
      twin.name ??= c.name;
      twin.role ??= c.role;
    } else kept.push(c);
  }
  return kept;
}
const rgbOf = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const dist = (a: string, b: string) => {
  const x = rgbOf(a);
  const y = rgbOf(b);
  return Math.max(...x.map((v, i) => Math.abs(v - (y[i] as number))));
};

// ---------------------------------------------------------------- typefaces
/** Families a brand book is likely to name. Matched as whole words; anything embedded in the book is matched too. */
const KNOWN = ['Helvetica Neue', 'Helvetica', 'Arial', 'Inter', 'Roboto', 'Roboto Slab', 'Open Sans', 'Lato', 'Montserrat', 'Source Sans Pro', 'Source Sans 3', 'Source Serif', 'Noto Sans', 'Noto Serif', 'Gotham', 'Futura', 'Frutiger', 'Univers', 'Myriad Pro', 'Proxima Nova', 'Avenir Next', 'Avenir', 'Garamond', 'EB Garamond', 'Georgia', 'Times New Roman', 'Playfair Display', 'Lora', 'Merriweather', 'Poppins', 'Nunito Sans', 'Nunito', 'Raleway', 'Work Sans', 'IBM Plex Sans', 'IBM Plex Serif', 'DIN', 'DIN Pro', 'Graphik', 'Circular', 'Gill Sans', 'Calibri', 'Segoe UI', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Fira Sans', 'PT Sans', 'PT Serif', 'Libre Baskerville', 'Baskerville', 'Rubik', 'Manrope', 'DM Sans', 'Mulish', 'Karla', 'Barlow', 'Oswald', 'Quicksand', 'Ubuntu', 'Cabin', 'Libre Franklin', 'Franklin Gothic', 'Akzidenz-Grotesk', 'Neue Haas Grotesk', 'Aktiv Grotesk', 'Museo Sans', 'Brandon Grotesque', 'Sofia Pro', 'Benton Sans', 'Whitney', 'Minion Pro', 'Caslon', 'Bodoni', 'Didot', 'Sabon', 'Plus Jakarta Sans', 'Outfit', 'Figtree', 'Sora', 'Lexend'];
const TYPE_HEAD = /\b(typeface|typefaces|typography|type family|font|fonts|type ?setting)\b/i;
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function readFonts(text: PdfText): BookFont[] {
  const embedded = new Map(text.fonts.map((f) => [f.family.toLowerCase(), f]));
  const names = [...new Set([...text.fonts.map((f) => f.family), ...KNOWN])].filter((f) => f.length >= 3).sort((a, b) => b.length - a.length);
  const stated = new Map<string, BookFont>();
  for (const p of text.pages) {
    if (!p.lines.some((l) => TYPE_HEAD.test(l))) continue;
    let role: BookFont['role'];
    for (const line of p.lines) {
      if (/\b(head(ing|line)s?|display|titles?)\b/i.test(line)) role = 'heading';
      else if (/\b(body|copy|paragraphs?|running text|text type)\b/i.test(line)) role = 'body';
      let rest = line;
      for (const f of names) {
        const re = new RegExp(`(^|[^A-Za-z])${escRe(f)}(?![A-Za-z])`);
        if (!re.test(rest)) continue;
        rest = rest.replace(re, '$1');
        const key = f.toLowerCase();
        const have = stated.get(key);
        if (have) {
          if (!have.pages.includes(p.n)) have.pages.push(p.n);
          have.role ??= role;
          continue;
        }
        stated.set(key, { family: embedded.get(key)?.family ?? f, stated: true, embedded: embedded.has(key), pages: [p.n], quote: line, ...(role ? { role } : {}) });
      }
    }
  }
  const out = [...stated.values()];
  for (const f of text.fonts) if (!stated.has(f.family.toLowerCase())) out.push({ family: f.family, stated: false, embedded: true, pages: f.pages.slice(0, 12) });
  return out;
}

// ---------------------------------------------------------------- logo, imagery and tone rules
const TOPIC: Record<RuleTopic, RegExp> = {
  logo: /\b(logo|logos|logotype|wordmark|brandmark|brand mark|symbol|clear ?space|exclusion zone|minimum size)\b/i,
  imagery: /\b(photograph(y|s|ic)?|imagery|images?|pictures?|illustrations?|iconography)\b/i,
  tone: /\b(tone of voice|our voice|tone|voice|writing|we write|copywriting|language)\b/i,
};
const CUE = /\b(always|never|do not|don[’']t|avoid|must|should|only|minimum|at least|clear ?space|exclusion|make sure|keep|use|we are|we sound|be )\b/i;
/** Lines joined into sentences: PDFs break paragraphs at every line end. */
function sentences(lines: string[]): string[] {
  const paras: string[] = [];
  for (const l of lines) {
    const prev = paras[paras.length - 1];
    if (prev !== undefined && !/[.!?:]$/.test(prev) && /^[a-z(]/.test(l)) paras[paras.length - 1] = `${prev} ${l}`;
    else paras.push(l);
  }
  return paras.flatMap((p) => p.split(/(?<=[.!?])\s+(?=[A-Z“"‘'])/)).map((x) => x.trim()).filter(Boolean);
}
const MAX_RULES = 12;
function readRules(text: PdfText): BookRule[] {
  const out: BookRule[] = [];
  const count: Record<RuleTopic, number> = { logo: 0, imagery: 0, tone: 0 };
  for (const p of text.pages) {
    const all = p.lines.join(' ');
    const score = (t: RuleTopic) => (all.match(new RegExp(TOPIC[t].source, 'gi')) ?? []).length;
    const ranked = (Object.keys(TOPIC) as RuleTopic[]).map((t) => [t, score(t)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
    const main = ranked[0]?.[0];
    if (!main) continue;
    // a short line naming a topic is a heading: the lines under it belong to that topic
    const segs: { topic: RuleTopic; lines: string[] }[] = [];
    for (const l of p.lines) {
      const head = l.length <= 40 && !/[.!?]$/.test(l) ? (Object.keys(TOPIC) as RuleTopic[]).find((t) => TOPIC[t].test(l)) : undefined;
      if (head || !segs.length) segs.push({ topic: head ?? main, lines: [] });
      if (!head) (segs[segs.length - 1] as { lines: string[] }).lines.push(l);
    }
    for (const seg of segs) {
      for (const s of sentences(seg.lines)) {
        if (s.length < 20 || s.length > 260 || !CUE.test(s) || valuesIn(s)) continue;
        const topic = seg.topic;
        if (count[topic] >= MAX_RULES || out.some((r) => r.text === s)) continue;
        count[topic]++;
        out.push({ topic, page: p.n, text: s });
      }
    }
  }
  return out;
}

/** What one brand book states, from its text. */
export function readBook(text: PdfText, at = new Date().toISOString()): BookRead {
  if (text.problem) return { version: READER_VERSION, at, pages: text.pages.length, noText: [], colors: [], fonts: [], rules: [], problem: text.problem };
  return {
    version: READER_VERSION,
    at,
    pages: text.pages.length,
    noText: text.pages.filter((p) => !p.lines.join('').trim()).map((p) => p.n),
    colors: readColors(text),
    fonts: readFonts(text),
    rules: readRules(text),
  };
}

/** What the book doesn't cover, in the order a brand lead would check. */
export function notCovered(r: BookRead): Covers[] {
  if (r.problem) return [];
  const out: Covers[] = [];
  if (!r.colors.length) out.push('colors');
  if (!r.fonts.some((f) => f.stated)) out.push('fonts');
  for (const t of ['logo', 'imagery', 'tone'] as const) if (!r.rules.some((x) => x.topic === t)) out.push(t);
  return out;
}

/** "6 colours · 2 typefaces · 9 rules", for a book row and the log. */
export function bookLine(r: BookRead): string {
  const k = (x: number, w: string) => `${x} ${w}${x === 1 ? '' : 's'}`;
  return [k(r.colors.length, 'colour'), k(r.fonts.filter((f) => f.stated).length, 'typeface'), k(r.rules.length, 'rule')].join(' · ');
}

/** "3, 5–8, 12" */
export function pageRanges(ns: number[]): string {
  const xs = [...new Set(ns)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < xs.length; i++) {
    const a = xs[i] as number;
    let b = a;
    while (xs[i + 1] === b + 1) b = xs[++i] as number;
    out.push(b > a ? `${a}–${b}` : `${a}`);
  }
  return out.join(', ');
}

/** The colour's values as printed, in one line. */
export const valuesLine = (c: BookColor) => [c.pantone ? `Pantone ${c.pantone}` : '', c.cmyk ? `CMYK ${c.cmyk.join('/')}` : '', c.rgb ? `RGB ${c.rgb.join('/')}` : '', c.hex ?? ''].filter(Boolean).join(' · ');
