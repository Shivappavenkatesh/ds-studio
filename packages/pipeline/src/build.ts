/**
 * Build New pipeline (Phase 0): Setup → Intake → Brand DNA → Foundations → Ops.
 *
 * Every stage commits JSON Patches to the versioned store with an author and a
 * reason, and every stage ends in an approval gate. In the product, gates wait for
 * a designer; here the designer's decisions come from the input file so the whole
 * flow can run headless (CLI, tests, CI).
 *
 * The Brand DNA step is where the LLM agent plugs in (Phase 1). Phase 0 uses a
 * deterministic synthesizer so the pipeline runs without any model access.
 */

import {
  emptyModel,
  ModelStore,
  type BrandDNA,
  type BrandSignal,
  type BrandSource,
  type ChannelSelection,
  type ColorRole,
  type ColorRoleId,
  type Conflict,
  type DSModel,
  type Personality,
  type PrimitiveToken,
  type ComponentSetId,
  type Typeface,
} from '#model';
import {
  buildScales,
  buildSemanticTokens,
  buildTypeScale,
  generateDocs,
  generateRamp,
  planComponents,
  reviewGolden,
  STATUS_DEFAULTS,
  type ChromaCurve,
  type ComponentPlan,
  type DocSet,
  type GoldenReview,
  type Voice,
} from '#engines';
import { runRules, type Report, type Rule } from '#knowledge';
import { compileOps, type CompiledOps } from '#ops';
import { reconcile } from './reconcile.ts';

export interface BrandInput {
  project: { id: string; tenantId: string; name: string; client: string; channels: ChannelSelection[]; locales?: string[] };
  designer: string;
  sources: BrandSource[];
  signals: BrandSignal[];
  /** Designer answers for conflicts surfaced at intake: conflictId → chosen value. */
  resolutions?: Record<string, string>;
  dna: {
    summary: string;
    personality: Personality;
    constraints: string[];
    /** License and fallback facts the designer confirmed at intake. */
    typefaces: (Omit<Typeface, 'family'> & { family?: string })[];
    usage?: Partial<Record<ColorRoleId, string>>;
  };
  foundations?: { typeBase?: number; typeRatio?: number; chroma?: ChromaCurve; neutralTint?: number };
  /** Component set and docs voice. Defaults: product set, voice from personality. */
  components?: { set?: ComponentSetId; voice?: Voice };
}

export class GateBlockedError extends Error {
  readonly stage: string;
  readonly details: unknown;
  constructor(stage: string, message: string, details: unknown) {
    super(message);
    this.stage = stage;
    this.details = details;
  }
}

export interface BuildResult {
  store: ModelStore;
  model: DSModel;
  report: Report;
  ops: CompiledOps;
  plan: ComponentPlan;
  golden: GoldenReview;
  docs: DocSet;
  notes: string[];
}

const DEFAULT_USAGE: Record<ColorRoleId, string> = {
  primary: 'Primary actions and links',
  accent: 'Highlights and emphasis',
  neutral: 'Surfaces, text and borders',
  ink: 'Text and icons',
  success: 'Success states',
  warning: 'Warnings',
  danger: 'Errors and destructive actions',
  info: 'Informational states',
};

/** Phase 0 stand-in for the Brand DNA agent: deterministic, cites its sources. */
export function synthesizeDNA(input: BrandInput, model: DSModel): BrandDNA {
  const conflicts = new Map(model.brand.conflicts.map((c) => [c.id, c]));
  const sourceName = new Map(model.brand.sources.map((s) => [s.id, s.name]));
  const rec = reconcile(model.brand.sources, model.brand.signals);

  const colors: ColorRole[] = Object.entries(rec.colors).map(([role, v]) => {
    const resolved = conflicts.get(`color.${role}`)?.resolved ?? v.value;
    const sig = model.brand.signals.find((s) => s.type === 'color' && s.role === role && s.value.toUpperCase() === resolved.toUpperCase());
    return {
      role: role as ColorRoleId,
      hex: resolved.toUpperCase(),
      usage: input.dna.usage?.[role as ColorRoleId] ?? DEFAULT_USAGE[role as ColorRoleId] ?? role,
      origin: 'dna',
      citation: { source: sourceName.get(sig?.sourceId ?? v.sourceId) ?? 'brand', ...(sig?.citation?.ref ? { ref: sig.citation.ref } : {}) },
    };
  });

  const typefaces: Typeface[] = input.dna.typefaces.map((t) => {
    const resolved = conflicts.get(`font.${t.role}`)?.resolved ?? rec.fonts[t.role]?.value;
    return { ...t, family: resolved ?? t.family ?? t.fallbacks[0] ?? 'Inter' };
  });

  return { summary: input.dna.summary, colors, typefaces, personality: input.dna.personality, constraints: input.dna.constraints };
}

