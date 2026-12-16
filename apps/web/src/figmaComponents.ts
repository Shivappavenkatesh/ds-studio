/**
 * The Components stage as Figma component sets: one set per proposed component, drawn as small auto-layout trees
 * (see NodeSpec, mirrored in apps/figma-plugin/code.ts). Every color is a Color variable, radii are Shape variables
 * and text uses the Desktop text styles, so brand modes and later token changes flow through. Pure, no DOM.
 *
 * Buttons are not drawn here: the four button components become the Variant property of the one Button set.
 */

import { KIND_META, type Kind } from './discovery.ts';
import type { Component, ItemStatus } from './mvp.ts';

export interface ColorRef {
  collection: string;
  name: string;
  hex: string;
}
export interface RadiusRef {
  collection: string;
  name: string;
  value: number;
}
type Align = 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
/** A variable by collection and name (typography and other non-color bindings). */
export interface VarRef {
  collection: string;
  name: string;
}
export type NodeSpec =
  | { t: 'frame'; name?: string; dir?: 'H' | 'V'; w?: number; h?: number; fillW?: boolean; pad?: number | [number, number, number, number]; gap?: number; main?: Align; cross?: 'MIN' | 'CENTER' | 'MAX'; fill?: ColorRef; stroke?: ColorRef & { weight: number; side?: 'bottom' | 'top' | 'left' }; radius?: RadiusRef; children?: NodeSpec[]; visibleProp?: string }
  | {
      t: 'text';
      name?: string;
      text: string;
      style: string;
      fill: ColorRef;
      w?: number;
      fillW?: boolean;
      /** Typography variables bound on the text (size, line height, family, weight), as BDS binds its labels. */
      bind?: { fontSize?: VarRef; lineHeight?: VarRef; fontFamily?: VarRef; fontWeight?: VarRef };
      /** A TEXT component property of the set that edits these characters. */
      prop?: string;
    }
  | {
      t: 'rect';
      name?: string;
      w: number;
      h: number;
      fill?: ColorRef;
      radius?: RadiusRef;
      fillW?: boolean;
      stroke?: ColorRef & { weight: number; align?: 'INSIDE' | 'OUTSIDE' | 'CENTER' };
      /** Drawn outside the parent's auto layout, `offset` px around it on every side, stretching with it (focus rings). */
      ring?: { offset: number };
    }
  | {
      t: 'instance';
      name?: string;
      page: string;
      /** A variant of a component set… */
      set?: string;
      variant?: string;
      /** …or a standalone component (icons). */
      component?: string;
      text?: string;
      /** INSTANCE_SWAP property of the set that swaps this instance. */
      prop?: string;
      /** BOOLEAN property of the set that shows or hides it. */
      visibleProp?: string;
      /** Paints the instance's inner "Vector" stroke (icon color), bound to a token. */
      vectorStroke?: ColorRef;
      /** Stretch to the parent's width (auto-layout parents only). */
      fillW?: boolean;
    };
export type FrameSpec = Extract<NodeSpec, { t: 'frame' }>;
export type TreeVariantList = { name: string; root: FrameSpec }[];
/** A component property the set exposes, besides its variant axes. */
export interface SetProperty {
  name: string;
  type: 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP';
  /** BOOLEAN: true/false; TEXT: the default text; INSTANCE_SWAP: the default component's name on `page`. */
  value: boolean | string;
  /** INSTANCE_SWAP: the page of the components offered, and their names (preferred values). */
  page?: string;
  preferred?: string[];
}
export interface TreeSet {
  page: string;
  name: string;
  description: string;
  props: { name: string; values: string[] }[];
  variants: { name: string; root: FrameSpec }[];
  properties?: SetProperty[];
  /** Variant axes laid out as columns (the rest are rows); default: the second axis. */
  grid?: { cols: string[] };
  /** Draws the axis values as captions beside the set, as BDS labels its sets. */
  captions?: boolean;
  /** Variants whose name contains `match` sit on a backdrop of this color (dark-surface variants). */
  backdrop?: { match: string; fill: ColorRef };
}

