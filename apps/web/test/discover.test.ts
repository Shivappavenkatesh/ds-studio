/**
 * Row D · Discover: a crawl scope per site, the pages a capture could not get (with a decision on each),
 * and automated accessibility findings on today's sites.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/mvp.ts';
import * as S from '../src/mvpScreens.ts';
import { a11yFindings, aggregate, globTest, inScope, parsePaths, scopeLine, type CaptureFile } from '../src/discovery.ts';

const project = (m: M.MvpState) => ({ id: 'p1', client: 'Nordia', project: 'DS', mode: 'mvp', colors: { primary: '#1F5FA8' }, updated: 'now', mvp: m }) as unknown as Parameters<typeof S.discover>[0];
const ui = (extra: Partial<S.MvpUI> = {}): S.MvpUI => ({ dashFilter: 'all', comp: null, approveFilter: 'all', draft: { client: '', industry: '', channels: ['web'], brands: [], reviewers: [] }, importError: null, ...extra });
function withSite(): M.MvpState {
  const m = M.newMvp([{ id: 'corp', name: 'Corporate', area: 'Corporate', hex: '#1F5FA8' }], [{ id: 'r1', name: 'Ana', role: 'UX Director', scope: ['all'] }]);
  m.books.push({ id: 'b1', name: 'Brand book.pdf', size: 1000, brand: 'corp' });
  m.sites.push({ url: 'https://nordia.example', type: 'corporate', brand: 'corp' });
  return m;
}
const file = (): CaptureFile => ({
  format: 'ds-studio-capture@1',
  capturedAt: '2026-12-23T09:00:00Z',
  sites: [{ url: 'https://nordia.example', type: 'corporate', brand: 'corp' }],
  pages: [
    { url: 'https://nordia.example/', colors: { '#1F5FA8': 3 }, fonts: { Arial: 4 }, sizes: { 16: 4 }, spacing: { 16: 2 }, elements: [{ kind: 'button', role: 'primary', fill: '#1F5FA8' }], a11y: { counts: { contrast: 2, tiny: 1 }, examples: [{ check: 'contrast', text: '#BBBBBB on #FFFFFF (1.9:1)' }] } },
    { url: 'https://nordia.example/about', colors: {}, fonts: {}, sizes: {}, spacing: {}, elements: [], a11y: { counts: { contrast: 1, target: 3 } } },
  ],
  skipped: [
    { url: 'https://nordia.example/de/therapie', reason: 'blocked', status: 403 },
    { url: 'https://nordia.example/enrol', reason: 'login' },
    { url: 'https://nordia.example/private', reason: 'robots' },
    { url: 'https://elsewhere.example/x', reason: 'error' },
  ],
});

test('path globs: folders, wildcards, include and exclude', () => {
  assert.ok(globTest('/careers/*')('/careers/apply'));
  assert.ok(globTest('/careers/*')('/careers'), 'a folder glob matches the folder itself');
  assert.ok(!globTest('/careers/*')('/careersfair'));
  assert.ok(globTest('/products/*/dosing')('/products/zentavi/dosing'));
  assert.ok(globTest('/a.b')('/a.b') && !globTest('/a.b')('/axb'), 'dots are literal');
  assert.ok(inScope(undefined, '/anything'));
  assert.ok(inScope({ include: ['/products/*'] }, '/products/x'));
  assert.ok(!inScope({ include: ['/products/*'] }, '/about'));
  assert.ok(!inScope({ include: ['/products/*'], exclude: ['/products/old/*'] }, '/products/old/a'));
  assert.deepEqual(parsePaths(' /a/*, /b\n careers/* ,'), { paths: ['/a/*', '/b'], bad: ['careers/*'] });
  assert.equal(scopeLine(undefined), 'Project crawl settings');
  assert.equal(scopeLine({ all: true, exclude: ['/careers/*'] }), 'Every page, up to 500 · excludes /careers/*');
});

test('a site gets its own scope, cleaned, and it rides along to the capture', () => {
  const m = withSite();
  assert.ok(M.setSiteScope(m, 0, { include: [' /products/* ', 'nope', '/a,b'], exclude: ['/careers/*', '/careers/*'], max: 900, all: true }));
  assert.deepEqual(m.sites[0]?.scope, { all: true, max: 500, include: ['/products/*'], exclude: ['/careers/*'] }, 'bad paths dropped, duplicates merged, the limit capped');
  assert.deepEqual(M.captureRequest(m).sites[0]?.scope, m.sites[0]?.scope);
  assert.match(S.captureCommand(project(m)), /--site "https:\/\/nordia\.example,corporate,corp,all,max=500,include=\/products\/\*,exclude=\/careers\/\*"/);
  assert.ok(M.setSiteScope(m, 0, undefined));
  assert.equal(m.sites[0]?.scope, undefined, 'back to the project settings');
  assert.ok(!M.setSiteScope(m, 5, {}), 'no such site');
  m.discovery = aggregate(file());
  assert.ok(!M.setSiteScope(m, 0, { max: 10 }), 'locked once discovery has started');
});

