/**
 * Uplift mode: scan a client's existing Figma library, score it, plan a consolidation and
 * apply it in phases on a duplicate file. Matches row F of "DS Studio — Journey prototype"
 * in Figma (Connect + scan → Gap report → Plan → Apply → Verify).
 *
 * Phase 0 has no Figma scanner yet: the scan is a fictional sample (Northwind Bank, App v4).
 * Everything derived from it — health score, plan counts, batches, the migration log — is
 * computed here, so the screens and tests share one source of truth. No DOM in this module.
 */

export type UpStage = 'connect' | 'report' | 'plan' | 'apply' | 'verify';
export type PhaseId = 'colors' | 'type' | 'spacing' | 'components';
export type Confidence = 'high' | 'medium' | 'low';

export const UP_STEPS: { id: UpStage; label: string }[] = [
  { id: 'connect', label: 'Connect + scan' },
  { id: 'report', label: 'Gap report' },
  { id: 'plan', label: 'Plan' },
  { id: 'apply', label: 'Apply' },
  { id: 'verify', label: 'Verify' },
];

export interface Category {
  id: string;
  label: string;
  /** 0–100 today. */
  score: number;
  /** 0–100 once every phase that touches it is applied. */
  after: number;
  weight: number;
  phases: PhaseId[];
}
export interface Finding {
  id: string;
  severity: 'high' | 'medium' | 'low';
  title: string;
  category: string;
  layers: number;
}
export interface Mapping {
  id: string;
  /** Hard-coded value found in the file. */
  from: string;
  /** Layers using it. */
  used: number;
  /** Proposed token and its semantic role. */
  to: string;
  role: string;
  confidence: Confidence;
  /** Other reasonable targets for a low-confidence value; "keep" leaves it as is. */
  options?: { to: string; role: string }[];
}
export interface Phase {
  id: PhaseId;
  label: string;
  summary: string;
  batches: number;
  layers: number;
}
export interface ScanResult {
  file: string;
  pages: number;
  layers: number;
  categories: Category[];
  findings: Finding[];
  mappings: Mapping[];
  phases: Phase[];
  /** Layers the apply step will skip and flag, e.g. a font that is not installed. */
  skipped: { where: string; why: string }[];
}

export interface UpliftState {
  file: string;
  duplicate: string;
  connected: boolean;
  scanned: boolean;
  /** Mapping id → chosen token, or "keep" to leave the value unchanged. Absent = proposal. */
  decisions: Record<string, string>;
  planApproved: boolean;
  /** Batches applied and verified so far (across phases, in order). */
  applied: number;
  paused: boolean;
  published: boolean;
}