export function buildFoundations(dna: BrandDNA, channels: ChannelSelection[], opts: BrandInput['foundations'] = {}) {
  const color = (r: ColorRoleId) => dna.colors.find((c) => c.role === r)?.hex;
  const curve = opts.chroma ?? 'natural';
  const primitives: PrimitiveToken[] = [];
  const primary = color('primary');
  if (!primary) throw new GateBlockedError('foundations', 'Brand DNA has no primary color', null);
  primitives.push(...generateRamp('primary', primary, { curve }));
  const accent = color('accent');
  if (accent) primitives.push(...generateRamp('accent', accent, { curve }));
  const neutralSeed = color('neutral') ?? color('ink') ?? '#F5F5F4';
  primitives.push(...generateRamp('neutral', neutralSeed, { maxChroma: 0.012 + (opts.neutralTint ?? 0.02), curve: 'muted' }));
  for (const status of ['success', 'warning', 'danger', 'info'] as const) {
    const brand = color(status);
    primitives.push(...generateRamp(status, brand ?? STATUS_DEFAULTS[status], { origin: brand ? 'dna' : 'generated', curve }));
  }
  const semantic = buildSemanticTokens(primitives);
  const type = buildTypeScale({ base: opts.typeBase ?? 16, ratio: opts.typeRatio ?? 1.25, typefaces: dna.typefaces, channels: channels.map((c) => c.id) });
  const scales = buildScales(dna.personality, channels.map((c) => c.id));
  return { primitives: [...primitives, ...semantic.extraPrimitives], semantic: semantic.tokens, type, scales };
}

export interface BuildOptions {
  rules: Rule[];
  /** Continue past failing error-level checks (report still lists them). */
  allowFailures?: boolean;
  clock?: () => string;
}

