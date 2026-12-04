#!/usr/bin/env node
/**
 * DS Studio CLI (Phase 0)
 *
 *   node apps/cli/src/main.ts build <brand.json> --out <dir> [--allow-failures]
 *   node apps/cli/src/main.ts check <model.json>
 *
 * `build` runs Setup → Intake → Brand DNA → Foundations, then writes:
 *   model.json     the approved design system model (head version)
 *   history.json   every version with its patch, author and reason
 *   report.md      standards report with citations
 *   ops.json       Figma operations for the plugin (load it in DS Studio plugin)
 *   tokens.css     web projection (light + dark)
 *   tokens.json    DTCG-style token export
 *   preview.html   visual review page
 *
 * Exit codes: 0 ok · 1 usage/runtime error · 2 an approval gate is blocked
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { DSModel } from '#model';
import { loadStarterRules, reportToMarkdown, runRules } from '#knowledge';
import { buildNew, GateBlockedError, toCSS, toDTCG, toPreviewHTML, type BrandInput } from '#pipeline';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'out' },
    'allow-failures': { type: 'boolean', default: false },
  },
});

const [command, file] = positionals;

async function build(path: string, outDir: string): Promise<number> {
  const input = JSON.parse(await readFile(path, 'utf8')) as BrandInput;
  const rules = await loadStarterRules();
  try {
    const res = buildNew(input, { rules, allowFailures: values['allow-failures'] });
    await mkdir(outDir, { recursive: true });
    const model = res.model;
    await Promise.all([
      writeFile(join(outDir, 'model.json'), JSON.stringify(model, null, 2)),
      writeFile(join(outDir, 'history.json'), JSON.stringify(res.store.history, null, 2)),
      writeFile(join(outDir, 'report.md'), reportToMarkdown(res.report, `${model.project.client} — standards report`)),
      writeFile(join(outDir, 'ops.json'), JSON.stringify(res.ops, null, 2)),
      writeFile(join(outDir, 'tokens.css'), toCSS(model)),
      writeFile(join(outDir, 'tokens.json'), JSON.stringify(toDTCG(model), null, 2)),
      writeFile(join(outDir, 'preview.html'), toPreviewHTML(model, res.report)),
    ]);

    const s = res.report.summary;
    console.log(`\n◆ DS Studio · ${model.project.client} — ${model.project.name}`);
    console.log(`  versions      ${res.store.history.length} (head v${res.store.head})`);
    for (const v of res.store.history.slice(1)) console.log(`    v${v.version}  ${v.patch?.author.padEnd(20)} ${v.patch?.reason}`);
    console.log(`  primitives    ${model.tokens.primitives.length} · semantic ${model.tokens.semantic.length} · type tokens ${model.type.length}`);
    console.log(`  standards     ${s.errors} errors · ${s.warnings} warnings · ${s.info} info · ${s.passed} passed`);
    console.log(`  figma ops     ${res.ops.summary.total} in ${res.ops.batches.length} batch(es), ${res.ops.inverse.length} inverse batch(es)`);
    for (const n of res.notes) console.log(`  note          ${n}`);
    console.log(`  output        ${resolve(outDir)}\n`);
    return 0;
  } catch (e) {
    if (e instanceof GateBlockedError) {
      console.error(`\n✋ Gate blocked at "${e.stage}": ${e.message}`);
      console.error(JSON.stringify(e.details, null, 2));
      return 2;
    }
    throw e;
  }
}

async function check(path: string): Promise<number> {
  const model = JSON.parse(await readFile(path, 'utf8')) as DSModel;
  const report = runRules(model, await loadStarterRules());
  console.log(reportToMarkdown(report, `${model.project.client} — standards report`));
  return report.summary.errors ? 2 : 0;
}

let code = 1;
if (command === 'build' && file) code = await build(file, values.out as string);
else if (command === 'check' && file) code = await check(file);
else console.error('Usage:\n  ds-studio build <brand.json> --out <dir> [--allow-failures]\n  ds-studio check <model.json>');
process.exitCode = code;