export const SAMPLE_SCAN: ScanResult = {
  file: 'Northwind — App v4',
  pages: 38,
  layers: 2140,
  categories: [
    { id: 'foundations', label: 'Foundations', score: 64, after: 88, weight: 2, phases: ['colors', 'type', 'spacing'] },
    { id: 'tokens', label: 'Token architecture', score: 31, after: 92, weight: 1, phases: ['colors', 'type', 'spacing'] },
    { id: 'naming', label: 'Naming', score: 55, after: 74, weight: 1, phases: ['type', 'components'] },
    { id: 'coverage', label: 'Component coverage', score: 70, after: 88, weight: 3, phases: ['components'] },
    { id: 'states', label: 'States and variants', score: 48, after: 70, weight: 1, phases: ['components'] },
    { id: 'a11y', label: 'Accessibility', score: 62, after: 90, weight: 2, phases: ['colors', 'type'] },
    { id: 'docs', label: 'Documentation', score: 22, after: 52, weight: 0.5, phases: ['components'] },
  ],
  findings: [
    { id: 'f1', severity: 'high', title: '212 hard-coded colors, 0 color variables', category: 'Token architecture', layers: 1804 },
    { id: 'f2', severity: 'high', title: '47 unique grays — can collapse to a 10-step ramp', category: 'Foundations', layers: 1190 },
    { id: 'f3', severity: 'high', title: '9 text/background pairs fail WCAG AA', category: 'Accessibility', layers: 86 },
    { id: 'f4', severity: 'medium', title: '6 button versions, 41 detached instances', category: 'Component coverage', layers: 312 },
    { id: 'f5', severity: 'medium', title: 'Inputs have no error or disabled states', category: 'States and variants', layers: 64 },
    { id: 'f6', severity: 'low', title: '14 text styles never used', category: 'Naming', layers: 0 },
  ],
  mappings: [
    { id: 'm1', from: '#1A1A1B', used: 318, to: 'neutral.900', role: 'text/primary', confidence: 'high' },
    { id: 'm2', from: '#1C1C1E', used: 204, to: 'neutral.900', role: 'text/primary', confidence: 'high' },
    { id: 'm3', from: '#2B5AC4', used: 187, to: 'primary.600', role: 'action/primary', confidence: 'high' },
    { id: 'm4', from: '#2D5BC5', used: 64, to: 'primary.600', role: 'action/primary', confidence: 'high' },
    { id: 'm5', from: '#F2F2F2', used: 388, to: 'neutral.100', role: 'bg/subtle', confidence: 'high' },
    { id: 'm6', from: '#F4F4F5', used: 151, to: 'neutral.100', role: 'bg/subtle', confidence: 'high' },
    { id: 'm7', from: '#6E7781', used: 96, to: 'neutral.500', role: 'text/secondary', confidence: 'medium' },
    { id: 'm8', from: '#E5484D', used: 41, to: 'danger.600', role: 'feedback/error', confidence: 'medium' },
    { id: 'm9', from: '#30A46C', used: 37, to: 'success.600', role: 'feedback/success', confidence: 'medium' },
    { id: 'm10', from: '#FF6B00', used: 12, to: 'accent.500', role: 'fill/accent', confidence: 'low', options: [{ to: 'warning.500', role: 'feedback/warning' }] },
    { id: 'm11', from: '#7A5AF8', used: 9, to: 'primary.400', role: 'action/primary-subtle', confidence: 'low', options: [{ to: 'accent.300', role: 'fill/accent-subtle' }] },
    { id: 'm12', from: '#00A3A1', used: 7, to: 'success.500', role: 'feedback/success', confidence: 'low', options: [{ to: 'info.500', role: 'feedback/info' }] },
  ],
  phases: [
    { id: 'colors', label: 'Colors', summary: 'Hard-coded values → color variables (Light + Dark)', batches: 6, layers: 1804 },
    { id: 'type', label: 'Typography', summary: '31 text styles → 9 · swap styles page by page', batches: 8, layers: 2890 },
    { id: 'spacing', label: 'Spacing', summary: '23 values → 8-step scale', batches: 4, layers: 1140 },
    { id: 'components', label: 'Components', summary: '6 buttons → 1 set · re-link 41 detached instances', batches: 4, layers: 312 },
  ],
  skipped: [
    { where: 'Checkout / Promo banner', why: 'Uses missing font “Graphik” — left unchanged' },
    { where: 'Account / Statement header', why: 'Uses missing font “Graphik” — left unchanged' },
  ],
};

/** Agencies score their own work against this; the gap report shows it beside the score. */
export const AGENCY_BASELINE = 75;

export function newUplift(file = SAMPLE_SCAN.file): UpliftState {
  return { file, duplicate: `${file.split(' — ')[0] ?? file} — Uplift v1`, connected: false, scanned: false, decisions: {}, planApproved: false, applied: 0, paused: false, published: false };
}

const weighted = (cats: { score: number; weight: number }[]) => Math.round(cats.reduce((s, c) => s + c.score * c.weight, 0) / cats.reduce((s, c) => s + c.weight, 0));

/** Weighted health score, 0–100, given which phases are applied. */
export function healthScore(scan: ScanResult, done: PhaseId[] = []): number {
  return weighted(
    scan.categories.map((c) => {
      const share = c.phases.length ? c.phases.filter((p) => done.includes(p)).length / c.phases.length : 0;
      return { score: c.score + (c.after - c.score) * share, weight: c.weight };
    }),
  );
}

export const projectedScore = (scan: ScanResult) => healthScore(scan, scan.phases.map((p) => p.id));
export const scoreLabel = (n: number) => (n >= 85 ? 'Healthy' : n >= AGENCY_BASELINE ? 'Good' : n >= 50 ? 'Needs work' : 'At risk');

/** What a mapping resolves to: the designer's choice, the proposal when confident, or nothing yet. */
export function resolved(m: Mapping, decisions: Record<string, string>): string | null {
  const d = decisions[m.id];
  if (d) return d;
  return m.confidence === 'low' ? null : m.to;
}

