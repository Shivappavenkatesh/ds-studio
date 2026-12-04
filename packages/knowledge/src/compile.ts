/**
 * Compiles approved rules into executable checks and runs them against a model.
 * Rules are data; checks are code. Adding a guideline means adding rules, not code,
 * unless it introduces a new rule kind.
 */

import type { ChannelId, DSModel, ModeId, SemanticToken } from '#model';
import { contrastRatio, round2 } from '#engines';
import { citation, validateRule, type Rule, type Severity } from './rules.ts';

export interface Finding {
  ruleId: string;
  severity: Severity;
  passed: boolean;
  message: string;
  target: string;
  channel?: ChannelId;
  mode?: ModeId;
  citation: string;
  url?: string;
}

export interface Check {
  rule: Rule;
  run(model: DSModel): Finding[];
}

const channelsOf = (model: DSModel, rule: Rule): ChannelId[] => {
  const selected = model.project.channels.map((c) => c.id);
  return rule.channels ? selected.filter((c) => rule.channels?.includes(c)) : selected;
};

function hexOf(model: DSModel, primitive: string): string | undefined {
  return model.tokens.primitives.find((p) => p.name === primitive)?.hex;
}

function finding(rule: Rule, passed: boolean, target: string, message: string, extra: Partial<Finding> = {}): Finding {
  return {
    ruleId: rule.id,
    severity: rule.severity,
    passed,
    message,
    target,
    citation: citation(rule),
    ...(rule.source.url ? { url: rule.source.url } : {}),
    ...extra,
  };
}

export function compileRule(rule: Rule): Check {
  const p = rule.params;
  switch (p.kind) {
    case 'contrast':
      return {
        rule,
        run(model) {
          const out: Finding[] = [];
          const byName = new Map(model.tokens.semantic.map((t) => [t.name, t]));
          for (const t of model.tokens.semantic) {
            if (!p.usage.includes(t.usage) || !t.against) continue;
            const bg = byName.get(t.against) as SemanticToken | undefined;
            if (!bg) continue;
            for (const mode of ['light', 'dark'] as ModeId[]) {
              const fg = hexOf(model, t.modes[mode]);
              const b = hexOf(model, bg.modes[mode]);
              if (!fg || !b) continue;
              const ratio = round2(contrastRatio(fg, b));
              const ok = ratio >= p.minRatio;
              out.push(finding(rule, ok, t.name, `${t.name} on ${t.against} (${mode}) is ${ratio}:1 — needs ${p.minRatio}:1`, { mode }));
            }
          }
          return out;
        },
      };
    case 'min-control-height':
      return {
        rule,
        run(model) {
          return channelsOf(model, rule).flatMap((ch) => {
            const h = model.scales?.controlHeight[ch];
            if (h === undefined) return [];
            return [finding(rule, h >= p.min, `control-height/${ch}`, `Minimum control height on ${ch} is ${h} — needs ${p.min}`, { channel: ch })];
          });
        },
      };
    case 'min-font-size':
      return {
        rule,
        run(model) {
          return channelsOf(model, rule).flatMap((ch) =>
            model.type
              .filter((t) => p.tokens.includes(t.name))
              .flatMap((t) => {
                const v = t.perChannel[ch];
                return v ? [finding(rule, v.size >= p.min, t.name, `${t.name} on ${ch} is ${v.size} — needs ${p.min}`, { channel: ch })] : [];
              }),
          );
        },
      };
    case 'max-font-size':
      return {
        rule,
        run(model) {
          return channelsOf(model, rule).flatMap((ch) =>
            model.type.flatMap((t) => {
              const v = t.perChannel[ch];
              return v ? [finding(rule, v.size <= p.max, t.name, `${t.name} on ${ch} is ${v.size} — max ${p.max}`, { channel: ch })] : [];
            }),
          );
        },
      };
    case 'font-family-allowlist':
      return {
        rule,
        run(model) {
          return channelsOf(model, rule).flatMap((ch) =>
            model.type.flatMap((t) => {
              const v = t.perChannel[ch];
              return v ? [finding(rule, p.allowed.includes(v.family), t.name, `${t.name} on ${ch} uses ${v.family}`, { channel: ch })] : [];
            }),
          );
        },
      };
    case 'platform-style-mapped':
      return {
        rule,
        run(model) {
          return channelsOf(model, rule).flatMap((ch) =>
            model.type.flatMap((t) => {
              const v = t.perChannel[ch];
              return v ? [finding(rule, Boolean(v.platformStyle), t.name, `${t.name} on ${ch} → ${v.platformStyle ?? 'no platform style'}`, { channel: ch })] : [];
            }),
          );
        },
      };
    case 'typeface-license':
      return {
        rule,
        run(model) {
          return (model.brand.dna?.typefaces ?? []).map((f) =>
            finding(rule, f.license === 'ok', `typeface/${f.role}`, `${f.family} (${f.role}) license: ${f.license}`),
          );
        },
      };
  }
}

export interface Report {
  rulesEvaluated: string[];
  rulesSkipped: { id: string; reason: string }[];
  findings: Finding[];
  summary: { errors: number; warnings: number; info: number; passed: number };
}

/** Validates, filters to approved rules, compiles and runs. */
export function runRules(model: DSModel, rules: Rule[]): Report {
  const skipped: Report['rulesSkipped'] = [];
  const checks: Check[] = [];
  for (const r of rules) {
    const issues = validateRule(r);
    if (issues.length) {
      skipped.push({ id: (r as Rule).id ?? '?', reason: `invalid: ${issues[0]?.path} ${issues[0]?.message}` });
      continue;
    }
    if (r.status !== 'approved') {
      skipped.push({ id: r.id, reason: 'awaiting designer review' });
      continue;
    }
    checks.push(compileRule(r));
  }
  const findings = checks.flatMap((c) => c.run(model));
  const failed = findings.filter((f) => !f.passed);
  return {
    rulesEvaluated: checks.map((c) => c.rule.id),
    rulesSkipped: skipped,
    findings,
    summary: {
      errors: failed.filter((f) => f.severity === 'error').length,
      warnings: failed.filter((f) => f.severity === 'warning').length,
      info: failed.filter((f) => f.severity === 'info').length,
      passed: findings.filter((f) => f.passed).length,
    },
  };
}

export function reportToMarkdown(report: Report, title = 'Standards report'): string {
  const lines: string[] = [`# ${title}`, ''];
  const s = report.summary;
  lines.push(`**${s.errors} errors · ${s.warnings} warnings · ${s.info} info** — ${s.passed} checks passed across ${report.rulesEvaluated.length} rules.`, '');
  const failed = report.findings.filter((f) => !f.passed);
  if (failed.length) {
    lines.push('| Severity | Rule | Target | Finding | Source |', '|---|---|---|---|---|');
    for (const f of failed) {
      const src = f.url ? `[${f.citation}](${f.url})` : f.citation;
      lines.push(`| ${f.severity} | ${f.ruleId} | ${f.target} | ${f.message} | ${src} |`);
    }
  } else {
    lines.push('All evaluated checks pass.');
  }
  if (report.rulesSkipped.length) {
    lines.push('', '**Skipped rules**', '', ...report.rulesSkipped.map((r) => `- ${r.id}: ${r.reason}`));
  }
  return lines.join('\n') + '\n';
}
