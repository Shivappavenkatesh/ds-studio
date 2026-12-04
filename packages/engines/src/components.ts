/**
 * Component planning: which components a project needs, on which channels, and how
 * each channel gets them (shared spec, native/Material variant, email-safe variant).
 *
 * The catalog is data. A plan is a projection of the catalog onto the project's
 * channels and the chosen component set; it never invents components a selected
 * channel cannot use, and channel-specific components only appear for channels
 * that were picked in Setup.
 */

import type { ChannelId, ChannelVariantKind, ComponentGroup, ComponentSetId, ComponentSpec, DSModel } from '#model';

type On = Partial<Record<ChannelId, ChannelVariantKind | null>>;

export interface CatalogEntry {
  id: string;
  name: string;
  tier: 0 | 1 | 2 | 3;
  group: ComponentGroup;
  sets: ComponentSetId[];
  /** Default channel handling comes from the profile; `on` overrides it per channel. */
  profile: 'control' | 'display' | 'overlay' | 'app-only' | 'channel';
  on?: On;
  anatomy: string[];
  props: ComponentSpec['props'];
  states: string[];
  bindings: Record<string, string>;
  purpose: string;
  dos: string[];
  donts: string[];
}

const ALL: ComponentSetId[] = ['starter', 'product', 'enterprise'];
const PE: ComponentSetId[] = ['product', 'enterprise'];
const E: ComponentSetId[] = ['enterprise'];
const INTERACTIVE = ['default', 'hover', 'pressed', 'focus', 'disabled'];

/** Default handling per profile, per channel. `null` = not needed on that channel. */
const PROFILES: Record<CatalogEntry['profile'], On> = {
  control: { web: 'shared', desktop: 'shared', website: 'shared', ios: 'native', android: 'material', email: null },
  display: { web: 'shared', desktop: 'shared', website: 'shared', ios: 'shared', android: 'shared', email: 'table-safe' },
  overlay: { web: 'shared', desktop: 'shared', website: null, ios: 'native', android: 'material', email: null },
  'app-only': { web: 'shared', desktop: 'shared', website: null, ios: null, android: null, email: null },
  channel: {},
};

const c = (e: Omit<CatalogEntry, 'dos' | 'donts' | 'states' | 'props'> & Partial<Pick<CatalogEntry, 'dos' | 'donts' | 'states' | 'props'>>): CatalogEntry => ({
  states: INTERACTIVE,
  props: [],
  dos: [],
  donts: [],
  ...e,
});

