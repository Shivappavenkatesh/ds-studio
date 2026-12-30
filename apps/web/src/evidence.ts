/**
 * Evidence for each component, and the status it earns. Four kinds:
 *   Need       does this client need it?        pages on the client's sites (from the capture) or a page the team added
 *   Precedent  how do mature systems solve it?  public systems the team compared, recorded by a person
 *   Standard   what must it meet?               WCAG 2.2 criteria and the ARIA pattern; for pharma, the client's rule
 *   Proof      does ours work?                  checks the app ran on the preview, with their numbers
 * Draft: need recorded. Candidate: need, precedent and standard. Stable: all four, and approved by its reviewer.
 * User-tested is a separate mark, given only when research is attached.
 * Proof only counts checks that ran. Checks that need a coded component are listed as not run.
 */

import { isManual, type Discovery, type Kind, type Variant } from './discovery.ts';
import { colorPlan, coreTheme, paletteOf, statusOf, themes, type Component, type MvpState, type Palette } from './mvp.ts';

// ---------------------------------------------------------------- standards
export interface Criterion {
  sc: string;
  name: string;
}
const SC: Record<string, string> = {
  '1.1.1': 'Non-text Content',
  '1.3.1': 'Info and Relationships',
  '1.3.5': 'Identify Input Purpose',
  '1.4.1': 'Use of Color',
  '1.4.3': 'Contrast (Minimum)',
  '1.4.4': 'Resize Text',
  '1.4.10': 'Reflow',
  '1.4.11': 'Non-text Contrast',
  '1.4.12': 'Text Spacing',
  '2.1.1': 'Keyboard',
  '2.1.2': 'No Keyboard Trap',
  '2.2.2': 'Pause, Stop, Hide',
  '2.4.1': 'Bypass Blocks',
  '2.4.3': 'Focus Order',
  '2.4.4': 'Link Purpose (In Context)',
  '2.4.6': 'Headings and Labels',
  '2.4.7': 'Focus Visible',
  '2.4.11': 'Focus Not Obscured (Minimum)',
  '2.5.8': 'Target Size (Minimum)',
  '3.2.3': 'Consistent Navigation',
  '3.3.1': 'Error Identification',
  '3.3.2': 'Labels or Instructions',
  '4.1.2': 'Name, Role, Value',
  '4.1.3': 'Status Messages',
};
const APG = 'https://www.w3.org/WAI/ARIA/apg/patterns/';
export interface Standard {
  wcag: Criterion[];
  /** The WAI-ARIA Authoring Practices pattern, where one exists. */
  aria?: { name: string; url: string };
  /** Regulated content: the client's own regulatory rule must be recorded too. */
  regulated?: boolean;
}
const std = (scs: string[], aria?: [string, string], regulated = false): Standard => ({ wcag: scs.map((sc) => ({ sc, name: SC[sc] ?? sc })), ...(aria ? { aria: { name: aria[0], url: `${APG}${aria[1]}` } } : {}), ...(regulated ? { regulated } : {}) });
/** WCAG 2.2 success criteria and ARIA patterns by kind. `role` overrides where a role is its own pattern. */
export const STANDARDS: Record<Kind, Standard> & Record<string, Standard> = {
  button: std(['1.4.3', '1.4.11', '2.1.1', '2.4.7', '2.5.8', '4.1.2'], ['Button', 'button/']),
  'button|icon': std(['1.1.1', '1.4.11', '2.1.1', '2.4.7', '2.5.8', '4.1.2'], ['Button', 'button/']),
  hero: std(['1.1.1', '1.3.1', '1.4.3', '1.4.4', '1.4.10', '2.4.6']),
  link: std(['1.4.1', '1.4.3', '2.1.1', '2.4.4', '2.4.7'], ['Link', 'link/']),
  alert: std(['1.3.1', '1.4.1', '1.4.3', '1.4.11', '4.1.3'], ['Alert', 'alert/']),
  'input|search': std(['1.3.1', '1.4.3', '1.4.11', '2.4.6', '3.3.2', '4.1.2'], ['Combobox', 'combobox/']),
  'modal|exit': std(['2.1.2', '2.4.3', '2.4.4', '2.4.11', '4.1.2'], ['Dialog (modal)', 'dialog-modal/'], true),
  'references|footnote': std(['1.3.1', '1.4.3', '2.4.4'], undefined, true),
  'clinical|endpoint-stat': std(['1.3.1', '1.4.1', '1.4.3'], undefined, true),
  card: std(['1.3.1', '1.4.3', '2.4.4', '2.5.8']),
  input: std(['1.3.1', '1.3.5', '1.4.3', '1.4.11', '2.4.6', '3.3.1', '3.3.2', '4.1.2']),
  dropdown: std(['1.4.3', '1.4.11', '2.1.1', '3.3.2', '4.1.2'], ['Combobox', 'combobox/']),
  checkbox: std(['1.3.1', '1.4.11', '2.5.8', '3.3.2', '4.1.2'], ['Checkbox', 'checkbox/']),
  'checkbox|radio': std(['1.3.1', '1.4.11', '2.5.8', '3.3.2', '4.1.2'], ['Radio Group', 'radio/']),
  tabs: std(['1.3.1', '1.4.11', '2.1.1', '2.4.7', '4.1.2'], ['Tabs', 'tabs/']),
  accordion: std(['1.3.1', '2.1.1', '2.4.7', '4.1.2'], ['Accordion', 'accordion/']),
  table: std(['1.3.1', '1.4.3', '1.4.10'], ['Table', 'table/']),
  navigation: std(['1.4.10', '2.4.1', '2.4.3', '2.4.7', '3.2.3'], ['Disclosure navigation menu', 'disclosure/examples/disclosure-navigation/']),
  'navigation|footer': std(['1.3.1', '1.4.3', '2.4.4', '3.2.3']),
  modal: std(['2.1.2', '2.4.3', '2.4.11', '4.1.2'], ['Dialog (modal)', 'dialog-modal/']),
  isi: std(['1.4.3', '1.4.4', '1.4.10', '1.4.12', '2.2.2', '2.4.11'], ['Disclosure', 'disclosure/'], true),
  safety: std(['1.3.1', '1.4.1', '1.4.3', '1.4.4'], undefined, true),
  references: std(['1.3.1', '1.4.3', '2.4.4'], undefined, true),
  'hcp-gate': std(['2.1.2', '2.4.3', '2.4.11', '4.1.2'], ['Dialog (modal)', 'dialog-modal/'], true),
  clinical: std(['1.1.1', '1.3.1', '1.4.1', '1.4.11'], undefined, true),
};
export const standardFor = (c: Pick<Component, 'kind' | 'role'>): Standard => STANDARDS[`${c.kind}|${c.role}`] ?? STANDARDS[c.kind];

