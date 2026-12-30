/**
 * The brand book reader (agent 3): PDF text out page by page, then what the book states, each fact with its page.
 * The PDFs are built here, byte by byte, with the structures real exports use.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { familyOf, pdfText } from '../src/pdfText.ts';
import { cmykHex, notCovered, pageRanges, readBook } from '../src/bookReader.ts';

type Part = string | { dict: string; stream: string | Buffer; flate?: boolean };
/** A PDF from numbered objects. No xref table: readers that need one would fail, so this one must not. */
export function makePdf(objs: Record<number, Part>, root = 1, extraTrailer = ''): Uint8Array {
  const chunks: Buffer[] = [Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  for (const [n, o] of Object.entries(objs)) {
    if (typeof o === 'string') chunks.push(Buffer.from(`${n} 0 obj\n${o}\nendobj\n`, 'latin1'));
    else {
      const raw = typeof o.stream === 'string' ? Buffer.from(o.stream, 'latin1') : o.stream;
      const data = o.flate === false ? raw : deflateSync(raw);
      chunks.push(Buffer.from(`${n} 0 obj\n<< ${o.dict} /Length ${data.length}${o.flate === false ? '' : ' /Filter /FlateDecode'} >>\nstream\n`, 'latin1'), data, Buffer.from('\nendstream\nendobj\n', 'latin1'));
    }
  }
  chunks.push(Buffer.from(`trailer\n<< /Root ${root} 0 R ${extraTrailer}>>\n%%EOF\n`, 'latin1'));
  return new Uint8Array(Buffer.concat(chunks));
}
/** Text for the 2-byte font: each character as a 4-digit hex code. */
const hex2 = (t: string) => `<${[...t].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}>`;

const PAGE1 = `BT /F1 24 Tf 72 740 Td (Colour palette) Tj ET
BT /F1 12 Tf 72 700 Td (Primary colours) Tj 0 -20 Td (Lumen Blue) Tj 0 -14 Td (PANTONE 300 C) Tj 0 -14 Td [(CMYK 100 44 0 0)] TJ 0 -14 Td (RGB 0 94 184) Tj 0 -14 Td (HEX #005EB8) Tj ET
BT /F1 12 Tf 1 0 0 1 72 560 Tm [(Lu) -20 (men) -300 (Mint) -2000 (#3FB68E)] TJ ET
BT /F1 12 Tf 320 700 Td (Secondary colours) Tj 0 -20 Td (Lumen Sand) Tj 0 -14 Td (C0 M10 Y30 K5) Tj 0 -30 Td (Lumen Gold) Tj 0 -14 Td (PMS 7406 C) Tj ET
BT /F1 10 Tf 72 100 Td (Don\\222t tint the colours below 20%.) Tj ET`;
const PAGE2 = `BT /F2 20 Tf 72 740 Td ${hex2('Typography')} Tj ET
BT /F2 12 Tf 72 700 Td 14 TL ${hex2('Headlines are set in Montserrat Bold.')} Tj T* ${hex2('Body copy uses Open Sans at 16 px.')} Tj ET
BT /F2 20 Tf 72 600 Td ${hex2('Logo')} Tj ET
BT /F2 12 Tf 72 570 Td 14 TL ${hex2('Always keep clear space around the logo equal to')} Tj T* ${hex2('the height of the L.')} Tj T* <0100> Tj ${hex2('nally, never stretch, rotate or recolour the logo.')} Tj ET
q 1 0 0 1 0 0 cm /X1 Do Q`;
const FORM = `BT /F1 20 Tf 72 300 Td (Tone of voice) Tj 0 -24 Td /F1 12 Tf (We write in plain, warm language.) Tj 0 -14 Td (Avoid jargon and never use exclamation marks.) Tj ET`;
const CMAP = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap
1 begincodespacerange <0000> <FFFF> endcodespacerange
1 beginbfrange <0020> <007E> <0020> endbfrange
1 beginbfchar <0100> <00460069> endbfchar
endcmap CMapName currentdict /CMap defineresource pop end end`;
const font6 = '<< /Type /Font /Subtype /Type0 /BaseFont /XYZABC+OpenSans-Regular /Encoding /Identity-H /ToUnicode 7 0 R >>';

export const brandBook = () => makePdf({
  1: '<< /Type /Catalog /Pages 2 0 R >>',
  // pages listed out of object order; resources inherited from the tree
  2: '<< /Type /Pages /Kids [4 0 R 3 0 R 9 0 R] /Count 3 /Resources << /Font << /F1 5 0 R /F2 6 0 R >> /XObject << /X1 8 0 R >> >> >>',
  3: '<< /Type /Page /Parent 2 0 R /Contents 11 0 R >>',
  4: '<< /Type /Page /Parent 2 0 R /Contents [10 0 R] >>',
  5: '<< /Type /Font /Subtype /Type1 /BaseFont /ABCDEF+Montserrat-Bold /Encoding /WinAnsiEncoding >>',
  7: { dict: '', stream: CMAP },
  8: { dict: '/Type /XObject /Subtype /Form /BBox [0 0 600 800] /Resources << /Font << /F1 5 0 R >> >>', stream: FORM },
  9: '<< /Type /Page /Parent 2 0 R /Contents 13 0 R >>',
  10: { dict: '', stream: PAGE1 },
  11: { dict: '', stream: PAGE2 },
  // the 2-byte font lives in an object stream, as PDF 1.5+ exports put it
  12: { dict: `/Type /ObjStm /N 1 /First 5`, stream: `6 0  ${font6}` },
  13: { dict: '', stream: 'q 500 0 0 700 50 50 cm /Im1 Do Q' },
});

test('PDF text: pages in reading order, compressed streams, object streams, 2-byte fonts, forms and kerning', async () => {
  const t = await pdfText(brandBook());
  assert.equal(t.problem, undefined);
  assert.deepEqual(t.pages.map((p) => p.n), [1, 2, 3]);
  const [p1, p2, p3] = t.pages;
  assert.equal(p1?.lines[0], 'Colour palette', 'page 1 is the first kid, not the first object');
  assert.ok(p1?.lines.includes('Lumen Mint #3FB68E'), 'kerned pieces join; a wide gap is a space');
  assert.ok(p1?.lines.includes('Don’t tint the colours below 20%.'), 'WinAnsi high characters decode');
  assert.ok(p2?.lines.includes('Headlines are set in Montserrat Bold.'), 'the 2-byte font decodes through its ToUnicode map');
  assert.ok(p2?.lines.some((l) => l.startsWith('Finally, never stretch')), 'a ligature code maps to two letters');
  assert.ok(p2?.lines.includes('Avoid jargon and never use exclamation marks.'), 'text in a form XObject is read');
  assert.deepEqual(p3?.lines, [], 'a picture-only page has no text');
  assert.deepEqual(t.fonts.map((f) => [f.family, f.pages]).sort(), [['Montserrat', [1, 2]], ['Open Sans', [2]]]);
});

test('font names: subset prefixes and styles come off, words split', () => {
  assert.equal(familyOf('ABCDEF+HelveticaNeue-BoldItalic'), 'Helvetica Neue');
  assert.equal(familyOf('ArialMT'), 'Arial');
  assert.equal(familyOf('TimesNewRomanPSMT'), 'Times New Roman');
  assert.equal(familyOf('Arial,Bold'), 'Arial');
  assert.equal(familyOf('SourceSansPro-Regular'), 'Source Sans Pro');
});

test('files it can’t read say why, and nothing is guessed', async () => {
  const locked = makePdf({ 1: '<< /Type /Catalog /Pages 2 0 R >>', 2: '<< /Type /Pages /Kids [] /Count 0 >>' }, 1, '/Encrypt 9 0 R ');
  assert.match((await pdfText(locked)).problem ?? '', /protected/);
  assert.match((await pdfText(new TextEncoder().encode('just text'))).problem ?? '', /isn’t a PDF/);
  const r = readBook(await pdfText(locked));
  assert.ok(r.problem);
  assert.deepEqual([r.colors, r.fonts, r.rules], [[], [], []]);
  assert.deepEqual(notCovered(r), [], 'an unread book isn’t reported as covering nothing');
});

test('reading a brand book: colours with their printed values, page and role; print-only colours are marked', async () => {
  const r = readBook(await pdfText(brandBook()), '2026-12-30T10:00:00Z');
  assert.equal(r.pages, 3);
  assert.deepEqual(r.noText, [3]);
  const by = (n: string) => r.colors.find((c) => c.name === n);
  const blue = by('Lumen Blue');
  assert.deepEqual({ ...blue, quote: undefined }, { name: 'Lumen Blue', role: 'primary', page: 1, quote: undefined, pantone: '300 C', cmyk: [100, 44, 0, 0], rgb: [0, 94, 184], hex: '#005EB8', screen: '#005EB8' });
  assert.equal(by('Lumen Mint')?.screen, '#3FB68E');
  const sand = by('Lumen Sand');
  assert.equal(sand?.role, 'secondary');
  assert.equal(sand?.converted, true, 'a CMYK-only colour gets a screen value only as a marked conversion');
  assert.equal(sand?.screen, cmykHex([0, 10, 30, 5]));
  const gold = by('Lumen Gold');
  assert.equal(gold?.pantone, '7406 C');
  assert.equal(gold?.screen, undefined, 'Pantone alone: no screen value is invented');
  for (const c of r.colors) {
    if (c.converted || !c.screen) continue;
    assert.ok(c.quote.toUpperCase().includes(c.hex ?? '') || (c.rgb && c.quote.includes(c.rgb.join(' '))), `${c.name}: its screen value is printed in the line quoted`);
  }
});

test('reading a brand book: typefaces named in the text, rules per topic, and what it doesn’t cover', async () => {
  const r = readBook(await pdfText(brandBook()));
  const f = Object.fromEntries(r.fonts.map((x) => [x.family, x]));
  assert.deepEqual([f.Montserrat?.stated, f.Montserrat?.embedded, f.Montserrat?.role, f.Montserrat?.pages], [true, true, 'heading', [2]]);
  assert.deepEqual([f['Open Sans']?.stated, f['Open Sans']?.role], [true, 'body']);
  const logo = r.rules.filter((x) => x.topic === 'logo').map((x) => x.text);
  assert.ok(logo.includes('Always keep clear space around the logo equal to the height of the L.'), 'broken lines join into one sentence');
  assert.ok(logo.some((x) => /never stretch/.test(x)));
  assert.deepEqual(r.rules.filter((x) => x.topic === 'tone').map((x) => [x.page, x.text]), [[2, 'Avoid jargon and never use exclamation marks.']]);
  assert.deepEqual(notCovered(r), ['imagery']);
  assert.equal(pageRanges([12, 3, 5, 6, 7, 8]), '3, 5–8, 12');
});

// ---------------------------------------------------------------- agent 3 in the pipeline
import * as M from '../src/mvp.ts';
import * as A from '../src/agents.ts';
import type { Discovery } from '../src/discovery.ts';

const AT = '2026-12-30T10:00:00Z';
/** Acme with its first book read from the sample PDF, and the capture reviewed so the rationalizer may run. */
async function withBook(): Promise<M.MvpState & { discovery: Discovery }> {
  const m = M.sampleState('acme');
  m.permission = { by: 'Client legal', date: '2026-12-01', hcpSites: m.sites.filter((s) => s.type === 'hcp').map((s) => s.url) };
  m.discovery = M.sampleDiscovery('acme');
  const book = m.books[0] as M.Book;
  book.read = readBook(await pdfText(brandBook()), AT);
  return m as M.MvpState & { discovery: Discovery };
}
const reviewed = (m: M.MvpState & { discovery: Discovery }) => {
  A.runAgent(m, 1, 'Ana', AT);
  A.approveAgent(m, 1, 'Ana', AT);
  A.runAgent(m, 2, 'Ana', AT);
  for (const g of M.unreviewed(m, m.discovery)) M.reviewGroup(m, g.id, 'confirmed');
  assert.ok(M.lockCapture(m, m.discovery, 'Ana', AT));
};

test('agent 3: findings carry their page; guesses go to the brand lead; nothing in the project changes', async () => {
  const m = await withBook();
  const before = JSON.stringify({ ...m, agents: undefined });
  const run = A.runAgent(m, 3, 'Ana', AT);
  assert.ok(!('blocked' in run));
  assert.equal(JSON.stringify({ ...m, agents: undefined }), before, 'the reader proposes; it changes nothing');
  const book = m.books[0] as M.Book;
  const blue = run.findings.find((f) => f.title === 'Lumen Blue · #005EB8');
  assert.ok(blue && !A.needsReview(blue));
  assert.deepEqual(blue.evidence, [{ label: `${book.name}, page 1`, route: 'intake' }]);
  const sand = run.findings.find((f) => /Lumen Sand/.test(f.title));
  assert.match(sand?.title ?? '', /converted from print/);
  assert.ok(sand && A.needsReview(sand), 'a converted colour is never accepted without a person');
  const gold = run.findings.find((f) => /Lumen Gold/.test(f.title));
  assert.ok(gold && A.needsReview(gold) && /won’t guess/.test(gold.detail));
  assert.ok(run.findings.some((f) => f.id === `gaps|${book.id}` && /imagery/.test(f.detail)), 'what the book doesn’t cover is listed');
  assert.ok(run.findings.some((f) => f.id === `pictures|${book.id}` && /Page 3/.test(f.detail)), 'picture pages are named, not guessed');
  assert.ok(run.findings.some((f) => f.id.startsWith('unread|')), 'the other sample book, with no file, is reported as not read');
  assert.match(run.summary, /1 brand book read: 4 colours, 2 typefaces/);
});

test('agent 3: the brand lead confirms; a new reading makes it out of date; with nothing read there is nothing to confirm', async () => {
  const m = await withBook();
  A.runAgent(m, 3, 'Ana', AT);
  assert.equal(A.agentState(m, 3).status, 'waiting');
  assert.ok(A.approveAgent(m, 3, 'Bea (brand lead)', AT));
  assert.equal(A.agentState(m, 3).status, 'done');
  (m.books[0] as M.Book).read = readBook(await pdfText(brandBook()), '2026-12-30T11:00:00Z');
  assert.equal(A.agentState(m, 3).status, 'out-of-date', 'reading the book again needs a new run and a new confirmation');

  const bare = M.sampleState('acme');
  A.runAgent(bare, 3, 'Ana', AT);
  assert.equal(A.agentState(bare, 3).status, 'done', 'books without contents: nothing to confirm');
  assert.equal(A.approveAgent(bare, 3, 'Bea', AT), false);
});

test('agent 3 hands off: the rationalizer compares book and site; the build verifier checks theme primaries', async () => {
  const m = await withBook();
  m.discovery.colors.push({ ...(m.discovery.colors[0] as Discovery['colors'][number]), hex: '#005eb8', uses: 1 });
  reviewed(m);
  A.runAgent(m, 3, 'Ana', AT);
  const r5 = A.runAgent(m, 5, 'Ana', AT);
  assert.ok(!('blocked' in r5), 'the rationalizer doesn’t wait for the brand lead');
  const book = m.books[0] as M.Book;
  const blue = r5.findings.find((f) => f.id === `book-color|${book.id}|#005EB8`);
  assert.equal(blue?.tone, 'ok');
  assert.match(blue?.detail ?? '', /hasn’t confirmed/);
  assert.ok(r5.findings.some((f) => f.id.startsWith('book-font|')));
  assert.ok(!r5.findings.some((f) => f.id === `book-color|${book.id}|${cmykHex([0, 10, 30, 5])}`), 'a converted colour is never compared as if the book stated it');
  assert.ok(!r5.notMeasured.some((x) => /No brand book/.test(x)));
  A.approveAgent(m, 3, 'Bea', AT);
  assert.equal(A.agentState(m, 5).status, 'out-of-date', 'the brand lead’s confirmation changes what the rationalizer reports');
  m.consolidated = true;
  A.runAgent(m, 5, 'Ana', AT);
  const r12 = A.runAgent(m, 12, 'Ana', AT);
  assert.ok(!('blocked' in r12));
  assert.ok(r12.findings.some((f) => f.id.startsWith('book|')), 'theme primaries are checked against the book');
});
