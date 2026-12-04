import { readFile } from 'node:fs/promises';
import type { Rule } from './rules.ts';

export * from './rules.ts';
export * from './compile.ts';
export * from './extract.ts';

const STARTER = new URL('../rules/starter.json', import.meta.url);

export async function loadStarterRules(): Promise<Rule[]> {
  const data = JSON.parse(await readFile(STARTER, 'utf8')) as { rules: Rule[] };
  return data.rules;
}
