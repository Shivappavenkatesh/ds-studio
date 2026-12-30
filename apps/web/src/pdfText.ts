/**
 * Reads the text of a PDF, page by page, with no library: enough for a brand book's colour values, font names and rules.
 *
 * It reads plain and Flate-compressed objects, object streams, the page tree (with inherited resources), form
 * XObjects, and fonts with a ToUnicode map, a standard encoding or a /Differences list. It doesn't decrypt
 * protected files or read text drawn as pictures: those come back as a problem or as pages with no text, never as guesses.
 * Runs the same in the browser and in Node (DecompressionStream is in both).
 */

export interface PdfPage {
  /** 1-based, in reading order. */
  n: number;
  lines: string[];
}
export interface PdfText {
  pages: PdfPage[];
  /** Font families the book is set in, from the embedded font names, with the pages that use them. */
  fonts: { family: string; pages: number[] }[];
  /** Why nothing could be read, in plain words. */
  problem?: string;
}

// ---------------------------------------------------------------- values
type V = number | boolean | null | Name | Ref | Str | V[] | Dict;
interface Name { n: string }
interface Ref { r: number }
interface Str { s: string }
interface Dict { d: Record<string, V> }
const isName = (v: V | undefined): v is Name => !!v && typeof v === 'object' && 'n' in v;
const isRef = (v: V | undefined): v is Ref => !!v && typeof v === 'object' && 'r' in v;
const isStr = (v: V | undefined): v is Str => !!v && typeof v === 'object' && 's' in v;
const isDict = (v: V | undefined): v is Dict => !!v && typeof v === 'object' && 'd' in v;

const WS = new Set([0x00, 0x09, 0x0a, 0x0c, 0x0d, 0x20]);
const DELIM = new Set('()<>[]{}/%'.split('').map((c) => c.charCodeAt(0)));
const isWs = (c: number) => WS.has(c);
const isRegular = (c: number) => !isWs(c) && !DELIM.has(c);

type Tok = { v: V } | { p: '<<' | '>>' | '[' | ']' | '{' | '}' } | { k: string };
/** One token from `s` at `i`, or null at the end. */
function lex(s: string, i: number): [Tok, number] | null {
  const L = s.length;
  for (;;) {
    while (i < L && isWs(s.charCodeAt(i))) i++;
    if (i < L && s[i] === '%') {
      while (i < L && s[i] !== '\n' && s[i] !== '\r') i++;
      continue;
    }
    break;
  }
  if (i >= L) return null;
  const c = s[i] as string;
  if (c === '(') {
    let depth = 1;
    let out = '';
    i++;
    while (i < L && depth) {
      const ch = s[i] as string;
      if (ch === '\\') {
        const nx = s[i + 1] ?? '';
        i += 2;
        if (nx === 'n') out += '\n';
        else if (nx === 'r') out += '\r';
        else if (nx === 't') out += '\t';
        else if (nx === 'b') out += '\b';
        else if (nx === 'f') out += '\f';
        else if (nx === '\r') { if (s[i] === '\n') i++; }
        else if (nx === '\n') { /* line continuation */ }
        else if (/[0-7]/.test(nx)) {
          let oct = nx;
          while (oct.length < 3 && /[0-7]/.test(s[i] ?? '')) oct += s[i++];
          out += String.fromCharCode(parseInt(oct, 8) & 0xff);
        } else out += nx;
        continue;
      }
      if (ch === '(') depth++;
      else if (ch === ')' && --depth === 0) { i++; break; }
      out += ch;
      i++;
    }
    return [{ v: { s: out } }, i];
  }
  if (c === '<') {
    if (s[i + 1] === '<') return [{ p: '<<' }, i + 2];
    const end = s.indexOf('>', i);
    const hex = s.slice(i + 1, end < 0 ? L : end).replace(/[^0-9a-fA-F]/g, '');
    let out = '';
    for (let k = 0; k < hex.length; k += 2) out += String.fromCharCode(parseInt((hex.slice(k, k + 2) + '0').slice(0, 2), 16));
    return [{ v: { s: out } }, end < 0 ? L : end + 1];
  }
  if (c === '>') return [{ p: '>>' }, s[i + 1] === '>' ? i + 2 : i + 1];
  if (c === '[' || c === ']' || c === '{' || c === '}') return [{ p: c }, i + 1];
  if (c === '/') {
    let j = i + 1;
    while (j < L && isRegular(s.charCodeAt(j))) j++;
    return [{ v: { n: s.slice(i + 1, j).replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))) } }, j];
  }
  if (c === ')') return [{ k: ')' }, i + 1];
  let j = i;
  while (j < L && isRegular(s.charCodeAt(j))) j++;
  if (j === i) j = i + 1;
  const w = s.slice(i, j);
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) return [{ v: Number(w) }, j];
  if (w === 'true' || w === 'false') return [{ v: w === 'true' }, j];
  if (w === 'null') return [{ v: null }, j];
  return [{ k: w }, j];
}

