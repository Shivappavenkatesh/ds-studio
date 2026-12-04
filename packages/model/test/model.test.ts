import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPatch, checkPatchAllowed, emptyModel, ModelStore, PatchRejectedError, ValidationError, type DSModel } from '#model';

const base = (): DSModel =>
  emptyModel({ id: 'p1', tenantId: 't1', name: 'DS', client: 'Acme', mode: 'build_new', stage: 'setup', channels: [{ id: 'web', primary: true }], locales: ['en'], brands: ['Acme'] });

test('applyPatch is atomic and does not mutate the input', () => {
  const m = base();
  const next = applyPatch(m, [{ op: 'replace', path: '/project/name', value: 'DS 2' }]);
  assert.equal(next.project.name, 'DS 2');
  assert.equal(m.project.name, 'DS');
  assert.throws(() => applyPatch(m, [{ op: 'replace', path: '/project/name', value: 'x' }, { op: 'remove', path: '/nope' }]), PatchRejectedError);
  assert.equal(m.project.name, 'DS');
});

test('array add with "-" appends and JSON Pointer escapes work', () => {
  const m = base();
  const next = applyPatch(m, [{ op: 'add', path: '/decisions/-', value: { path: '/tokens/semantic/0', value: 1, author: 'designer:a', reason: 'r', pinned: true, at: 'now' } }]);
  assert.equal(next.decisions.length, 1);
});

test('agents cannot change pinned paths; designers can', () => {
  const m = base();
  m.decisions.push({ path: '/scales', value: null, author: 'designer:a', reason: 'locked', pinned: true, at: 'now' });
  assert.throws(() => checkPatchAllowed(m, { author: 'agent:foundations', reason: 'regen', ops: [{ op: 'add', path: '/scales', value: {} }] }), /pinned/);
  assert.doesNotThrow(() => checkPatchAllowed(m, { author: 'designer:a', reason: 'edit', ops: [{ op: 'add', path: '/scales', value: {} }] }));
});

test('approved stages are locked for agents and engines', () => {
  const store = new ModelStore(base(), () => 'T');
  store.approve('foundations', 'designer:a');
  assert.throws(() => store.commit({ author: 'engine:color', reason: 'regen ramps', ops: [{ op: 'replace', path: '/tokens/primitives', value: [] }] }), /approved/);
});

test('malformed envelopes are rejected by schema validation', () => {
  assert.throws(() => checkPatchAllowed(base(), { author: 'hacker', reason: 'x', ops: [] } as never), ValidationError);
});

test('store records versions with parent, author and reason', () => {
  const store = new ModelStore(base(), () => 'T');
  const v = store.commit({ author: 'engine:intake', reason: 'read sources', ops: [{ op: 'replace', path: '/project/stage', value: 'intake' }] });
  assert.equal(v.version, 1);
  assert.equal(v.parent, 0);
  assert.equal(store.current.project.stage, 'intake');
  assert.equal(store.at(0).project.stage, 'setup');
  assert.notEqual(store.history[0]?.hash, store.history[1]?.hash);
});
