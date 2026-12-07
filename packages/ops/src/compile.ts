/**
 * Op compiler: turns an approved model version into Figma operations.
 *
 *   desired(model)  → the full list of ensure-ops that represent the model
 *   diff(prev,next) → only what changed, in dependency order, batched
 *   inverse         → ops that restore the previous version
 *
 * Library layout written to Figma:
 *   Collection "Primitives"   1 mode  · ramps (hidden from pickers)
 *   Collection "Color"        Light / Dark · semantic tokens aliasing primitives
 *   Collection "Scales"       1 mode  · space, radius, control heights
 *   Collection "Type"         one mode per channel (the "Platform" dimension)
 *   Text styles               "<Channel>/<token>" for every supported channel
 *   Collection "Component"    Light / Dark · component tokens (see components.ts)
 *   Page "Foundations"        visible specimen bound to the variables and styles (foundations.ts)
 *   Pages "Components…"       component sets for built components
 */

import type { ChannelId, DSModel, SemanticUsage } from '#model';
import { primaryChannel } from '#model';
import type { CompiledOps, FigmaScope, Op, OpBatch } from './types.ts';
import { COMPONENT_COLLECTION, componentOps } from './components.ts';
import { foundationsSheetOp } from './foundations.ts';

export const COLLECTIONS = {
  primitives: 'Primitives',
  color: 'Color',
  scales: 'Scales',
  type: 'Type',
} as const;

const CHANNEL_LABEL: Partial<Record<ChannelId, string>> = {
  web: 'Web',
  desktop: 'Desktop',
  website: 'Website',
  ios: 'iOS',
  android: 'Android',
  email: 'Email',
};

const SCOPES_FOR: Record<SemanticUsage, FigmaScope[]> = {
  text: ['TEXT_FILL'],
  'large-text': ['TEXT_FILL'],
  'on-action': ['TEXT_FILL'],
  surface: ['FRAME_FILL', 'SHAPE_FILL'],
  action: ['FRAME_FILL', 'SHAPE_FILL'],
  border: ['STROKE_COLOR'],
  'non-text': ['STROKE_COLOR'],
};

