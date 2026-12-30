import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../../../', import.meta.url));
const main = join(root, 'apps/cli/src/main.ts');

test('cli build writes every artifact and check passes on the result', async () => {
  const out = await mkdtemp(join(tmpdir(), 'ds-studio-'));
  const { stdout } = await run('node', [main, 'build', join(root, 'examples/acme/brand.json'), '--out', out], { cwd: root });
  assert.match(stdout, /0 errors/);
  const files = (await readdir(out)).sort();
  assert.deepEqual(files, ['history.json', 'model.json', 'ops.json', 'preview.html', 'report.md', 'tokens.css', 'tokens.json']);
  const ops = JSON.parse(await readFile(join(out, 'ops.json'), 'utf8')) as { format: string };
  assert.equal(ops.format, 'ds-studio/ops@1');
  await run('node', [main, 'check', join(out, 'model.json')], { cwd: root });
});

test('cli exits with code 2 when a gate is blocked', async () => {
  const out = await mkdtemp(join(tmpdir(), 'ds-studio-'));
  const input = JSON.parse(await readFile(join(root, 'examples/acme/brand.json'), 'utf8'));
  delete input.resolutions;
  const path = join(out, 'brand.json');
  await import('node:fs/promises').then((fs) => fs.writeFile(path, JSON.stringify(input)));
  await assert.rejects(run('node', [main, 'build', path, '--out', out], { cwd: root }), (e: { code?: number }) => e.code === 2);
});