export function buildNew(input: BrandInput, opts: BuildOptions): BuildResult {
  const notes: string[] = [];
  const designer = `designer:${input.designer}`;

  // ---- Setup
  const primaries = input.project.channels.filter((c) => c.primary);
  if (primaries.length !== 1) throw new GateBlockedError('setup', 'Exactly one primary channel is required', input.project.channels);
  const store = new ModelStore(
    emptyModel({
      id: input.project.id,
      tenantId: input.project.tenantId,
      name: input.project.name,
      client: input.project.client,
      mode: 'build_new',
      stage: 'setup',
      channels: input.project.channels,
      locales: input.project.locales ?? ['en'],
      brands: [input.project.client],
    }),
    opts.clock,
  );
  store.approve('setup', designer, 'Project details and channels');

  // ---- Intake
  const rec = reconcile(input.sources, input.signals);
  notes.push(...rec.notes);
  store.commit({
    author: 'engine:intake',
    reason: `Read ${input.sources.length} sources, ${input.signals.length} signals; ${rec.conflicts.length} conflicts need a designer`,
    ops: [
      { op: 'replace', path: '/brand/sources', value: input.sources },
      { op: 'replace', path: '/brand/signals', value: input.signals },
      { op: 'replace', path: '/brand/conflicts', value: rec.conflicts },
      { op: 'replace', path: '/project/stage', value: 'intake' },
    ],
  });
  const unresolved: Conflict[] = [];
  rec.conflicts.forEach((c, i) => {
    const choice = input.resolutions?.[c.id];
    if (!choice || !c.candidates.some((x) => x.value.toUpperCase() === choice.toUpperCase())) {
      unresolved.push(c);
      return;
    }
    store.commit({ author: designer, reason: `Resolve ${c.id} → ${choice}`, ops: [{ op: 'add', path: `/brand/conflicts/${i}/resolved`, value: choice }] });
  });
  if (unresolved.length) throw new GateBlockedError('intake', `${unresolved.length} conflict(s) need a designer decision`, unresolved);
  store.approve('intake', designer);

  // ---- Brand DNA
  const dna = synthesizeDNA(input, store.current);
  store.commit({
    author: 'agent:dna-synth',
    reason: 'Draft Brand DNA from reconciled signals (Phase 0: deterministic synthesizer)',
    ops: [
      { op: 'add', path: '/brand/dna', value: dna },
      { op: 'replace', path: '/project/stage', value: 'dna' },
    ],
  });
  store.approve('dna', designer, 'Brand DNA confirmed');

  // ---- Foundations
  const f = buildFoundations(dna, input.project.channels, input.foundations);
  if (f.type.skippedChannels.length) notes.push(`Type adapters not available yet for: ${f.type.skippedChannels.join(', ')}`);
  const fixes = f.semantic.filter((t) => t.rationale).map((t) => `${t.name}: ${t.rationale}`);
  notes.push(...fixes.map((x) => `auto-fix ${x}`));
  store.commit({
    author: 'engine:color',
    reason: `Ramps in OKLCH (${new Set(f.primitives.map((p) => p.ramp)).size} ramps) + semantic layer; ${fixes.length} contrast auto-fixes`,
    dnaRef: 'colors',
    ops: [
      { op: 'replace', path: '/tokens', value: { primitives: f.primitives, semantic: f.semantic } },
      { op: 'replace', path: '/project/stage', value: 'foundations' },
    ],
  });
  store.commit({ author: 'engine:type', reason: `Type scale ×${input.foundations?.typeRatio ?? 1.25} translated for ${input.project.channels.length} channels`, dnaRef: 'typefaces', ops: [{ op: 'replace', path: '/type', value: f.type.tokens }] });
  store.commit({ author: 'engine:scales', reason: f.scales.rationale.join('; '), dnaRef: 'personality', ops: [{ op: 'add', path: '/scales', value: f.scales }] });

  const report = runRules(store.current, opts.rules);
  if (report.summary.errors > 0 && !opts.allowFailures) {
    throw new GateBlockedError('foundations', `${report.summary.errors} standards error(s) block approval`, report.findings.filter((x) => !x.passed && x.severity === 'error'));
  }
  store.approve('foundations', designer, `Standards: ${report.summary.errors} errors, ${report.summary.warnings} warnings`);

  // ---- Components: plan by channel, golden review first
  const plan = planComponents(store.current, input.components?.set ?? 'product');
  const golden = reviewGolden(store.current);
  const specs = plan.components.map((c) => (c.id === 'button' ? { ...golden.spec, status: 'built' as const } : c));
  store.commit({
    author: 'engine:components',
    reason: `${plan.set} set: ${plan.counts.core} core + ${plan.counts.channel} channel components, ${plan.counts.variants} channel variants; golden Button evaluated in ${golden.iterations.length} step(s)`,
    dnaRef: 'personality',
    ops: [
      { op: 'replace', path: '/components', value: specs },
      { op: 'replace', path: '/project/stage', value: 'components' },
    ],
  });
  const goldenFails = golden.checks.filter((c) => c.status === 'fail');
  if (goldenFails.length && !opts.allowFailures) throw new GateBlockedError('components', `Golden component has ${goldenFails.length} failing check(s)`, goldenFails);
  store.approve('components', designer, `Golden Button approved; propagates to ${golden.propagates.summary}`);

  // ---- Docs: a projection of the approved model
  const docs = generateDocs(store.current, plan, golden, input.components?.voice);
  store.commit({ author: 'engine:docs', reason: `${docs.counts.pages} pages in the ${docs.voice} voice`, ops: [{ op: 'replace', path: '/project/stage', value: 'docs' }] });
  store.approve('docs', designer, `${docs.counts.complete} of ${docs.counts.pages} pages complete`);

  // ---- Figma ops for everything approved: foundations, component tokens and built component sets
  const ops = compileOps(null, store.current, { projectId: input.project.id, fromVersion: null, toVersion: store.head });
  return { store, model: store.current, report, ops, plan, golden, docs, notes };
}