export const COMPONENT_CATALOG: CatalogEntry[] = [
  // ---- Tier 0 · golden
  c({
    id: 'button', name: 'Button', tier: 0, group: 'golden', sets: ALL, profile: 'control',
    on: { email: 'bulletproof' },
    anatomy: ['container', 'label', 'leading icon', 'trailing icon', 'focus ring'],
    props: [
      { name: 'variant', type: 'variant', values: ['primary', 'secondary', 'tertiary', 'danger'] },
      { name: 'size', type: 'variant', values: ['S', 'M', 'L'] },
      { name: 'label', type: 'text' },
      { name: 'icon', type: 'instance' },
    ],
    states: [...INTERACTIVE, 'loading'],
    bindings: { 'container.fill': 'action/primary', 'label.color': 'on-action/primary', 'focus.ring': 'focus/ring', 'secondary.border': 'border/strong', 'tertiary.label': 'text/link', 'danger.fill': 'feedback/danger' },
    purpose: 'Buttons start an action: booking, confirming, sending.',
    dos: ['One primary action per screen', 'Verb-first labels'],
    donts: ['Two primaries competing for attention', 'Using a button for navigation'],
  }),
  // ---- Tier 1 · controls (inherit the golden decisions)
  c({ id: 'input', name: 'Input', tier: 1, group: 'controls', sets: ALL, profile: 'control', anatomy: ['label', 'field', 'value', 'helper', 'error'], bindings: { 'field.border': 'border/strong', 'value.color': 'text/primary', 'helper.color': 'text/secondary', 'focus.ring': 'focus/ring' }, purpose: 'Inputs collect short, free-form answers.', dos: ['Always show a visible label'], donts: ['Placeholder text as the only label'] }),
  c({ id: 'select', name: 'Select', tier: 1, group: 'controls', sets: ALL, profile: 'control', anatomy: ['label', 'field', 'value', 'chevron', 'menu'], bindings: { 'field.border': 'border/strong', 'value.color': 'text/primary', 'focus.ring': 'focus/ring' }, purpose: 'Selects pick one option from a known list.', dos: ['Use for 5+ options'], donts: ['Hiding 2–3 options in a menu'] }),
  c({ id: 'checkbox', name: 'Checkbox', tier: 1, group: 'controls', sets: ALL, profile: 'control', anatomy: ['box', 'check', 'label'], bindings: { 'box.fill': 'action/primary', 'box.border': 'border/strong', 'check.color': 'on-action/primary' }, purpose: 'Checkboxes turn independent options on or off.', dos: ['Label states the “on” meaning'], donts: ['Using for mutually exclusive choices'] }),
  c({ id: 'radio', name: 'Radio', tier: 1, group: 'controls', sets: ALL, profile: 'control', anatomy: ['circle', 'dot', 'label'], bindings: { 'circle.border': 'border/strong', 'dot.fill': 'action/primary' }, purpose: 'Radios pick exactly one option, all visible at once.', dos: ['Preselect a sensible default'], donts: ['A single radio on its own'] }),
  c({ id: 'switch', name: 'Switch', tier: 1, group: 'controls', sets: ALL, profile: 'control', anatomy: ['track', 'thumb', 'label'], bindings: { 'track.fill': 'action/primary', 'thumb.fill': 'surface/raised' }, purpose: 'Switches apply a setting immediately.', dos: ['Use when the change takes effect at once'], donts: ['Inside forms that need a Save'] }),
  c({ id: 'textarea', name: 'Textarea', tier: 1, group: 'controls', sets: PE, profile: 'control', anatomy: ['label', 'field', 'counter'], bindings: { 'field.border': 'border/strong', 'value.color': 'text/primary' }, purpose: 'Textareas collect longer answers.' }),
  c({ id: 'icon-button', name: 'Icon button', tier: 1, group: 'controls', sets: PE, profile: 'control', anatomy: ['container', 'icon', 'focus ring'], bindings: { 'icon.color': 'text/secondary', 'focus.ring': 'focus/ring' }, purpose: 'Icon buttons are compact actions with a well-known icon.', dos: ['Give every icon button an accessible name'], donts: ['Obscure icons without a tooltip'] }),
  c({ id: 'link', name: 'Link', tier: 1, group: 'controls', sets: PE, profile: 'display', on: { email: 'shared' }, anatomy: ['label', 'underline'], bindings: { 'label.color': 'text/link' }, purpose: 'Links navigate.', dos: ['Describe the destination'], donts: ['“Click here”'] }),
  c({ id: 'slider', name: 'Slider', tier: 1, group: 'controls', sets: PE, profile: 'control', anatomy: ['track', 'fill', 'thumb', 'value'], bindings: { 'fill.color': 'action/primary', 'track.color': 'border/default' }, purpose: 'Sliders adjust a value within a range.' }),
  // ---- Tier 2–3 · core
  c({ id: 'card', name: 'Card', tier: 2, group: 'core', sets: ALL, profile: 'display', anatomy: ['container', 'media', 'header', 'body', 'actions'], states: ['default', 'hover'], bindings: { 'container.fill': 'surface/raised', 'container.border': 'border/default' }, purpose: 'Cards group content about one subject.', dos: ['One clear subject per card'], donts: ['Nesting cards in cards'] }),
  c({ id: 'alert', name: 'Alert', tier: 2, group: 'core', sets: ALL, profile: 'display', anatomy: ['icon', 'title', 'message', 'action'], states: ['default'], bindings: { 'title.color': 'text/primary', 'danger.icon': 'feedback/danger', 'success.icon': 'feedback/success' }, purpose: 'Alerts tell people something important about the page.', dos: ['Say what happened and what to do next'], donts: ['Colour as the only signal'] }),
  c({ id: 'toast', name: 'Toast', tier: 2, group: 'core', sets: PE, profile: 'overlay', on: { ios: 'shared', android: null, email: 'table-safe', website: 'shared' }, anatomy: ['container', 'message', 'action'], states: ['default'], bindings: { 'container.fill': 'text/primary', 'message.color': 'surface/page' }, purpose: 'Toasts confirm an action without interrupting.' }),
  c({ id: 'badge', name: 'Badge', tier: 2, group: 'core', sets: ALL, profile: 'display', anatomy: ['container', 'label'], states: ['default'], bindings: { 'container.fill': 'fill/accent', 'label.color': 'text/accent' }, purpose: 'Badges label status or counts.' }),
  c({ id: 'avatar', name: 'Avatar', tier: 2, group: 'core', sets: PE, profile: 'display', on: { email: null }, anatomy: ['image', 'initials'], states: ['default'], bindings: { 'container.fill': 'fill/accent' }, purpose: 'Avatars represent a person.' }),
  c({ id: 'tag', name: 'Tag', tier: 2, group: 'core', sets: PE, profile: 'display', on: { email: null }, anatomy: ['container', 'label', 'remove'], states: ['default', 'hover'], bindings: { 'container.border': 'border/default' }, purpose: 'Tags categorise and filter.' }),
  c({ id: 'tooltip', name: 'Tooltip', tier: 2, group: 'core', sets: PE, profile: 'app-only', anatomy: ['container', 'message', 'arrow'], states: ['default'], bindings: { 'container.fill': 'text/primary' }, purpose: 'Tooltips name an element on hover or focus.' }),
  c({ id: 'divider', name: 'Divider', tier: 2, group: 'core', sets: PE, profile: 'display', anatomy: ['line'], states: ['default'], bindings: { 'line.color': 'border/default' }, purpose: 'Dividers separate groups.' }),
  c({ id: 'progress', name: 'Progress', tier: 2, group: 'core', sets: PE, profile: 'display', on: { email: null }, anatomy: ['track', 'fill', 'label'], states: ['default'], bindings: { 'fill.color': 'action/primary', 'track.color': 'border/default' }, purpose: 'Progress shows how far a task has got.' }),
  c({ id: 'spinner', name: 'Spinner', tier: 2, group: 'core', sets: PE, profile: 'display', on: { email: null, website: null }, anatomy: ['arc'], states: ['default'], bindings: { 'arc.color': 'action/primary' }, purpose: 'Spinners show short, indeterminate waits.' }),
  c({ id: 'tabs', name: 'Tabs', tier: 3, group: 'core', sets: ALL, profile: 'control', anatomy: ['list', 'tab', 'indicator', 'panel'], bindings: { 'indicator.color': 'action/primary', 'tab.label': 'text/secondary' }, purpose: 'Tabs switch between views of the same subject.' }),
  c({ id: 'modal', name: 'Modal', tier: 3, group: 'core', sets: ALL, profile: 'overlay', anatomy: ['scrim', 'container', 'header', 'body', 'actions'], states: ['default'], bindings: { 'container.fill': 'surface/raised' }, purpose: 'Modals ask for a focused decision.', dos: ['Keep to one task'], donts: ['Modals on top of modals'] }),
  c({ id: 'table', name: 'Table', tier: 3, group: 'core', sets: ALL, profile: 'app-only', anatomy: ['header', 'row', 'cell', 'sort'], states: ['default', 'hover', 'selected'], bindings: { 'header.label': 'text/secondary', 'row.border': 'border/default' }, purpose: 'Tables compare structured data.' }),
  c({ id: 'menu', name: 'Menu', tier: 3, group: 'core', sets: PE, profile: 'overlay', anatomy: ['container', 'item', 'divider'], bindings: { 'container.fill': 'surface/raised' }, purpose: 'Menus list actions or options.' }),
  c({ id: 'accordion', name: 'Accordion', tier: 3, group: 'core', sets: PE, profile: 'display', on: { email: null }, anatomy: ['header', 'chevron', 'panel'], bindings: { 'header.label': 'text/primary' }, purpose: 'Accordions reveal detail on demand.' }),
  c({ id: 'breadcrumb', name: 'Breadcrumb', tier: 3, group: 'core', sets: PE, profile: 'app-only', on: { website: 'shared' }, anatomy: ['item', 'separator'], bindings: { 'item.color': 'text/link' }, purpose: 'Breadcrumbs show where you are.' }),
  c({ id: 'pagination', name: 'Pagination', tier: 3, group: 'core', sets: PE, profile: 'app-only', on: { website: 'shared' }, anatomy: ['previous', 'page', 'next'], bindings: { 'current.fill': 'action/primary' }, purpose: 'Pagination moves through long lists.' }),
  c({ id: 'popover', name: 'Popover', tier: 3, group: 'core', sets: E, profile: 'overlay', on: { ios: null, android: null }, anatomy: ['container', 'arrow', 'content'], states: ['default'], bindings: { 'container.fill': 'surface/raised' }, purpose: 'Popovers show rich, contextual content.' }),
  c({ id: 'empty-state', name: 'Empty state', tier: 3, group: 'core', sets: PE, profile: 'display', on: { email: null, website: null }, anatomy: ['illustration', 'title', 'message', 'action'], states: ['default'], bindings: { 'title.color': 'text/primary' }, purpose: 'Empty states explain what will appear and how to start.' }),
  c({ id: 'search', name: 'Search field', tier: 3, group: 'core', sets: E, profile: 'control', anatomy: ['icon', 'field', 'clear'], bindings: { 'field.border': 'border/strong' }, purpose: 'Search finds content by keyword.' }),
  c({ id: 'date-picker', name: 'Date picker', tier: 3, group: 'core', sets: E, profile: 'control', anatomy: ['field', 'calendar', 'day'], bindings: { 'selected.fill': 'action/primary' }, purpose: 'Date pickers choose a date.' }),
  c({ id: 'data-table', name: 'Data table', tier: 3, group: 'core', sets: E, profile: 'app-only', anatomy: ['toolbar', 'header', 'row', 'pagination'], bindings: { 'row.border': 'border/default' }, purpose: 'Data tables sort, filter and act on many rows.' }),

  // ---- Channel-specific (only when the channel is selected)
  ...channelOnly('ios', 'native', ['Navigation bar', 'Tab bar', 'Action sheet', 'List cell', 'Segmented control', 'Search bar']),
  ...channelOnly('android', 'material', ['Top app bar', 'FAB', 'Bottom navigation', 'Snackbar', 'Chip', 'Navigation drawer']),
  ...channelOnly('website', 'shared', ['Hero', 'Feature grid', 'CTA band', 'Testimonial', 'Site footer']),
  ...channelOnly('email', 'table-safe', ['Email header', 'Email footer', 'Content block', 'Spacer']),
  ...channelOnly('desktop', 'shared', ['Menu bar', 'Toolbar', 'Split pane']),
];

