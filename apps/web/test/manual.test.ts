/**
 * Discovery without a crawl: screenshots a designer uploads (tagged as library components) and library presets they
 * pick become variants that go through the same capture review, consolidation and component pages as a crawl.
 * A client with no website gets a full journey from them alone.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/mvp.ts';
import * as S from '../src/mvpScreens.ts';
import { isManual } from '../src/discovery.ts';
import { capturedCard } from '../src/captured.ts';
import { specEvidence } from '../src/componentDocs.ts';
import { figmaLibrary } from '../src/figma.ts';
import { tokens } from '../src/tokensExport.ts';
import { specById } from '../src/specs.ts';
import { manualSources } from '../src/manualScreens.ts';

const PIC = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const at = '2026-12-23T08:00:00.000Z';
function noSite(): M.MvpState {
  const m = M.newMvp([{ id: 'corp', name: 'Corporate', area: 'Corporate', hex: '#1F5FA8' }], [{ id: 'r1', name: 'Ana', role: 'UX Director', scope: ['all'] }]);
  m.books.push({ id: 'b1', name: 'Brand book.pdf', size: 1000, brand: 'corp' });
  return m;
}
const mp = (m: M.MvpState) => ({ id: 'p1', client: 'Nordia', project: 'DS', mode: 'mvp', colors: { primary: '#1F5FA8' }, updated: 'now', mvp: m }) as unknown as Parameters<typeof S.discover>[0];

test('no website: intake is ready with a brand book, and Discover asks for screenshots and presets', () => {
  const m = noSite();
  assert.ok(!M.intakeReady(m), 'a site or “no website” is still needed');
  m.noWebsite = true;
  assert.ok(M.intakeReady(m));
  m.crawl = 0;
  const v = S.discover(mp(m), { importError: null } as never);
  assert.match(v.main, /Show DS Studio the components/);
  assert.match(v.main, /Upload component screenshots/);
  assert.match(v.main, /Start from library presets/);
  assert.match(v.main, /data-action="manual-build"[^>]*disabled/, 'nothing to build from yet');
  assert.equal(M.startManual(m), false);
});

test('screenshots and presets become variants, tagged with who added them, and refresh in place', () => {
  const m = noSite();
  m.noWebsite = true;
  assert.equal(M.addUpload(m, { spec: 'nope', name: 'x', image: PIC, colors: [], by: 'designer', at }), null, 'must be a library component');
  assert.equal(M.addUpload(m, { spec: 'button', name: 'x', image: 'https://evil.example/x.png', colors: [], by: 'designer', at }), null, 'pictures are data URLs only');
  const up = M.addUpload(m, { spec: 'button', name: '  ', image: PIC, colors: ['#D9480F', '#1F5FA8'], by: 'designer', at })!;
  assert.equal(up.name, 'Button', 'an empty name falls back to the component’s');
  M.addUpload(m, { spec: 'isi', name: 'ISI tray from the brand book', note: 'Keep the pinned tray', image: PIC, colors: ['#333333'], by: 'designer', at });
  M.togglePreset(m, 'accordion', 'test');
  M.togglePreset(m, 'boxed-warning', 'test');
  assert.ok(M.startManual(m, at));
  const d = m.discovery!;
  assert.equal(d.source, 'manual');
  assert.equal(d.pages.length, 0);
  assert.deepEqual(d.variants.map((v) => [v.id, v.kind, v.role, v.origin]), [
    ['up-u1', 'button', 'filled', 'upload'],
    ['up-u2', 'isi', 'pinned', 'upload'],
    ['lib-accordion', 'accordion', 'accordion', 'preset'],
    ['lib-boxed-warning', 'safety', 'boxed-warning', 'preset'],
  ]);
  assert.equal(d.variants[0]?.fill, '#D9480F', 'the main color of the picture');
  assert.equal(d.variants[0]?.shots?.default, PIC);
  assert.ok(d.colors.some((c) => c.hex === '#D9480F' && c.sites.includes(M.UPLOAD_SITE)));
  assert.equal(M.startManual(m), false, 'only once');

  // Changes before the review is locked replace the manual variants; nothing is duplicated.
  M.retagUpload(m, 'u1', 'icon-button');
  M.togglePreset(m, 'accordion', 'test');
  M.removeUpload(m, 'u2');
  assert.deepEqual(m.discovery!.variants.map((v) => `${v.id}:${v.kind}|${v.role}`), ['up-u1:button|icon', 'lib-boxed-warning:safety|boxed-warning']);
  assert.ok(!m.discovery!.colors.some((c) => c.hex === '#333333'), 'a removed screenshot’s colors go too');
});

test('a manual-only project goes through review, consolidation and every later screen', () => {
  const m = noSite();
  m.noWebsite = true;
  M.addUpload(m, { spec: 'button', name: 'Primary CTA', image: PIC, colors: ['#D9480F'], by: 'designer', at });
  for (const id of ['hero', 'card', 'isi', 'header', 'footer']) M.togglePreset(m, id, 'test');
  M.startManual(m, at);
  const d = m.discovery!;
  const gs = M.groupsOf(m, d);
  assert.ok(gs.every((g) => !g.decide), 'designer-chosen groups are never offered for merging away');
  assert.ok(!M.lockCapture(m, d, 'Ana'), 'still reviewed by the team first');
  for (const g of M.unreviewed(m, d)) M.reviewGroup(m, g.id, 'confirmed');
  assert.ok(M.lockCapture(m, d, 'Ana', at));
  assert.equal(M.addUpload(m, { spec: 'tabs', name: 'late', image: PIC, colors: [], by: 'designer', at }), null, 'locked: no more additions');
  assert.equal(M.togglePreset(m, 'tabs', 'test'), false);
  m.consolidated = true;

  // Need is recorded from the screenshot and the preset, with who added them.
  const ev = specEvidence(m, d, specById('button')!);
  assert.ok(ev.need.done);
  assert.match(ev.need.manual ?? '', /uploaded screenshot by designer/);
  assert.match(specEvidence(m, d, specById('isi')!).need.manual ?? '', /library presets by test/);
  assert.equal(specEvidence(m, d, specById('tabs')!).need.done, false, 'not picked, not found: no need');
  assert.deepEqual(M.systemSpecs(m, d).map((s) => s.id).sort(), ['button', 'card', 'footer', 'header', 'hero', 'isi']);

  // The capture card shows who added it instead of a page it was found on.
  const card = capturedCard(d, d.variants.filter(isManual));
  assert.match(card, /Uploaded screenshot/);
  assert.match(card, /Screenshot by designer, 2026-12-23/);
  assert.match(card, /Library preset by test/);

  const p = mp(m);
  const ui = { importError: null, approveFilter: 'all', draft: {}, splitting: null } as never;
  const screens: [string, () => { main: string }][] = [
    ['discover', () => S.discover(p, ui)], ['consolidate', () => S.consolidate(p)], ['system', () => S.system(p)], ['color', () => S.color(p)],
    ['type', () => S.typography(p)], ['space', () => S.spacing(p)], ['layout', () => S.layoutPage(p)], ['shape', () => S.shapePage(p)],
    ['components', () => S.componentsList(p)], ['button', () => S.componentDetail(p, 'button')], ['brands', () => S.brands(p)], ['approve', () => S.approve(p, ui)],
  ];
  for (const [name, f] of screens) assert.ok(f().main.length > 100, `${name} renders`);
  assert.match(S.discover(p, ui).main, /1 screenshot and 5 library presets/);
  assert.ok(figmaLibrary('p1', m, d).batches.flatMap((b) => b.ops).length > 0, 'the Figma library builds');
  assert.ok(Object.keys(tokens(m, d)).length > 0, 'tokens build');
});

test('with a crawl: screenshots and presets join the captured variants, and survive a re-import', () => {
  const m = M.sampleState('acme');
  m.discovery = M.sampleDiscovery('acme');
  const d = () => m.discovery!;
  const before = d().variants.length;
  M.addUpload(m, { spec: 'data-callout', name: 'Endpoint stat', image: PIC, colors: ['#0B7A75'], by: 'designer', at });
  M.togglePreset(m, 'exit-notice', 'test');
  assert.equal(d().variants.length, before + 2);
  assert.equal(d().source, 'sample', 'still the crawl’s discovery');
  // A fresh capture result is merged with what designers added.
  const again = M.withManual(m, M.sampleDiscovery('acme'));
  assert.equal(again.variants.length, before + 2);
  assert.equal(M.withManual(m, again).variants.length, before + 2, 'idempotent');
  const html = manualSources(m, { build: false });
  assert.match(html, /Endpoint stat/);
  assert.match(html, /data-arg="exit-notice" checked/);
});

test('crawl every page: the request reads the sitemap and allows up to 500 pages a site', () => {
  const m = noSite();
  m.sites.push({ url: 'https://brand.com', type: 'corporate', brand: 'corp' });
  assert.deepEqual([M.captureRequest(m).max, M.captureRequest(m).sitemap], [40, false]);
  m.crawlOpts.push('all-pages');
  assert.deepEqual([M.captureRequest(m).max, M.captureRequest(m).sitemap], [M.ALL_PAGES_MAX, true]);
  assert.match(S.captureCommand(mp(m)), /--max 500 --sitemap/);
});
