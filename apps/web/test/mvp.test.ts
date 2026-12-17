/**
 * The MVP journey model: capture aggregation, consolidation, foundations, brand themes,
 * the single review, the pilot and the deliverables. Pure functions, no DOM.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, classifyPage, parseImport, sampleCapture, siteOf, type CaptureFile } from '../src/discovery.ts';
import * as M from '../src/mvp.ts';
import { figmaLibrary, summarize } from '../src/figma.ts';
import { FAMILY_KINDS } from '../src/figmaComponents.ts';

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
  const t = M.tokens(m, d) as { themes: Record<string, Record<string, string>> };
  assert.equal(t.themes.zentavi?.['color.brand.primary'], '#6B2C91');
  assert.ok(M.countTokens(t) > 100);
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
  const t = M.tokens(m, d) as { responsive: Record<string, { font: { size: Record<string, { $value: string }>; family?: unknown }; layout: { columns: { $value: number } } }> };
  assert.deepEqual(Object.keys(t.responsive), ['desktop', 'tablet', 'mobile', 'email']);
  assert.equal(t.responsive.mobile?.font.size.display?.$value, '32px');
  assert.equal(t.responsive.email?.layout.columns.$value, 2);
  assert.ok(t.responsive.email?.font.family, 'email has its own font stack');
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
  assert.ok(pl.components.filter((c) => c.set === 'Button').length === comps.filter((c) => c.kind === 'button').length);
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
  assert.equal(by(incoming[4]!.key).item, `c-${field.id}`);
  assert.ok(by(incoming[5]!.key).locked && by(incoming[5]!.key).structure, 'boxed warning is pharma-locked');
  assert.equal(mergeIncoming(m, d, incoming, 'Acme DS', 'T2'), 0, 'the same report adds nothing');

  // Accept: the value becomes the system everywhere, and the item goes back to review.
  acceptEdit(m, d, by(incoming[0]!.key).id);
  acceptEdit(m, d, by(incoming[3]!.key).id);
  acceptEdit(m, d, by(incoming[4]!.key).id);
  assert.equal(M.statusOf(m, 'f-color'), 'review');
  assert.equal(M.colorPlan(d, m.brands[0]?.hex, m.edits).ramps[0]?.steps[6], '#0066CC');
  assert.equal((M.tokens(m, d) as Any).core.color.primary['600'].$value, '#0066CC', 'deliverable tokens follow');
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
