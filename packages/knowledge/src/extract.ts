/**
 * Offline rule extraction: an LLM reads one guideline section and PROPOSES rules
 * in the Rule schema. Proposals are validated here and always start as
 * status "proposed" — a designer must approve them before they are compiled.
 *
 * The model is used once, while building knowledge — not on every designer request.
 */

import { validateRule, RULE_KINDS, type Rule } from './rules.ts';

export interface GuidelineSection {
  sourceName: string;
  sourceKind: Rule['source']['kind'];
  section: string;
  url?: string;
  /** Section text, used only as model input. Never stored in rules. */
  text: string;
}

/** Any LLM provider (Claude via API, Bedrock, Vertex, or a self-hosted model). */
export interface ModelProvider {
  complete(req: { system: string; user: string; maxTokens: number }): Promise<string>;
}

export function buildExtractionPrompt(section: GuidelineSection): { system: string; user: string } {
  const system = [
    'You convert design guidelines and standards into machine-checkable rules for a design system tool.',
    'Return ONLY a JSON object: {"rules": Rule[]}. No prose.',
    `Allowed params.kind values: ${RULE_KINDS.join(', ')}. If a requirement does not fit any kind, omit it.`,
    'Paraphrase requirements in your own words in "title" (max 80 chars). Do not copy sentences from the source.',
    'Only extract requirements the text states explicitly, with the exact numbers it gives. Never invent thresholds.',
    'Every rule must have status "proposed" and a source object pointing to the given section.',
  ].join('\n');
  const user = [
    `Source: ${section.sourceName} (${section.sourceKind})`,
    `Section: ${section.section}`,
    section.url ? `URL: ${section.url}` : '',
    '',
    'Rule shape:',
    '{"id": "kebab.case.id", "title": "...", "severity": "error|warning|info", "level"?: "A|AA|AAA", "channels"?: ["web"|"ios"|"android"|"email"|...],',
    ' "params": {"kind": "...", ...kind-specific fields}, "source": {"kind","name","section","url"?}, "status": "proposed"}',
    '',
    'Section text:',
    '"""',
    section.text,
    '"""',
  ].join('\n');
  return { system, user };
}

export interface ExtractionResult {
  proposed: Rule[];
  rejected: { index: number; issues: string[] }[];
}

/** Validates model output. Anything malformed is rejected, never silently fixed. */
export function parseExtraction(raw: string, section: GuidelineSection): ExtractionResult {
  const json = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { proposed: [], rejected: [{ index: -1, issues: ['output is not valid JSON'] }] };
  }
  const list = (data as { rules?: unknown }).rules;
  if (!Array.isArray(list)) return { proposed: [], rejected: [{ index: -1, issues: ['missing "rules" array'] }] };

  const proposed: Rule[] = [];
  const rejected: ExtractionResult['rejected'] = [];
  list.forEach((r, index) => {
    const candidate = { ...(r as object), status: 'proposed' } as Rule; // force: never auto-approve
    const issues = validateRule(candidate).map((i) => `${i.path} ${i.message}`);
    if (candidate.source && candidate.source.section !== section.section) issues.push('source.section does not match the input section');
    if (issues.length) rejected.push({ index, issues });
    else proposed.push(candidate);
  });
  return { proposed, rejected };
}

export async function extractRules(section: GuidelineSection, provider: ModelProvider): Promise<ExtractionResult> {
  const { system, user } = buildExtractionPrompt(section);
  const raw = await provider.complete({ system, user, maxTokens: 2000 });
  return parseExtraction(raw, section);
}

/** Designer review step: approve selected proposals (records who reviewed). */
export function approveRules(rules: Rule[], ids: string[], reviewer: string): Rule[] {
  return rules.map((r) => (ids.includes(r.id) ? { ...r, status: 'approved', reviewedBy: reviewer } : r));
}