/** One value (dict, array, ref or simple value) from `s` at `i`. */
function parseValue(s: string, i: number, first?: [Tok, number]): [V, number] | null {
  const t = first ?? lex(s, i);
  if (!t) return null;
  const [tok, j] = t;
  if ('p' in tok) {
    if (tok.p === '<<') {
      const d: Record<string, V> = {};
      let k = j;
      for (;;) {
        const kt = lex(s, k);
        if (!kt) return [{ d }, k];
        if ('p' in kt[0] && kt[0].p === '>>') return [{ d }, kt[1]];
        if (!('v' in kt[0]) || !isName(kt[0].v)) { k = kt[1]; continue; }
        const val = parseValue(s, kt[1]);
        if (!val) return [{ d }, kt[1]];
        d[kt[0].v.n] = val[0];
        k = val[1];
      }
    }
    if (tok.p === '[') {
      const a: V[] = [];
      let k = j;
      for (;;) {
        const it = lex(s, k);
        if (!it) return [a, k];
        if ('p' in it[0] && it[0].p === ']') return [a, it[1]];
        if ('k' in it[0] && it[0].k === 'R') {
          // `n g R` inside an array: fold the last two numbers into a ref
          const g = a.pop();
          const num = a.pop();
          if (typeof num === 'number' && typeof g === 'number') a.push({ r: num });
          k = it[1];
          continue;
        }
        const val = parseValue(s, k, it);
        if (!val) return [a, k];
        a.push(val[0]);
        k = val[1];
      }
    }
    return [null, j];
  }
  if ('k' in tok) return [null, j];
  if (typeof tok.v === 'number' && Number.isInteger(tok.v)) {
    // a ref: `n g R`
    const t2 = lex(s, j);
    if (t2 && 'v' in t2[0] && typeof t2[0].v === 'number') {
      const t3 = lex(s, t2[1]);
      if (t3 && 'k' in t3[0] && t3[0].k === 'R') return [{ r: tok.v }, t3[1]];
    }
  }
  return [tok.v, j];
}

// ---------------------------------------------------------------- bytes and streams
const latin1 = (b: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(b.subarray(i, i + 0x8000)));
  return s;
};
const bytesOf = (s: string): Uint8Array => {
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff;
  return b;
};
async function inflateWith(fmt: 'deflate' | 'deflate-raw', b: Uint8Array): Promise<Uint8Array | null> {
  const ds = new DecompressionStream(fmt);
  const w = ds.writable.getWriter();
  w.write(b as Uint8Array<ArrayBuffer>).catch(() => {});
  w.close().catch(() => {});
  const r = ds.readable.getReader();
  const parts: Uint8Array[] = [];
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      parts.push(value);
      n += value.length;
    }
  } catch {
    // trailing bytes after the compressed data are common: keep what was decoded
  }
  if (!n) return null;
  const out = new Uint8Array(n);
  let k = 0;
  for (const p of parts) { out.set(p, k); k += p.length; }
  return out;
}
const inflate = async (b: Uint8Array) => (await inflateWith('deflate', b)) ?? (await inflateWith('deflate-raw', b));

interface Obj { v: V; data?: string }