export function planCounts(scan: ScanResult, decisions: Record<string, string>) {
  const ms = scan.mappings;
  const needs = ms.filter((m) => resolved(m, decisions) === null);
  const kept = ms.filter((m) => decisions[m.id] === 'keep');
  const mapped = ms.filter((m) => {
    const r = resolved(m, decisions);
    return r !== null && r !== 'keep';
  });
  return {
    values: ms.length,
    tokens: new Set(mapped.map((m) => resolved(m, decisions))).size,
    auto: ms.filter((m) => m.confidence !== 'low').length,
    needs: needs.length,
    kept: kept.length,
    mapped: mapped.length,
    layers: mapped.reduce((s, m) => s + m.used, 0),
  };
}

export const totalBatches = (scan: ScanResult) => scan.phases.reduce((s, p) => s + p.batches, 0);

/** Where applying stands after `applied` batches: finished phases, the running one and its batch. */
export function progress(scan: ScanResult, applied: number) {
  const total = totalBatches(scan);
  const n = Math.max(0, Math.min(applied, total));
  let left = n;
  const done: PhaseId[] = [];
  let current: Phase | null = null;
  let batch = 0;
  for (const p of scan.phases) {
    if (left >= p.batches) {
      done.push(p.id);
      left -= p.batches;
    } else {
      current = p;
      batch = left + 1;
      break;
    }
  }
  return { applied: n, total, pct: Math.round((n / total) * 100), done, current, batch, finished: n === total };
}

/** One line per verified batch, newest last: what the activity feed shows while applying. */
export function batchLog(scan: ScanResult, applied: number): { n: number; phase: string; text: string }[] {
  const out: { n: number; phase: string; text: string }[] = [];
  let n = 0;
  for (const p of scan.phases) {
    for (let b = 1; b <= p.batches; b++) {
      n++;
      if (n > applied) return out;
      const layers = Math.round(p.layers / p.batches);
      out.push({ n, phase: p.label, text: `${p.label} · batch ${b}/${p.batches}: ${layers.toLocaleString('en')} layers updated, verified — 0 mismatches` });
    }
  }
  return out;
}

/** The before/after record handed to the client once every batch is verified. */
export function migrationLog(scan: ScanResult, decisions: Record<string, string>) {
  const c = planCounts(scan, decisions);
  const undecided = scan.mappings.filter((m) => resolved(m, decisions) === null);
  return {
    before: healthScore(scan),
    after: projectedScore(scan),
    lines: [
      ['Colors', `${c.mapped} hard-coded values → ${c.tokens} tokens · ${c.layers.toLocaleString('en')} layers`],
      ...scan.phases.slice(1).map((p) => [p.label, `${p.summary} · ${p.layers.toLocaleString('en')} layers`]),
    ] as [string, string][],
    flagged: [
      ...scan.skipped,
      ...undecided.map((m) => ({ where: `${m.from} · ${m.used} layers`, why: 'No decision yet — left unchanged' })),
      ...scan.mappings.filter((m) => decisions[m.id] === 'keep').map((m) => ({ where: `${m.from} · ${m.used} layers`, why: 'Kept as a one-off by your decision' })),
    ],
  };
}

/** The first Uplift step still waiting on someone. */
export function upliftResume(u: UpliftState, scan: ScanResult = SAMPLE_SCAN): UpStage {
  if (!u.scanned) return 'connect';
  if (!u.planApproved) return u.applied || Object.keys(u.decisions).length ? 'plan' : 'report';
  return progress(scan, u.applied).finished ? 'verify' : 'apply';
}

/** Whether a step can be opened yet. */
export function canOpen(u: UpliftState, st: UpStage, scan: ScanResult = SAMPLE_SCAN): boolean {
  if (st === 'connect') return true;
  if (st === 'report' || st === 'plan') return u.scanned;
  if (st === 'apply') return u.planApproved;
  return progress(scan, u.applied).finished;
}

/** Steps shown as done in the stepper. */
export function stepDone(u: UpliftState, st: UpStage, scan: ScanResult = SAMPLE_SCAN): boolean {
  const fin = progress(scan, u.applied).finished;
  return { connect: u.scanned, report: u.planApproved, plan: u.planApproved, apply: fin, verify: u.published }[st];
}
