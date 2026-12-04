/**
 * JSON Patch (RFC 6902 subset: add, remove, replace, test) plus the guardrails
 * that make agent output safe:
 *
 *   1. Pinned paths are read-only to anyone who is not a designer.
 *   2. Paths owned by an approved stage are read-only until the stage is reopened.
 *
 * `propose_patch` in the agent harness ends here: a patch is validated, checked
 * against these rules, and only then becomes a new model version.
 */

import type { DSModel, StageId } from './types.ts';
import { arr, obj, optional, str, any, type Validator, assertValid } from './validate.ts';

export type PatchOp =
  | { op: 'add'; path: string; value: unknown }
  | { op: 'replace'; path: string; value: unknown }
  | { op: 'remove'; path: string }
  | { op: 'test'; path: string; value: unknown };

/** Authors are namespaced: "designer:<id>", "agent:<name>", "engine:<name>", "system". */
export interface PatchEnvelope {
  ops: PatchOp[];
  author: string;
  reason: string;
  dnaRef?: string;
}

export const patchEnvelopeValidator: Validator = obj({
  ops: arr(
    obj({
      op: str({ oneOf: ['add', 'replace', 'remove', 'test'] }),
      path: str({ pattern: /^(\/[^/]*)*$/ }),
      value: any(),
    }),
    { min: 1 },
  ),
  author: str({ pattern: /^(designer|agent|engine):[\w.-]+$|^system$/ }),
  reason: str({ min: 3 }),
  dnaRef: optional(str()),
});

export class PatchRejectedError extends Error {}

// ---------- JSON Pointer ----------

export function parsePointer(path: string): string[] {
  if (path === '') return [];
  if (!path.startsWith('/')) throw new PatchRejectedError(`Invalid JSON Pointer: ${path}`);
  return path
    .slice(1)
    .split('/')
    .map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'));
}

export function escapeSegment(s: string): string {
  return s.replace(/~/g, '~0').replace(/\//g, '~1');
}

export function getAt(doc: unknown, path: string): unknown {
  let cur: unknown = doc;
  for (const seg of parsePointer(path)) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function applyOne(doc: Record<string, unknown>, op: PatchOp): void {
  const segs = parsePointer(op.path);
  if (segs.length === 0) throw new PatchRejectedError('Patching the document root is not allowed');
  const key = segs[segs.length - 1] as string;
  const parentPath = segs.length === 1 ? '' : '/' + segs.slice(0, -1).map(escapeSegment).join('/');
  const container = segs.length === 1 ? doc : getAt(doc, parentPath);
  if (container === null || typeof container !== 'object') {
    throw new PatchRejectedError(`Parent of ${op.path} does not exist`);
  }

  if (Array.isArray(container)) {
    const idx = key === '-' ? container.length : Number(key);
    if (!Number.isInteger(idx) || idx < 0 || idx > container.length) throw new PatchRejectedError(`Bad array index in ${op.path}`);
    switch (op.op) {
      case 'add':
        container.splice(idx, 0, structuredClone(op.value));
        return;
      case 'replace':
        if (idx >= container.length) throw new PatchRejectedError(`Nothing to replace at ${op.path}`);
        container[idx] = structuredClone(op.value);
        return;
      case 'remove':
        if (idx >= container.length) throw new PatchRejectedError(`Nothing to remove at ${op.path}`);
        container.splice(idx, 1);
        return;
      case 'test':
        if (!deepEqual(container[idx], op.value)) throw new PatchRejectedError(`Test failed at ${op.path}`);
        return;
    }
  }

  const rec = container as Record<string, unknown>;
  switch (op.op) {
    case 'add':
      rec[key] = structuredClone(op.value);
      return;
    case 'replace':
      if (!(key in rec)) throw new PatchRejectedError(`Nothing to replace at ${op.path}`);
      rec[key] = structuredClone(op.value);
      return;
    case 'remove':
      if (!(key in rec)) throw new PatchRejectedError(`Nothing to remove at ${op.path}`);
      delete rec[key];
      return;
    case 'test':
      if (!deepEqual(rec[key], op.value)) throw new PatchRejectedError(`Test failed at ${op.path}`);
      return;
  }
}

/** Applies a patch atomically: returns a new document, never mutates the input. */
export function applyPatch<T>(doc: T, ops: PatchOp[]): T {
  const next = structuredClone(doc) as unknown as Record<string, unknown>;
  for (const op of ops) applyOne(next, op);
  return next as unknown as T;
}

// ---------- Guardrails ----------

/** Which stage owns which part of the model. Used to lock approved stages. */
const STAGE_OWNERSHIP: { prefix: string; stage: StageId }[] = [
  { prefix: '/brand/sources', stage: 'intake' },
  { prefix: '/brand/signals', stage: 'intake' },
  { prefix: '/brand/conflicts', stage: 'intake' },
  { prefix: '/brand/dna', stage: 'dna' },
  { prefix: '/tokens', stage: 'foundations' },
  { prefix: '/type', stage: 'foundations' },
  { prefix: '/scales', stage: 'foundations' },
  { prefix: '/components', stage: 'components' },
];

export function stageForPath(path: string): StageId | undefined {
  return STAGE_OWNERSHIP.find((o) => path === o.prefix || path.startsWith(o.prefix + '/'))?.stage;
}

export function isDesigner(author: string): boolean {
  return author.startsWith('designer:');
}

/** Throws PatchRejectedError if the envelope violates schema, pins or stage locks. */
export function checkPatchAllowed(model: DSModel, env: PatchEnvelope): void {
  assertValid(patchEnvelopeValidator, env);
  if (isDesigner(env.author) || env.author === 'system') return;

  const pinned = model.decisions.filter((d) => d.pinned).map((d) => d.path);
  const approvedStages = new Set(model.approvals.map((a) => a.stage));

  for (const op of env.ops) {
    if (op.op === 'test') continue;
    const hit = pinned.find((p) => op.path === p || op.path.startsWith(p + '/') || p.startsWith(op.path + '/'));
    if (hit) throw new PatchRejectedError(`${env.author} cannot change pinned path ${hit}`);
    const stage = stageForPath(op.path);
    if (stage && approvedStages.has(stage)) {
      throw new PatchRejectedError(`${env.author} cannot change ${op.path}: stage "${stage}" is approved (reopen it first)`);
    }
  }
}
