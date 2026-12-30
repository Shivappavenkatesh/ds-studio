/**
 * Which Figma Component variable each spec color token is. A mapped token takes the Figma name (its token path and CSS
 * name) and the Figma value, so the spec, the previews, the docs and the Figma library share one token. The spec's own
 * key (e.g. `info.surface`) stays the name previews and checks use inside the app.
 *
 * Only clear twins are mapped: the same part, the same job. A token with no twin keeps its spec path
 * (component.<spec>.<key>). Several specs can map to one Figma variable (Text Field and Select both use form/*).
 */
import { ALL_COMPONENT_COLORS, roleOfTarget } from './componentColorTable.ts';
import type { SpecToken } from './specKit.ts';

const B = (k: string) => `button/on-light/${k}`;
const FORM: Record<string, string> = {
  border: 'form/border',
  'border-hover': 'form/border-hover',
  'border-focus': 'form/border-active',
  'border-error': 'form/border-error',
  background: 'form/bg',
  value: 'form/text',
  label: 'form/label',
  hint: 'form/helper',
  error: 'form/error-text',
  'disabled.background': 'form/disabled-bg',
  'disabled.text': 'form/disabled-text',
  'focus.ring': 'form/focus-ring',
};
const CHOICE: Record<string, string> = {
  border: 'form/border',
  'border-hover': 'form/border-hover',
  label: 'form/label',
  hint: 'form/helper',
  error: 'form/border-error',
  'disabled.background': 'form/disabled-bg',
  'disabled.text': 'form/disabled-text',
  'focus.ring': 'form/focus-ring',
};

export const SPEC_FIGMA: Record<string, Record<string, string>> = {
  button: {
    'primary.background': B('primary/bg'),
    'primary.background-hover': B('primary/bg-hover'),
    'primary.label': B('primary/text'),
    'secondary.background-hover': B('secondary/bg-hover'),
    'secondary.label': B('secondary/text'),
    'secondary.label-hover': B('secondary/text-hover'),
    'secondary.border': B('secondary/border'),
    'tertiary.label': B('tertiary/text'),
    'tertiary.label-hover': B('tertiary/text-hover'),
    'tertiary.background-hover': B('tertiary/bg-hover'),
    'danger.background': B('danger/bg'),
    'danger.background-hover': B('danger/bg-hover'),
    'danger.label': B('danger/text'),
    'disabled.background': B('primary/bg-disabled'),
    'disabled.label': B('primary/text-disabled'),
    'focus.ring': 'button/on-light/focus-ring',
  },
  'icon-button': {
    'primary.background': B('primary/bg'),
    'primary.background-hover': B('primary/bg-hover'),
    'primary.icon': B('primary/icon'),
    'secondary.border': B('secondary/border'),
    'secondary.icon': B('secondary/icon'),
    'secondary.background-hover': B('secondary/bg-hover'),
    'tertiary.icon': B('tertiary/icon'),
    'tertiary.icon-hover': B('tertiary/icon-hover'),
    'tertiary.background-hover': B('tertiary/bg-hover'),
    'disabled.background': B('primary/bg-disabled'),
    'disabled.icon': B('primary/icon-disabled'),
    'focus.ring': 'button/on-light/focus-ring',
  },
  link: { color: 'link/on-light/text', 'color-hover': 'link/on-light/text-hover', 'focus.ring': 'link/on-light/focus-ring' },
  'text-field': FORM,
  select: { ...FORM, chevron: 'dropdown/icon', 'menu.background': 'dropdown/bg', 'option-hover': 'dropdown/bg-hover' },
  checkbox: CHOICE,
  radio: CHOICE,
  search: {
    border: 'search/border',
    'border-hover': 'search/border-hover',
    background: 'search/bg',
    value: 'search/text',
    placeholder: 'search/placeholder',
    icon: 'search/icon',
    'focus.ring': 'search/focus-ring',
  },
  hero: {
    'surface.light': 'hero/on-light/bg',
    'surface.dark': 'hero/on-dark/bg',
    'heading.light': 'hero/on-light/heading',
    'heading.dark': 'hero/on-dark/heading',
    'text.light': 'hero/on-light/text',
    'text.dark': 'hero/on-dark/text',
    'eyebrow.light': 'hero/on-light/eyebrow',
    'eyebrow.dark': 'hero/on-dark/eyebrow',
  },
  card: { background: 'card/bg', border: 'card/border', title: 'card/heading', text: 'card/text' },
  accordion: { heading: 'accordion/heading', 'heading-hover': 'accordion/bg-hover', panel: 'accordion/text', icon: 'accordion/icon', 'focus.ring': 'accordion/focus-ring' },
  tabs: { label: 'tabs/on-light/text', 'label-selected': 'tabs/on-light/text-active', indicator: 'tabs/on-light/indicator', divider: 'tabs/on-light/divider', 'focus.ring': 'tabs/on-light/focus-ring' },
  table: { header: 'table/heading-text', cell: 'table/text', stripe: 'table/body-bg-alt', border: 'table/border', caption: 'table/caption' },
  alert: {
    'info.surface': 'alert/info/bg',
    'info.bar': 'alert/info/icon',
    'success.surface': 'alert/success/bg',
    'success.bar': 'alert/success/icon',
    'warning.surface': 'alert/warning/bg',
    'warning.bar': 'alert/warning/icon',
    'danger.surface': 'alert/error/bg',
    'danger.bar': 'alert/error/icon',
    text: 'alert/text',
  },
  dialog: { surface: 'modal/bg', title: 'modal/heading', text: 'modal/text', close: 'modal/close-icon', 'focus.ring': 'modal/focus-ring' },
  header: { background: 'global-nav/on-light/bg', border: 'global-nav/on-light/border', brand: 'global-nav/on-light/logo', 'portal.background': 'global-nav/on-dark/bg' },
  footer: { background: 'footer/on-dark/bg', text: 'footer/on-dark/text' },
  isi: { background: 'isi/bg', text: 'isi/text' },
  'boxed-warning': { background: 'boxed-warning/bg', border: 'boxed-warning/border', text: 'boxed-warning/text' },
  references: { text: 'references/text', heading: 'references/heading' },
  footnote: { text: 'footnote/text' },
  'data-callout': { value: 'data-callout/stat', label: 'data-callout/text', source: 'data-callout/footnote', 'surface.plain': 'data-callout/bg-white', 'surface.tint': 'data-callout/bg-light' },
  'hcp-gate': { surface: 'hcp-gate/bg', title: 'hcp-gate/heading', text: 'hcp-gate/text' },
};

/** The Figma variable a spec token is, if it has a twin. */
export const figmaNameOf = (specId: string, key: string): string | undefined => SPEC_FIGMA[specId]?.[key];

/** A spec's tokens with every mapped one taking its Figma twin's value. Unknown Figma names fail loudly. */
export function withFigmaValues(specId: string, tokens: SpecToken[]): SpecToken[] {
  return tokens.map((x) => {
    const name = figmaNameOf(specId, x.name);
    if (!name) return x;
    const c = ALL_COMPONENT_COLORS.get(name);
    if (!c) throw new Error(`${specId}.${x.name}: no Figma variable ${name}`);
    if (x.type !== 'color') throw new Error(`${specId}.${x.name} is ${x.type}; only colors have Figma twins`);
    return { ...x, role: roleOfTarget(c.target) };
  });
}