class Pdf {
  objs = new Map<number, Obj>();
  private decoded = new Map<number, Promise<string | null>>();
  readonly s: string;
  constructor(s: string) {
    this.s = s;
  }

  /** Every `n g obj … endobj` in file order; a later copy (an incremental update) replaces an earlier one. */
  scan(): void {
    const s = this.s;
    const re = /(\d+)\s+\d+\s+obj\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s))) {
      const num = Number(m[1]);
      const start = re.lastIndex;
      const pv = parseValue(s, start);
      if (!pv) break;
      let at = pv[1];
      while (at < s.length && isWs(s.charCodeAt(at))) at++;
      if (s.startsWith('stream', at)) {
        let ds = at + 6;
        if (s[ds] === '\r') ds++;
        if (s[ds] === '\n') ds++;
        const len = isDict(pv[0]) ? pv[0].d.Length : undefined;
        let end = -1;
        if (typeof len === 'number' && s.startsWith('endstream', this.skipWs(ds + len))) end = ds + len;
        if (end < 0) {
          const e = s.indexOf('endstream', ds);
          end = e < 0 ? s.length : e;
          while (end > ds && (s[end - 1] === '\n' || s[end - 1] === '\r')) end--;
        }
        this.objs.set(num, { v: pv[0], data: s.slice(ds, end) });
        const after = s.indexOf('endstream', end);
        re.lastIndex = after < 0 ? s.length : after + 9;
      } else {
        this.objs.set(num, { v: pv[0] });
        re.lastIndex = at;
      }
    }
  }
  private skipWs(i: number): number {
    while (i < this.s.length && isWs(this.s.charCodeAt(i))) i++;
    return i;
  }
  /** Objects packed inside object streams (PDF 1.5+). */
  async unpackObjectStreams(): Promise<void> {
    for (const [num, o] of [...this.objs]) {
      if (!isDict(o.v) || !isName(o.v.d.Type) || o.v.d.Type.n !== 'ObjStm') continue;
      const data = await this.stream(num);
      const N = o.v.d.N;
      const first = o.v.d.First;
      if (data === null || typeof N !== 'number' || typeof first !== 'number') continue;
      const head = data.slice(0, first).trim().split(/\s+/).map(Number);
      for (let k = 0; k < N; k++) {
        const on = head[2 * k] as number;
        const off = head[2 * k + 1] as number;
        if (!Number.isFinite(on) || !Number.isFinite(off) || this.objs.has(on)) continue;
        const pv = parseValue(data, first + off);
        if (pv) this.objs.set(on, { v: pv[0] });
      }
    }
  }
  get(v: V | undefined, depth = 0): V | undefined {
    if (isRef(v) && depth < 32) return this.get(this.objs.get(v.r)?.v, depth + 1);
    return v;
  }
  dict(v: V | undefined): Record<string, V> | undefined {
    const x = this.get(v);
    return isDict(x) ? x.d : undefined;
  }
  /** A stream's decoded bytes as a latin1 string, or null if its filter isn't one this reader decodes. */
  stream(num: number): Promise<string | null> {
    let p = this.decoded.get(num);
    if (!p) {
      p = this.decode(num);
      this.decoded.set(num, p);
    }
    return p;
  }
  private async decode(num: number): Promise<string | null> {
    const o = this.objs.get(num);
    if (!o || o.data === undefined || !isDict(o.v)) return null;
    const f = this.get(o.v.d.Filter);
    const filters = (Array.isArray(f) ? f : f ? [f] : []).map((x) => (isName(x) ? x.n : ''));
    let b = bytesOf(o.data);
    for (const name of filters) {
      if (name === 'FlateDecode' || name === 'Fl') {
        const out = await inflate(b);
        if (!out) return null;
        b = out;
      } else return null;
    }
    return latin1(b);
  }
  async streamOf(v: V | undefined): Promise<string | null> {
    return isRef(v) ? this.stream(v.r) : null;
  }
}

