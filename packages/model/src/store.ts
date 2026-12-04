/**
 * Versioned model store. Each commit = one PatchEnvelope → one new version.
 * Phase 0 keeps versions in memory and can persist them to a JSON file;
 * Phase 1 moves this to Postgres (JSONB snapshots + a patch-log table).
 *
 * The store is branch-ready: every version records its parent, so adding
 * branches later (for many designers on one system) needs no data migration.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import type { Approval, DSModel, StageId } from './types.ts';
import { applyPatch, checkPatchAllowed, type PatchEnvelope } from './patch.ts';

export interface ModelVersion {
  version: number;
  parent: number | null;
  branch: string;
  patch: PatchEnvelope | null;
  hash: string;
  at: string;
}

export function hashModel(model: DSModel): string {
  return createHash('sha256').update(JSON.stringify(model)).digest('hex').slice(0, 16);
}

export class ModelStore {
  private snapshots = new Map<number, DSModel>();
  private log: ModelVersion[] = [];
  private clock: () => string;

  constructor(initial: DSModel, clock: () => string = () => new Date().toISOString()) {
    this.clock = clock;
    this.snapshots.set(0, structuredClone(initial));
    this.log.push({ version: 0, parent: null, branch: 'main', patch: null, hash: hashModel(initial), at: this.clock() });
  }

  get head(): number {
    return (this.log[this.log.length - 1] as ModelVersion).version;
  }

  get current(): DSModel {
    return structuredClone(this.snapshots.get(this.head) as DSModel);
  }

  at(version: number): DSModel {
    const m = this.snapshots.get(version);
    if (!m) throw new Error(`No version ${version}`);
    return structuredClone(m);
  }

  get history(): readonly ModelVersion[] {
    return this.log;
  }

  /** Validates guardrails, applies the patch and records a new version. */
  commit(env: PatchEnvelope): ModelVersion {
    const base = this.snapshots.get(this.head) as DSModel;
    checkPatchAllowed(base, env);
    const next = applyPatch(base, env.ops);
    const v: ModelVersion = {
      version: this.head + 1,
      parent: this.head,
      branch: 'main',
      patch: env,
      hash: hashModel(next),
      at: this.clock(),
    };
    this.snapshots.set(v.version, next);
    this.log.push(v);
    return v;
  }

  /** Records a human approval gate for a stage at the current head. */
  approve(stage: StageId, approver: string, comment?: string): ModelVersion {
    const approval: Approval = { stage, version: this.head, approver, at: this.clock(), ...(comment ? { comment } : {}) };
    return this.commit({
      ops: [{ op: 'add', path: '/approvals/-', value: approval }],
      author: approver,
      reason: `Approve stage "${stage}"`,
    });
  }

  toJSON(): { versions: ModelVersion[]; head: DSModel } {
    return { versions: this.log, head: this.current };
  }

  async save(file: string): Promise<void> {
    await writeFile(file, JSON.stringify(this.toJSON(), null, 2));
  }

  static async load(file: string): Promise<ModelStore> {
    const data = JSON.parse(await readFile(file, 'utf8')) as { versions: ModelVersion[]; head: DSModel };
    // Rebuild by replaying patches from version 0's content is not possible without
    // the base snapshot, so persisted stores restart from the saved head.
    const store = new ModelStore(data.head);
    return store;
  }
}
