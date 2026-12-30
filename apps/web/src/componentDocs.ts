/**
 * Proof components: what the app works out from each spec (specs.ts) and the tokens file. Values are resolved from
 * tokens.json for a brand, layout and audience, so the previews, the Style and Handoff pages and the proof checks all
 * read the same numbers. A check that didn't run is never shown as passed: the browser check of long content waits
 * until it has run on the current values, and the visual check waits for a person. Pure, no DOM.
 */
import { isManual, type Discovery } from './discovery.ts';
import { CLIENT_PAGES, contrastRatio, manualNeed, precedentNeeded, precedentSources, standardFor, type Evidence, type Lifecycle, type ProofCheck, type ThemeProof } from './evidence.ts';
import { components, statusOf, systemSpecs, themes, type LayoutId, type MvpState, type Signed, type SpecDocs } from './mvp.ts';
import { PROOF_IDS, REQUIRED_STATES, SAFETY_IDS, SPECS, specById, specFor, tokenPath, type Spec, type SpecId } from './specs.ts';
import type { Vals } from './specPreview.ts';
import { EXT, cssNameOf, tokenChecks, tokens, type Token } from './tokensExport.ts';

// ---------------------------------------------------------------- resolving tokens
export interface Ctx {
  brand?: string;
  layout?: LayoutId;
  audience?: 'hcp' | 'patient';
}
function tokenAt(t: unknown, path: string): Token | undefined {
  let g: unknown = t;
  for (const k of path.split('.')) g = g && typeof g === 'object' ? (g as Record<string, unknown>)[k] : undefined;
  return g && typeof g === 'object' && '$value' in (g as object) ? (g as Token) : undefined;
}
function modeValue(tok: Token, c: Ctx): unknown {
  const md = tok.$extensions[EXT].modes as Record<string, Record<string, unknown>> | undefined;
  const aud = c.audience && (md?.audience?.[c.audience] as { layout?: Record<string, unknown> } | undefined);
  if (aud?.layout && c.layout && aud.layout[c.layout] !== undefined) return aud.layout[c.layout];
  if (c.brand && md?.brand?.[c.brand] !== undefined) return md.brand[c.brand];
  if (c.layout && md?.layout?.[c.layout] !== undefined) return md.layout[c.layout];
  return tok.$value;
}
/** A token's value in a mode, with every reference followed (also inside composite values like transitions). */
export function resolve(t: unknown, path: string, c: Ctx, depth = 0): unknown {
  const tok = tokenAt(t, path);
  if (!tok || depth > 12) return undefined;
  const deep = (v: unknown): unknown => {
    if (typeof v === 'string') {
      const r = /^\{([^}]+)\}$/.exec(v);
      return r ? resolve(t, r[1] as string, c, depth + 1) : v;
    }
    if (Array.isArray(v)) return v.map(deep);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)]));
    return v;
  };
  return deep(modeValue(tok, c));
}
/** The chain a component token follows: component → role → base. */
export function chainOf(t: unknown, path: string, c: Ctx): string[] {
  const out = [path];
  for (let p = path, i = 0; i < 8; i++) {
    const tok = tokenAt(t, p);
    const v = tok ? modeValue(tok, c) : undefined;
    const r = typeof v === 'string' ? /^\{([^}]+)\}$/.exec(v) : null;
    if (!r) break;
    p = r[1] as string;
    out.push(p);
  }
  return out;
}
const dim = (v: unknown) => {
  const x = v as { value?: number; unit?: string } | undefined;
  return x && typeof x === 'object' && 'value' in x ? `${x.value}${x.unit ?? ''}` : String(v);
};
/** A resolved value as CSS. */
export function cssOf(type: string, v: unknown): string {
  if (v === undefined) return '';
  if (type === 'color') return (v as { hex: string }).hex;
  if (type === 'dimension') return dim(v);
  if (type === 'fontFamily') return (Array.isArray(v) ? v : [v]).map((f) => (/\s/.test(String(f)) ? `'${f}'` : String(f))).join(', ');
  if (type === 'shadow')
    return (v as { color: { components: number[]; alpha?: number }; offsetX: unknown; offsetY: unknown; blur: unknown; spread: unknown }[])
      .map((l) => `${dim(l.offsetX)} ${dim(l.offsetY)} ${dim(l.blur)} ${dim(l.spread)} rgba(${l.color.components.map((x) => Math.round(x * 255)).join(', ')}, ${l.color.alpha ?? 1})`)
      .join(', ');
  if (type === 'transition') {
    const x = v as { duration: unknown; timingFunction: number[] };
    return `${dim(x.duration)} cubic-bezier(${x.timingFunction.join(', ')})`;
  }
  return String(v);
}
/** Every component token of a spec as CSS, in one brand, layout and audience: what the previews draw with. */
export function specValues(t: unknown, s: Spec, c: Ctx): Vals {
  return Object.fromEntries(s.tokens.map((x) => [x.name, cssOf(x.type, resolve(t, tokenPath(s, x.name), c))]));
}
export const WIDTHS: { id: 'desktop' | 'tablet' | 'mobile'; label: string; frame: number }[] = [
  { id: 'desktop', label: 'Desktop', frame: 1440 },
  { id: 'tablet', label: 'Tablet', frame: 768 },
  { id: 'mobile', label: 'Mobile', frame: 375 },
];
/** The brands a spec is drawn in, as resolver contexts. */
export const brandCtxs = (m: MvpState, d: Discovery) => themes(m, d).map((th) => ({ id: th.brand.id, name: th.brand.name }));