// ---------------------------------------------------------------- fonts
const WIN_HIGH: Record<number, string> = { 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ' };
const GLYPHS: Record<string, string> = {
  space: ' ', exclam: '!', quotedbl: '"', numbersign: '#', dollar: '$', percent: '%', ampersand: '&', quotesingle: "'", quoteright: '’', quoteleft: '‘', parenleft: '(', parenright: ')', asterisk: '*', plus: '+', comma: ',', hyphen: '-', minus: '−', period: '.', slash: '/',
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', colon: ':', semicolon: ';', less: '<', equal: '=', greater: '>', question: '?', at: '@',
  bracketleft: '[', backslash: '\\', bracketright: ']', underscore: '_', braceleft: '{', bar: '|', braceright: '}', asciitilde: '~', quotedblleft: '“', quotedblright: '”', endash: '–', emdash: '—', bullet: '•', ellipsis: '…',
  registered: '®', copyright: '©', trademark: '™', degree: '°', fi: 'fi', fl: 'fl', ff: 'ff', ffi: 'ffi', ffl: 'ffl', nbspace: ' ', uni00A0: ' ', section: '§', paragraph: '¶', multiply: '×', divide: '÷',
};
const glyph = (name: string): string => {
  if (name.length === 1) return name;
  if (GLYPHS[name] !== undefined) return GLYPHS[name] as string;
  const u = /^uni([0-9A-Fa-f]{4})/.exec(name) ?? /^u([0-9A-Fa-f]{4,6})$/.exec(name);
  if (u) return String.fromCodePoint(parseInt(u[1] as string, 16));
  return '';
};

interface Font {
  family?: string;
  /** Code length in bytes: 2 for composite fonts. */
  bytes: 1 | 2;
  toUnicode?: Map<number, string>;
  /** Simple fonts: code → text, from the base encoding and /Differences. */
  enc?: Map<number, string>;
}

const utf16 = (b: string): string => {
  let out = '';
  for (let i = 0; i + 1 < b.length; i += 2) out += String.fromCharCode((b.charCodeAt(i) << 8) | b.charCodeAt(i + 1));
  if (b.length % 2) out += b[b.length - 1];
  return out;
};
const codeOf = (b: string): number => {
  let n = 0;
  for (let i = 0; i < b.length; i++) n = n * 256 + b.charCodeAt(i);
  return n;
};
/** A ToUnicode CMap: bfchar and bfrange entries, and the code length its codespace uses. */
function parseCMap(text: string): { map: Map<number, string>; bytes: 1 | 2 } {
  const map = new Map<number, string>();
  let bytes: 1 | 2 = 1;
  const strs = (chunk: string) => [...chunk.matchAll(/<([0-9a-fA-F\s]*)>|\[([^\]]*)\]/g)];
  const hex = (h: string) => {
    const c = h.replace(/\s+/g, '');
    let out = '';
    for (let k = 0; k < c.length; k += 2) out += String.fromCharCode(parseInt(c.slice(k, k + 2), 16));
    return out;
  };
  for (const blk of text.matchAll(/begincodespacerange([\s\S]*?)endcodespacerange/g)) {
    for (const m of strs(blk[1] as string)) if (m[1] !== undefined && m[1].replace(/\s+/g, '').length >= 4) bytes = 2;
  }
  for (const blk of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    const t = strs(blk[1] as string);
    for (let k = 0; k + 1 < t.length; k += 2) {
      const src = hex(t[k]?.[1] ?? '');
      if (src.length >= 2) bytes = 2;
      map.set(codeOf(src), utf16(hex(t[k + 1]?.[1] ?? '')));
    }
  }
  for (const blk of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    const t = strs(blk[1] as string);
    for (let k = 0; k + 2 < t.length; k += 3) {
      const lo = hex(t[k]?.[1] ?? '');
      const hi = hex(t[k + 1]?.[1] ?? '');
      if (lo.length >= 2) bytes = 2;
      const a = codeOf(lo);
      const z = Math.min(codeOf(hi), a + 0xffff);
      const dst = t[k + 2] as RegExpMatchArray;
      if (dst[2] !== undefined) {
        const list = [...dst[2].matchAll(/<([0-9a-fA-F\s]*)>/g)].map((x) => utf16(hex(x[1] as string)));
        for (let c = a; c <= z && c - a < list.length; c++) map.set(c, list[c - a] as string);
      } else {
        const base = utf16(hex(dst[1] ?? ''));
        const last = base.charCodeAt(base.length - 1);
        for (let c = a; c <= z; c++) map.set(c, base.slice(0, -1) + String.fromCharCode(last + (c - a)));
      }
    }
  }
  return { map, bytes };
}

