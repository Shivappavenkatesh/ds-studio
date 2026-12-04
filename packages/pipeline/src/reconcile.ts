/**
 * Intake reconciliation: merges near-identical signals across sources and surfaces
 * only genuine conflicts to the designer. Higher-ranked sources win ties.
 */

import type { BrandSignal, BrandSource, Conflict } from '#model';
import { deltaE, normalizeHex } from '#engines';

/** ΔE (OKLab ×100) below which two colors are treated as the same color that drifted. */
export const MERGE_DELTA_E = 2.5;

export interface Reconciled {
  /** role → chosen value */
  colors: Record<string, { value: string; sourceId: string; merged: string[] }>;
  fonts: Record<string, { value: string; sourceId: string }>;
  conflicts: Conflict[];
  notes: string[];
}

export function reconcile(sources: BrandSource[], signals: BrandSignal[]): Reconciled {
  const rank = new Map(sources.map((s) => [s.id, s.rank]));
  const byRank = (a: BrandSignal, b: BrandSignal) => (rank.get(a.sourceId) ?? 99) - (rank.get(b.sourceId) ?? 99);
  const out: Reconciled = { colors: {}, fonts: {}, conflicts: [], notes: [] };

  const colorRoles = new Map<string, BrandSignal[]>();
  const fontRoles = new Map<string, BrandSignal[]>();
  for (const s of signals) {
    if (!s.role) continue;
    const bucket = s.type === 'color' ? colorRoles : s.type === 'font' ? fontRoles : null;
    if (!bucket) continue;
    bucket.set(s.role, [...(bucket.get(s.role) ?? []), s]);
  }

  for (const [role, list] of colorRoles) {
    const sorted = [...list].sort(byRank);
    const top = sorted[0] as BrandSignal;
    const topHex = normalizeHex(top.value);
    const far = sorted.filter((s) => deltaE(normalizeHex(s.value), topHex) >= MERGE_DELTA_E);
    const near = sorted.filter((s) => s !== top && deltaE(normalizeHex(s.value), topHex) < MERGE_DELTA_E);
    if (near.length) out.notes.push(`${role}: merged ${near.map((s) => normalizeHex(s.value)).join(', ')} → ${topHex} (ΔE < ${MERGE_DELTA_E})`);
    if (far.length) {
      out.conflicts.push({
        id: `color.${role}`,
        kind: 'color',
        role,
        candidates: [top, ...far].map((s) => ({ value: normalizeHex(s.value), sourceId: s.sourceId, rank: rank.get(s.sourceId) ?? 99 })),
        note: `Values differ by ΔE ≥ ${MERGE_DELTA_E} — likely different colors, not drift`,
      });
    }
    out.colors[role] = { value: topHex, sourceId: top.sourceId, merged: near.map((s) => normalizeHex(s.value)) };
  }

  for (const [role, list] of fontRoles) {
    const sorted = [...list].sort(byRank);
    const top = sorted[0] as BrandSignal;
    const families = [...new Set(sorted.map((s) => s.value))];
    if (families.length > 1) {
      out.conflicts.push({
        id: `font.${role}`,
        kind: 'font',
        role,
        candidates: families.map((f) => {
          const s = sorted.find((x) => x.value === f) as BrandSignal;
          return { value: f, sourceId: s.sourceId, rank: rank.get(s.sourceId) ?? 99 };
        }),
        note: 'Different typefaces across sources',
      });
    }
    out.fonts[role] = { value: top.value, sourceId: top.sourceId };
  }
  return out;
}
