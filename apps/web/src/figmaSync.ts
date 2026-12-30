/**
 * Where a send to Figma stands, from what the plugin reported after re-reading the file. "Verified" needs a report
 * for this very update with checks run and nothing failed or mismatched: an older update's report, a report with no
 * checks, or none at all never reads as done.
 */
import type { FigmaSend } from './mvp.ts';

export type SyncId = 'not-sent' | 'waiting' | 'received' | 'verified' | 'issues' | 'unchecked' | 'older';

export interface SyncState {
  id: SyncId;
  /** Short status, for the badge. */
  label: string;
  tone: 'ok' | 'warn' | 'info' | 'neutral';
  /** One or two sentences for whoever sent the library. */
  detail: string;
  /** What failed or doesn't match, as the plugin listed it (first 50). */
  issues: string[];
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function syncState(f: FigmaSend | undefined): SyncState {
  if (!f) return { id: 'not-sent', label: 'Not sent', tone: 'neutral', detail: 'The library hasn’t been sent to Figma.', issues: [] };
  const rev = f.rev ?? 1;
  const r = f.report;
  const file = r?.file ? `“${r.file}”` : 'the Figma file';
  if (r && (r.rev ?? rev) < rev) {
    return {
      id: 'older',
      label: f.pulled ? 'Received in Figma' : 'Waiting for Figma',
      tone: 'info',
      detail: `Update ${rev} hasn’t been applied yet. The last check in ${file} was of update ${r.rev}${f.pulled ? '; the plugin has received the new one' : ''}.`,
      issues: [],
    };
  }
  if (!r) {
    return f.pulled
      ? { id: 'received', label: 'Received in Figma', tone: 'info', detail: `The plugin has received update ${rev} but hasn’t reported applying it yet.`, issues: [] }
      : { id: 'waiting', label: 'Waiting for Figma', tone: 'info', detail: `Update ${rev} is ready. Enter the pairing code in the DS Studio plugin, in the Figma file.`, issues: [] };
  }
  const issues = r.issues ?? [];
  const what = r.kind === 'verify' ? `Checked again in ${file}` : `Applied in ${file}: ${plural(r.done, 'change')}${r.skipped ? `, ${r.skipped} already there` : ''}`;
  if (r.failed || r.mismatches) {
    const bits = [r.failed ? plural(r.failed, 'change') + ' failed' : '', r.mismatches ? plural(r.mismatches, 'mismatch') : ''].filter(Boolean).join(' and ');
    return { id: 'issues', label: `Figma has ${plural(r.failed + r.mismatches, 'issue')}`, tone: 'warn', detail: `${what}. Re-reading the file found ${bits} with update ${rev}.`, issues };
  }
  if (!r.checked) return { id: 'unchecked', label: 'Applied, not checked', tone: 'warn', detail: `${what}, but the plugin checked nothing in the file. Run Verify in the plugin.`, issues };
  const warn = r.warnings ? ` ${plural(r.warnings, 'warning')} in the plugin log (usually a font Figma doesn’t have).` : '';
  return { id: 'verified', label: 'Verified in Figma', tone: 'ok', detail: `${what}. Re-reading the file: ${plural(r.checked, 'check')}, no mismatches with update ${rev}.${warn}`, issues };
}
