import type { Rule } from './rules.ts';
import { STARTER_RULES } from './starter-rules.ts';

export * from './rules.ts';
export * from './compile.ts';
export * from './extract.ts';
export { STARTER_RULES } from './starter-rules.ts';

/** Returns a fresh copy of the starter rules (async so a database source can replace it later). */
export async function loadStarterRules(): Promise<Rule[]> {
  return structuredClone(STARTER_RULES);
}