// ---------------------------------------------------------------- proof
/** Contrast of every pair in every brand, and the height of every target on desktop and mobile. */
export function specProof(m: MvpState, d: Discovery, s: Spec, t = tokens(m, d)): ThemeProof[] {
  return brandCtxs(m, d).map((b) => {
    const v = specValues(t, s, { brand: b.id, layout: 'desktop', audience: 'hcp' });
    const contrast: ProofCheck[] = s.pairs.map((p) => {
      const fg = v[p.fg];
      const bg = v[p.bg];
      const r = fg && bg ? contrastRatio(fg, bg) : 0;
      return { label: `${p.label} (${p.when})`, sc: p.need === 4.5 || /heading/i.test(p.label) ? '1.4.3' : '1.4.11', value: Math.floor(r * 100) / 100, need: p.need, unit: ':1', pass: r >= p.need };
    });
    const size: ProofCheck[] = s.targets.flatMap((x) =>
      (['desktop', 'mobile'] as const).map((l) => {
        const px = parseFloat(specValues(t, s, { brand: b.id, layout: l })[x.token] ?? '0');
        return { label: `${x.label} on ${l === 'desktop' ? 'Desktop' : 'Mobile'}`, sc: '2.5.8', value: px, need: 24, unit: 'px' as const, pass: px >= 24 };
      }),
    );
    return { theme: b.name, checks: [...contrast, ...size] };
  });
}