// ---------------------------------------------------------------- precedent
/** The fixed list of public systems to compare against. Their method is borrowed, never their look. */
export const PRECEDENT_SYSTEMS = ['Carbon', 'Material', 'Atlassian', 'GOV.UK', 'Polaris', 'Fluent', 'Spectrum'];
export const CLIENT_PAGES = 'Client’s approved pages';
/** Core components compare three public systems. Pharma has little public precedent, so one source, which may be the client's approved pages, is enough. */
export const precedentNeeded = (c: Pick<Component, 'layer'>) => (c.layer === 'pharma' ? 1 : 3);
export const precedentSources = (c: Pick<Component, 'layer'>) => (c.layer === 'pharma' ? [CLIENT_PAGES, ...PRECEDENT_SYSTEMS] : PRECEDENT_SYSTEMS);

// ---------------------------------------------------------------- proof: checks the app runs on the preview
/** What a preview is drawn with: the theme's brand values and the shared role colors. */
export interface Look {
  primary: string;
  radius: number;
  heading: string;
  pal: Palette;
}
function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number);
}
/** WCAG contrast ratio, unrounded: a check never passes by rounding up. */
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}
export interface ProofCheck {
  label: string;
  sc: string;
  /** What was measured: a contrast ratio or a size in px. */
  value: number;
  need: number;
  unit: ':1' | 'px';
  pass: boolean;
}
interface Pair {
  label: string;
  fg: string;
  bg: string;
  /** 4.5 for text, 3 for large text and for controls and graphics. */
  need: 4.5 | 3;
}
/** The color pairs each preview draws. The preview in mvpScreens uses exactly these. */
export function pairs(c: Pick<Component, 'kind' | 'role'>, l: Look): Pair[] {
  const p = l.pal;
  const text = (label: string, fg: string, bg = p.surface): Pair => ({ label, fg, bg, need: 4.5 });
  const ui = (label: string, fg: string, bg = p.surface): Pair => ({ label, fg, bg, need: 3 });
  switch (c.kind) {
    case 'button':
      if (c.role === 'outline') return [text('Label on the button', l.primary), ui('Button outline', l.primary)];
      if (c.role === 'text') return [text('Label', l.primary)];
      if (c.role === 'danger') return [text('Label on the button', p.surface, p.danger)];
      return [text('Label on the button', p.surface, l.primary), ui('Button against the page', l.primary)];
    case 'hero':
      return [text('Heading', p.text, p.subtle), text('Supporting text', p.text, p.subtle)];
    case 'card':
      return [text('Title', p.text), text('Supporting text', p.muted)];
    case 'input':
    case 'dropdown':
      return [text('Label', p.text), text(c.kind === 'input' ? 'Placeholder' : 'Value', c.kind === 'input' ? p.muted : p.text), ui('Field outline', p.control)];
    case 'checkbox':
      return [text('Label', p.text), ui('Checked box against the page', l.primary), ui('Check mark in the box', p.surface, l.primary)];
    case 'tabs':
      return c.role === 'pill' ? [text('Selected tab', p.surface, l.primary), text('Other tabs', p.text, p.subtle)] : [text('Tab labels', p.text), ui('Selected indicator', l.primary)];
    case 'accordion':
      return [text('Question', p.text), text('Answer', p.muted)];
    case 'table':
      return [text('Cells and headers', p.text)];
    case 'navigation':
      return c.role === 'footer' ? [text('Footer links', p.surface, p.text)] : [text('Brand name', l.primary), text('Menu links', p.text)];
    case 'modal':
      return [text('Title', p.text), text('Message', p.muted), text('Continue', p.surface, l.primary), text('Cancel', p.text), ui('Cancel outline', p.control)];
    case 'isi':
      return [text('Safety text', p.text), ui('Top rule', p.text)];
    case 'safety':
      return c.role === 'boxed-warning' ? [text('Warning text', p.text), ui('Box', p.text)] : [text('Callout text', p.text), ui('Callout bar', p.warning)];
    case 'references':
      return [text('Citations', p.muted)];
    case 'hcp-gate':
      return [text('Question', p.surface, l.primary), text('Confirm button', l.primary, p.surface)];
    case 'clinical':
      if (c.role === 'endpoint-stat') return [{ label: 'Large figure', fg: l.primary, bg: p.surface, need: 3 }, text('Caption', p.muted)];
      if (c.role === 'study-design') return [text('Steps', p.text), ui('Step outlines', l.primary)];
      return [ui('Treatment bar', l.primary), ui('Comparator bar', p.control), text('Axis labels', p.text)];
  }
  return [];
}
/** Heights the spec sets, per layout: the WCAG 2.2 minimum target is 24 by 24 px. */
const HEIGHTS: Partial<Record<Kind, { desktop: number; mobile: number }>> = { button: { desktop: 40, mobile: 48 }, input: { desktop: 40, mobile: 40 }, dropdown: { desktop: 40, mobile: 40 } };
export function proofChecks(c: Pick<Component, 'kind' | 'role'>, l: Look): ProofCheck[] {
  const contrast = pairs(c, l).map((x) => {
    const v = contrastRatio(x.fg, x.bg);
    return { label: x.label, sc: x.need === 4.5 || x.label === 'Large figure' ? '1.4.3' : '1.4.11', value: Math.floor(v * 100) / 100, need: x.need, unit: ':1' as const, pass: v >= x.need };
  });
  const h = HEIGHTS[c.kind];
  const size = h ? (['desktop', 'mobile'] as const).map((k) => ({ label: `Target height on ${k === 'desktop' ? 'Desktop' : 'Mobile'}`, sc: '2.5.8', value: h[k], need: 24, unit: 'px' as const, pass: h[k] >= 24 })) : [];
  return [...contrast, ...size];
}
/** Checks DS Studio does not run on a preview. They are never shown as passed. */
export const NOT_RUN = ['Keyboard behavior: waits until the component is coded', 'Screen reader output: waits until the component is coded', 'Long labels, missing content and enlarged text', 'Visual check in every brand: needs a person'];

