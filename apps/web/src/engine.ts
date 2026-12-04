/** Runs the Build New pipeline for a project and memoizes by input. */

import { buildNew, GateBlockedError, type BuildResult } from '#pipeline';
import { STARTER_RULES } from '#knowledge';
import type { Conflict } from '#model';
import { toInput } from '../../playground/src/presets.ts';
import type { Project } from './state.ts';

export type Outcome =
  | { kind: 'ok'; res: BuildResult; conflicts: Conflict[] }
  | { kind: 'intake'; conflicts: Conflict[]; message: string }
  | { kind: 'error'; stage: string; message: string };

const cache = new Map<string, Outcome>();

export function runProject(p: Project): Outcome {
  const input = { ...toInput(p), components: { set: p.componentSet ?? 'product', ...(p.voice ? { voice: p.voice } : {}) } };
  const key = JSON.stringify(input);
  const hit = cache.get(key);
  if (hit) return hit;
  let out: Outcome;
  try {
    // The UI owns approval gates; the engine always runs to the end so screens can show results.
    const res = buildNew(input, { rules: STARTER_RULES, allowFailures: true });
    out = { kind: 'ok', res, conflicts: res.model.brand.conflicts };
  } catch (e) {
    if (e instanceof GateBlockedError && e.stage === 'intake') out = { kind: 'intake', conflicts: e.details as Conflict[], message: e.message };
    else if (e instanceof GateBlockedError) out = { kind: 'error', stage: e.stage, message: e.message };
    else out = { kind: 'error', stage: 'engine', message: e instanceof Error ? e.message : String(e) };
  }
  cache.set(key, out);
  if (cache.size > 12) cache.delete(cache.keys().next().value as string);
  return out;
}