// ---------------------------------------------------------------- evidence
/** The found components a spec replaces. */
export const coveredBy = (m: MvpState, d: Discovery, s: Spec) => components(m, d).filter((c) => specFor(c) === s);
export function specEvidence(m: MvpState, d: Discovery, s: Spec, t = tokens(m, d)): Evidence {
  const cs = coveredBy(m, d, s);
  const ids = new Set(cs.flatMap((c) => c.variants.map((v) => v.id)));
  const pages = d.pages.filter((p) => p.variants.some((v) => ids.has(v)));
  const added = cs.find((c) => c.addedOn)?.addedOn;
  const request = m.docs?.[s.id]?.request;
  const input = m.evidence?.[s.id] ?? {};
  const layer = { layer: s.layer };
  const sources = (input.precedent ?? []).filter((x) => precedentSources(layer).includes(x));
  const note = input.precedentNote?.trim() ?? '';
  const st = standardFor({ kind: s.kinds[0] ?? 'button', role: s.roles?.[0] ?? '' });
  const regulatory = input.regulatory?.trim() ?? '';
  const byTheme = specProof(m, d, s, t);
  const all = byTheme.flatMap((x) => x.checks);
  return {
    need: { done: pages.length > 0 || !!added || !!request || cs.some((c) => c.variants.some(isManual)), pages: pages.length, sites: [...new Set(pages.map((p) => p.site))], sample: d.source === 'sample', ...(added ? { page: added } : {}), ...manualNeed(cs.flatMap((c) => c.variants)) },
    precedent: { done: sources.length >= precedentNeeded(layer) && !!note, sources, note, needed: precedentNeeded(layer) },
    standard: { done: st.wcag.length > 0 && (!st.regulated || !!regulatory), std: st, regulatory },
    proof: { done: all.length > 0 && all.every((x) => x.pass), byTheme, failed: all.filter((x) => !x.pass).length, ran: all.length },
  };
}
export { CLIENT_PAGES };

