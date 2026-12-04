/**
 * Rule schema for the knowledge compiler.
 *
 * Guidelines and standards are compiled into structured rules (this file's schema),
 * reviewed by a designer, and then compiled into executable checks (compile.ts).
 * Rules store paraphrased requirements, numbers and citations — never copied text.
 */

import type { ChannelId, SemanticUsage } from '#model';
import { arr, num, obj, optional, str, any, type Validator } from '#model';

export type Severity = 'error' | 'warning' | 'info';

export type RuleParams =
  | { kind: 'contrast'; usage: SemanticUsage[]; minRatio: number }
  | { kind: 'min-control-height'; min: number }
  | { kind: 'min-font-size'; tokens: string[]; min: number }
  | { kind: 'max-font-size'; max: number }
  | { kind: 'font-family-allowlist'; allowed: string[] }
  | { kind: 'platform-style-mapped' }
  | { kind: 'typeface-license' };

export interface RuleSource {
  kind: 'standard' | 'platform-guideline' | 'best-practice';
  name: string;
  section: string;
  url?: string;
}

export interface Rule {
  id: string;
  title: string;
  severity: Severity;
  level?: 'A' | 'AA' | 'AAA';
  /** Channels the rule applies to; omitted = all channels. */
  channels?: ChannelId[];
  params: RuleParams;
  source: RuleSource;
  /** Only approved rules are compiled. Extracted rules start as "proposed". */
  status: 'proposed' | 'approved';
  reviewedBy?: string;
}

export const RULE_KINDS = [
  'contrast',
  'min-control-height',
  'min-font-size',
  'max-font-size',
  'font-family-allowlist',
  'platform-style-mapped',
  'typeface-license',
] as const;

export const ruleValidator: Validator = obj({
  id: str({ pattern: /^[a-z0-9][a-z0-9.-]*$/ }),
  title: str({ min: 3 }),
  severity: str({ oneOf: ['error', 'warning', 'info'] }),
  level: optional(str({ oneOf: ['A', 'AA', 'AAA'] })),
  channels: optional(arr(str())),
  params: obj({ kind: str({ oneOf: RULE_KINDS }) }),
  source: obj({
    kind: str({ oneOf: ['standard', 'platform-guideline', 'best-practice'] }),
    name: str({ min: 2 }),
    section: str({ min: 1 }),
    url: optional(str({ pattern: /^https:\/\// })),
  }),
  status: str({ oneOf: ['proposed', 'approved'] }),
  reviewedBy: optional(str()),
});

/** Extra per-kind parameter checks (the base validator only checks `kind`). */
export const paramValidators: Record<RuleParams['kind'], Validator> = {
  contrast: obj({ kind: any(), usage: arr(str(), { min: 1 }), minRatio: num({ min: 1, max: 21 }) }),
  'min-control-height': obj({ kind: any(), min: num({ min: 1 }) }),
  'min-font-size': obj({ kind: any(), tokens: arr(str(), { min: 1 }), min: num({ min: 1 }) }),
  'max-font-size': obj({ kind: any(), max: num({ min: 1 }) }),
  'font-family-allowlist': obj({ kind: any(), allowed: arr(str(), { min: 1 }) }),
  'platform-style-mapped': obj({ kind: any() }),
  'typeface-license': obj({ kind: any() }),
};

export function validateRule(value: unknown, path = ''): { path: string; message: string }[] {
  const issues = ruleValidator(value, path);
  if (issues.length) return issues;
  const params = (value as Rule).params;
  return paramValidators[params.kind](params, `${path}/params`);
}

export function citation(rule: Rule): string {
  return `${rule.source.name} — ${rule.source.section}`;
}