/** "ABCDEF+HelveticaNeue-BoldItalic" → "Helvetica Neue". */
export function familyOf(baseFont: string): string {
  let f = baseFont.replace(/^[A-Z]{6}\+/, '').split(/[-,]/)[0] as string;
  f = f.replace(/(PSMT|MT|PS)$/, '');
  f = f.replace(/(Bold|Italic|Regular|Light|Medium|Semibold|SemiBold|Black|Book|Oblique|Thin|Heavy)+$/, '') || f;
  return f.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').trim();
}

async function loadFont(pdf: Pdf, v: V | undefined): Promise<Font> {
  const d = pdf.dict(v) ?? {};
  const sub = isName(d.Subtype) ? d.Subtype.n : '';
  const base = isName(d.BaseFont) ? d.BaseFont.n : '';
  const font: Font = { bytes: sub === 'Type0' ? 2 : 1, ...(base ? { family: familyOf(base) } : {}) };
  const tu = await pdf.streamOf(d.ToUnicode);
  if (tu) {
    const cm = parseCMap(tu);
    font.toUnicode = cm.map;
    if (sub === 'Type0') font.bytes = 2;
    else font.bytes = cm.bytes === 2 && [...cm.map.keys()].some((k) => k > 255) ? 2 : 1;
  }
  if (sub !== 'Type0') {
    const enc = new Map<number, string>();
    for (let c = 32; c < 256; c++) enc.set(c, WIN_HIGH[c] ?? (c < 127 || c > 0xa0 ? String.fromCharCode(c) : ''));
    const e = pdf.get(d.Encoding);
    const diffs = isDict(e) ? pdf.get(e.d.Differences) : undefined;
    if (Array.isArray(diffs)) {
      let code = 0;
      for (const x of diffs) {
        if (typeof x === 'number') code = x;
        else if (isName(x)) enc.set(code++, glyph(x.n));
      }
    }
    font.enc = enc;
  }
  return font;
}
function decodeText(font: Font | undefined, b: string): string {
  if (!font) return b;
  let out = '';
  const step = font.bytes;
  for (let i = 0; i < b.length; i += step) {
    const code = step === 2 ? codeOf(b.slice(i, i + 2)) : b.charCodeAt(i);
    const u = font.toUnicode?.get(code);
    if (u !== undefined) out += u;
    else if (font.enc) out += font.enc.get(code) ?? '';
  }
  return out;
}

// ---------------------------------------------------------------- content streams
interface Ctx { pdf: Pdf; fonts: Map<string, Font>; used: Set<string>; lines: string[]; depth: number }

async function fontsOf(pdf: Pdf, res: Record<string, V> | undefined, cache: Map<number, Font>): Promise<Map<string, Font>> {
  const out = new Map<string, Font>();
  const fd = pdf.dict(res?.Font) ?? {};
  for (const [name, ref] of Object.entries(fd)) {
    if (isRef(ref)) {
      let f = cache.get(ref.r);
      if (!f) { f = await loadFont(pdf, ref); cache.set(ref.r, f); }
      out.set(name, f);
    } else out.set(name, await loadFont(pdf, ref));
  }
  return out;
}