function channelOnly(ch: ChannelId, kind: ChannelVariantKind, names: string[]): CatalogEntry[] {
  return names.map((name) =>
    c({
      id: `${ch}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name,
      tier: 3,
      group: 'channel',
      sets: PE,
      profile: 'channel',
      on: { [ch]: kind },
      anatomy: ['container', 'content'],
      states: ['default'],
      bindings: { 'container.fill': 'surface/raised', 'label.color': 'text/primary' },
      purpose: `${name} follows ${ch === 'ios' ? 'iOS' : ch === 'android' ? 'Android' : ch} conventions and is built from the shared tokens.`,
    }),
  );
}

export const VARIANT_LABEL: Record<ChannelVariantKind, string> = {
  shared: 'Shared',
  native: 'Native',
  material: 'Material',
  bulletproof: 'Bulletproof',
  'table-safe': 'Table-safe',
};

export interface ComponentPlan {
  set: ComponentSetId;
  channels: ChannelId[];
  components: ComponentSpec[];
  counts: { golden: number; controls: number; core: number; channel: number; total: number; variants: number; perChannel: Partial<Record<ChannelId, number>> };
  estimate: { minutes: number; credits: number; label: string };
  review: string;
}

function variantsFor(entry: CatalogEntry, channels: ChannelId[]): Partial<Record<ChannelId, ChannelVariantKind>> {
  const base = PROFILES[entry.profile];
  const out: Partial<Record<ChannelId, ChannelVariantKind>> = {};
  for (const ch of channels) {
    const kind = entry.on && ch in entry.on ? entry.on[ch] : base[ch];
    if (kind) out[ch] = kind;
  }
  return out;
}

export function specFromCatalog(entry: CatalogEntry, channels: ChannelId[]): ComponentSpec | null {
  const variants = variantsFor(entry, channels);
  const chs = channels.filter((ch) => variants[ch]);
  if (!chs.length) return null;
  return {
    id: entry.id,
    name: entry.name,
    tier: entry.tier,
    group: entry.group,
    channels: chs,
    variants,
    anatomy: entry.anatomy,
    props: entry.props,
    states: entry.states,
    bindings: entry.bindings,
    status: 'planned',
  };
}

export const formatDuration = (min: number): string => (min >= 60 ? `~${Math.floor(min / 60)} h ${min % 60} m` : `~${min} m`);

/** Projects the catalog onto the project's channels for a component set. */
export function planComponents(model: DSModel, set: ComponentSetId = 'product'): ComponentPlan {
  const channels = model.project.channels.map((x) => x.id);
  const components = COMPONENT_CATALOG.filter((e) => e.sets.includes(set))
    .map((e) => specFromCatalog(e, channels))
    .filter((x): x is ComponentSpec => x !== null)
    .sort((a, b) => a.tier - b.tier);
  const by = (g: ComponentGroup) => components.filter((x) => x.group === g).length;
  const perChannel: Partial<Record<ChannelId, number>> = {};
  for (const ch of channels) perChannel[ch] = components.filter((x) => x.variants[ch]).length;
  const variants = components.reduce((n, x) => n + Object.values(x.variants).filter((k) => k !== 'shared').length, 0);
  // Golden first (longest, reviewed alone), then ~4 min per component and ~1.5 min per generated variant.
  const minutes = Math.round((30 + components.length * 3 + variants * 0.9) / 10) * 10;
  const credits = Math.round((60 + components.length * 8 + variants * 3.5) / 10) * 10;
  const nonGolden = components.length - by('golden');
  return {
    set,
    channels,
    components,
    counts: { golden: by('golden'), controls: by('controls'), core: by('golden') + by('controls') + by('core'), channel: by('channel'), total: components.length, variants, perChannel },
    estimate: { minutes, credits, label: formatDuration(minutes) },
    review: `Golden first, then batches of 6 (${Math.ceil(nonGolden / 6)} batches)`,
  };
}

export function catalogEntry(id: string): CatalogEntry | undefined {
  return COMPONENT_CATALOG.find((e) => e.id === id);
}
