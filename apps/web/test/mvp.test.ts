/**
 * The MVP journey model: capture aggregation, consolidation, foundations, brand themes,
 * the single review, the pilot and the deliverables. Pure functions, no DOM.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, classifyPage, elementKey, parseImport, placesOf, sampleCapture, siteOf, type CaptureFile } from '../src/discovery.ts';
import { capturedCard, sizesStrip } from '../src/captured.ts';
import * as F from '../src/foundations.ts';
import * as M from '../src/mvp.ts';
import { figmaLibrary, summarize } from '../src/figma.ts';
import { FAMILY_KINDS } from '../src/figmaComponents.ts';
import { countTokens, tokenChecks, tokenErrors, tokens, walk } from '../src/tokensExport.ts';
import * as E from '../src/evidence.ts';
import { preview as previewOf } from '../src/preview.ts';
import * as D from '../src/componentDocs.ts';
import { SPECS, specById } from '../src/specs.ts';
import * as S from '../src/specs.ts';
import { drawSpec, looksOf, stressCases } from '../src/specPreview.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const acme = () => {
  const m = M.sampleState('acme');
  m.discovery = M.sampleDiscovery('acme');
  return m as M.MvpState & { discovery: NonNullable<M.MvpState['discovery']> };
};

test('aggregate: pages go to the right site, duplicates are counted once, variants dedupe by style', () => {
  const file: CaptureFile = {
    format: 'ds-studio-capture@1',
    capturedAt: '2026-12-01T00:00:00Z',
    sites: [{ url: 'https://brand.com', type: 'corporate', brand: 'corp' }, { url: 'https://brand.com/hcp', type: 'hcp', brand: 'x' }],
    pages: [
      { url: 'https://brand.com/', colors: { '#1f5fa8': 3, 'rgb(0,0,0)': 1 }, fonts: { Inter: 5 }, sizes: { '14': 3 }, spacing: { '16': 2 }, elements: [{ kind: 'button', role: 'filled', fill: '#1f5fa8', radius: 6 }] },
      { url: 'https://brand.com/', colors: {}, fonts: {}, sizes: {}, spacing: {}, elements: [] },
      { url: 'https://brand.com/hcp/dosing', colors: { '#1F5FA8': 1 }, fonts: { Inter: 1 }, sizes: {}, spacing: {}, elements: [{ kind: 'button', role: 'filled', fill: '#1F5FA8', radius: 6 }, { kind: 'button', role: 'filled', fill: '#1F5FA8', radius: 20 }] },
      { url: 'https://elsewhere.com/', colors: {}, fonts: {}, sizes: {}, spacing: {}, elements: [] },
    ],
  };
  const d = aggregate(file);
  assert.equal(d.pages.length, 2, 'duplicate URL and foreign host dropped');
  assert.deepEqual(d.sites.map((s) => s.pages), [1, 1]);
  assert.equal(d.colors.length, 1, 'only hex colors, normalised');
  assert.equal(d.colors[0]?.pages, 2);
  assert.equal(d.variants.length, 2, 'radius 6 and radius 20 are distinct variants');
  assert.equal(d.variants[0]?.pages, 2);
  assert.equal(siteOf('https://brand.com/hcp/x', file.sites)?.type, 'hcp', 'longest path prefix wins');
  assert.equal(classifyPage('https://brand.com/products/zentavi', 'corporate'), 'product');
});

test('component-level capture: a variant carries its first photographed instance, its places, and the card shows them', () => {
  const pic = (x: string) => `data:image/jpeg;base64,${x}`;
  const file: CaptureFile = {
    format: 'ds-studio-capture@1',
    capturedAt: '2026-12-01T00:00:00Z',
    sites: [{ url: 'https://brand.com', type: 'hcp', brand: 'x' }],
    pages: [
      { url: 'https://brand.com/', colors: {}, fonts: {}, sizes: {}, spacing: {}, elements: [{ kind: 'button', role: 'filled', fill: '#1f5fa8', radius: 6, name: 'No picture yet' }] },
      { url: 'https://brand.com/dosing', colors: {}, fonts: {}, sizes: {}, spacing: {}, elements: [{ kind: 'button', role: 'filled', fill: '#1F5FA8', radius: 6.2, name: 'See dosing', html: 'a.btn', styles: { background: '#1F5FA8', padding: '10px 18px 10px 18px' }, shots: { default: pic('AAA'), context: pic('BBB'), hover: pic('CCC') }, states: ['hover', 'focus', 'mobile'] }, { kind: 'table', role: 'data', name: '', shots: { default: pic('DDD') }, states: [] }] },
    ],
  };
  const d = aggregate(file);
  const v = d.variants.find((x) => x.kind === 'button')!;
  assert.equal(d.variants.filter((x) => x.kind === 'button').length, 1, 'same variant after normalising');
  assert.equal(elementKey(file.pages[0]!.elements[0]!), elementKey(file.pages[1]!.elements[0]!), 'elementKey normalises like aggregate');
  assert.equal(v.name, 'See dosing', 'detail comes from the photographed instance');
  assert.equal(v.example, 'https://brand.com/dosing', 'and links to its page');
  assert.deepEqual(placesOf(d, v.id), ['https://brand.com/', 'https://brand.com/dosing'], 'every place it was found');
  const html = capturedCard(d, [v]);
  for (const x of ['As found', 'On the page', 'Hover', pic('CCC'), 'See dosing', 'a.btn', 'padding', '2026-12-01', 'brand.com/dosing']) assert.ok(html.includes(x), `card shows ${x}`);
  assert.equal(html.match(/Not captured/g)?.length, 2, 'focus and mobile apply but have no picture: shown as not captured');
  const t = capturedCard(d, [d.variants.find((x) => x.kind === 'table')!]);
  assert.ok(t.includes('None: a screen reader announces no name'), 'a missing accessible name is a finding, not a blank');
  assert.ok(!t.includes('Not captured'), 'no states apply to a table');
  assert.ok(capturedCard({ ...d, source: 'sample' }, [v]).includes('Sample data has no pictures'), 'sample data says it has none');
  assert.equal(capturedCard(d, []), '', 'an added component has no capture');
  // Sizes side by side, smallest first; opened dialogs and native selects say how they were pictured.
  const mk = (id: string, size: number, h: number, uses: number) => ({ ...v, id, size, uses, styles: { size: `100 × ${h}` }, shots: { default: pic(id) } });
  const strip = sizesStrip([mk('v9', 16, 48, 2), mk('v8', 14, 40, 9), mk('v7', 14, 40, 1), { ...v, id: 'v6', shots: {} }]);
  assert.ok(strip.includes('Sizes found'));
  assert.equal(strip.match(/<figure>/g)?.length, 2, 'one picture per text size and height, the most used');
  assert.ok(strip.indexOf('40 tall') < strip.indexOf('48 tall') && strip.includes(pic('v8')) && !strip.includes(pic('v7')));
  assert.equal(sizesStrip([mk('v9', 16, 48, 2)]), '', 'one size: nothing to compare');
  assert.match(capturedCard(d, [{ ...v, opened: true }]), /Opened by the capture/);
  assert.match(capturedCard(d, [{ ...v, html: 'select', states: ['open'], shots: { default: pic('S'), open: pic('O') } }]), /the browser draws the real menu/);
});

test('parseImport: accepts a capture, refuses anything else with a reason', () => {
  const ok = parseImport(JSON.stringify(sampleCapture(M.SAMPLES.kestrel!.sites)));
  assert.ok(ok.ok && ok.discovery.pages.length > 10);
  const bad = parseImport('{"hello":1}');
  assert.ok(!bad.ok && /capture/.test(bad.error));
  assert.ok(!parseImport('not json').ok);
});

test('sample data is deterministic and pharma-shaped', () => {
  const a = M.sampleDiscovery('acme')!;
  const b = M.sampleDiscovery('acme')!;
  assert.deepEqual(a, b);
  assert.equal(a.pages.length, 164, '146 web pages and 18 email templates');
  assert.equal(a.sites.length, 6, '4 websites and 2 email sets');
  assert.ok(a.variants.length > 90, `many near-duplicate variants: ${a.variants.length}`);
  for (const k of ['isi', 'safety', 'references', 'hcp-gate', 'clinical'] as const) assert.ok(a.variants.some((v) => v.kind === k), `finds ${k}`);
});

test('consolidation: tiny core groups need a decision; merging folds variants into the main component', () => {
  const m = acme();
  const d = m.discovery;
  const open = M.undecided(m, d);
  assert.ok(open.length >= 2 && open.length <= 5, `a handful of decisions: ${open.length}`);
  assert.ok(open.every((g) => g.layer === 'core'), 'pharma components are never merged away');
  const before = M.components(m, d).length;
  const g = open.find((x) => x.id === 'tabs|underline') ?? open[0]!;
  const into = M.components(m, d).find((c) => c.id === g.decide!.into)!;
  m.decisions[g.id] = 'merge';
  const after = M.components(m, d);
  assert.equal(after.length, before - 1);
  assert.equal(after.find((c) => c.id === into.id)!.variants.length, into.variants.length + g.variants.length);
  assert.ok(after.length < d.variants.length / 3, `${d.variants.length} variants → ${after.length} components`);
});

test('foundations: ramps follow the corporate brand, status colors stay distinct, scale steps fixed', () => {
  const m = acme();
  const cp = M.colorPlan(m.discovery, m.brands[0]!.hex);
  assert.equal(cp.ramps[0]?.id, 'primary');
  assert.equal(cp.ramps[0]?.base, '#1F5FA8', 'corporate blue anchors the core');
  assert.equal(cp.ramps[0]?.steps[6], '#1F5FA8', 'kept exactly at 600');
  assert.ok(cp.brandOnly.some((b) => b.hex === '#6B2C91'), 'Zentavi purple is a theme color, not core');
  assert.notEqual(cp.ramps.find((r) => r.id === 'warning')?.base, '#C2410C', 'Calibrin orange is not the warning color');
  assert.ok(cp.removed.length > 0, 'one-off colors retired');
  const tp = M.typePlan(m.discovery);
  assert.equal(tp.steps.length, 9);
  assert.deepEqual(tp.belowLegal, [10], 'patient-site 10px text flagged');
  assert.equal(M.family('#1C2430'), 'neutral', 'near-black text is neutral, not blue');
});

test('brand themes come from each brand’s own sites; missing brand books are flagged', () => {
  const m = acme();
  const ts = M.themes(m, m.discovery);
  const by = (id: string) => ts.find((t) => t.brand.id === id)!;
  assert.equal(by('zentavi').primary, '#6B2C91');
  assert.equal(by('orvessa').heading, 'Nunito Sans');
  assert.equal(by('orvessa').radius, 12);
  assert.equal(by('calibrin').hasBook, false);
  assert.equal(by('corporate').hasBook, true);
});

test('one review: items move draft → review → approved/rejected; M3 when all approved', () => {
  const m = acme();
  assert.equal(M.items(m).length, 0, 'nothing to review before consolidation');
  for (const g of M.undecided(m, m.discovery)) m.decisions[g.id] = 'keep';
  m.consolidated = true;
  const all = M.items(m);
  assert.ok(all.some((i) => i.area === 'foundations') && all.some((i) => i.layer === 'pharma') && all.some((i) => i.area === 'brands'));
  assert.equal(M.maturity(m).level, 'M2');
  assert.equal(M.resume(m), 'system');
  M.decide(m, 'f-color', true, 'X');
  assert.equal(M.statusOf(m, 'f-color'), 'draft', 'cannot approve before it is sent');
  assert.equal(M.sendForReview(m, all.map((i) => i.id)), all.length);
  assert.equal(M.resume(m), 'approve');
  M.decide(m, 'b-zentavi', false, 'Mei Lin', 'Lighter tint');
  assert.equal(M.statusOf(m, 'b-zentavi'), 'rejected');
  assert.equal(m.comments[0]?.who, 'Mei Lin');
  for (const i of all) M.decide(m, i.id, true, 'R');
  assert.ok(!M.allApproved(m), 'the rejected theme still blocks M3');
  M.revise(m, 'b-zentavi');
  M.sendForReview(m, ['b-zentavi']);
  M.decide(m, 'b-zentavi', true, 'Mei Lin');
  assert.ok(M.allApproved(m));
  assert.equal(M.maturity(m).level, 'M3');
  assert.equal(M.resume(m), 'pilot');
  assert.ok(M.canOpen(m, 'pilot') && !M.canOpen(m, 'deliver'));
  const zen = all.find((i) => i.id === 'b-zentavi')!;
  assert.equal(zen.reviewer?.name, 'Mei Lin', 'brand themes go to their brand lead');
  assert.equal(all.find((i) => i.layer === 'pharma')?.reviewer?.name, 'Daniel Kim');
});

test('pilot: candidates cover different page types; mapping gives coverage; deliverables generate', () => {
  const m = acme();
  m.consolidated = true;
  const cands = M.candidates(m.discovery);
  assert.equal(cands.length, 3);
  assert.equal(new Set(cands.map((c) => c.page.type)).size, 3);
  const r = M.pilotRows(m, m.discovery, cands[0]!.page.url);
  assert.equal(r.coverage, 100, 'every found element maps to a component');
  m.pilot = { page: cands[0]!.page.url, built: true, checks: [], signed: true };
  const d = m.discovery;
  assert.match(M.discoveryReport('Acme Health', m, d), /164 pages/);
  assert.match(M.discoveryReport('Acme Health', m, d), /Channels: Web, Email/);
  assert.equal(M.inventoryCsv(d).split('\n').length, d.variants.length + 1);
  assert.match(M.rationalizationReport('Acme Health', m, d), /variants →/);
  const t = tokens(m, d) as Any;
  assert.equal(t.role.color['action-primary'].$extensions['com.ds-studio'].modes.brand.zentavi, '{base.color.brand.zentavi.600}', 'each brand points at its own ramp');
  assert.equal(t.base.color.brand.zentavi['600'].$value.hex, '#6B2C91', '…whose 600 is the brand color');
  assert.ok(countTokens(t) > 100);
  assert.match(M.architectureReport('Acme Health', m, d), /Zentavi/);
  assert.match(M.pilotReport('Acme Health', m, d), /100%/);
});

test('channels: web always, email optional; layouts, responsive type and component support follow', () => {
  const m = acme();
  const d = m.discovery;
  assert.deepEqual(M.channelsOf(m), ['web', 'email']);
  assert.deepEqual(M.layoutsOf(m).map((l) => l.id), ['desktop', 'tablet', 'mobile', 'email']);
  assert.equal(M.emailsOf(m).length, 2);
  const nw = M.sampleState('northwind');
  assert.deepEqual(M.layoutsOf(nw).map((l) => l.id), ['desktop', 'tablet', 'mobile']);
  delete nw.channels;
  assert.deepEqual(M.channelsOf(nw), ['web'], 'projects saved before channels are web only');
  for (const t of M.TYPE_STEPS) {
    assert.ok(t.by.desktop[0] >= t.by.tablet[0] && t.by.tablet[0] >= t.by.mobile[0] - 1, `${t.token} steps down`);
    assert.equal(t.by.desktop[0], t.px);
  }
  const legal = M.TYPE_STEPS.find((t) => t.token === 'legal')!;
  assert.ok(legal.by.mobile[0] >= 12 && legal.by.email[0] >= 13, 'legal text readable on phones and in iOS Mail');
  assert.deepEqual(M.componentChannels(m, { kind: 'input' }), ['web']);
  assert.deepEqual(M.componentChannels(m, { kind: 'isi' }), ['web', 'email']);
  assert.deepEqual(M.componentChannels(nw, { kind: 'isi' }), ['web']);
  assert.ok(d.pages.filter((p) => p.type === 'email').length === 18);
  assert.ok(M.candidates(d).every((c) => c.page.type !== 'email'), 'the pilot rebuilds a web page');
  assert.equal(M.shortPath('email://zentavi/welcome'), 'Email · welcome');
  m.consolidated = true;
  const t = tokens(m, d) as Any;
  const ext = (x: Any) => x.$extensions['com.ds-studio'];
  assert.deepEqual(ext(t).modes.layout, ['desktop', 'tablet', 'mobile', 'email']);
  assert.deepEqual(ext(t.role.font.size.display).modes.layout.mobile, { value: 32, unit: 'px' });
  assert.equal(ext(t.role.layout.columns).modes.layout.email, 2);
  assert.deepEqual(ext(t.role.font.family.text).modes.layout.email, ['Arial', 'Helvetica', 'sans-serif'], 'email has its own font stack');
});

test('figma library: brand and layout modes, aliases resolve, a style set per layout, undo covers everything', () => {
  const m = acme();
  const d = m.discovery;
  for (const g of M.groups(d).filter((x) => x.decide)) m.decisions[g.id] = 'merge';
  m.consolidated = true;
  const pl = figmaLibrary('acme', m, d, 3);
  const ops = pl.batches.flatMap((b) => b.ops);
  assert.equal(new Set(ops.map((o) => o.key)).size, ops.length, 'keys are unique');
  assert.ok(ops.every((o) => o.key.startsWith('acme:v3:fwd:')));
  const coll = Object.fromEntries(ops.flatMap((o) => (o.op === 'ensureCollection' ? [[o.name, o.modes]] : [])));
  assert.deepEqual(coll.Color, ['Acme Health', 'Zentavi', 'Orvessa', 'Calibrin']);
  assert.deepEqual(coll.Responsive, ['Desktop', 'Tablet', 'Mobile', 'Email']);
  const vars = ops.flatMap((o) => (o.op === 'ensureVariable' ? [o] : []));
  const names = new Set(vars.map((v) => `${v.collection}/${v.name}`));
  for (const v of vars) {
    assert.deepEqual(Object.keys(v.valuesByMode).sort(), [...(coll[v.collection] as string[])].sort(), `${v.name} has every mode`);
    for (const val of Object.values(v.valuesByMode)) if ('alias' in val) assert.ok(names.has(`${val.alias.collection}/${val.alias.name}`), `${v.name} → ${val.alias.name}`);
  }
  const action = vars.find((v) => v.name === 'action/primary')!;
  assert.deepEqual(action.valuesByMode.Zentavi, { alias: { collection: 'Primitives', name: 'brand/zentavi/600' } });
  const zen = vars.find((v) => v.name === 'brand/zentavi/600')!;
  assert.deepEqual(zen.valuesByMode.Value, { hex: '#6B2C91' }, 'the brand color is kept exactly');
  const radius = vars.find((v) => v.name === 'radius/control')!;
  assert.deepEqual(radius.valuesByMode.Orvessa, { number: 12 });
  const size = vars.find((v) => v.name === 'font-size/display')!;
  assert.deepEqual(size.valuesByMode.Mobile, { number: 32 });
  const styles = ops.flatMap((o) => (o.op === 'ensureTextStyle' ? [o] : []));
  assert.equal(styles.length, 9 * 4);
  assert.ok(styles.filter((s) => s.name.startsWith('Email/')).every((s) => s.family === 'Arial'));
  assert.equal(styles.find((s) => s.name === 'Mobile/Legal')?.size, 12);
  const kit = ops.find((o) => o.op === 'ensureResponsiveKit');
  assert.ok(kit && kit.op === 'ensureResponsiveKit');
  assert.deepEqual(kit.layouts.map((l) => [l.name, l.cardsPerRow, l.isi]), [['Desktop', 3, 'pinned'], ['Tablet', 2, 'pinned'], ['Mobile', 1, 'collapsed'], ['Email', 2, 'inline']]);
  assert.ok(ops.some((o) => o.op === 'ensureComponentSet' && o.name === 'Email button'));
  const sum = summarize(pl);
  // Button and Email button, a set per other proposed component (30 for Acme, 4 of them buttons), then the responsive kit.
  assert.equal(sum.componentSets[0], 'Button');
  assert.ok(sum.componentSets.includes('Email button'));
  assert.deepEqual(sum.componentSets.slice(-5), ['Header', 'Hero', 'Card', 'ISI', 'Footer'].map((k) => `Responsive / ${k}`));
  const comps = M.components(m, m.discovery!);
  // Button, Icon Button, Button Group and Email button, 34 sets of the other families and navigation, 17 content sets, 15 media and page-level sets, 15 overlay, wayfinding and video collection sets, a set per other component, then the responsive kit.
  assert.equal(sum.componentSets.length, 4 + 34 + 17 + 15 + 15 + comps.filter((c) => !FAMILY_KINDS.has(c.kind)).length + 5);
  assert.ok(['Text Input', 'Dropdown', 'Checkbox', 'Radio Button', 'Toggle', 'Link', 'Text Link', 'Card', 'Accordion', 'Tabs'].every((n) => sum.componentSets.includes(n)));
  assert.ok(pl.components.filter((c) => comps.find((x) => x.id === c.id)?.kind === 'input').every((c) => c.set === 'Text Input'), 'found inputs map to the Text Input family');
  assert.equal(new Set(sum.componentSets).size, sum.componentSets.length, 'no two sets share a name');
  assert.equal(pl.components.length, comps.length, 'every proposed component is indexed');
  assert.ok(pl.components.filter((c) => c.set === 'Button').length === comps.filter((c) => c.kind === 'button' && c.role !== 'icon').length, 'every button type except the icon button, which is its own component');
  const trees = ops.flatMap((o) => (o.op === 'ensureComponentTree' ? [o] : []));
  assert.ok(trees.some((t) => t.page === 'Components / ISI' && t.name === 'Boxed Warning'));
  assert.ok(comps.filter((c) => c.kind === 'isi').every((c) => pl.components.find((x) => x.id === c.id)?.set === 'ISI'), 'found ISI modules map to the ISI family');
  assert.ok(comps.filter((c) => c.kind === 'clinical' && c.role === 'chart').every((c) => pl.components.find((x) => x.id === c.id)?.set === 'Data Visualization'));
  assert.ok(trees.every((t) => t.variants.length > 0 && /^(Draft|In review|Approved|Changes requested) · /.test(t.description ?? '')));
  // Figma shows a TEXT property's default in every layer linked to it, so each linked layer must already say exactly that.
  const unlinked = trees.flatMap((t) => {
    const defaults = new Map((t.properties ?? []).filter((p) => p.type === 'TEXT').map((p) => [p.name, String(p.value)]));
    const walk = (n: Any, v: string): string[] => [...(n.t === 'text' && n.prop && defaults.get(n.prop) !== n.text ? [`${t.name} ${v} ${n.name}: "${n.text}" ≠ ${n.prop}`] : []), ...((n.children ?? []) as Any[]).flatMap((c) => walk(c, v))];
    return t.variants.flatMap((v) => walk(v.root, v.name));
  });
  assert.deepEqual(unlinked, [], 'linked text matches its property default');
  const inv = pl.inverse.flatMap((b) => b.ops);
  assert.equal(inv.filter((o) => o.op === 'removeVariable').length, vars.length);
  assert.equal(inv.filter((o) => o.op === 'removeTextStyle').length, styles.length);
  assert.ok(inv.some((o) => o.op === 'removeResponsiveKit'));
  const web = M.sampleState('northwind');
  web.discovery = M.sampleDiscovery('northwind');
  web.consolidated = true;
  const nwOps = figmaLibrary('nw', web, web.discovery!).batches.flatMap((b) => b.ops);
  assert.ok(!nwOps.some((o) => o.op === 'ensureComponentSet' && o.name === 'Email button'), 'no email kit without the email channel');
});

test('edits from Figma: classified and locked, accepted into the system and back to review, or rejected for revert', async () => {
  const { mergeIncoming, acceptEdit, rejectEdit, openEdits } = await import('../src/figmaEdits.ts');
  const m = acme();
  const d = m.discovery!;
  m.consolidated = true;
  m.status['f-color'] = 'approved';
  m.status['f-type'] = 'approved';
  const zentavi = m.brands.find((b) => b.name === 'Zentavi')!;
  const incoming = [
    { key: 'var:Primitives/primary/600@Value', kind: 'variable', label: 'primary', from: '#1F5FA8', to: '#0066CC' },
    { key: 'var:Color/action/primary@Zentavi', kind: 'variable', label: 'action', from: `→Primitives/brand/${zentavi.id}/600`, to: `→Primitives/brand/${zentavi.id}/700` },
    { key: 'var:Color/border/safety@Acme Health', kind: 'variable', label: 'safety', from: '→Primitives/neutral/900', to: '→Primitives/neutral/400' },
    { key: 'style:Mobile/Body:size', kind: 'textStyle', label: 'body', from: '15', to: '16' },
    { key: 'comp:Text Input|State=Default, Type=Default|1|padding', kind: 'component', label: 'pad', from: '12 16 12 16', to: '12 16 12 20', set: 'Text Input', variant: 'State=Default, Type=Default' },
    { key: 'comp:Boxed Warning|Device=Desktop, Type=Boxed warning||structure', kind: 'component', label: 'layers', from: 'F(T,T,T)', to: 'F(T,T,T,R)', set: 'Boxed Warning', variant: 'Device=Desktop, Type=Boxed warning' },
  ];
  assert.equal(mergeIncoming(m, d, incoming, 'Acme DS', 'T1'), 6);
  const by = (k: string) => m.figmaEdits!.find((e) => e.key === k)!;
  assert.equal(by(incoming[0]!.key).item, 'f-color');
  assert.equal(by(incoming[1]!.key).item, `b-${zentavi.id}`, 'a brand mode belongs to that brand theme');
  assert.equal(by(incoming[2]!.key).locked, true, 'safety border is locked');
  assert.equal(by(incoming[3]!.key).item, 'f-type');
  const field = M.components(m, d).find((c) => c.kind === 'input')!;
  assert.equal(by(incoming[4]!.key).item, M.itemOf(field), 'a found field belongs to the system component that replaces it');
  assert.ok(by(incoming[5]!.key).locked && by(incoming[5]!.key).structure, 'boxed warning is pharma-locked');
  assert.equal(mergeIncoming(m, d, incoming, 'Acme DS', 'T2'), 0, 'the same report adds nothing');

  // Accept: the value becomes the system everywhere, and the item goes back to review.
  acceptEdit(m, d, by(incoming[0]!.key).id);
  acceptEdit(m, d, by(incoming[3]!.key).id);
  acceptEdit(m, d, by(incoming[4]!.key).id);
  assert.equal(M.statusOf(m, 'f-color'), 'review');
  assert.equal(M.colorPlan(d, m.brands[0]?.hex, m.edits).ramps[0]?.steps[6], '#0066CC');
  assert.equal((tokens(m, d) as Any).base.color.primary['600'].$value.hex, '#0066CC', 'deliverable tokens follow');
  assert.equal(M.typeSteps(m.edits).find((t) => t.token === 'body')?.by.mobile[0], 16, 'a style size becomes the responsive type token');
  const lib = figmaLibrary('acme', m, d, 2);
  const ops = lib.batches.flatMap((b) => b.ops);
  const style = ops.find((o) => o.op === 'ensureTextStyle' && o.name === 'Mobile/Body');
  assert.equal(style && style.op === 'ensureTextStyle' ? style.size : 0, 16);
  const tf = ops.find((o) => o.op === 'ensureComponentTree' && o.name === 'Text Input');
  const pad = tf && tf.op === 'ensureComponentTree' ? (tf.variants.find((v) => v.name === 'State=Default, Type=Default')!.root.children![1] as Any).pad : null;
  assert.deepEqual(pad, [12, 16, 12, 20], 'component edits are applied to the drawing');
  assert.ok(lib.decided.includes(by(incoming[0]!.key).id));

  // Locked edits can only be reverted; rejecting marks them for the next send.
  assert.match(acceptEdit(m, d, by(incoming[2]!.key).id), /Locked/);
  rejectEdit(m, d, by(incoming[2]!.key).id);
  rejectEdit(m, d, by(incoming[5]!.key).id);
  assert.equal(openEdits(m).length, 1, 'only the Zentavi alias is still open');
  assert.ok(figmaLibrary('acme', m, d, 3).decided.includes(by(incoming[2]!.key).id));

  // Keeping Figma's drawing (a structure edit on a core component): DS Studio stops redrawing that set.
  mergeIncoming(m, d, [...incoming, { key: 'comp:Dialog|State=Default||structure', kind: 'component', label: 'layers', from: 'F', to: 'F2', set: 'Dialog', variant: 'State=Default' }], 'Acme DS', 'T3');
  acceptEdit(m, d, m.figmaEdits!.find((e) => e.set === 'Dialog')!.id);
  assert.ok(!figmaLibrary('acme', m, d, 4).batches.flatMap((b) => b.ops).some((o) => o.op === 'ensureComponentTree' && o.name === 'Dialog'));
});

test('capture review: nothing is built until the design team confirms the capture; safety groups are checked alone', () => {
  const m = acme();
  const d = m.discovery;
  assert.ok(!M.captureLocked(m) && !M.stepDone(m, 'discover') && !M.canOpen(m, 'consolidate'), 'an unreviewed capture blocks Consolidate');
  assert.equal(M.resume(m), 'discover');
  const gs = M.groups(d);
  const k = M.confirmClear(m, d);
  assert.ok(k > 0 && k < gs.length, `clear matches confirmed together: ${k} of ${gs.length}`);
  const left = new Set(M.unreviewed(m, d).map((g) => g.id));
  for (const g of gs.filter((x) => M.SAFETY_KINDS.includes(x.kind))) assert.ok(left.has(g.id), `${g.name} is left to be checked alone`);
  assert.ok(M.unreviewed(m, d).every((g) => M.confidence(g) !== 'high' || M.SAFETY_KINDS.includes(g.kind)));
  assert.ok(!M.lockCapture(m, d, 'Ana'), 'cannot approve with groups left');
  const card = gs.find((g) => g.kind === 'card')!;
  const tiny = gs.find((g) => g.decide)!;
  M.reviewGroup(m, card.id, 'confirmed', 'Content card');
  M.reviewGroup(m, tiny.id, 'excluded');
  for (const g of M.unreviewed(m, d)) M.reviewGroup(m, g.id, 'confirmed');
  assert.equal(M.addMissed(m, 'card', 'Patient story card', 'not a url'), null, 'an addition needs the page it is on');
  const added = M.addMissed(m, 'card', 'Patient story card', 'https://orvessa.com/stories')!;
  assert.ok(!M.lockCapture(m, d, '  '), 'the approval needs a name');
  assert.ok(M.lockCapture(m, d, 'Ana', '2026-12-22T10:00:00.000Z'));
  assert.equal(m.captureReview?.lockedAt, '2026-12-22T10:00:00.000Z');
  assert.ok(M.stepDone(m, 'discover') && M.canOpen(m, 'consolidate'));
  const cs = M.components(m, d);
  assert.ok(!cs.some((c) => c.id === tiny.id), 'excluded groups are not built');
  assert.equal(cs.find((c) => c.id === card.id)?.name, 'Content card', 'renamed');
  assert.equal(cs.find((c) => c.id === added.id)?.addedOn, 'https://orvessa.com/stories');
  assert.ok(!M.undecided(m, d).some((g) => g.id === tiny.id), 'an excluded group needs no merge decision');
  M.reviewGroup(m, card.id, 'excluded');
  assert.equal(m.captureReview?.groups[card.id]?.state, 'confirmed', 'locked: later changes are refused');
  // Projects saved before the review step count as reviewed once consolidated.
  const old = acme();
  old.consolidated = true;
  assert.ok(M.captureLocked(old));
});

test('capture review: split a group whose variants are two components', () => {
  const m = acme();
  const d = m.discovery;
  const g = M.groups(d).find((x) => x.variants.length >= 3 && x.layer === 'core')!;
  assert.ok(g, 'a group with several variants');
  M.reviewGroup(m, g.id, 'confirmed');
  const [a, b] = g.variants;
  assert.equal(M.splitGroup(m, d, g.id, g.variants.map((v) => v.id), 'All of it'), null, 'the group keeps at least one variant');
  assert.equal(M.splitGroup(m, d, g.id, [a!.id], '  '), null, 'the new component needs a name');
  assert.equal(M.splitGroup(m, d, g.id, ['nope'], 'Ghost'), null, 'only variants of that group');
  const sp = M.splitGroup(m, d, g.id, [a!.id, b!.id], 'Icon button')!;
  assert.ok(sp);
  assert.equal(m.captureReview?.groups[g.id], undefined, 'the group it came from needs deciding again');
  const gs = M.groupsOf(m, d);
  const parent = gs.find((x) => x.id === g.id)!;
  const child = gs.find((x) => x.id === sp.id)!;
  assert.equal(parent.variants.length, g.variants.length - 2);
  assert.deepEqual(child.variants.map((v) => v.id), [a!.id, b!.id]);
  assert.equal(child.name, 'Icon button');
  assert.equal(child.split?.from, g.id);
  assert.equal(child.decide, undefined, 'a split is never offered for merging back');
  assert.equal(gs.flatMap((x) => x.variants).length, d.variants.length, 'no variant lost or counted twice');
  assert.ok(M.unreviewed(m, d).some((x) => x.id === sp.id), 'the new group needs deciding');
  // A split of a split, then undo the first: both go back.
  const sp2 = M.splitGroup(m, d, sp.id, [b!.id], 'Icon button, small')!;
  assert.ok(sp2 && M.groupsOf(m, d).find((x) => x.id === sp.id)!.variants.length === 1);
  assert.ok(M.undoSplit(m, sp.id));
  assert.equal(M.groupsOf(m, d).find((x) => x.id === g.id)!.variants.length, g.variants.length, 'variants back in their group');
  assert.ok(!M.groupsOf(m, d).some((x) => x.id === sp.id || x.id === sp2.id), 'splits made from it go too');
  // Built as its own component, with its own token.
  const again = M.splitGroup(m, d, g.id, [a!.id], 'Icon button')!;
  for (const x of M.unreviewed(m, d)) M.reviewGroup(m, x.id, 'confirmed');
  assert.ok(M.lockCapture(m, d, 'Ana'));
  assert.equal(M.splitGroup(m, d, g.id, [b!.id], 'Late'), null, 'locked: no more splits');
  assert.ok(!M.undoSplit(m, again.id), 'locked: splits stay');
  const cs = M.components(m, d);
  const c = cs.find((x) => x.id === again.id)!;
  assert.equal(c.name, 'Icon button');
  assert.equal(c.splitFrom, g.id);
  assert.equal(c.role, g.role, 'keeps its role, so previews and checks still apply');
  const t = tokens(m, d);
  assert.deepEqual(tokenErrors(tokenChecks(t, m.brands.map((b) => b.id))), [], 'tokens still pass');
  assert.ok(walk(t).some((x) => x.path.join('/') === `component/${c.kind}/${again.id}/radius`), 'its own component token, not its parent’s');
  assert.match(M.rationalizationReport('Acme', m, d), /Icon button: split from/);
});

test('permission: a real capture needs written permission naming every HCP-gated site', () => {
  const m = acme();
  assert.match(M.permissionGaps(m).join(), /No written permission/);
  m.permission = { by: 'Client legal', date: '2026-12-20', hcpSites: [] };
  assert.match(M.permissionGaps(m).join(), /hcp\.zentavi\.com/);
  m.permission.hcpSites = m.sites.filter((s) => s.type === 'hcp').map((s) => s.url);
  assert.deepEqual(M.permissionGaps(m), []);
  m.permission.hcpSites = [];
  m.crawlOpts = m.crawlOpts.filter((x) => x !== 'hcp-gate');
  assert.deepEqual(M.permissionGaps(m), [], 'no gate to pass, nothing to name');
});

test('evidence: Draft → Candidate → Stable, from checks that ran and evidence people recorded', () => {
  const m = acme();
  const d = m.discovery;
  for (const g of M.groups(d)) M.reviewGroup(m, g.id, 'confirmed');
  M.lockCapture(m, d, 'Ana');
  m.consolidated = true;
  const cs = M.components(m, d);
  // Proof is real arithmetic, never rounded up.
  assert.equal(Math.round(E.contrastRatio('#FFFFFF', '#000000')), 21);
  assert.ok(E.contrastRatio('#FFFFFF', '#777777') < 4.5, '4.48:1 fails 4.5:1 even though it rounds to 4.5');
  const btn = cs.find((c) => c.id === 'button|filled')!;
  let e = E.evidenceOf(m, d, btn);
  assert.ok(e.need.done && e.need.sample && e.need.pages > 0, 'need: pages from the capture, flagged as sample data');
  assert.ok(!e.precedent.done, 'precedent is recorded by people, never assumed');
  assert.ok(e.standard.done && e.standard.std.aria?.name === 'Button' && e.standard.std.wcag.some((x) => x.sc === '2.5.8'));
  assert.equal(e.proof.byTheme.length, m.brands.length, 'checked in every brand theme');
  assert.ok(e.proof.byTheme.every((t) => t.checks.some((x) => x.sc === '2.5.8' && x.value === 48 && x.pass)));
  assert.equal(E.lifecycle(m, e, btn.id), 'draft');
  E.recordEvidence(m, btn.id, { precedent: ['Carbon', 'Material'], precedentNote: 'Anatomy and states compared' });
  assert.equal(E.lifecycle(m, E.evidenceOf(m, d, btn), btn.id), 'draft', 'two systems are not enough');
  E.recordEvidence(m, btn.id, { precedent: ['Carbon', 'Material', 'GOV.UK', E.CLIENT_PAGES] });
  e = E.evidenceOf(m, d, btn);
  assert.deepEqual(e.precedent.sources, ['Carbon', 'Material', 'GOV.UK'], 'client pages do not count for core components');
  assert.equal(E.lifecycle(m, e, btn.id), 'candidate');
  M.sendForReview(m, [`c-${btn.id}`]);
  M.decide(m, `c-${btn.id}`, true, 'Priya Nair');
  assert.equal(E.lifecycle(m, e, btn.id), e.proof.done ? 'stable' : 'candidate', 'approved: Stable only if every proof check passed');
  // A pharma component also needs the client's regulatory rule; one source is enough, and the client's pages count.
  const isi = cs.find((c) => c.kind === 'isi')!;
  E.recordEvidence(m, isi.id, { precedent: [E.CLIENT_PAGES], precedentNote: 'Matches the approved ISI tray on the HCP site' });
  assert.ok(E.evidenceOf(m, d, isi).precedent.done);
  assert.ok(!E.evidenceOf(m, d, isi).standard.done, 'no regulatory rule yet');
  E.recordEvidence(m, isi.id, { regulatory: 'MLR guide 4.2: ISI placement' });
  assert.ok(E.evidenceOf(m, d, isi).standard.done);
  assert.ok(!E.userTested(m, isi.id));
  E.recordEvidence(m, isi.id, { research: 'https://research.example.com/isi' });
  assert.ok(E.userTested(m, isi.id));
  // Field placeholders and outlines are measured like everything else: a failure shows, it is not hidden.
  const field = cs.find((c) => c.kind === 'input')!;
  const checks = E.evidenceOf(m, d, field).proof.byTheme[0]!.checks;
  assert.ok(checks.some((x) => x.label === 'Field outline' && x.sc === '1.4.11' && x.need === 3));
  assert.ok(E.NOT_RUN.some((x) => /Keyboard/.test(x)) && E.NOT_RUN.some((x) => /Screen reader/.test(x)), 'keyboard and screen reader are listed as not run');
});

test('tokens: DTCG 2025.10, three levels, modes never in names, and checks that fail the build', () => {
  const m = acme();
  const d = m.discovery;
  m.consolidated = true;
  const t = tokens(m, d) as Any;
  const all = walk(t);
  assert.ok(all.length > 150);
  assert.deepEqual(Object.keys(t).filter((k) => !k.startsWith('$')), ['base', 'role', 'component']);
  for (const { path, token } of all) {
    assert.ok(token.$type && token.$description && token.$extensions['com.ds-studio'].cssName && token.$extensions['com.ds-studio'].origin, `${path.join('.')} records type, purpose, CSS name and origin`);
    // Base brand ramps are named palettes (like 'blue'), the same as Figma's Primitives brand/<id>/<step>; the brand mode picks one at role level.
    const palette = path[0] === 'base' && path[1] === 'color' && path[2] === 'brand';
    assert.ok(!path.some((k, i) => ['desktop', 'tablet', 'mobile', 'email', ...m.brands.map((b) => b.id)].includes(k) && !(palette && i === 3)), `${path.join('.')}: no mode in the name`);
  }
  assert.deepEqual(t.base.color.primary['600'].$value, { colorSpace: 'srgb', components: [0.1216, 0.3725, 0.6588], hex: '#1F5FA8' });
  assert.equal(t.base.color.primary['600'].$extensions['com.ds-studio'].origin, 'found');
  assert.equal(t.base.color.primary['500'].$extensions['com.ds-studio'].origin, 'inferred');
  assert.equal(t.base.space['1'].$extensions['com.ds-studio'].origin, 'default');
  assert.equal(t.component.button.radius.$value, '{role.radius.control}', 'Button’s tokens come from its spec');
  assert.equal(t.component.card.radius.$value, '{role.radius.card}', 'Card’s tokens come from its spec too');
  const checks = tokenChecks(t, m.brands.map((b) => b.id));
  assert.deepEqual(tokenErrors(checks), [], 'the generated tokens pass');
  const fail = (mutate: (x: Any) => void, id: string) => {
    const x = structuredClone(t);
    mutate(x);
    const c = tokenChecks(x, m.brands.map((b) => b.id)).find((y) => y.id === id)!;
    assert.ok(c.errors.length > 0, `${id} catches it`);
  };
  fail((x) => delete x.role.color['action-primary'].$extensions['com.ds-studio'].modes.brand.orvessa, 'modes');
  fail((x) => (x.role.color['action-primary'].$extensions['com.ds-studio'].modes.brand.retired = x.role.color['action-primary'].$value), 'brands');
  fail((x) => (x.role.color['text-muted'].$extensions['com.ds-studio'].cssName = '--ds-color-text-primary'), 'unique');
  fail((x) => (x.component.button.radius.$value = '{base.space.1}'), 'levels');
  fail((x) => (x.role.color['text-muted'].$value = '{base.color.nope.600}'), 'aliases');
  fail((x) => (x.base.space['a.b'] = x.base.space['1']), 'names');
  assert.ok(tokenErrors(tokenChecks(t, m.brands.filter((b) => b.id !== 'calibrin').map((b) => b.id))).some((e) => /removed brand calibrin/.test(e)), 'a removed brand’s values fail the build');
});

test('honest output: previews use placeholders, and nothing claims a check that did not run', () => {
  const m = acme();
  const d = m.discovery;
  const look: E.Look = { primary: '#1F5FA8', radius: 6, heading: 'Inter', pal: M.paletteOf(M.colorPlan(d, m.brands[0]?.hex)) };
  for (const g of M.groups(d)) {
    const html = previewOf(g, look);
    assert.ok(!/\b\d+(\.\d+)?\s?(mo|months)\b|\b\d+%/.test(html), `${g.name}: no realistic figures`);
    const allowed = new Set([look.primary, ...Object.values(look.pal)].map((h) => h.toUpperCase()));
    const typed = (html.match(/#[0-9A-F]{6}\b/gi) ?? []).filter((h) => !allowed.has(h.toUpperCase()));
    assert.deepEqual(typed, [], `${g.name}: drawn from the palette, not typed-in colors`);
  }
  for (const g of M.groups(d)) M.reviewGroup(m, g.id, 'confirmed');
  M.lockCapture(m, d, 'Ana');
  m.consolidated = true;
  m.pilot = { page: M.candidates(d)[0]!.page.url, built: true, checks: [], signed: false };
  const r = M.pilotReport('Acme Health', m, d);
  assert.ok(!/→ 0/.test(r), 'no claim that hard-coded values were removed');
  assert.match(r, /not checks DS Studio ran/);
});

test('foundations: eight, each with a must-pass check that really runs or says it did not', () => {
  assert.deepEqual(F.FOUNDATIONS.map((f) => f.item), M.FOUNDATION_ITEMS.map((f) => f.id), 'one review item per foundation');
  assert.equal(F.FOUNDATIONS.length, 8);
  // Color difference: the same color is no difference; red and green are far apart, but much closer to someone with red-green color blindness.
  assert.equal(Math.round(F.colorDiff('#C8102E', '#C8102E')), 0);
  assert.ok(F.colorDiff('#C8102E', '#2E7D32') > F.colorDiff('#C8102E', '#2E7D32', 'deuteranopia'));
  const run = (key: string) => {
    const m = M.sampleState(key);
    m.discovery = M.sampleDiscovery(key);
    const d = m.discovery!;
    return { m, d, t: tokens(m, d) };
  };
  const k = run('kestrel');
  const color = F.foundationCheck(k.m, k.d, 'color', k.t);
  assert.equal(color.state, 'fail');
  assert.ok(color.rows.some((r) => r.ok === false && /secondary text/.test(r.label) && /4\.48:1/.test(r.detail)), '4.48:1 fails 4.5:1, never rounded up');
  const a = run('acme');
  assert.ok(F.foundationCheck(a.m, a.d, 'color', a.t).rows.some((r) => r.ok === false && /Calibrin: brand color vs warning/.test(r.label)), 'an orange brand next to the warning color is flagged');
  assert.equal(F.foundationCheck(run('northwind').m, run('northwind').d, 'color', run('northwind').t).state, 'pass');
  for (const id of ['type', 'space', 'shape', 'elevation', 'motion'] as const) assert.equal(F.foundationCheck(a.m, a.d, id, a.t).state, 'pass', id);
  // Layout runs in the browser; until then it says so.
  assert.equal(F.foundationCheck(a.m, a.d, 'layout', a.t).state, 'not-run');
  a.m.checks = { w320: { at: '2026-12-22T10:00:00Z', total: 12, failures: ['Data table'] } };
  const lay = F.foundationCheck(a.m, a.d, 'layout', a.t);
  assert.equal(lay.state, 'fail');
  assert.match(lay.rows[0]!.detail, /Data table/);
  a.m.checks.w320!.failures = [];
  assert.equal(F.foundationCheck(a.m, a.d, 'layout', a.t).state, 'pass');
  // Shape: a typed-in radius fails.
  const typed = structuredClone(a.t) as Record<string, any>;
  const comp = walk(typed).find((x) => x.path[0] === 'component' && x.path.at(-1) === 'radius')!;
  comp.token.$value = { value: 5, unit: 'px' };
  assert.equal(F.foundationCheck(a.m, a.d, 'shape', typed).state, 'fail');
  // Motion: every transition says what happens with reduced motion.
  assert.ok(walk(a.t).filter((x) => x.path[1] === 'transition').every((x) => !!x.token.$extensions['com.ds-studio'].reducedMotion));
  const still = structuredClone(a.t) as Record<string, any>;
  delete walk(still).find((x) => x.path[1] === 'transition')!.token.$extensions['com.ds-studio'].reducedMotion;
  assert.equal(F.foundationCheck(a.m, a.d, 'motion', still).state, 'fail');
  // Icons: sample data cannot say whether icon-only controls are named; a capture can.
  assert.equal(F.foundationCheck(a.m, a.d, 'icons', a.t).state, 'not-run');
  const file: CaptureFile = { format: 'ds-studio-capture@1', capturedAt: '2026-12-01T00:00:00Z', sites: [{ url: 'https://brand.com', type: 'hcp', brand: 'x' }], pages: [
    { url: 'https://brand.com/', colors: {}, fonts: {}, sizes: {}, spacing: {}, elements: [{ kind: 'button', role: 'filled', fill: '#1F5FA8', radius: 6, name: 'See the data', html: 'a.btn' }, { kind: 'button', role: 'text', radius: 0, name: '', html: 'button.icon > (svg)' }] },
  ] };
  const cd = aggregate(file);
  const icons = F.foundationCheck(a.m, cd, 'icons', a.t);
  assert.equal(icons.state, 'fail');
  assert.ok(icons.rows.some((r) => r.ok === false && /brand\.com/.test(r.detail)), 'names the control and its page');
});

test('audience: HCP and patient are a mode; patient text and stacks step up the same scales', () => {
  const m = acme();
  const d = m.discovery;
  const t = tokens(m, d);
  assert.deepEqual((t.$extensions as any)['com.ds-studio'].modes.audience, ['hcp', 'patient']);
  assert.ok(!walk(t).some((x) => x.path.some((k) => k === 'hcp' || k === 'patient')), 'no audience in any token name');
  const byPath = (p: string) => walk(t).find((x) => x.path.join('.') === p)!.token.$extensions['com.ds-studio'].modes as any;
  const body = byPath('role.font.size.body');
  assert.deepEqual(body.audience.hcp, { layout: body.layout }, 'HCP keeps the standard sizes');
  assert.equal(body.audience.patient.layout.desktop.value, 16, 'patients get the body.large size');
  assert.equal(byPath('role.font.size.legal').audience, undefined, 'legal text does not change by audience');
  const stack = byPath('role.space.stack.md');
  assert.equal(stack.audience.patient.layout.desktop, '{base.space.5}', 'one step more space for patients');
  assert.equal(stack.audience.hcp.layout.desktop, '{base.space.4}');
  assert.deepEqual(tokenErrors(tokenChecks(t, m.brands.map((b) => b.id))), [], 'every audience has a value');
  assert.equal(F.foundationCheck(m, d, 'type', t).state, 'pass', 'patient sizes are on the scale');
  // Drop a patient value: the build fails.
  const broken = structuredClone(t) as any;
  delete broken.role.font.size.body.$extensions['com.ds-studio'].modes.audience.patient;
  assert.ok(tokenErrors(tokenChecks(broken, m.brands.map((b) => b.id))).some((e) => /audience patient/.test(e)));
});

test('foundations: a failing value is fixed in the app, counts as an edit, and the gate measures it', () => {
  const m = M.sampleState('kestrel');
  m.discovery = M.sampleDiscovery('kestrel');
  const d = m.discovery!;
  m.status['f-color'] = 'approved';
  const before = F.acceptance(m, d);
  assert.equal(before.edited, 0, 'nothing edited yet');
  const row = F.foundationCheck(m, d, 'color', tokens(m, d)).rows.find((r) => /secondary text/.test(r.label))!;
  assert.ok(row.fix?.suggest && row.fix.key === 'var:Primitives/neutral/600@Value', 'the failing row says what to change and suggests a value');
  assert.ok(E.contrastRatio(row.fix.suggest, '#FFFFFF') >= 4.5 && E.contrastRatio(row.fix.suggest, '#FFFFFF') < 4.7, 'the smallest darker change that passes');
  assert.equal(F.applyFix(m, 'f-color', row.fix.key, 'blue'), 'Enter a color as #RRGGBB');
  assert.equal(F.applyFix(m, 'f-color', row.fix.key, row.fix.suggest), null);
  assert.equal(M.statusOf(m, 'f-color'), 'review', 'a changed foundation goes back for review');
  const after = F.foundationCheck(m, d, 'color', tokens(m, d));
  assert.ok(after.rows.find((r) => /secondary text/.test(r.label))!.ok, 'the row passes now');
  const acc = F.acceptance(m, d);
  assert.ok(acc.edited >= 1 && acc.paths.has('base.color.neutral.600'), 'the edit is counted');
  assert.ok(acc.rate < 1 && acc.rate > 0.9);
  const gate = F.phase2Gate(m, d);
  assert.ok(!gate.find((r) => /approved/.test(r.label))!.ok, 'f-color went back for review');
  assert.ok(!gate.find((r) => /must-pass/.test(r.label))!.ok, 'still failing: green brand vs success, and Layout not run');
  // Status colors are shared: fix success, and run the 320px check.
  const succ = after.rows.find((r) => /vs success/.test(r.label))!;
  assert.equal(succ.fix?.key, 'var:Primitives/success/600@Value');
  F.applyFix(m, 'f-color', succ.fix!.key, '#1565C0');
  m.checks = { w320: { at: '2026-12-22T10:00:00Z', total: 10, failures: [] } };
  const t2 = tokens(m, d);
  for (const f of F.FOUNDATIONS) if (f.id !== 'icons') assert.equal(F.foundationCheck(m, d, f.id, t2).state, 'pass', f.id);
});

test('proof components: one record for tokens, previews and docs; Stable only when all nine items are done', () => {
  const m = M.sampleState('lumen');
  m.discovery = M.sampleDiscovery('lumen');
  m.consolidated = true;
  const d = m.discovery!;
  const t = tokens(m, d) as Any;
  assert.ok(['button', 'hero', 'isi'].every((id) => M.systemSpecs(m, d).some((s) => s.id === id)), 'the capture found all three');
  assert.ok(d.variants.some((v) => v.kind === 'hero'), 'heroes are captured');
  // One review item per proof component, in place of the found roles it replaces.
  const ids = M.items(m).map((i) => i.id);
  assert.ok(ids.includes('c-button') && !ids.some((i) => i.startsWith('c-button|')), 'Primary, Secondary… buttons are one Button');
  assert.equal(M.itemOf(M.components(m, d).find((c) => c.kind === 'isi')!), 'c-isi');
  // Tokens: every spec value is a component token pointing at a role token; the build still passes.
  assert.deepEqual(tokenErrors(tokenChecks(t, m.brands.map((b) => b.id))), []);
  for (const s of M.systemSpecs(m, d)) for (const x of s.tokens) assert.match(JSON.stringify(D.chainOf(t, S.tokenPath(s, x.name), {})), /role\./, `${s.id}.${x.name}`);
  assert.equal(t.component.button['on-light'].primary.bg.$value, '{role.color.action-primary}', 'the spec token is the Figma variable button/on-light/primary/bg');
  assert.equal(S.tokenPath(specById('button')!, 'primary.background'), 'component.button.on-light.primary.bg');
  // Previews draw the resolved values, per brand and per width.
  const btn = specById('button')!;
  const [b1, b2] = m.brands;
  const v1 = D.specValues(t, btn, { brand: b1!.id, layout: 'desktop' });
  const v2 = D.specValues(t, btn, { brand: b2!.id, layout: 'desktop' });
  assert.notEqual(v1['primary.background'], v2['primary.background'], 'each brand its own color');
  assert.equal(D.specValues(t, btn, { brand: b1!.id, layout: 'mobile' })['height.md'], '48px', 'taller on mobile');
  assert.ok(drawSpec(btn, v1, {}).includes(v1['primary.background']!), 'the drawing uses the token value');
  assert.ok(stressCases('isi').every((c) => (c.opts.content?.heading ?? '').length <= 60), 'fields stop at their maximum');
  // The checklist starts honest: nothing a person must do is done for them.
  const rows = () => Object.fromEntries(D.checklist(m, d, btn).map((r) => [r.id, r.ok]));
  assert.deepEqual(rows(), { evidence: false, shown: true, states: true, tokens: true, keyboard: true, checks: null, content: null, docs: false, approved: null });
  assert.equal(D.specLifecycle(m, d, btn), 'draft');
  // A builder can't approve their own component.
  D.recordDocs(m, 'button', { builtBy: 'Noor Haddad' }, 'Built by');
  assert.match(D.approvalBlock(m, d, 'c-button', 'Noor Haddad') ?? '', /can’t approve it/);
  assert.match(D.approvalBlock(m, d, 'c-button', 'Ben Okafor') ?? '', /isn’t ready to approve/);
  // People do their part; the browser check ran on these values.
  E.recordEvidence(m, 'button', { precedent: ['Carbon', 'Material', 'GOV.UK'], precedentNote: 'Same anatomy and states in all three' });
  D.recordDocs(m, 'button', { when: 'Actions', whenNot: 'Navigation: use a link', dos: 'Verb first', donts: 'Two primaries', devNotes: 'None', srNotes: 'Announced as button', why: 'Matches the sites', visual: { by: 'Ana Ruiz', at: '2026-12-22T10:00:00Z' } }, 'Docs');
  m.checks = { stress: { button: { at: '2026-12-22T10:00:00Z', total: 36, failures: [], fp: D.specFingerprint(m, d, btn) } as Any } };
  assert.equal(D.approvalBlock(m, d, 'c-button', 'Ben Okafor'), null, 'ready once everything else is done');
  m.status['c-button'] = 'review';
  M.decide(m, 'c-button', true, 'Ben Okafor');
  assert.equal(D.specLifecycle(m, d, btn), 'stable');
  // A changed value makes the browser check stale: Stable waits until it runs again.
  m.edits = { ...m.edits, 'var:Scales/space/5@Value': '28' };
  assert.equal(D.checklist(m, d, btn).find((r) => r.id === 'content')!.ok, null);
  assert.equal(D.specLifecycle(m, d, btn), 'candidate');
  delete m.edits['var:Scales/space/5@Value'];
  // ISI also needs the client's MLR reviewer, who can't be the builder.
  const isi = specById('isi')!;
  D.recordDocs(m, 'isi', { builtBy: 'Noor Haddad', mlr: { by: 'Noor Haddad', at: '2026-12-22T10:00:00Z' } }, 'x');
  assert.match(D.checklist(m, d, isi).find((r) => r.id === 'approved')!.detail, /the builder: doesn’t count/);
  // The phase 3 gate: all three Stable, and two people who didn't build them.
  const gate = () => D.phase3Gate(m, d).map((r) => r.ok);
  assert.equal(gate()[0], true, 'Button is Stable');
  assert.notEqual(gate()[1], true, 'Hero isn’t yet');
  assert.deepEqual(gate().slice(3), [null, null], 'the two reviews wait for people');
  m.proofReviews = { designer: { by: 'Kim Lee', at: '2026-12-22T11:00:00Z', page: 'Dosing', ok: true, notes: '' }, developer: { by: 'Raj Patel', at: '2026-12-22T11:00:00Z', gaps: 'Hero: no max for the alt text in the CMS\n' } };
  assert.deepEqual(gate().slice(3), [true, false], 'a gap in the handoff fails the gate');
  // Ready for code: Drupal and AEM from the same record.
  const rec = D.handoffRecord(btn, t) as Any;
  assert.equal(rec.id, 'ds.button');
  assert.deepEqual(rec.props.emphasis.values, ['primary', 'secondary', 'tertiary', 'danger']);
  assert.equal(rec.tokens['--ds-button-radius'], 'var(--ds-radius-control)');
  assert.equal(D.platformMap(btn).length, 6);
});

test('the 25 components: one record each, drawn from tokens, and the phase 4 gate', () => {
  const m = M.sampleState('lumen');
  m.discovery = M.sampleDiscovery('lumen');
  m.consolidated = true;
  const d = m.discovery!;
  const t = tokens(m, d) as Any;
  // The scope's 25, in its order, each with a permanent ID.
  assert.deepEqual(SPECS.map((s) => s.name), ['Button', 'Icon Button', 'Link', 'Text Field', 'Select', 'Checkbox', 'Radio', 'Search', 'Hero', 'Card', 'Accordion', 'Tabs', 'Table', 'Alert', 'Dialog', 'Global Header', 'Footer', 'Important Safety Information', 'Boxed Warning', 'Safety Callout', 'References', 'Footnote', 'Data Callout', 'HCP Gate', 'Exit-Site Notice']);
  assert.equal(new Set(SPECS.map((s) => s.uid)).size, 25);
  assert.deepEqual(M.systemSpecs(m, d).length, 25, 'the Lumen sample has every one');
  for (const s of SPECS) {
    const names = new Set(s.tokens.map((x) => x.name));
    assert.equal(names.size, s.tokens.length, `${s.id}: token names are unique`);
    assert.equal(s.mlr, s.layer === 'pharma', `${s.id}: pharma components need the MLR reviewer, core ones don’t`);
    for (const p of s.pairs) assert.ok(names.has(p.fg) && names.has(p.bg), `${s.id}: pair ${p.label} uses its own tokens`);
    for (const x of s.targets) assert.ok(names.has(x.token), `${s.id}: target ${x.token}`);
    for (const st of s.states) for (const k of st.tokens) assert.ok(names.has(k), `${s.id}: state ${st.id} token ${k}`);
    for (const z of s.sizes) for (const k of z.tokens) assert.ok(names.has(k), `${s.id}: size token ${k}`);
    for (const l of s.looks ?? []) for (const [k, v] of Object.entries(l.choice ?? {})) assert.ok(s.choices.find((c) => c.id === k)?.options.some((o) => o.id === v), `${s.id}: look ${l.label} uses a real option`);
    if (s.mlr) for (const f of s.fields.filter((x) => x.type === 'rich text')) assert.equal(f.max, undefined, `${s.id}.${f.id}: approved text is never shortened`);
    // Every token resolves to a value in every brand.
    for (const b of m.brands) {
      const v = D.specValues(t, s, { brand: b.id, layout: 'desktop' });
      for (const x of s.tokens) assert.ok(v[x.name], `${s.id}.${x.name} resolves in ${b.name}`);
    }
    // Drawings use only token values: no typed-in colors, no realistic figures in the text.
    const v = D.specValues(t, s, { brand: m.brands[0]!.id, layout: 'mobile' });
    const button = D.specValues(t, specById('button')!, { brand: m.brands[0]!.id, layout: 'mobile' });
    const allowed = new Set([...Object.values(v), ...Object.values(button)].flatMap((x) => x.match(/#[0-9A-F]{6}\b/gi) ?? []).map((h) => h.toUpperCase()));
    for (const k of stressCases(s.id)) {
      const html = drawSpec(s, v, { ...k.opts, button });
      assert.ok(html.length > 100, `${s.id} draws ${k.label}`);
      assert.deepEqual((html.match(/#[0-9A-F]{6}\b/gi) ?? []).filter((h) => !allowed.has(h.toUpperCase())), [], `${s.id}: ${k.label} draws from its tokens`);
      assert.ok(!/\b\d+(\.\d+)?\s?(mo|months)\b|\b\d+%/.test(html.replace(/<[^>]+>/g, ' ')), `${s.id}: no realistic figures`);
    }
    // Checks that run on the values pass in this sample.
    assert.ok(D.specEvidence(m, d, s, t).proof.done, `${s.id}: contrast and size pass in Lumen`);
  }
  // Found roles map to the right component; anything else goes to the backlog.
  const of = (kind: string, role: string, splitFrom?: string) => S.specFor({ kind: kind as Any, role, ...(splitFrom ? { splitFrom } : {}) })?.id;
  assert.equal(of('checkbox', 'radio'), 'radio');
  assert.equal(of('checkbox', 'checkbox'), 'checkbox');
  assert.equal(of('input', 'search'), 'search');
  assert.equal(of('button', 'icon'), 'icon-button');
  assert.equal(of('modal', 'exit'), 'exit-notice');
  assert.equal(of('modal', 'dialog'), 'dialog');
  assert.equal(of('references', 'footnote'), 'footnote');
  assert.equal(of('navigation', 'portal-header'), 'header');
  assert.equal(of('clinical', 'chart'), undefined, 'charts are on the backlog');
  assert.equal(of('button', 'filled', 'c-x'), undefined, 'a component split off in the review stays its own');
  const back = D.backlog(m, d);
  assert.ok(back.some((x) => x.c.kind === 'clinical' && x.c.role === 'chart' && x.c.pages > 0), 'the backlog keeps page counts');
  assert.ok(!M.items(m).some((i) => back.some((x) => i.id === `c-${x.c.id}`)), 'backlog components aren’t review items');
  // The phase 4 gate: 21 of 25 Stable, every safety component among them.
  const stable = (id: string) => {
    const s = specById(id)!;
    D.recordDocs(m, id, { builtBy: 'Noor Haddad', when: 'x', whenNot: 'x', dos: 'x', donts: 'x', devNotes: 'x', srNotes: 'x', why: 'x', visual: { by: 'Ana Ruiz', at: '2026-12-22T10:00:00Z' }, ...(s.mlr ? { mlr: { by: 'Dana Wells', at: '2026-12-22T10:00:00Z' } } : {}) }, 'Docs');
    E.recordEvidence(m, id, s.layer === 'pharma' ? { precedent: [E.CLIENT_PAGES], precedentNote: 'As approved', regulatory: 'Client SOP 12' } : { precedent: ['Carbon', 'Material', 'GOV.UK'], precedentNote: 'Same anatomy' });
    m.checks = { ...m.checks, stress: { ...m.checks?.stress, [id]: { at: '2026-12-22T10:00:00Z', total: 6, failures: [], fp: D.specFingerprint(m, d, s) } as Any } };
    m.status[`c-${id}`] = 'review';
    M.decide(m, `c-${id}`, true, 'Ben Okafor');
    assert.equal(D.specLifecycle(m, d, s), 'stable', `${id} reaches Stable`);
  };
  const gate = () => D.phase4Gate(m, d).map((r) => r.ok);
  assert.deepEqual(gate(), [null, null, null, null], 'nothing is Stable yet');
  const first = SPECS.map((s) => s.id).filter((id) => id !== 'boxed-warning').slice(0, 21);
  first.slice(0, 20).forEach(stable);
  assert.deepEqual(gate(), [null, true, null, true], '20 Stable, the boxed warning not yet');
  stable('boxed-warning');
  assert.deepEqual(gate(), [true, true, true, true], '21 Stable with every safety component: the gate passes');
});

test('the eight doc pages: anatomy and tokens for every component, visual do and don’t first for three', () => {
  assert.deepEqual(D.DOC_PAGES.map((x) => x.id), ['overview', 'anatomy', 'style', 'tokens', 'usage', 'accessibility', 'handoff', 'evidence']);
  assert.deepEqual(D.WRITTEN_PAGES, ['usage', 'accessibility', 'handoff', 'evidence'], 'only the written pages count toward Stable');
  const m = M.sampleState('lumen');
  m.discovery = M.sampleDiscovery('lumen');
  m.consolidated = true;
  const t = tokens(m, m.discovery!);
  const b = m.brands[0]!.id;
  const button = D.specValues(t, specById('button')!, { brand: b, layout: 'desktop' });
  assert.equal(SPECS.length, 25);
  for (const s of SPECS) {
    const parts = s.parts ?? [];
    assert.ok(parts.length >= 2, `${s.id} has an anatomy`);
    assert.equal(new Set(parts.map((p) => p.id)).size, parts.length, `${s.id}: part ids are unique`);
    // Each part's tokens are real tokens of the component, and every token belongs to some part.
    for (const p of parts) for (const x of p.tokens) assert.ok(s.tokens.some((y) => S.inPart({ tokens: [x] } as Any, y.name)), `${s.id}.${p.id}: token ${x} exists`);
    // Tokens in no part are listed under "The whole component": only these component-wide ones may be.
    const whole = s.tokens.filter((x) => !parts.some((p) => S.inPart(p, x.name))).map((x) => x.name);
    assert.deepEqual(whole.filter((x) => !['page', 'font-family', 'gap', 'transition', 'text'].includes(x)), [], `${s.id}: every other token is in a part`);
    // Each drawn part is marked in the drawing, so its number lands on the right place.
    const l = s.anatomyLook ?? looksOf(s)[0];
    const html = drawSpec(s, D.specValues(t, s, { brand: b, layout: 'desktop' }), { choice: l?.choice, state: l?.state, button });
    for (const p of parts.filter((x) => x.drawn !== false)) assert.ok(html.includes(`data-anatomy="${p.id}"`) || html.includes(`data-part="${p.id}"`), `${s.id}: part ${p.id} is marked in the drawing`);
  }
  for (const id of ['button', 'text-field', 'isi']) {
    const s = specById(id)!;
    assert.ok((s.guidance ?? []).length >= 2, `${id} has visual do and don’t`);
    for (const g of s.guidance!) {
      assert.ok(g.do.looks.length && g.dont.looks.length && g.do.why && g.dont.why, `${id}: ${g.title} shows both sides with a reason`);
      for (const l of [...g.do.looks, ...g.dont.looks]) for (const [k, v] of Object.entries(l.choice ?? {})) assert.ok(s.choices.find((c) => c.id === k)?.options.some((o) => o.id === v), `${id}: ${l.label} uses a real option`);
    }
  }
});
