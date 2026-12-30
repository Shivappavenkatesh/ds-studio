/**
 * Versions after v1.0: releases compare the system with the last one, pick the version by what changed, keep
 * renamed tokens working as deprecated aliases until the next major, and tell Figma to rename in place or remove.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/mvp.ts';
import { tokens } from '../src/tokensExport.ts';
import { figmaLibrary } from '../src/figma.ts';
import { parityCheck, projectTokenChecks } from '../src/parity.ts';
import { tokenErrors } from '../src/tokensExport.ts';
import { changelog, draftRelease, release, unreleased } from '../src/releases.ts';

function sample() {
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  for (const g of M.groups(d).filter((x) => x.decide)) m.decisions[g.id] = 'merge';
  m.consolidated = true;
  return { m, d };
}
type Tok = { $value: unknown; $deprecated?: string };
const at = (t: Record<string, unknown>, path: string) => path.split('.').reduce<unknown>((g, k) => (g as Record<string, unknown> | undefined)?.[k], t) as Tok | undefined;

test('the first release is 1.0.0; with nothing changed there is nothing to release', () => {
  const { m, d } = sample();
  assert.equal(draftRelease(m, d).bump, 'first');
  assert.equal(unreleased(m, d), false, 'before the first release there is nothing "unreleased"');
  const r = release(m, d, 'Placeholder Lead', 'First release.', { at: '2026-12-30T10:00:00Z' })!;
  assert.equal(r.version, '1.0.0');
  assert.ok(r.snapshot && Object.keys(r.snapshot.tokens).length > 1000, 'the release keeps a snapshot');
  assert.equal(draftRelease(m, d).bump, 'none');
  assert.equal(unreleased(m, d), false);
  assert.equal(release(m, d, 'Placeholder Lead', ''), null, 'no empty releases');
});

test('a changed value is a patch; an added brand is a minor', () => {
  const { m, d } = sample();
  release(m, d, 'Placeholder Lead', '');
  m.edits = { ...m.edits, 'var:Primitives/brand/zentavi/600@Value': '#8A2BE2' };
  const p = draftRelease(m, d);
  assert.equal(p.bump, 'patch', p.why);
  assert.equal(p.version, '1.0.1');
  assert.ok(p.changes.every((c) => c.kind === 'changed'));
  assert.ok(p.changes.some((c) => c.what === 'token' && c.name === '--ds-color-brand-zentavi-600'), 'the brand ramp is listed');
  assert.equal(unreleased(m, d), true);
  release(m, d, 'Placeholder Lead', '');
  m.brands.push({ id: 'placeholder', name: 'Placeholder Brand', area: 'Placeholder', hex: '#2D7D46' });
  const n = draftRelease(m, d);
  assert.equal(n.bump, 'minor', n.why);
  assert.equal(n.version, '1.1.0');
  assert.ok(n.changes.some((c) => c.kind === 'added' && c.what === 'brand' && c.name === 'Placeholder Brand'));
});

test('a rename is a minor: the old name stays as a deprecated alias in code, and Figma renames in place', () => {
  const { m, d } = sample();
  const first = release(m, d, 'Placeholder Lead', '')!;
  // Plant the rename in the last release: the old name had the new token's exact values.
  const s = first.snapshot!;
  s.tokens['--ds-color-text-default'] = { ...s.tokens['--ds-color-text-primary']!, p: 'role.color.text-default' };
  delete s.tokens['--ds-color-text-primary'];
  s.vars['Color/text/default'] = '--ds-color-text-default';
  delete s.vars['Color/text/primary'];

  const draft = draftRelease(m, d);
  assert.equal(draft.bump, 'minor', draft.why);
  assert.deepEqual(draft.changes, [{ kind: 'renamed', what: 'token', name: '--ds-color-text-default', to: '--ds-color-text-primary' }]);
  assert.deepEqual(draft.figma.renames, [{ collection: 'Color', from: 'text/default', to: 'text/primary' }]);
  assert.deepEqual(draft.figma.removes, []);
  release(m, d, 'Placeholder Lead', 'Clearer text names.');

  // Code: the old name still works, points at the new one, and says so.
  const t = tokens(m, d);
  const old = at(t, 'role.color.text-default')!;
  assert.equal(old.$value, '{role.color.text-primary}');
  assert.match(old.$deprecated!, /Renamed to --ds-color-text-primary in 1\.1\.0; removed in the next major release/);
  assert.deepEqual(tokenErrors(projectTokenChecks(m, d, t)), [], 'the alias passes every token check, parity included');
  // Figma: renamed in place before any variable is ensured, so nothing is created under the new name first.
  const ops = figmaLibrary('acme', m, d).batches.flatMap((b) => b.ops);
  const rename = ops.findIndex((o) => o.op === 'renameVariable');
  assert.ok(rename >= 0 && rename < ops.findIndex((o) => o.op === 'ensureVariable'));
  assert.deepEqual(ops[rename], { ...(ops[rename] as object), op: 'renameVariable', collection: 'Color', from: 'text/default', to: 'text/primary' });
  // Nothing more to release: the alias is part of the system now.
  assert.equal(draftRelease(m, d).bump, 'none');

  // A major release drops the deprecated name, and says so.
  const major = draftRelease(m, d, { dropDeprecated: true });
  assert.equal(major.bump, 'major');
  assert.equal(major.version, '2.0.0');
  assert.deepEqual(major.dropping, ['--ds-color-text-default']);
  release(m, d, 'Placeholder Lead', '', { dropDeprecated: true });
  assert.equal(at(tokens(m, d), 'role.color.text-default'), undefined);
  assert.equal(draftRelease(m, d).bump, 'none', 'no phantom changes after the drop');

  const notes = changelog('Placeholder Client', m);
  assert.match(notes, /## 2\.0\.0[\s\S]*\*\*Breaking:\*\*[\s\S]*`--ds-color-text-default` \(deprecated earlier\)/);
  assert.match(notes, /## 1\.1\.0[\s\S]*Clearer text names\.[\s\S]*`--ds-color-text-default` → `--ds-color-text-primary`\. The old name still works/);
  assert.match(notes, /1 variables renamed in place: layers bound to them keep their binding/);
  assert.ok(notes.indexOf('## 2.0.0') < notes.indexOf('## 1.1.0'), 'newest first');
});

test('removing a brand is a major, with its Figma variables and modes gone; renames and removals are skipped once done', () => {
  const { m, d } = sample();
  release(m, d, 'Placeholder Lead', '');
  m.brands = m.brands.filter((b) => b.id !== 'calibrin');
  const draft = draftRelease(m, d);
  assert.equal(draft.bump, 'major', draft.why);
  assert.ok(draft.changes.some((c) => c.kind === 'removed' && c.what === 'brand' && c.name === 'Calibrin'));
  assert.ok(draft.figma.removes.some((x) => x.collection === 'Primitives' && x.name.startsWith('brand/calibrin/')), 'its ramp leaves Figma');
  release(m, d, 'Placeholder Lead', '');
  const ops = figmaLibrary('acme', m, d).batches.flatMap((b) => b.ops);
  assert.ok(ops.some((o) => o.op === 'removeVariable' && o.name === 'brand/calibrin/600'));
  assert.deepEqual(parityCheck(m, d).errors, []);
  assert.equal(draftRelease(m, d).bump, 'none');
});

test('after v1.0, tokens and the Figma library go out only as a released version', async () => {
  const S = await import('../src/mvpScreens.ts');
  const { m, d } = sample();
  const p = { id: 'acme', client: 'Placeholder Client', mvp: m } as unknown as Parameters<typeof S.deliverableBlock>[0];
  assert.match(S.deliverableBlock(p, 'changelog') ?? '', /No release yet/);
  release(m, d, 'Placeholder Lead', 'First release.');
  assert.equal(S.deliverableBlock(p, 'tokens'), null);
  assert.equal(S.deliverableBlock(p, 'changelog'), null);
  m.edits = { ...m.edits, 'var:Primitives/brand/zentavi/600@Value': '#8A2BE2' };
  assert.match(S.deliverableBlock(p, 'tokens') ?? '', /^Release 1\.0\.1 first: \d+ changes? since 1\.0\.0$/);
  assert.match(S.deliverableBlock(p, 'figma') ?? '', /^Release 1\.0\.1 first/);
  assert.match(S.releasesCard(p), /Release 1\.0\.1/);
  release(m, d, 'Placeholder Lead', '');
  assert.equal(S.deliverableBlock(p, 'tokens'), null);
  assert.equal((tokens(m, d).$extensions as Record<string, { version?: string }>)['com.ds-studio']!.version, '1.0.1');
});