test('the scope drawer shows the site, its settings and errors, and the site row says what is set', () => {
  const m = withSite();
  M.setSiteScope(m, 0, { exclude: ['/careers/*'], max: 60 });
  const html = S.scopeDrawer(project(m), ui({ scopeSite: 0, scopeError: 'The page limit is a whole number from 1 to 500.' }));
  assert.match(html, /role="dialog"/);
  assert.match(html, /Crawl scope · nordia\.example/);
  assert.match(html, /id="scope-exclude" value="\/careers\/\*"/);
  assert.match(html, /id="scope-max" value="60"/);
  assert.match(html, /role="alert"/);
  assert.match(html, /Use project settings/);
  assert.equal(S.scopeDrawer(project(m), ui({ scopeSite: 3 })), '', 'nothing for a site that is gone');
  const refused = S.scopeDrawer(project(m), ui({ scopeSite: 0, scopeError: 'Paths start with a slash', scopeDraft: { include: 'products/*', exclude: '/careers/*', all: true, max: '60', bad: 'scope-include' } }));
  assert.match(refused, /id="scope-include" value="products\/\*" aria-describedby="scope-include-hint scope-error" aria-invalid="true"/, 'what was typed is kept, and the field is marked');
  assert.match(refused, /id="scope-all" checked/);
  assert.match(S.intake(project(m)).main, /Up to 60 pages · excludes \/careers\/\*/);
  assert.match(S.intake(project(m)).main, /data-action="scope-open"/);
});

test('skipped pages and audits carry into the discovery, worst findings first', () => {
  const d = aggregate(file());
  assert.deepEqual(d.skipped?.map((k) => k.reason), ['blocked', 'login', 'robots'], 'pages of unlisted sites are dropped');
  assert.equal(d.skipped?.[0]?.site, 'https://nordia.example');
  assert.deepEqual(d.a11y?.map((f) => [f.check, f.count, f.pages]), [['contrast', 3, 2], ['target', 3, 1], ['tiny', 1, 1]]);
  assert.deepEqual(d.a11y?.[0]?.examples, ['#BBBBBB on #FFFFFF (1.9:1)']);
  assert.deepEqual(a11yFindings([]), []);
  const old = aggregate({ ...file(), skipped: undefined, pages: file().pages.map(({ a11y: _a, ...p }) => p) });
  assert.equal(old.skipped, undefined, 'older captures have neither');
  assert.equal(old.a11y, undefined);
});

test('each page not captured gets a decision; robots.txt skips are only listed', () => {
  const m = withSite();
  const d = aggregate(file());
  m.discovery = d;
  assert.equal(M.openGaps(m, d).length, 2);
  assert.ok(!M.decideGap(m, d, 'https://nordia.example/private', 'gap'), 'robots skips need no decision');
  assert.ok(!M.decideGap(m, d, 'https://nordia.example/unknown', 'gap'));
  assert.ok(M.decideGap(m, d, 'https://nordia.example/enrol', 'out'));
  assert.equal(M.openGaps(m, d).length, 1);
  assert.equal(M.acceptOpenGaps(m, d), 1);
  assert.deepEqual(m.gapDecisions, { 'https://nordia.example/enrol': 'out', 'https://nordia.example/de/therapie': 'gap' });
  assert.ok(M.decideGap(m, d, 'https://nordia.example/enrol', null), 'undo');
  assert.equal(M.openGaps(m, d).length, 1);
  const md = M.discoveryReport('Nordia', m, d);
  assert.match(md, /## Pages not captured/);
  assert.match(md, /\| https:\/\/nordia\.example\/de\/therapie \| Blocked \(403\) \| Known gap \|/);
  assert.match(md, /\| https:\/\/nordia\.example\/enrol \| Login wall \| Not decided yet \|/);
  assert.match(md, /Client’s robots\.txt/);
  assert.match(md, /## Accessibility on today’s sites/);
  assert.match(md, /\| Text below the contrast minimum \| 1\.4\.3 \| 3 \| 2 \| Foundations · Colour \|/);
});

test('the report has tabs for pages not captured and accessibility', () => {
  const m = withSite();
  const d = aggregate(file());
  m.discovery = d;
  const report = S.discover(project(m), ui());
  assert.match(report.main, /role="tablist" aria-label="Discovery report"/);
  assert.match(report.main, /Pages not captured · 2 to decide/);
  assert.match(report.main, /Accessibility · 3/);
  assert.match(report.panel ?? '', /Not captured.*3 · 2 to decide/s);
  const gaps = S.discover(project(m), ui({ discoverTab: 'gaps' })).main;
  assert.match(gaps, /Pages we couldn’t capture · 3/);
  assert.match(gaps, /data-action="gap-decide" data-arg="https:\/\/nordia\.example\/enrol" data-v="gap"/);
  assert.match(gaps, /Mark all 2 as known gaps/);
  assert.match(gaps, /1 page skipped because the site’s robots\.txt/);
  M.acceptOpenGaps(m, d);
  assert.match(S.discover(project(m), ui({ discoverTab: 'gaps' })).main, /Every page that couldn’t be captured has a decision/);
  const a11y = S.discover(project(m), ui({ discoverTab: 'a11y' })).main;
  assert.match(a11y, /Text below the contrast minimum/);
  assert.match(a11y, /data-route="color"/);
  assert.match(a11y, /Not a full audit/);
  m.discovery = aggregate({ ...file(), skipped: undefined, pages: file().pages.map(({ a11y: _a, ...p }) => p) });
  assert.match(S.discover(project(m), ui({ discoverTab: 'a11y' })).main, /before DS Studio checked accessibility/);
  assert.match(S.discover(project(m), ui({ discoverTab: 'gaps' })).main, /Every page was captured/);
});

test('the sample client shows gaps and accessibility findings too', () => {
  const s = M.sampleState(Object.keys(M.SAMPLES)[0] as string);
  const d = s.discovery ?? M.sampleDiscovery(Object.keys(M.SAMPLES)[0] as string);
  assert.ok(d?.skipped?.length, 'sample gaps');
  assert.ok(d?.a11y?.some((f) => f.check === 'contrast'), 'sample findings');
});
