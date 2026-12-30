/**
 * Captures a three-page fictional HCP site served locally, in real headless Chrome.
 * Skipped when no Chrome or Edge is installed.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { capture, findChrome, sitemapUrls } from '../src/capture.ts';
import { aggregate, elementKey, placesOf } from '../../web/src/discovery.ts';

const ROUTES: Record<string, string> = { '/': 'index.html', '/efficacy': 'efficacy.html', '/safety': 'safety.html', '/robots.txt': 'robots.txt' };

test('captures a fixture HCP site: crawl, HCP gate, foundations and pharma components', { skip: !findChrome() && 'Chrome not installed', timeout: 240_000 }, async () => {
  const server = createServer(async (req, res) => {
    const f = ROUTES[(req.url ?? '/').split('?')[0] as string];
    if (!f) return void res.writeHead(404).end('not found');
    res.writeHead(200, { 'content-type': f.endsWith('.txt') ? 'text/plain' : 'text/html' }).end(await readFile(new URL(`fixture/${f}`, import.meta.url)));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const file = await capture({ sites: [{ url: origin, type: 'hcp', brand: 'fixture' }], max: 10, thumbs: 2 });
    const paths = file.pages.map((p) => new URL(p.url).pathname).sort();
    assert.deepEqual(paths, ['/', '/efficacy', '/safety'], 'same-site pages only, PDFs and other hosts skipped');
    const home = file.pages.find((p) => new URL(p.url).pathname === '/')!;
    assert.ok(home.thumb?.startsWith('data:image/jpeg'), 'home page thumbnail kept');
    assert.equal(file.pages.filter((p) => p.thumb).length, 2, 'thumbnail cap respected');
    assert.ok(home.colors['#6B2C91'], 'brand color recorded');
    assert.ok(home.fonts.Arial, 'font recorded');
    assert.equal(home.columns, 12, '12-column grid detected');
    const kinds = (p: typeof home) => p.elements.map((e) => `${e.kind}|${e.role}`);
    assert.ok(kinds(home).includes('isi|pinned'), 'pinned ISI found');
    assert.ok(kinds(home).includes('button|danger'), 'adverse event button is a danger button');
    const hero = home.elements.find((e) => e.kind === 'hero');
    assert.ok(hero, 'the opening band with the h1 is a hero');
    assert.equal(hero!.name, 'Treatment for adults', 'named by its heading');
    assert.equal(hero!.size, 32);
    assert.ok(!file.pages.find((p) => p.url.endsWith('/efficacy'))!.elements.some((e) => e.kind === 'hero'), 'no hero where the page has none');
    assert.ok(kinds(home).includes('button|outline'));
    assert.ok(kinds(home).includes('input|text'));
    assert.ok(!kinds(home).includes('hcp-gate|interstitial'), 'gate was passed before extraction');
    assert.ok(kinds(home).includes('button|icon'), 'a button with only an icon is an icon button');
    assert.equal(home.elements.find((e) => e.kind === 'button' && e.role === 'icon')?.name, 'Open the menu', 'named by its aria-label');
    assert.ok(kinds(home).includes('link|inline'), 'a link in a sentence');
    assert.ok(!home.elements.some((e) => e.kind === 'link' && /Efficacy|See the data/.test(e.name ?? '')), 'header links and links in cards belong to them');
    assert.ok(kinds(home).includes('alert|info'), 'a status message is an alert');
    assert.ok(kinds(home).includes('references|footnote'), 'a footnote');
    const eff = file.pages.find((p) => p.url.endsWith('/efficacy'))!;
    for (const k of ['tabs|pill', 'table|data', 'clinical|chart', 'references|list']) assert.ok(kinds(eff).includes(k), `efficacy page has ${k}`);
    const saf = file.pages.find((p) => p.url.endsWith('/safety'))!;
    assert.ok(kinds(saf).includes('safety|boxed-warning'));
    assert.ok(kinds(saf).includes('accordion|accordion'));
    const d = aggregate(file);
    assert.equal(d.pages.length, 3);
    assert.ok(d.variants.filter((v) => v.kind === 'button' && v.role === 'filled').length >= 2, 'two filled-button variants (drift)');

    // Component-level capture: pictures, states, mobile, and the data a person needs to judge it.
    const all = file.pages.flatMap((p) => p.elements);
    assert.ok(all.every((e) => !('cap' in e)), 'the in-page marker never reaches the file');
    const img = (s?: string) => !!s && s.startsWith('data:image/jpeg;base64,');
    const btn = home.elements.find((e) => e.kind === 'button' && e.role === 'filled' && e.shots)!;
    assert.ok(btn, 'a filled button was photographed');
    assert.ok(img(btn.shots!.default) && img(btn.shots!.context), 'cropped picture and its place on the page');
    assert.ok(img(btn.shots!.hover) && btn.shots!.hover !== btn.shots!.default, 'hover picture differs from default');
    assert.ok(img(btn.shots!.focus) && btn.shots!.focus !== btn.shots!.default, 'focus picture shows the focus ring');
    assert.ok(img(btn.shots!.mobile), 'mobile picture');
    assert.deepEqual(btn.states, ['hover', 'focus', 'mobile']);
    assert.ok(btn.name && btn.name.length > 1, `accessible name recorded: ${btn.name}`);
    assert.match(btn.html ?? '', /^(button|a)\b/, 'HTML outline starts at the element');
    assert.ok(btn.styles?.background && btn.styles.radius && btn.styles.padding, 'styles recorded');
    const acc = saf.elements.find((e) => e.kind === 'accordion' && e.shots);
    assert.ok(acc && img(acc.shots!.open), 'accordion photographed open');
    const v = d.variants.find((x) => x.kind === 'button' && x.role === 'filled' && x.shots)!;
    assert.ok(v && img(v.shots!.default), 'the variant carries the pictures of its first photographed instance');
    assert.ok(placesOf(d, v.id).length >= 1, 'every place it was found');
    const dlg = home.elements.find((e) => e.kind === 'modal')!;
    assert.ok(dlg, 'a closed dialog with a button that opens it is recorded');
    assert.equal(dlg.name, 'Dosing details');
    assert.equal(dlg.styles?.size, 'closed on the page');
    assert.ok(dlg.opened && img(dlg.shots?.default) && img(dlg.shots?.context), 'photographed open');
    assert.ok(img(dlg.shots?.mobile) && dlg.states?.includes('mobile'), 'and open at mobile width');
    const sel = home.elements.find((e) => e.kind === 'dropdown')!;
    assert.ok(sel.html?.startsWith('select') && img(sel.shots?.open) && sel.shots!.open !== sel.shots!.default, 'native select shown open, as a list');
    const combo = eff.elements.find((e) => e.kind === 'dropdown')!;
    assert.ok(combo.html?.includes('combobox') && img(combo.shots?.open), 'custom combobox opened');
    assert.ok(combo.shots!.open!.length > combo.shots!.default!.length * 1.3, 'the open picture takes in its list');
    assert.ok(home.elements.filter((e) => e.shots && e.kind !== 'modal').every((e) => e.shots!.context !== dlg.shots!.context), 'the dialog was closed again');
    const keys = new Set(all.filter((e) => e.shots).map(elementKey));
    assert.equal(keys.size, all.filter((e) => e.shots).length, 'one photographed instance per variant');

    const few = await capture({ sites: [{ url: origin, type: 'hcp', brand: 'fixture' }], max: 1, thumbs: 0, components: 2 });
    assert.equal(few.pages.flatMap((p) => p.elements).filter((e) => e.shots).length, 2, 'component budget respected');
    const none = await capture({ sites: [{ url: origin, type: 'hcp', brand: 'fixture' }], max: 1, thumbs: 0, components: 0 });
    assert.ok(none.pages[0]!.elements.every((e) => !e.shots), 'pictures off');
    assert.ok(none.pages[0]!.elements.some((e) => e.name || e.styles), 'data is still recorded without pictures');
  } finally {
    server.close();
  }
});

test('captures a folder of HTML emails as the brand’s email set', { skip: !findChrome() && 'Chrome not installed', timeout: 60_000 }, async () => {
  const folder = fileURLToPath(new URL('fixture/emails/', import.meta.url));
  const file = await capture({ sites: [], emails: [{ src: folder, brand: 'zentavi' }], thumbs: 1 });
  assert.deepEqual(file.sites, [{ url: 'email://zentavi', type: 'email', brand: 'zentavi' }]);
  assert.deepEqual(file.pages.map((p) => p.url).sort(), ['email://zentavi/new-data-alert', 'email://zentavi/welcome']);
  const kinds = (url: string) => file.pages.find((p) => p.url === url)!.elements.map((e) => `${e.kind}|${e.role}`);
  const alert = kinds('email://zentavi/new-data-alert');
  for (const k of ['button|filled', 'isi|inline', 'table|data', 'references|list']) assert.ok(alert.includes(k), `email has ${k}: ${alert.join(', ')}`);
  assert.ok(kinds('email://zentavi/welcome').includes('button|filled'), 'padded link with a fill is a button');
  const btn = file.pages.find((p) => p.url.endsWith('new-data-alert'))!.elements.find((e) => e.kind === 'button')!;
  assert.equal(btn.fill, '#6B2C91', 'bulletproof button takes its table cell fill');
  const d = aggregate(file);
  assert.deepEqual(d.pages.map((p) => p.type), ['email', 'email']);
  assert.ok(d.fonts.some((f) => f.family === 'Arial'));
  const shot = file.pages.flatMap((p) => p.elements).find((e) => e.shots);
  assert.ok(shot?.shots?.default && shot.shots.context, 'emails get a picture and its place in the email');
  assert.ok(!shot.shots.hover && !shot.shots.mobile && (shot.states ?? []).length === 0, 'no states or mobile pass for email');
});

test('crawl every page: the sitemap lists pages, follows indexes and drops other sites', async () => {
  const files: Record<string, string> = {
    'https://brand.com/robots.txt': 'User-agent: *\nDisallow: /admin\nSitemap: https://brand.com/sitemap_index.xml\n',
    'https://brand.com/sitemap_index.xml': '<?xml version="1.0"?><sitemapindex><sitemap><loc>https://brand.com/pages.xml</loc></sitemap><sitemap><loc>https://brand.com/pages.xml</loc></sitemap></sitemapindex>',
    'https://brand.com/pages.xml': '<urlset><url><loc>https://brand.com/</loc></url><url><loc> <![CDATA[https://brand.com/hcp/dosing?a=1&amp;b=2]]></loc></url><url><loc>https://brand.com/safety#top</loc></url><url><loc>https://other.com/x</loc></url></urlset>',
  };
  const got = await sitemapUrls('https://brand.com', async (u) => files[u] ?? null);
  assert.deepEqual(got, ['https://brand.com/', 'https://brand.com/hcp/dosing?a=1&b=2', 'https://brand.com/safety']);
  // No Sitemap line: the usual /sitemap.xml is tried.
  const plain = await sitemapUrls('https://x.com', async (u) => (u === 'https://x.com/sitemap.xml' ? '<urlset><url><loc>https://x.com/a</loc></url></urlset>' : null));
  assert.deepEqual(plain, ['https://x.com/a']);
  assert.deepEqual(await sitemapUrls('https://none.com', async () => null), []);
});

test('records the pages it could not capture, honours the site scope, and audits accessibility', { skip: !findChrome() && 'Chrome not installed', timeout: 120_000 }, async () => {
  const page = (body: string, lang = 'en') => `<!doctype html><html${lang ? ` lang="${lang}"` : ''}><head><title>t</title></head><body style="font:16px Arial;background:#fff;color:#111">${body}</body></html>`;
  const visited: string[] = [];
  const server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0] as string;
    visited.push(path);
    const html = (code: number, body: string) => void res.writeHead(code, { 'content-type': 'text/html' }).end(body);
    if (path === '/')
      return html(
        200,
        page(
          `<h1>Home</h1>
          <p style="color:#bbbbbb">Light grey text that fails contrast</p>
          <p style="font-size:10px">Tiny legal text on the home page</p>
          <img src="/hero.png" width="40" height="40">
          <img src="/divider.png" alt="" width="40" height="4">
          <input type="text" name="zip">
          <a href="/ok" style="display:inline-block;width:16px;height:16px;overflow:hidden">OK page</a>
          <a href="/forbidden">Forbidden</a> <a href="/gone">Gone</a> <a href="/login">Login</a> <a href="/careers/apply">Careers</a>`,
          '',
        ),
      );
    if (path === '/ok') return html(200, page('<h1>Fine</h1><p>Everything here passes.</p>'));
    if (path === '/forbidden') return html(403, page('<h1>Forbidden</h1>'));
    if (path === '/login') return html(200, page('<form><label>User <input name="u"></label><label>Password <input type="password" name="p"></label></form>'));
    if (path === '/careers/apply') return html(200, page('<h1>Careers</h1>'));
    if (path === '/hero.png' || path === '/divider.png') return void res.writeHead(200, { 'content-type': 'image/png' }).end();
    return html(404, page('<h1>Not found</h1>'));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const file = await capture({ sites: [{ url: origin, type: 'corporate', brand: 'fixture', scope: { exclude: ['/careers/*'], max: 10 } }], robots: false, thumbs: 0, components: 0, timeoutMs: 8000 });
    assert.deepEqual(file.pages.map((p) => new URL(p.url).pathname).sort(), ['/', '/ok']);
    const why = Object.fromEntries((file.skipped ?? []).map((k) => [new URL(k.url).pathname, `${k.reason}${k.status ? ` ${k.status}` : ''}`]));
    assert.deepEqual(why, { '/forbidden': 'blocked 403', '/gone': 'missing 404', '/login': 'login' });
    assert.ok(!visited.includes('/careers/apply'), 'an excluded path is never opened');
    const home = file.pages.find((p) => new URL(p.url).pathname === '/')!;
    const c = home.a11y?.counts ?? {};
    assert.equal(c.contrast, 1, 'the light grey paragraph');
    assert.equal(c.tiny, 1, 'the 10 px text');
    assert.equal(c.alt, 1, 'the image with no alt; alt="" is decorative and passes');
    assert.equal(c.label, 1, 'the unlabelled field');
    assert.equal(c.lang, 1, 'no lang on the html element');
    assert.ok((c.target ?? 0) >= 1, 'the 16 px link');
    assert.ok(home.a11y?.examples?.some((e) => e.check === 'contrast' && /#BBBBBB on #FFFFFF/.test(e.text)));
    const ok = file.pages.find((p) => new URL(p.url).pathname === '/ok')!;
    assert.deepEqual(ok.a11y?.counts, {}, 'a clean page has no findings');
    const d = aggregate(file);
    assert.equal(d.skipped?.length, 3);
    assert.equal(d.skipped?.[0]?.site, origin);
    assert.ok(d.a11y?.some((f) => f.check === 'contrast' && f.pages === 1));
  } finally {
    server.close();
  }
});