const figmaName = (token: string) => token.replace(/\./g, '/'); // primary.600 → primary/600
const tokenSlug = (token: string) => token.replace(/\//g, '-'); // heading/1 → heading-1

/** Full desired state of the Figma library for a model (keys are filled in later). */
export function desiredOps(model: DSModel): Op[] {
  const ops: Op[] = [];
  const typeChannels = [...new Set(model.type.flatMap((t) => Object.keys(t.perChannel)))] as ChannelId[];
  const primary = primaryChannel(model);
  const orderedChannels = [primary, ...typeChannels.filter((c) => c !== primary)].filter((c) => typeChannels.includes(c));
  const channelModes = orderedChannels.map((c) => CHANNEL_LABEL[c] ?? c);

  ops.push({ op: 'ensureCollection', key: '', name: COLLECTIONS.primitives, modes: ['Value'] });
  ops.push({ op: 'ensureCollection', key: '', name: COLLECTIONS.color, modes: ['Light', 'Dark'] });
  if (model.scales) ops.push({ op: 'ensureCollection', key: '', name: COLLECTIONS.scales, modes: ['Value'] });
  if (model.type.length) ops.push({ op: 'ensureCollection', key: '', name: COLLECTIONS.type, modes: channelModes });

  for (const p of model.tokens.primitives) {
    ops.push({
      op: 'ensureVariable',
      key: '',
      collection: COLLECTIONS.primitives,
      name: figmaName(p.name),
      type: 'COLOR',
      valuesByMode: { Value: { hex: p.hex } },
      scopes: [],
      description: p.pinned ? 'Brand color (pinned)' : p.origin === 'generated' ? 'Generated' : 'Brand',
    });
  }

  if (model.scales) {
    const s = model.scales;
    s.space.forEach((v, i) => ops.push({ op: 'ensureVariable', key: '', collection: COLLECTIONS.scales, name: `space/${i + 1}`, type: 'FLOAT', valuesByMode: { Value: { number: v } }, scopes: ['GAP', 'WIDTH_HEIGHT'] }));
    for (const [k, v] of Object.entries(s.radius)) {
      ops.push({ op: 'ensureVariable', key: '', collection: COLLECTIONS.scales, name: `radius/${k}`, type: 'FLOAT', valuesByMode: { Value: { number: v } }, scopes: ['CORNER_RADIUS'] });
    }
    for (const [ch, v] of Object.entries(s.controlHeight)) {
      ops.push({ op: 'ensureVariable', key: '', collection: COLLECTIONS.scales, name: `control-height/${ch}`, type: 'FLOAT', valuesByMode: { Value: { number: v as number } }, scopes: ['WIDTH_HEIGHT'] });
    }
  }

  for (const t of model.tokens.semantic) {
    ops.push({
      op: 'ensureVariable',
      key: '',
      collection: COLLECTIONS.color,
      name: t.name,
      type: 'COLOR',
      valuesByMode: {
        Light: { alias: { collection: COLLECTIONS.primitives, name: figmaName(t.modes.light) } },
        Dark: { alias: { collection: COLLECTIONS.primitives, name: figmaName(t.modes.dark) } },
      },
      scopes: SCOPES_FOR[t.usage],
      ...(t.rationale ? { description: t.rationale } : {}),
    });
  }

  for (const t of model.type) {
    const sizes: Record<string, { number: number }> = {};
    const lhs: Record<string, { number: number }> = {};
    for (const ch of orderedChannels) {
      const v = t.perChannel[ch];
      const mode = CHANNEL_LABEL[ch] ?? ch;
      if (v) {
        sizes[mode] = { number: v.size };
        lhs[mode] = { number: v.lineHeight };
      }
    }
    ops.push({ op: 'ensureVariable', key: '', collection: COLLECTIONS.type, name: `font-size/${tokenSlug(t.name)}`, type: 'FLOAT', valuesByMode: sizes, scopes: ['FONT_SIZE'] });
    ops.push({ op: 'ensureVariable', key: '', collection: COLLECTIONS.type, name: `line-height/${tokenSlug(t.name)}`, type: 'FLOAT', valuesByMode: lhs, scopes: ['LINE_HEIGHT'] });
  }

  const uiFallback = model.brand.dna?.typefaces.find((f) => f.role === 'ui')?.family ?? 'Inter';
  for (const t of model.type) {
    for (const ch of orderedChannels) {
      const v = t.perChannel[ch];
      if (!v) continue;
      ops.push({
        op: 'ensureTextStyle',
        key: '',
        name: `${CHANNEL_LABEL[ch] ?? ch}/${tokenSlug(t.name)}`,
        family: v.family,
        fallbackFamily: uiFallback,
        weight: t.weight,
        size: v.size,
        lineHeight: v.lineHeight,
        tracking: t.tracking,
        description: `${v.display}${v.platformStyle ? ` · ${v.platformStyle}` : ''}`,
      });
    }
  }
  const sheet = foundationsSheetOp(model, primary, CHANNEL_LABEL[primary] ?? primary);
  if (sheet) ops.push({ op: 'ensurePage', key: '', name: sheet.op === 'ensureFoundationsSheet' ? sheet.page : 'Foundations' }, sheet);
  ops.push(...componentOps(model));
  return ops;
}

/** Identity of an op: what it targets, independent of its values. */
export function opIdentity(op: Op): string {
  switch (op.op) {
    case 'ensureCollection':
      return `collection:${op.name}`;
    case 'ensureVariable':
    case 'removeVariable':
      return `variable:${op.collection}:${op.name}`;
    case 'ensureTextStyle':
    case 'removeTextStyle':
      return `textStyle:${op.name}`;
    case 'ensurePage':
      return `page:${op.name}`;
    case 'ensureComponentSet':
    case 'removeComponentSet':
      return `componentSet:${op.page}:${op.name}`;
    case 'ensureFoundationsSheet':
    case 'removeFoundationsSheet':
      return `sheet:${op.page}`;
  }
}

const sameContent = (a: Op, b: Op) => JSON.stringify({ ...a, key: '' }) === JSON.stringify({ ...b, key: '' });

/**
 * Dependency order: collections → primitives → scales/semantic/type → component tokens →
 * styles → pages → component sets; removals last, dependents first.
 */
function rank(op: Op): number {
  switch (op.op) {
    case 'ensureCollection': return 0;
    case 'ensureVariable': return op.collection === COLLECTIONS.primitives ? 1 : op.collection === COMPONENT_COLLECTION ? 2.5 : 2;
    case 'ensureTextStyle': return 3;
    case 'ensurePage': return 3.5;
    case 'ensureFoundationsSheet': return 3.55;
    case 'ensureComponentSet': return 3.6;
    case 'removeFoundationsSheet': return 3.85;
    case 'removeComponentSet': return 3.9;
    case 'removeTextStyle': return 4;
    case 'removeVariable': return op.collection === COLLECTIONS.primitives ? 6 : op.collection === COMPONENT_COLLECTION ? 4.5 : 5;
  }
}

function toRemove(op: Op): Op | null {
  if (op.op === 'ensureVariable') return { op: 'removeVariable', key: '', collection: op.collection, name: op.name };
  if (op.op === 'ensureTextStyle') return { op: 'removeTextStyle', key: '', name: op.name };
  if (op.op === 'ensureComponentSet') return { op: 'removeComponentSet', key: '', page: op.page, name: op.name };
  if (op.op === 'ensureFoundationsSheet') return { op: 'removeFoundationsSheet', key: '', page: op.page };
  return null; // collections and pages are never auto-removed
}

function diff(prevOps: Op[], nextOps: Op[]): { forward: Op[]; inverse: Op[]; creates: number; updates: number; removes: number } {
  const prev = new Map(prevOps.map((o) => [opIdentity(o), o]));
  const next = new Map(nextOps.map((o) => [opIdentity(o), o]));
  const forward: Op[] = [];
  const inverse: Op[] = [];
  let creates = 0, updates = 0, removes = 0;

  for (const [id, op] of next) {
    const before = prev.get(id);
    if (!before) {
      forward.push(op);
      creates++;
      const rm = toRemove(op);
      if (rm) inverse.push(rm);
    } else if (!sameContent(before, op)) {
      forward.push(op);
      updates++;
      inverse.push(before);
    } else if (op.op === 'ensureCollection' || op.op === 'ensurePage') {
      forward.push(op); // cheap, keeps modes and pages in sync
    }
  }
  for (const [id, op] of prev) {
    if (next.has(id)) continue;
    const rm = toRemove(op);
    if (rm) {
      forward.push(rm);
      removes++;
      inverse.push(op);
    }
  }
  forward.sort((a, b) => rank(a) - rank(b));
  // Inverse must also respect dependencies: recreate before re-linking, remove dependents first.
  inverse.sort((a, b) => rank(a) - rank(b));
  return { forward, inverse, creates, updates, removes };
}

function batchify(ops: Op[], projectId: string, version: number, tag: string, size: number): OpBatch[] {
  const batches: OpBatch[] = [];
  let n = 0;
  for (let i = 0; i < ops.length; i += size) {
    const index = batches.length;
    const slice = ops.slice(i, i + size).map((o) => ({ ...o, key: `${projectId}:v${version}:${tag}:${String(n++).padStart(5, '0')}` }));
    batches.push({ id: `${projectId}:v${version}:${tag}:b${index}`, index, ops: slice });
  }
  return batches;
}

export interface CompileOptions {
  projectId: string;
  fromVersion: number | null;
  toVersion: number;
  batchSize?: number;
}

export function compileOps(prev: DSModel | null, next: DSModel, opts: CompileOptions): CompiledOps {
  const prevOps = prev ? desiredOps(prev) : [];
  const nextOps = desiredOps(next);
  const d = diff(prevOps, nextOps);
  const size = opts.batchSize ?? 200;
  return {
    format: 'ds-studio/ops@1',
    projectId: opts.projectId,
    fromVersion: opts.fromVersion,
    toVersion: opts.toVersion,
    batches: batchify(d.forward, opts.projectId, opts.toVersion, 'fwd', size),
    inverse: batchify(d.inverse, opts.projectId, opts.toVersion, 'inv', size),
    summary: { creates: d.creates, updates: d.updates, removes: d.removes, total: d.forward.length },
  };
}