async function runContent(text: string, res: Record<string, V> | undefined, ctx: Ctx, cache: Map<number, Font>): Promise<void> {
  const fonts = await fontsOf(ctx.pdf, res, cache);
  let font: Font | undefined;
  let fontKey = '';
  let size = 12;
  let lead = 0;
  // the line matrix: Td and T* move it; shown text doesn't
  let lm = [1, 0, 0, 1, 0, 0];
  let cur = '';
  let lastY: number | null = null;
  let endX = 0;
  const flush = () => {
    const t = cur.replace(/\s+/g, ' ').trim();
    if (t) ctx.lines.push(t);
    cur = '';
  };
  const show = (str: string) => {
    const t = decodeText(font, str);
    if (!t) return;
    const y = lm[5] as number;
    const x = lm[4] as number;
    const scale = Math.abs(lm[0] as number) || 1;
    if (lastY !== null && Math.abs(y - lastY) > 0.5 * Math.max(1, Math.abs(lm[3] as number) * 0.2)) flush();
    else if (lastY !== null && x - endX > size * scale * 0.2 && !/\s$/.test(cur)) cur += ' ';
    if (fontKey) ctx.used.add(fontKey);
    cur += t;
    lastY = y;
    endX = Math.max(endX, x) + t.length * size * scale * 0.5;
  };
  const moveTo = (tx: number, ty: number) => {
    const [a, b, c, d, e, f] = lm as [number, number, number, number, number, number];
    lm = [a, b, c, d, e + tx * a + ty * c, f + tx * b + ty * d];
    if (ty === 0) return;
    endX = Math.min(endX, lm[4] as number);
  };
  const ops: V[] = [];
  let i = 0;
  for (;;) {
    const t = lex(text, i);
    if (!t) break;
    const [tok, j] = t;
    if ('p' in tok && (tok.p === '[' || tok.p === '<<')) {
      const v = parseValue(text, i, t);
      if (!v) break;
      ops.push(v[0]);
      i = v[1];
      continue;
    }
    i = j;
    if ('v' in tok) { ops.push(tok.v); continue; }
    if (!('k' in tok)) continue;
    const op = tok.k;
    const num = (k: number) => (typeof ops[k] === 'number' ? (ops[k] as number) : 0);
    switch (op) {
      case 'BT': lm = [1, 0, 0, 1, 0, 0]; break;
      case 'ET': break;
      case 'Tf': {
        const nm = ops[0];
        fontKey = isName(nm) ? nm.n : '';
        font = fonts.get(fontKey);
        size = Math.abs(num(1)) || size;
        break;
      }
      case 'TL': lead = num(0); break;
      case 'Td': moveTo(num(0), num(1)); break;
      case 'TD': lead = -num(1); moveTo(num(0), num(1)); break;
      case 'Tm': {
        const y = num(5);
        lm = [num(0), num(1), num(2), num(3), num(4), y];
        endX = Math.min(endX, num(4));
        break;
      }
      case 'T*': moveTo(0, -lead); break;
      case 'Tj': if (isStr(ops[0])) show(ops[0].s); break;
      case "'": moveTo(0, -lead); if (isStr(ops[0])) show(ops[0].s); break;
      case '"': moveTo(0, -lead); if (isStr(ops[2])) show(ops[2].s); break;
      case 'TJ': {
        const arr = ops[0];
        if (Array.isArray(arr)) {
          for (const x of arr) {
            if (isStr(x)) show(x.s);
            else if (typeof x === 'number' && x < -200 && cur && !/\s$/.test(cur)) cur += ' ';
          }
        }
        break;
      }
      case 'Do': {
        const nm = ops[0];
        if (!isName(nm) || ctx.depth > 3) break;
        const ref = ctx.pdf.dict(res?.XObject)?.[nm.n];
        const xo = ctx.pdf.dict(ref);
        if (!xo || !isName(xo.Subtype) || xo.Subtype.n !== 'Form' || !isRef(ref)) break;
        const body = await ctx.pdf.stream(ref.r);
        if (body === null) break;
        flush();
        ctx.depth++;
        await runContent(body, ctx.pdf.dict(xo.Resources) ?? res, ctx, cache);
        ctx.depth--;
        lastY = null;
        break;
      }
      case 'BI': {
        // inline image: skip its bytes up to EI
        const id = text.indexOf('ID', i);
        const ei = id < 0 ? -1 : text.slice(id + 2).search(/\sEI(\s|$)/);
        i = ei < 0 ? text.length : id + 2 + ei + 3;
        break;
      }
      default: break;
    }
    ops.length = 0;
  }
  flush();
}

