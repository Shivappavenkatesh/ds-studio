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
import { capture, findChrome } from '../src/capture.ts';
import { aggregate } from '../../web/src/discovery.ts';

const ROUTES: Record<string, string> = { '/': 'index.html', '/efficacy': 'efficacy.html', '/safety': 'safety.html', '/robots.txt': 'robots.txt' };

test('captures a fixture HCP site: crawl, HCP gate, foundations and pharma components', { skip: !findChrome() && 'Chrome not installed', timeout: 90_000 }, async () => {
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
    assert.ok(kinds(home).includes('button|outline'));
    assert.ok(kinds(home).includes('input|text'));
    assert.ok(!kinds(home).includes('hcp-gate|interstitial'), 'gate was passed before extraction');
    const eff = file.pages.find((p) => p.url.endsWith('/efficacy'))!;
    for (const k of ['tabs|pill', 'table|data', 'clinical|chart', 'references|list']) assert.ok(kinds(eff).includes(k), `efficacy page has ${k}`);
    const saf = file.pages.find((p) => p.url.endsWith('/safety'))!;
    assert.ok(kinds(saf).includes('safety|boxed-warning'));
    assert.ok(kinds(saf).includes('accordion|accordion'));
    const d = aggregate(file);
    assert.equal(d.pages.length, 3);
    assert.ok(d.variants.filter((v) => v.kind === 'button' && v.role === 'filled').length >= 2, 'two filled-button variants (drift)');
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
});