/** Button component role → the Variant value it becomes in the Button set. */
export const BUTTON_VARIANT: Record<string, 'Primary' | 'Secondary' | 'Tertiary' | 'Danger'> = { filled: 'Primary', outline: 'Secondary', text: 'Tertiary', danger: 'Danger' };

export const STATUS_LABEL: Record<ItemStatus, string> = { draft: 'Draft', review: 'In review', approved: 'Approved', rejected: 'Changes requested' };
const LOCKED: Partial<Record<Kind, string>> = {
  isi: 'Locked: text is placed word for word, legal type size, the same structure in every brand.',
  safety: 'Locked: border, weight and placement are the same in every brand.',
  references: 'Locked: numbering style and legal size.',
  'hcp-gate': 'Copy is set by the client’s compliance team.',
  clinical: 'Data is never restyled to change emphasis: axis, baselines and footnotes are required.',
};

export interface TreeContext {
  ref: (semantic: string) => ColorRef;
  control: RadiusRef;
  card: RadiusRef;
  safety: RadiusRef;
  pages: { core: string; pharma: string; buttons: string };
  /** The Button set's variant name for a type, at its default state (see figmaRecipes). */
  buttonVariant?: (type: string) => string;
  brand: string;
  /** Button variants that exist, so dialogs only use buttons the system has. */
  buttons: Set<string>;
}

const BARS: [string, string, number, string][] = [
  ['62%', 'Treatment', 160, 'action/primary'],
  ['28%', 'Placebo', 72, 'control/disabled'],
];
const S = { display: 'Desktop/Display', h3: 'Desktop/Heading 3', h4: 'Desktop/Heading 4', body: 'Desktop/Body', bodyL: 'Desktop/Body Large', small: 'Desktop/Small', legal: 'Desktop/Legal' };