// ---------------------------------------------------------------- pages
function pageList(pdf: Pdf): { page: Record<string, V>; res: Record<string, V> | undefined }[] {
  const s = pdf.s;
  // the newest /Root: trailers and xref streams both carry one
  let root: Ref | undefined;
  for (const m of s.matchAll(/\/Root\s+(\d+)\s+\d+\s+R/g)) root = { r: Number(m[1]) };
  const out: { page: Record<string, V>; res: Record<string, V> | undefined }[] = [];
  const seen = new Set<number>();
  const walk = (v: V | undefined, inherited: Record<string, V> | undefined, depth: number) => {
    if (depth > 64) return;
    if (isRef(v)) {
      if (seen.has(v.r)) return;
      seen.add(v.r);
    }
    const d = pdf.dict(v);
    if (!d) return;
    const res = pdf.dict(d.Resources) ?? inherited;
    const type = isName(d.Type) ? d.Type.n : '';
    const kids = pdf.get(d.Kids);
    if (type === 'Pages' || Array.isArray(kids)) {
      for (const k of Array.isArray(kids) ? kids : []) walk(k, res, depth + 1);
    } else out.push({ page: d, res });
  };
  const cat = root ? pdf.dict(root) : undefined;
  if (cat?.Pages) walk(cat.Pages, undefined, 0);
  if (out.length) return out;
  // no usable page tree: every /Type /Page in file order
  for (const o of pdf.objs.values()) if (isDict(o.v) && isName(o.v.d.Type) && o.v.d.Type.n === 'Page') out.push({ page: o.v.d, res: pdf.dict(o.v.d.Resources) });
  return out;
}

/** The text of every page of a PDF. Never throws: a file it can't read comes back with `problem` set. */
export async function pdfText(bytes: Uint8Array, opts: { maxPages?: number } = {}): Promise<PdfText> {
  const s = latin1(bytes);
  const head = s.indexOf('%PDF');
  if (head < 0 || head > 1024) return { pages: [], fonts: [], problem: 'This file isn’t a PDF.' };
  if (/\/Encrypt\s+(\d+\s+\d+\s+R|<<)/.test(s)) return { pages: [], fonts: [], problem: 'The PDF is password-protected or locked against copying, so its text can’t be read. Ask for an unlocked copy, or export it again without protection.' };
  try {
    const pdf = new Pdf(s);
    pdf.scan();
    await pdf.unpackObjectStreams();
    const list = pageList(pdf).slice(0, opts.maxPages ?? 400);
    if (!list.length) return { pages: [], fonts: [], problem: 'No pages were found in this PDF. It may be damaged.' };
    const cache = new Map<number, Font>();
    const pages: PdfPage[] = [];
    const fontPages = new Map<string, Set<number>>();
    for (const [k, { page, res }] of list.entries()) {
      const ctx: Ctx = { pdf, fonts: new Map(), used: new Set(), lines: [], depth: 0 };
      const c = pdf.get(page.Contents);
      const refs = Array.isArray(page.Contents) ? page.Contents : Array.isArray(c) ? c : [page.Contents];
      let body = '';
      for (const r of refs) {
        const t = isRef(r) ? await pdf.stream(r.r) : null;
        if (t !== null) body += `${t}\n`;
      }
      if (body) await runContent(body, res, ctx, cache);
      const fonts = await fontsOf(pdf, res, cache);
      for (const key of ctx.used) {
        const fam = fonts.get(key)?.family;
        if (!fam) continue;
        const set = fontPages.get(fam) ?? new Set<number>();
        set.add(k + 1);
        fontPages.set(fam, set);
      }
      pages.push({ n: k + 1, lines: ctx.lines });
    }
    return { pages, fonts: [...fontPages].map(([family, ps]) => ({ family, pages: [...ps].sort((a, b) => a - b) })) };
  } catch {
    return { pages: [], fonts: [], problem: 'This PDF couldn’t be read. It may be damaged, or use a format this reader doesn’t handle yet.' };
  }
}