// ---------------------------------------------------------------- the browser check: long content, missing content, 200% text
/** A short fingerprint of every value a spec draws with, in every brand: a stored result counts only for these values. */
export function specFingerprint(m: MvpState, d: Discovery, s: Spec, t = tokens(m, d)): string {
  const all = JSON.stringify(brandCtxs(m, d).flatMap((b) => WIDTHS.map((w) => specValues(t, s, { brand: b.id, layout: w.id }))));
  let h = 0;
  for (let i = 0; i < all.length; i++) h = (Math.imul(h, 31) + all.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
export type StressRun = NonNullable<NonNullable<MvpState['checks']>['stress']>[string] & { fp?: string };

// ---------------------------------------------------------------- the Stable checklist
export interface ChecklistRow {
  id: 'evidence' | 'shown' | 'states' | 'tokens' | 'keyboard' | 'checks' | 'content' | 'docs' | 'approved';
  label: string;
  /** null: waiting for a person, or a check that hasn't run on the current values. */
  ok: boolean | null;
  detail: string;
  by: 'app' | 'person' | 'both';
}
const docsOf = (m: MvpState, s: Spec): SpecDocs => m.docs?.[s.id] ?? {};
const filled = (x?: string) => !!x?.trim();
/** The four pages people write part of, and whether that part is written. The app fills the other four. */
export function pagesStatus(m: MvpState, s: Spec): { id: DocPage; written: boolean; missing: string[] }[] {
  const dd = docsOf(m, s);
  const need: Record<DocPage, [string, string | undefined][]> = {
    overview: [],
    anatomy: [],
    style: [],
    tokens: [],
    usage: [['when to use it', dd.when], ['when not to', dd.whenNot], ['do', dd.dos], ['don’t', dd.donts]],
    accessibility: [['screen reader notes', dd.srNotes]],
    handoff: [['notes for developers', dd.devNotes]],
    evidence: [['why this design was chosen', dd.why]],
  };
  return DOC_PAGES.filter((p) => p.written).map((p) => {
    const missing = need[p.id].filter(([, v]) => !filled(v)).map(([k]) => k);
    return { id: p.id, written: !missing.length, missing };
  });
}
export type DocPage = 'overview' | 'anatomy' | 'style' | 'tokens' | 'usage' | 'accessibility' | 'handoff' | 'evidence';
/** The eight pages. The app fills Overview, Anatomy, Style and Tokens; people write part of the other four. */
export const DOC_PAGES: { id: DocPage; label: string; reader: string; written: boolean }[] = [
  { id: 'overview', label: 'Overview', reader: 'Everyone', written: false },
  { id: 'anatomy', label: 'Anatomy', reader: 'Designers, developers', written: false },
  { id: 'style', label: 'Style', reader: 'Designers', written: false },
  { id: 'tokens', label: 'Tokens', reader: 'Designers, developers', written: false },
  { id: 'usage', label: 'Usage', reader: 'Designers, content teams', written: true },
  { id: 'accessibility', label: 'Accessibility', reader: 'Designers, developers, testers', written: true },
  { id: 'handoff', label: 'Handoff', reader: 'Developers', written: true },
  { id: 'evidence', label: 'Evidence', reader: 'Clients, reviewers', written: true },
];
/** The pages with a part people write: what the Stable checklist's docs item counts. */
export const WRITTEN_PAGES = DOC_PAGES.filter((x) => x.written).map((x) => x.id);
export function checklist(m: MvpState, d: Discovery, s: Spec, t = tokens(m, d)): ChecklistRow[] {
  const e = specEvidence(m, d, s, t);
  const dd = docsOf(m, s);
  const brands = brandCtxs(m, d);
  const missingEv = [!e.need.done && 'need', !e.precedent.done && 'precedent', !e.standard.done && (e.standard.std.regulated && !e.standard.regulatory ? 'the client’s regulatory rule' : 'standard'), !e.proof.done && 'proof'].filter(Boolean) as string[];
  const states = REQUIRED_STATES.map((id) => s.states.find((x) => x.id === id));
  const undesigned = REQUIRED_STATES.filter((id, i) => {
    const x = states[i];
    return !x || (x.applies ? !x.tokens.length : !x.change.trim());
  });
  // Tokens only: every value the spec uses is a component token that exists and points at a role token.
  const level = tokenChecks(t, m.brands.map((b) => b.id)).find((c) => c.id === 'levels');
  const broken = s.tokens.filter((x) => !tokenAt(t, tokenPath(s, x.name)) || resolve(t, tokenPath(s, x.name), { brand: brands[0]?.id, layout: 'desktop' }) === undefined || !x.role.startsWith('role.'));
  const paths = s.tokens.map((x) => tokenPath(s, x.name));
  const levelErrors = (level?.errors ?? []).filter((x) => x.includes(`component.${s.id}.`) || paths.some((p) => x.startsWith(`${p} `)));
  const aria = e.standard.std.aria;
  const proofFailed = e.proof.failed;
  const run = m.checks?.stress?.[s.id] as StressRun | undefined;
  const fresh = run && run.fp === specFingerprint(m, d, s, t);
  const pages = pagesStatus(m, s).filter((p) => !p.written);
  const approval = m.approvals?.[`c-${s.id}`];
  const approved = statusOf(m, `c-${s.id}`) === 'approved';
  const independent = approved && !!dd.builtBy && !!approval && approval.by !== dd.builtBy;
  const mlrOk = !s.mlr || (!!dd.mlr && dd.mlr.by !== dd.builtBy);
  const who = (x?: Signed) => (x ? `${x.by}, ${x.at.slice(0, 10)}` : '');
  return [
    { id: 'evidence', label: 'Its evidence record is complete', ok: !missingEv.length, detail: missingEv.length ? `Missing: ${missingEv.join(', ')}` : 'Need, precedent, standard and proof', by: 'both' },
    { id: 'shown', label: 'Shown in every brand and at three screen widths', ok: brands.length > 0, detail: `${brands.length} ${brands.length === 1 ? 'brand' : 'brands'} × desktop, tablet and mobile, drawn from its tokens on the Style page`, by: 'app' },
    { id: 'states', label: 'Every state is designed', ok: !undesigned.length, detail: undesigned.length ? `Not designed: ${undesigned.join(', ')}` : `${s.states.filter((x) => x.applies).map((x) => x.id).join(', ')}; the rest don’t apply, each with a reason`, by: 'app' },
    { id: 'tokens', label: 'It uses tokens only, with no typed-in values', ok: !broken.length && !levelErrors.length, detail: broken.length || levelErrors.length ? `Not a role token: ${[...broken.map((x) => x.name), ...levelErrors].join(', ')}` : `${s.tokens.length} component tokens, each pointing at a role token`, by: 'app' },
    { id: 'keyboard', label: 'Keyboard behavior is specified from its ARIA pattern', ok: aria ? s.keyboard.length > 0 : true, detail: aria ? `${aria.name} pattern: ${s.keyboard.length} ${s.keyboard.length === 1 ? 'key' : 'keys'} specified` : 'No ARIA pattern applies; its focus order is specified', by: 'app' },
    {
      id: 'checks',
      label: 'Contrast, touch size and visual checks pass',
      ok: proofFailed ? false : dd.visual ? true : null,
      detail: proofFailed ? `${proofFailed} of ${e.proof.ran} contrast and size checks fail` : `${e.proof.ran} contrast and size checks pass${dd.visual ? `; visual check by ${who(dd.visual)}` : '; the visual check waits for a person'}`,
      by: 'both',
    },
    {
      id: 'content',
      label: 'Long labels, missing content and enlarged text don’t break it',
      ok: !fresh ? null : !run.failures.length,
      detail: !run ? 'Runs in the browser when the Accessibility page is opened' : !fresh ? 'Not run on the current values: open the Accessibility page' : run.failures.length ? `Breaks: ${run.failures.join(', ')}` : `${run.total} drawings at 320px fit, checked ${run.at.slice(0, 10)}`,
      by: 'app',
    },
    { id: 'docs', label: 'Usage and technical pages are written', ok: !pages.length, detail: pages.length ? pages.map((p) => `${DOC_PAGES.find((x) => x.id === p.id)?.label}: ${p.missing.join(', ')}`).join(' · ') : 'Published with its approval', by: 'person' },
    {
      id: 'approved',
      label: s.mlr ? 'Approved by a named reviewer who didn’t build it, and by the client’s MLR reviewer' : 'Approved by a named reviewer who didn’t build it',
      ok: independent && mlrOk ? true : approved && !independent ? false : null,
      detail: [
        !dd.builtBy ? 'Who built it isn’t recorded' : `Built by ${dd.builtBy}`,
        approved && approval ? `approved by ${who(approval)}${approval.by === dd.builtBy ? ': the builder, so it doesn’t count' : ''}` : 'not approved yet',
        s.mlr ? (dd.mlr ? `MLR: ${who(dd.mlr)}${dd.mlr.by === dd.builtBy ? ' (the builder: doesn’t count)' : ''}` : 'MLR sign-off waiting') : '',
      ].filter(Boolean).join(' · '),
      by: 'person',
    },
  ];
}
export function specLifecycle(m: MvpState, d: Discovery, s: Spec, t = tokens(m, d)): Lifecycle {
  const e = specEvidence(m, d, s, t);
  if (!e.need.done || !e.precedent.done || !e.standard.done) return 'draft';
  return checklist(m, d, s, t).every((r) => r.ok === true) ? 'stable' : 'candidate';
}

/** Why a reviewer can't approve a proof component yet, or null. The builder never approves their own work. */
export function approvalBlock(m: MvpState, d: Discovery, itemId: string, who: string): string | null {
  const s = specById(itemId.replace(/^c-/, ''));
  if (!s || !itemId.startsWith('c-')) return null;
  const dd = docsOf(m, s);
  if (!dd.builtBy) return `Record who built ${s.name} first, so someone else approves it`;
  if (dd.builtBy.trim().toLowerCase() === who.trim().toLowerCase()) return `${who} built ${s.name}, so they can’t approve it: assign another reviewer`;
  const open = checklist(m, d, s).filter((r) => r.id !== 'approved' && r.ok !== true);
  const SHORT: Record<ChecklistRow['id'], string> = { evidence: 'evidence', shown: 'drawings', states: 'states', tokens: 'tokens', keyboard: 'keyboard spec', checks: 'contrast and visual checks', content: 'long content check', docs: 'written pages', approved: 'approval' };
  return open.length ? `${s.name} isn’t ready to approve. Still open: ${open.map((r) => SHORT[r.id]).join(', ')}` : null;
}
/** Records a person-written part or sign-off, with a dated changelog line. Empty text clears the field. */
export function recordDocs(m: MvpState, id: SpecId, patch: Partial<SpecDocs>, what: string, at = new Date().toISOString()): void {
  m.docs ??= {};
  const cur: SpecDocs = { ...(m.docs[id] ?? {}) };
  for (const [k, v] of Object.entries(patch) as [keyof SpecDocs, SpecDocs[keyof SpecDocs]][]) {
    if (v === undefined || v === '') delete cur[k];
    else (cur as Record<string, unknown>)[k] = typeof v === 'string' ? v.trim() : v;
  }
  cur.changelog = [...(cur.changelog ?? []), { at, what }].slice(-40);
  m.docs[id] = cur;
}

// ---------------------------------------------------------------- the phase 3 gate
export interface GateRow {
  label: string;
  ok: boolean | null;
  detail: string;
}
export function phase3Gate(m: MvpState, d: Discovery): GateRow[] {
  const t = tokens(m, d);
  const inSystem = systemSpecs(m, d);
  const pr = m.proofReviews ?? {};
  const gaps = (pr.developer?.gaps ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
  return [
    ...SPECS.filter((s) => PROOF_IDS.includes(s.id)).map((s) => {
      if (!inSystem.includes(s)) return { label: `${s.name} reaches Stable`, ok: false, detail: 'Not in this system: the capture didn’t find it and no reviewer has requested it' };
      const rows = checklist(m, d, s, t);
      const left = rows.filter((r) => r.ok !== true);
      return { label: `${s.name} reaches Stable`, ok: left.length ? (left.some((r) => r.ok === false) ? false : null) : true, detail: left.length ? `${rows.length - left.length} of ${rows.length} checklist items done` : 'Every checklist item done' };
    }),
    { label: 'An outside designer builds a page from the docs alone', ok: pr.designer ? pr.designer.ok : null, detail: pr.designer ? `${pr.designer.by}, ${pr.designer.at.slice(0, 10)}: ${pr.designer.page}${pr.designer.ok ? '' : ' (needed help)'}${pr.designer.notes ? ` · ${pr.designer.notes}` : ''}` : 'Not done yet' },
    { label: 'A developer finds no gaps in the handoff', ok: pr.developer ? !gaps.length : null, detail: pr.developer ? `${pr.developer.by}, ${pr.developer.at.slice(0, 10)}: ${gaps.length ? `${gaps.length} ${gaps.length === 1 ? 'gap' : 'gaps'}: ${gaps.join('; ')}` : 'no gaps'}` : 'Not done yet' },
  ];
}
// ---------------------------------------------------------------- the phase 4 gate: the 25 components
/** Stable needed for the phase 4 gate: at least 21 of the 25, including every safety component. */
export const PHASE4_STABLE = 21;
export function phase4Gate(m: MvpState, d: Discovery): GateRow[] {
  const t = tokens(m, d);
  const inSystem = systemSpecs(m, d);
  const lifeOf = (s: Spec) => (inSystem.includes(s) ? specLifecycle(m, d, s, t) : null);
  const stable = SPECS.filter((s) => lifeOf(s) === 'stable');
  return [
    { label: `At least ${PHASE4_STABLE} of the ${SPECS.length} components are Stable`, ok: stable.length >= PHASE4_STABLE ? true : null, detail: `${stable.length} Stable${stable.length ? `: ${stable.map((s) => s.name).join(', ')}` : ''}` },
    ...SAFETY_IDS.map((id) => {
      const s = specById(id) as Spec;
      const life = lifeOf(s);
      return { label: `${s.name} is Stable`, ok: life === 'stable' ? true : life ? null : false, detail: !life ? 'Not in this system: the capture didn’t find it and no reviewer has requested it. Every safety component must be Stable.' : life === 'stable' ? 'Every checklist item done, with the MLR sign-off' : `${life === 'candidate' ? 'Candidate' : 'Draft'}: ${checklist(m, d, s, t).filter((r) => r.ok === true).length} of 9 checklist items done` };
    }),
  ];
}
/** Found on the client's sites but not one of the 25: kept on a backlog with its page count, not built in this release. */
export function backlog(m: MvpState, d: Discovery): { c: ReturnType<typeof components>[number]; why: string }[] {
  return components(m, d)
    .filter((c) => !specFor(c))
    .map((c) => ({ c, why: c.splitFrom ? 'Split off in the capture review' : c.addedOn ? 'Added in the capture review' : 'Not one of the 25 components of this release' }))
    .sort((a, b) => b.c.pages - a.c.pages);
}
/** A person who built a component isn't an outside reviewer of its docs. */
export function builders(m: MvpState): string[] {
  return [...new Set(SPECS.map((s) => m.docs?.[s.id]?.builtBy).filter((x): x is string => !!x))];
}

// ---------------------------------------------------------------- ready for code
/** What a developer or CMS needs, mapped to Drupal and AEM. Platform developers confirm it before phase 7. */
export function platformMap(s: Spec): { recorded: string; value: string; drupal: string; aem: string }[] {
  const locked = s.flex.filter((x) => x.level === 'locked').map((x) => x.what).join('; ');
  return [
    { recorded: 'Name and permanent ID', value: `${s.name} · ${s.uid}`, drupal: `Single-Directory Component ds:${s.id}`, aem: `Component /apps/ds/components/${s.id}` },
    { recorded: 'Choices', value: s.choices.map((c) => `${c.label} (${c.options.map((o) => o.id).join(' | ')})`).join(', ') || 'None', drupal: 'Props (enum)', aem: 'Style System options or dialog select fields' },
    { recorded: 'Content fields', value: s.fields.map((f) => `${f.id}: ${f.type}${f.required === true ? ', required' : ''}${f.max ? `, max ${f.max}` : ''}`).join(' · '), drupal: 'Props (string, with required and maxLength)', aem: 'Edit dialog fields' },
    { recorded: 'Slots and approved content', value: s.slots.map((x) => `${x.id}: ${x.approved.join(', ')}`).join(' · ') || 'None', drupal: 'Slots', aem: 'Container with allowed components' },
    { recorded: 'What authors can’t change', value: locked, drupal: 'Left out of the props', aem: 'Template policy' },
    { recorded: 'Tokens with CSS names', value: `${s.tokens.length} tokens, --ds-${s.id}-*`, drupal: 'Theme CSS', aem: 'Client library CSS' },
  ];
}
/** The ready-for-code record as JSON: what the Handoff page offers developers. */
export function handoffRecord(s: Spec, t: unknown): Record<string, unknown> {
  return {
    id: s.uid,
    name: s.name,
    props: Object.fromEntries(s.choices.map((c) => [c.id, { type: 'enum', values: c.options.map((o) => o.id), default: c.default }])),
    fields: Object.fromEntries(s.fields.map((f) => [f.id, { type: f.type, required: f.required, ...(f.max ? { maxLength: f.max } : {}) }])),
    slots: Object.fromEntries(s.slots.map((x) => [x.id, { allowed: x.approved, max: x.max }])),
    locked: s.flex.filter((x) => x.level === 'locked').map((x) => x.what),
    keyboard: s.keyboard,
    tokens: Object.fromEntries(s.tokens.map((x) => [cssNameOf(tokenPath(s, x.name).split('.')), `var(${cssNameOf(x.role.split('.'))})`])),
    ...(tokenAt(t, tokenPath(s, s.tokens[0]?.name ?? '')) ? {} : { note: 'Tokens not exported: this component isn’t in the system' }),
  };
}