// ---------------------------------------------------------------- evidence and status
export interface ThemeProof {
  theme: string;
  checks: ProofCheck[];
}
export interface Evidence {
  need: { done: boolean; pages: number; sites: string[]; sample: boolean; page?: string; manual?: string };
  precedent: { done: boolean; sources: string[]; note: string; needed: number };
  standard: { done: boolean; std: Standard; regulatory: string };
  proof: { done: boolean; byTheme: ThemeProof[]; failed: number; ran: number };
}
/** How designers showed they need it: uploaded screenshots and library presets, with who added them. */
export function manualNeed(vs: Variant[]): { manual?: string } {
  const ups = vs.filter((v) => v.origin === 'upload');
  const pre = vs.filter((v) => v.origin === 'preset');
  const who = (xs: Variant[]) => [...new Set(xs.map((v) => v.addedBy).filter(Boolean))].join(', ');
  const parts = [
    ups.length && `Shown in ${ups.length === 1 ? 'an uploaded screenshot' : `${ups.length} uploaded screenshots`}${who(ups) ? ` by ${who(ups)}` : ''}`,
    pre.length && `Picked from the library presets${who(pre) ? ` by ${who(pre)}` : ''}`,
  ].filter(Boolean);
  return parts.length ? { manual: `${parts.join('. ')}.` } : {};
}
/** The look each theme draws a component with. Pharma components keep the core brand color, except the gate and clinical data. */
export function looks(m: MvpState, d: Discovery, c: Pick<Component, 'kind' | 'layer'>): { theme: string; look: Look }[] {
  const pal = paletteOf(colorPlan(d, m.brands[0]?.hex, m.edits));
  const core = coreTheme(d, m.brands[0]?.hex, m.edits);
  const locked = c.layer === 'pharma' && c.kind !== 'hcp-gate' && c.kind !== 'clinical';
  return themes(m, d).map((t) => ({ theme: t.brand.name, look: { primary: locked ? core.primary : t.primary, radius: c.layer === 'pharma' ? core.radius : t.radius, heading: t.heading, pal } }));
}
export function evidenceOf(m: MvpState, d: Discovery, c: Component): Evidence {
  const input = m.evidence?.[c.id] ?? {};
  const sites = [...new Set(c.variants.flatMap((v) => v.sites))];
  const sources = (input.precedent ?? []).filter((x) => precedentSources(c).includes(x));
  const note = input.precedentNote?.trim() ?? '';
  const st = standardFor(c);
  const regulatory = input.regulatory?.trim() ?? '';
  const byTheme = looks(m, d, c).map(({ theme, look }) => ({ theme, checks: proofChecks(c, look) }));
  const all = byTheme.flatMap((t) => t.checks);
  return {
    need: { done: c.pages > 0 || !!c.addedOn || c.variants.some(isManual), pages: c.pages, sites: sites.filter((x) => x.includes('://') || x.includes('.')), sample: d.source === 'sample', ...(c.addedOn ? { page: c.addedOn } : {}), ...manualNeed(c.variants) },
    precedent: { done: sources.length >= precedentNeeded(c) && !!note, sources, note, needed: precedentNeeded(c) },
    standard: { done: st.wcag.length > 0 && (!st.regulated || !!regulatory), std: st, regulatory },
    proof: { done: all.length > 0 && all.every((x) => x.pass), byTheme, failed: all.filter((x) => !x.pass).length, ran: all.length },
  };
}
export type Lifecycle = 'draft' | 'candidate' | 'stable';
export const LIFECYCLE_LABEL: Record<Lifecycle, string> = { draft: 'Draft', candidate: 'Candidate', stable: 'Stable' };
export const LIFECYCLE_HELP: Record<Lifecycle, string> = {
  draft: 'Need recorded, design in progress',
  candidate: 'Need, precedent and standard recorded; proof incomplete or not approved',
  stable: 'All four kinds of evidence complete and approved by its reviewer',
};
export function lifecycle(m: MvpState, e: Evidence, id: string): Lifecycle {
  if (!e.need.done || !e.precedent.done || !e.standard.done) return 'draft';
  return e.proof.done && statusOf(m, `c-${id}`) === 'approved' ? 'stable' : 'candidate';
}
export const userTested = (m: MvpState, id: string) => !!m.evidence?.[id]?.research?.trim();
/** Records what a person entered. Empty values clear the field. */
export function recordEvidence(m: MvpState, id: string, patch: Partial<Record<keyof import('./mvp.ts').EvidenceInput, string | string[]>>): void {
  m.evidence ??= {};
  const cur = { ...(m.evidence[id] ?? {}) } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) delete cur[k];
    else cur[k] = Array.isArray(v) ? v : String(v).trim();
  }
  m.evidence[id] = cur;
}