export function componentTree(c: Component, status: ItemStatus, x: TreeContext): TreeSet | null {
  if (c.kind === 'button') return null;
  const { ref } = x;
  const T = (text: string, style: string, fill: string, o: Partial<Extract<NodeSpec, { t: 'text' }>> = {}): NodeSpec => ({ t: 'text', text, style, fill: ref(fill), ...o });
  const F = (o: Omit<FrameSpec, 't'>): FrameSpec => ({ t: 'frame', ...o });
  const R = (w: number, h: number, fill: string, o: Partial<Extract<NodeSpec, { t: 'rect' }>> = {}): NodeSpec => ({ t: 'rect', w, h, fill: ref(fill), ...o });
  const btn = (variant: 'Primary' | 'Secondary' | 'Tertiary' | 'Danger', text: string): NodeSpec =>
    x.buttons.has(variant) ? { t: 'instance', page: x.pages.buttons, set: 'Button', variant: x.buttonVariant ? x.buttonVariant(variant) : `Variant=${variant}, State=Default, Size=M`, text } : T(text, S.h4, variant === 'Primary' ? 'action/primary' : 'text/primary');
  const border = (name = 'border/default', weight = 1) => ({ ...ref(name), weight });
  const one = (root: FrameSpec) => ({ props: [{ name: 'State', values: ['Default'] }], variants: [{ name: 'State=Default', root }] });
  const states = <K extends string>(prop: string, values: K[], make: (v: K) => FrameSpec) => ({ props: [{ name: prop, values }], variants: values.map((v) => ({ name: `${prop}=${v}`, root: make(v) })) });

  let body: { props: TreeSet['props']; variants: TreeSet['variants'] };
  switch (`${c.kind}|${c.role}`) {
    case 'card|feature':
      body = states('State', ['Default', 'Hover'], (s) =>
        F({ w: 320, pad: 24, gap: 12, fill: ref('surface/page'), stroke: border(s === 'Hover' ? 'action/primary' : 'border/default'), radius: x.card, children: [R(40, 40, 'fill/accent', { name: 'Icon', radius: x.control }), T('Once-daily dosing', S.h4, 'text/primary', { fillW: true }), T('A simple schedule that fits around the day.', S.body, 'text/muted', { fillW: true })] }),
      );
      break;
    case 'card|reference':
      body = one(F({ w: 320, pad: 16, gap: 6, fill: ref('surface/subtle'), radius: x.card, children: [T('REFERENCE', S.legal, 'text/muted'), T('Phase 3 trial results', S.h4, 'text/primary', { fillW: true }), T('Author A, et al. J Clin Med. 2025;14:120–131.', S.small, 'text/muted', { fillW: true })] }));
      break;
    case 'input|search':
    case 'input|text':
    case 'dropdown|select': {
      const search = c.role === 'search';
      const dropdown = c.kind === 'dropdown';
      const values = dropdown ? (['Default', 'Open', 'Disabled'] as const) : (['Default', 'Focus', 'Error', 'Disabled'] as const);
      body = states('State', [...values], (s) => {
        const dis = s === 'Disabled';
        const field = F({
          name: 'Field',
          dir: 'H',
          h: 44,
          fillW: true,
          pad: [0, 12, 0, 12],
          gap: 8,
          main: dropdown ? 'SPACE_BETWEEN' : 'MIN',
          fill: ref(dis ? 'control/disabled' : 'surface/page'),
          stroke: s === 'Focus' || s === 'Open' ? border('action/primary', 2) : s === 'Error' ? border('action/danger', 2) : border(),
          radius: x.control,
          children: [...(search ? [T('⌕', S.body, dis ? 'text/disabled' : 'text/muted')] : []), T(dropdown ? 'Select a condition' : search ? 'Search the site' : 'name@clinic.org', S.body, dis ? 'text/disabled' : 'text/muted'), ...(dropdown ? [T('▾', S.body, dis ? 'text/disabled' : 'text/primary')] : [])],
        });
        const list = F({ name: 'Options', fillW: true, pad: 4, gap: 0, fill: ref('surface/page'), stroke: border(), radius: x.control, children: ['Rheumatoid arthritis', 'Psoriatic arthritis', 'Ulcerative colitis'].map((o, i) => F({ dir: 'H', h: 36, fillW: true, pad: [0, 8, 0, 8], fill: i === 0 ? ref('fill/accent') : undefined, radius: x.control, children: [T(o, S.body, 'text/primary')] })) });
        return F({ w: 320, gap: 6, children: [...(search ? [] : [T(dropdown ? 'Condition' : 'Email address', S.small, dis ? 'text/disabled' : 'text/primary')]), field, ...(s === 'Open' ? [list] : []), ...(s === 'Error' ? [T('Enter a valid email address', S.small, 'action/danger')] : [])] });
      });
      break;
    }
    case 'checkbox|checkbox':
      body = {
        props: [{ name: 'Checked', values: ['False', 'True'] }, { name: 'State', values: ['Default', 'Disabled'] }],
        variants: (['False', 'True'] as const).flatMap((on) =>
          (['Default', 'Disabled'] as const).map((st) => {
            const dis = st === 'Disabled';
            const box = F({ name: 'Box', dir: 'H', w: 20, h: 20, main: 'CENTER', fill: on === 'True' ? ref(dis ? 'control/disabled' : 'action/primary') : ref('surface/page'), stroke: on === 'True' ? undefined : border(), radius: { ...x.control, value: 4, name: '' }, children: on === 'True' ? [T('✓', S.small, dis ? 'text/disabled' : 'action/on-primary')] : [] });
            return { name: `Checked=${on}, State=${st}`, root: F({ dir: 'H', gap: 8, children: [box, T('I am a US healthcare professional', S.body, dis ? 'text/disabled' : 'text/primary')] }) };
          }),
        ),
      };
      break;
    case 'tabs|pill':
      body = one(F({ dir: 'H', gap: 4, pad: 4, fill: ref('surface/subtle'), radius: x.control, children: ['Efficacy', 'Safety', 'Dosing'].map((t, i) => F({ dir: 'H', h: 36, pad: [0, 16, 0, 16], fill: i === 0 ? ref('action/primary') : undefined, radius: x.control, children: [T(t, S.h4, i === 0 ? 'action/on-primary' : 'text/muted')] })) }));
      break;
    case 'tabs|underline':
      body = one(F({ dir: 'H', gap: 24, w: 480, stroke: { ...border(), side: 'bottom' }, children: ['Efficacy', 'Safety', 'Dosing'].map((t, i) => F({ dir: 'H', h: 44, stroke: i === 0 ? { ...border('action/primary', 2), side: 'bottom' } : undefined, children: [T(t, S.h4, i === 0 ? 'action/primary' : 'text/muted')] })) }));
      break;
    case 'accordion|accordion':
      body = states('State', ['Closed', 'Open'], (s) =>
        F({ w: 560, stroke: { ...border(), side: 'bottom' }, children: [F({ dir: 'H', h: 56, fillW: true, main: 'SPACE_BETWEEN', children: [T('How is the dose adjusted?', S.h4, 'text/primary'), T(s === 'Open' ? '−' : '+', S.h3, 'action/primary')] }), ...(s === 'Open' ? [F({ fillW: true, pad: [0, 0, 16, 0], children: [T('Start at the recommended dose. Adjust only as described in the full Prescribing Information.', S.body, 'text/muted', { fillW: true })] })] : [])] }),
      );
      break;
    case 'table|data':
    case 'table|comparison': {
      const cols = c.role === 'comparison' ? ['Outcome at week 24', 'Treatment', 'Placebo'] : ['Study', 'Patients', 'Duration'];
      const rows = c.role === 'comparison' ? [['Response rate', '62%', '28%'], ['Remission', '41%', '12%'], ['Serious infections', '2.1%', '1.8%']] : [['STUDY-1', '412', '24 weeks'], ['STUDY-2', '388', '52 weeks'], ['STUDY-3', '215', '12 weeks']];
      const row = (cells: string[], head: boolean): NodeSpec => F({ dir: 'H', h: head ? 40 : 44, fillW: true, pad: [0, 16, 0, 16], gap: 16, fill: head ? ref('surface/subtle') : undefined, stroke: { ...border(), side: 'bottom' }, children: cells.map((t, i) => F({ dir: 'H', w: i === 0 ? 248 : 160, children: [T(t, head ? S.small : S.body, head ? 'text/muted' : 'text/primary')] })) });
      body = one(F({ w: 640, stroke: border(), radius: x.card, children: [row(cols, true), ...rows.map((r) => row(r, false))] }));
      break;
    }
    case 'navigation|header':
    case 'navigation|portal-header':
      body = states('Layout', ['Desktop', 'Mobile'], (l) => {
        const w = l === 'Desktop' ? 1440 : 375;
        const margin = l === 'Desktop' ? 120 : 16;
        const bar = F({ dir: 'H', h: l === 'Desktop' ? 64 : 56, fillW: true, pad: [0, margin, 0, margin], main: 'SPACE_BETWEEN', fill: ref('surface/page'), stroke: { ...border(), side: 'bottom' }, children: [T(x.brand, S.h4, 'action/primary'), l === 'Desktop' ? F({ dir: 'H', gap: 24, children: ['Efficacy', 'Safety', 'Dosing', 'Resources'].map((t) => T(t, S.body, 'text/primary')) }) : T('Menu ☰', S.body, 'text/primary')] });
        const top = F({ dir: 'H', h: 32, fillW: true, pad: [0, margin, 0, margin], main: 'SPACE_BETWEEN', fill: ref('surface/inverse'), children: [T('For US healthcare professionals', S.legal, 'text/inverse'), ...(l === 'Desktop' ? [T('Prescribing Information · Patient site', S.legal, 'text/inverse')] : [])] });
        return F({ w, children: c.role === 'portal-header' ? [top, bar] : [bar] });
      });
      break;
    case 'navigation|footer':
      body = states('Layout', ['Desktop', 'Mobile'], (l) => {
        const margin = l === 'Desktop' ? 120 : 16;
        return F({ w: l === 'Desktop' ? 1440 : 375, pad: [32, margin, 32, margin], gap: 12, fill: ref('surface/inverse'), children: [F({ dir: l === 'Desktop' ? 'H' : 'V', gap: l === 'Desktop' ? 24 : 8, children: ['Privacy', 'Terms', 'Contact us', 'Report an adverse event'].map((t) => T(t, S.small, 'text/inverse')) }), T(`© ${x.brand}. This site is intended for US residents only.`, S.legal, 'text/inverse', { fillW: true })] });
      });
      break;
    case 'modal|dialog':
    case 'modal|exit': {
      const exit = c.role === 'exit';
      body = one(F({ w: 480, pad: 24, gap: 16, fill: ref('surface/page'), stroke: border(), radius: x.card, children: [T(exit ? 'You are leaving this site' : 'Request a representative', S.h3, 'text/primary', { fillW: true }), T(exit ? `The site you are going to is not run by ${x.brand}. ${x.brand} is not responsible for its content.` : 'A representative will contact you within two business days.', S.body, 'text/muted', { fillW: true }), F({ dir: 'H', gap: 8, fillW: true, main: 'MAX', children: [btn('Secondary', 'Cancel'), btn('Primary', exit ? 'Continue' : 'Send request')] })] }));
      break;
    }
    case 'isi|pinned':
      body = states('State', ['Collapsed', 'Expanded'], (s) =>
        F({ w: 1440, pad: [12, 120, 12, 120], gap: 6, fill: ref('surface/page'), stroke: { ...border('border/safety', 3), side: 'top' }, radius: x.safety, children: [F({ dir: 'H', fillW: true, main: 'SPACE_BETWEEN', children: [T('IMPORTANT SAFETY INFORMATION', S.legal, 'text/primary'), T(s === 'Collapsed' ? 'Expand ▴' : 'Collapse ▾', S.legal, 'action/primary')] }), T(s === 'Collapsed' ? 'WARNING: SERIOUS INFECTIONS. Sample text: the approved ISI is placed here word for word…' : 'WARNING: SERIOUS INFECTIONS. Sample text: the client’s approved Important Safety Information is placed here word for word and is never edited by the system. It stays visible while the page scrolls.', S.legal, 'text/primary', { fillW: true })] }),
      );
      break;
    case 'isi|inline':
      body = one(F({ w: 720, gap: 8, radius: x.safety, children: [R(720, 3, 'border/safety', { name: 'Safety rule', fillW: true }), T('IMPORTANT SAFETY INFORMATION', S.legal, 'text/primary'), T('WARNING: SERIOUS INFECTIONS. Sample text: the client’s approved Important Safety Information is placed here word for word and is never edited by the system.', S.legal, 'text/primary', { fillW: true }), T('Please see full Prescribing Information, including Boxed Warning.', S.legal, 'action/primary', { fillW: true })] }));
      break;
    case 'safety|callout':
      body = one(F({ w: 640, pad: 16, gap: 6, fill: ref('surface/page'), stroke: border('border/safety', 1), radius: x.safety, children: [T('Important', S.small, 'text/primary'), T('Tell your doctor about any infection before starting treatment.', S.small, 'text/primary', { fillW: true })] }));
      break;
    case 'safety|boxed-warning':
      body = one(F({ w: 640, pad: 20, gap: 8, fill: ref('surface/page'), stroke: border('border/safety', 2), radius: x.safety, children: [T('WARNING: SERIOUS INFECTIONS AND MALIGNANCY', S.h4, 'text/primary', { fillW: true }), T('Sample text from the approved label. Placed word for word; structure and border are locked in every brand.', S.small, 'text/primary', { fillW: true })] }));
      break;
    case 'references|list':
      body = one(F({ w: 640, gap: 4, children: [T('References', S.small, 'text/primary'), ...['Author A, et al. Phase 3 results. J Clin Med. 2025;14:120–131.', 'Author B, et al. Long-term safety. Lancet. 2024;402:88–97.', 'Data on file. 2025.'].map((r, i) => T(`${i + 1}. ${r}`, S.legal, 'text/muted', { fillW: true }))] }));
      break;
    case 'hcp-gate|interstitial':
      body = one(F({ w: 560, pad: 32, gap: 16, fill: ref('surface/page'), stroke: border(), radius: x.card, children: [T('This site is intended for US healthcare professionals', S.h3, 'text/primary', { fillW: true }), T('The information on this site is for healthcare professionals in the United States.', S.body, 'text/muted', { fillW: true }), F({ dir: 'H', gap: 8, children: [btn('Primary', 'I am a healthcare professional'), btn('Tertiary', 'I am a patient')] })] }));
      break;
    case 'clinical|chart':
      body = one(
        F({
          w: 560,
          pad: 24,
          gap: 16,
          fill: ref('surface/page'),
          stroke: border(),
          radius: x.card,
          children: [
            T('Primary endpoint: response at week 24', S.h4, 'text/primary', { fillW: true }),
            // Bars stand on the axis (the frame's bottom border); category labels get their own row under it.
            F({ name: 'Bars', dir: 'H', gap: 48, cross: 'MAX', pad: [0, 24, 0, 24], stroke: { ...border('text/primary', 1), side: 'bottom' }, children: BARS.map(([v, l, h, f]) => F({ w: 96, gap: 6, cross: 'CENTER', children: [T(v, S.h4, 'text/primary'), R(72, h, f, { name: l })] })) }),
            F({ name: 'Labels', dir: 'H', gap: 48, pad: [0, 24, 0, 24], children: BARS.map(([, l]) => F({ dir: 'H', w: 96, main: 'CENTER', children: [T(l, S.small, 'text/muted')] })) }),
            T('n=412. p<0.001 vs placebo. Sample data: the client’s approved data goes here.', S.legal, 'text/muted', { fillW: true }),
          ],
        }),
      );
      break;
    case 'clinical|endpoint-stat':
      body = one(F({ w: 240, pad: 20, gap: 6, fill: ref('fill/accent'), radius: x.card, children: [T('62%', S.display, 'action/primary'), T('of patients reached the primary endpoint at week 24', S.body, 'text/primary', { fillW: true }), T('vs 28% with placebo. Sample data.', S.legal, 'text/muted', { fillW: true })] }));
      break;
    case 'clinical|study-design':
      body = one(F({ dir: 'H', gap: 8, children: [['Screening', 'Up to 4 weeks'], ['Treatment', '24 weeks'], ['Follow-up', '12 weeks']].flatMap(([a, b], i) => [...(i ? [T('→', S.h4, 'text/muted')] : []), F({ w: 180, pad: 12, gap: 2, fill: ref('surface/subtle'), radius: x.card, children: [T(a as string, S.h4, 'text/primary'), T(b as string, S.small, 'text/muted')] })]) }));
      break;
    default:
      // card|content and any role without its own drawing: a content card.
      body = states('State', ['Default', 'Hover'], (s) =>
        F({ w: 320, gap: 0, fill: ref('surface/page'), stroke: border(s === 'Hover' ? 'action/primary' : 'border/default'), radius: x.card, children: [R(320, 160, 'surface/subtle', { name: 'Image', fillW: true }), F({ fillW: true, pad: 16, gap: 8, children: [T(c.kind === 'card' ? 'Proven in clinical trials' : KIND_META[c.kind].label, S.h4, 'text/primary', { fillW: true }), T('Efficacy data from the phase 3 program.', S.body, 'text/muted', { fillW: true }), T('Learn more →', S.small, 'action/primary')] })] }),
      );
  }
  const pharma = c.layer === 'pharma';
  return {
    page: pharma ? x.pages.pharma : x.pages.core,
    name: c.name,
    description: [`${STATUS_LABEL[status]} · ${KIND_META[c.kind].label}. Replaces ${c.variants.length} variant${c.variants.length === 1 ? '' : 's'} found on ${c.pages} page${c.pages === 1 ? '' : 's'}.`, LOCKED[c.kind] ?? ''].filter(Boolean).join(' '),
    ...body,
  };
}

/** A short, stable fingerprint of what is drawn, so the app can tell which components changed since the last send. */
export function fingerprint(value: unknown): string {
  const s = JSON.stringify(value);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
