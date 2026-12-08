/**
 * The Uplift model behind the web app's Uplift screens: score, plan counts, batch progress,
 * migration log and where a project resumes. Pure functions, no DOM.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_SCAN as scan, canOpen, healthScore, migrationLog, newUplift, planCounts, progress, projectedScore, resolved, stepDone, totalBatches, upliftResume } from '../src/uplift.ts';

test('health score: 58 today, 84 once every phase is applied', () => {
  assert.equal(healthScore(scan), 58);
  assert.equal(projectedScore(scan), 84);
  const mid = healthScore(scan, ['colors']);
  assert.ok(mid > 58 && mid < 84, `colors alone lands between: ${mid}`);
});

test('plan: low-confidence values need a decision; "keep" is a decision', () => {
  const m10 = scan.mappings.find((m) => m.id === 'm10')!;
  assert.equal(resolved(m10, {}), null);
  assert.equal(resolved(m10, { m10: 'warning.500' }), 'warning.500');
  const c0 = planCounts(scan, {});
  assert.deepEqual([c0.values, c0.auto, c0.needs, c0.kept], [12, 9, 3, 0]);
  const c1 = planCounts(scan, { m10: 'warning.500', m11: 'keep', m12: 'success.500' });
  assert.equal(c1.needs, 0);
  assert.equal(c1.kept, 1);
  assert.equal(c1.mapped, 11);
  assert.ok(c1.tokens < c1.mapped, 'duplicates collapse into fewer tokens');
});

test('progress walks phases batch by batch', () => {
  assert.equal(totalBatches(scan), 22);
  const p0 = progress(scan, 0);
  assert.equal(p0.current?.id, 'colors');
  assert.equal(p0.batch, 1);
  const p7 = progress(scan, 7);
  assert.deepEqual(p7.done, ['colors']);
  assert.equal(p7.current?.id, 'type');
  assert.equal(p7.batch, 2);
  const end = progress(scan, 99);
  assert.ok(end.finished);
  assert.equal(end.pct, 100);
});

test('migration log flags undecided and kept values plus skipped layers', () => {
  const log = migrationLog(scan, { m11: 'keep' });
  assert.equal(log.before, 58);
  assert.equal(log.after, 84);
  assert.equal(log.flagged.length, scan.skipped.length + 2 + 1);
});

test('a project resumes at the first step waiting on someone', () => {
  const u = newUplift('Foo — main library');
  assert.equal(u.duplicate, 'Foo — Uplift v1');
  assert.equal(upliftResume(u), 'connect');
  assert.equal(canOpen(u, 'report'), false);
  u.scanned = true;
  assert.equal(upliftResume(u), 'report');
  u.decisions = { m10: 'keep' };
  assert.equal(upliftResume(u), 'plan');
  u.planApproved = true;
  assert.equal(upliftResume(u), 'apply');
  assert.equal(canOpen(u, 'verify'), false);
  u.applied = totalBatches(scan);
  assert.equal(upliftResume(u), 'verify');
  assert.ok(stepDone(u, 'apply'));
  assert.ok(!stepDone(u, 'verify'));
});
