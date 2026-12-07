import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_RULES } from '#knowledge';
import { buildNew, reconcile } from '#pipeline';
import { PRESETS, normalizeUrl, rankedSources, sourceLabel, toInput, type ExtraSource, type PlayState } from '../src/presets.ts';

const acme = (sources: ExtraSource[] = []): PlayState => ({ ...structuredClone(PRESETS.acme as PlayState), sources });
const src = (x: Partial<ExtraSource> & Pick<ExtraSource, 'id' | 'kind'>): ExtraSource => ({ name: x.id, signals: {}, likes: [], ...x });

test('without added sources, intake input is unchanged: brand book rank 1, website rank 2', () => {
  const i = toInput(acme());
  assert.deepEqual(
    i.sources.map((s) => [s.id, s.kind, s.rank]),
    [['src-book', 'pdf', 1], ['src-web', 'url', 2]],
  );
  assert.equal(i.signals.length, 7);
});

test('an added brand book that disagrees becomes a ranked conflict candidate', () => {
  const s = acme([src({ id: 'b2', kind: 'brandbook', name: 'Acme 2019 guidelines.pdf', signals: { primary: '#c0392b', display: 'Lora' } })]);
  const i = toInput(s);
  assert.deepEqual(i.sources.find((x) => x.id === 'b2'), { id: 'b2', kind: 'pdf', name: 'Acme 2019 guidelines.pdf', rank: 3 });
  const rec = reconcile(i.sources, i.signals);
  const primary = rec.conflicts.find((c) => c.id === 'color.primary');
  assert.ok(primary, 'primary conflict');
  assert.deepEqual(primary.candidates.map((c) => [c.sourceId, c.value, c.rank]), [['src-book', PRESETS.acme?.colors.primary.toUpperCase(), 1], ['b2', '#C0392B', 3]]);
  assert.ok(rec.conflicts.some((c) => c.id === 'font.display'));
  assert.equal(rec.colors.primary?.sourceId, 'src-book', 'the higher-ranked source still wins by default');
  assert.equal(sourceLabel(s, 'b2'), 'Acme 2019 guidelines.pdf · rank 3');
});

test('an old UI kit that drifted slightly merges instead of conflicting', () => {
  const near = '#2B5AC4'; // ΔE < 2.5 from the brand primary #2B59C3
  const i = toInput(acme([src({ id: 'k', kind: 'uikit', signals: { primary: near } })]));
  const rec = reconcile(i.sources, i.signals);
  assert.ok(!rec.conflicts.some((c) => c.id === 'color.primary'));
  assert.ok(rec.colors.primary?.merged.includes(near));
});

test('inspirations are recorded but never supply brand values', () => {
  const s = acme([
    src({ id: 'i1', kind: 'inspiration', name: 'stripe.com', url: 'https://stripe.com/', likes: ['Color'], signals: { primary: '#635BFF' } }),
    src({ id: 'w', kind: 'website', name: 'acme.care' }),
  ]);
  const i = toInput(s);
  const insp = i.sources.find((x) => x.id === 'i1');
  assert.equal(insp?.kind, 'inspiration');
  assert.ok((insp?.rank ?? 0) >= 100, 'ranked after every brand source');
  assert.equal(i.sources.find((x) => x.id === 'w')?.rank, 3, 'brand sources are numbered without gaps');
  assert.ok(!i.signals.some((x) => x.sourceId === 'i1'));
  const res = buildNew(i, { rules: STARTER_RULES, allowFailures: true });
  assert.ok(res.model.brand.sources.some((x) => x.id === 'i1'));
  assert.equal(sourceLabel(s, 'i1'), 'stripe.com');
});

test('order in the list sets trust; blank and malformed values are ignored', () => {
  const s = acme([
    src({ id: 'a', kind: 'uikit', signals: { primary: 'nope', ui: '  ' } }),
    src({ id: 'b', kind: 'brandbook', signals: { accent: '#00aa55' } }),
  ]);
  assert.deepEqual(rankedSources(s).map((x) => [x.id, x.rank]), [['src-book', 1], ['src-web', 2], ['a', 3], ['b', 4]]);
  const i = toInput(s);
  assert.deepEqual(i.signals.filter((x) => x.sourceId === 'a'), []);
  assert.deepEqual(i.signals.filter((x) => x.sourceId === 'b').map((x) => x.value), ['#00AA55']);
});

test('links: bare domains become https, non-web schemes are refused', () => {
  assert.equal(normalizeUrl('acme.com'), 'https://acme.com/');
  assert.equal(normalizeUrl(' https://www.figma.com/design/abc/Kit '), 'https://www.figma.com/design/abc/Kit');
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://x.com', 'not a url', 'localhost', '']) assert.equal(normalizeUrl(bad), null, bad);
});
