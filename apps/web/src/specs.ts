/**
 * The system record of each proof component: one spec that the tokens file, the previews, the proof checks and all five
 * documentation pages read from, so they can't drift apart. Data only (no logic, no tokens import), so tokensExport can
 * emit the component tokens from it. Logic lives in componentDocs.ts.
 *
 * A spec is a system component (Button), not a found role (Primary button). The roles the capture found become the
 * options of a choice: filled, outline and text buttons are Button with Emphasis = Primary, Secondary or Tertiary.
 * Every value is a component token that points at a role token: there are no typed-in values anywhere in a spec.
 */
import type { Kind, Layer } from './discovery.ts';

export type SpecId = 'button' | 'hero' | 'isi';
/** The four flexibility levels: what people may change, from nothing to a logged exception. */
export type Flex = 'locked' | 'choose' | 'fill' | 'extend';
export const FLEX_LABEL: Record<Flex, string> = { locked: 'Locked', choose: 'Choose', fill: 'Fill', extend: 'Extend' };
export const FLEX_HELP: Record<Flex, string> = {
  locked: 'Nobody changes it',
  choose: 'Pick from a short list',
  fill: 'Put approved content into an open area (a slot)',
  extend: 'Request an exception, which is logged; three or more pages asking for the same one sends it to the system',
};
export type StateId = 'default' | 'hover' | 'focus' | 'pressed' | 'disabled' | 'error' | 'open';
/** The states the Stable checklist asks for. `open` is added where a component opens. */
export const REQUIRED_STATES: StateId[] = ['default', 'hover', 'focus', 'pressed', 'disabled', 'error'];
export const STATE_LABEL: Record<StateId, string> = { default: 'Default', hover: 'Hover', focus: 'Focus', pressed: 'Pressed', disabled: 'Disabled', error: 'Error', open: 'Open' };

/** A component token: `component.<spec>.<name>`, pointing at a role token. */
export interface SpecToken {
  name: string;
  role: string;
  type: 'color' | 'dimension' | 'fontFamily' | 'fontWeight' | 'shadow' | 'transition' | 'number';
  purpose: string;
}
export interface ChoiceOption {
  id: string;
  label: string;
  use: string;
  /** Found roles (from the capture) this option replaces. */
  covers?: string[];
}
export interface Choice {
  id: string;
  label: string;
  options: ChoiceOption[];
  default: string;
}
export interface Field {
  id: string;
  label: string;
  type: 'text' | 'rich text' | 'link' | 'icon';
  required: boolean | 'when media is an image';
  /** Maximum characters. Safety text has none: it is never shortened. */
  max?: number;
  note: string;
}
export interface Slot {
  id: string;
  label: string;
  approved: string[];
  max: number;
  note: string;
}
export interface StateSpec {
  id: StateId;
  applies: boolean;
  /** What changes (tokens by name), or why the state doesn't apply. */
  change: string;
  tokens: string[];
}
export interface SizeSpec {
  id: string;
  label: string;
  tokens: string[];
  use: string;
}
export interface KeyRow {
  keys: string;
  does: string;
}
/** A color pair the proof checks measure, by component token name. Disabled controls are exempt (WCAG 1.4.3). */
export interface SpecPair {
  label: string;
  fg: string;
  bg: string;
  need: 4.5 | 3;
  /** The choice option or state the pair belongs to. */
  when: string;
}
export interface Spec {
  id: SpecId;
  /** Permanent ID: never changes, even if the component is renamed. Code and CMS components are keyed by it. */
  uid: string;
  name: string;
  group: string;
  layer: Layer;
  /** Found kinds this system component replaces. */
  kinds: Kind[];
  purpose: string;
  /** Freedom follows risk: Hero is flexible, Button less so, safety components are locked. */
  freedom: string;
  flex: { level: Flex; what: string }[];
  choices: Choice[];
  fields: Field[];
  slots: Slot[];
  states: StateSpec[];
  sizes: SizeSpec[];
  keyboard: KeyRow[];
  tokens: SpecToken[];
  pairs: SpecPair[];
  /** Interactive heights, checked against the 24px target minimum (WCAG 2.5.8). */
  targets: { label: string; token: string }[];
  limits: string[];
  behavior: string[];
  /** Safety components also need the client's medical, legal and regulatory reviewer. */
  mlr: boolean;
}

const t = (name: string, role: string, type: SpecToken['type'], purpose: string): SpecToken => ({ name, role, type, purpose });
const pair = (label: string, fg: string, bg: string, need: 4.5 | 3, when: string): SpecPair => ({ label, fg, bg, need, when });

// ---------------------------------------------------------------- Button: a simple control
const BUTTON: Spec = {
  id: 'button',
  uid: 'ds.button',
  name: 'Button',
  group: 'Actions',
  layer: 'core',
  kinds: ['button'],
  purpose: 'Starts an action or moves to the next step.',
  freedom: 'Low: a control people must recognise on every page.',
  flex: [
    { level: 'locked', what: 'Type, height, padding, colors of each emphasis, corner radius, focus ring' },
    { level: 'choose', what: 'Emphasis, size, icon position' },
    { level: 'fill', what: 'The label (up to 30 characters) and an icon from the icon set' },
    { level: 'extend', what: 'A new emphasis, such as a campaign button, is an exception: logged and reviewed' },
  ],
  choices: [
    {
      id: 'emphasis',
      label: 'Emphasis',
      default: 'primary',
      options: [
        { id: 'primary', label: 'Primary', use: 'The main action of a view. One per region.', covers: ['filled'] },
        { id: 'secondary', label: 'Secondary', use: 'Actions next to a primary one, or several actions of equal weight.', covers: ['outline'] },
        { id: 'tertiary', label: 'Tertiary', use: 'Low-emphasis actions: cancel, show more.', covers: ['text'] },
        { id: 'danger', label: 'Danger', use: 'Reporting an adverse event, and destructive actions.', covers: ['danger'] },
      ],
    },
    { id: 'size', label: 'Size', default: 'md', options: [
      { id: 'sm', label: 'Small', use: 'Dense tables and toolbars' },
      { id: 'md', label: 'Medium', use: 'Default' },
      { id: 'lg', label: 'Large', use: 'Heroes and single-action pages' },
    ] },
    { id: 'icon', label: 'Icon', default: 'none', options: [
      { id: 'none', label: 'None', use: 'Default' },
      { id: 'leading', label: 'Leading', use: 'An icon that clarifies the action, like download' },
      { id: 'trailing', label: 'Trailing', use: 'An arrow for moving forward or leaving the site' },
    ] },
  ],
  fields: [
    { id: 'label', label: 'Label', type: 'text', required: true, max: 30, note: 'A verb first: “Download the PI”, not “Click here”. Wraps to a second line rather than truncating.' },
    { id: 'icon', label: 'Icon', type: 'icon', required: false, note: 'From the icon set. Decorative: the label names the button.' },
    { id: 'href', label: 'Link', type: 'link', required: false, note: 'With a link it is drawn the same but is an <a>: it navigates rather than acts.' },
  ],
  slots: [],
  states: [
    { id: 'default', applies: true, change: 'Resting look of each emphasis', tokens: ['primary.background', 'primary.label', 'secondary.border', 'tertiary.label', 'danger.background'] },
    { id: 'hover', applies: true, change: 'Background darkens (Primary, Danger), or takes the brand tint with a darker label (Secondary, Tertiary)', tokens: ['primary.background-hover', 'secondary.background-hover', 'secondary.label-hover', 'tertiary.background-hover', 'tertiary.label-hover', 'danger.background-hover'] },
    { id: 'focus', applies: true, change: 'A focus ring outside the button, in every emphasis', tokens: ['focus.ring', 'focus.width', 'focus.offset'] },
    { id: 'pressed', applies: true, change: 'Background darkens further; Secondary’s border and label darken', tokens: ['primary.background-pressed', 'secondary.label-pressed', 'danger.background-pressed'] },
    { id: 'disabled', applies: true, change: 'Grey background and label. Prefer an enabled button that explains what is missing.', tokens: ['disabled.background', 'disabled.label'] },
    { id: 'error', applies: false, change: 'Doesn’t apply: a button has no error of its own. The form field next to it shows the error.', tokens: [] },
  ],
  sizes: [
    { id: 'sm', label: 'Small', tokens: ['height.sm', 'padding.sm', 'font-size.sm', 'line-height.sm', 'icon-size.sm'], use: 'Dense tables and toolbars' },
    { id: 'md', label: 'Medium', tokens: ['height.md', 'padding.md', 'font-size.md', 'line-height.md', 'icon-size.md'], use: 'Default' },
    { id: 'lg', label: 'Large', tokens: ['height.lg', 'padding.lg', 'font-size.lg', 'line-height.lg', 'icon-size.md'], use: 'Heroes and single-action pages' },
  ],
  keyboard: [
    { keys: 'Tab', does: 'Moves focus to the button; the focus ring shows' },
    { keys: 'Enter', does: 'Activates the button' },
    { keys: 'Space', does: 'Activates the button (a link-button activates on Enter only, as links do)' },
  ],
  tokens: [
    t('height.sm', 'role.size.control.sm', 'dimension', 'Height of a small button'),
    t('height.md', 'role.size.control.md', 'dimension', 'Height of a medium button: 48px on mobile'),
    t('height.lg', 'role.size.control.lg', 'dimension', 'Height of a large button'),
    t('padding.sm', 'role.space.inset.md', 'dimension', 'Side padding of a small button'),
    t('padding.md', 'role.space.inset.lg', 'dimension', 'Side padding of a medium button'),
    t('padding.lg', 'role.space.inset.xl', 'dimension', 'Side padding of a large button'),
    t('font-size.sm', 'role.font.size.body', 'dimension', 'Label size, small'),
    t('font-size.md', 'role.font.size.body-large', 'dimension', 'Label size, medium'),
    t('font-size.lg', 'role.font.size.body-large', 'dimension', 'Label size, large'),
    t('line-height.sm', 'role.font.line-height.body', 'dimension', 'Label line height, small'),
    t('line-height.md', 'role.font.line-height.body-large', 'dimension', 'Label line height, medium'),
    t('line-height.lg', 'role.font.line-height.body-large', 'dimension', 'Label line height, large'),
    t('icon-size.sm', 'role.icon.sm', 'dimension', 'Icon in a small button'),
    t('icon-size.md', 'role.icon.md', 'dimension', 'Icon in medium and large buttons'),
    t('font-family', 'role.font.family.text', 'fontFamily', 'Label typeface'),
    t('font-weight', 'role.font.weight.strong', 'fontWeight', 'Label weight'),
    t('gap', 'role.space.inline.sm', 'dimension', 'Between the icon and the label'),
    t('radius', 'role.radius.control', 'dimension', 'Corner radius, set per brand'),
    t('border-width', 'role.border-width.strong', 'dimension', 'Outline of the Secondary button'),
    t('primary.background', 'role.brand.primary', 'color', 'Primary: background'),
    t('primary.background-hover', 'role.brand.primary-hover', 'color', 'Primary: background on hover'),
    t('primary.background-pressed', 'role.brand.primary-pressed', 'color', 'Primary: background when pressed'),
    t('primary.label', 'role.text.on-brand', 'color', 'Primary: label'),
    t('secondary.background', 'role.surface.default', 'color', 'Secondary: background'),
    t('secondary.background-hover', 'role.brand.tint', 'color', 'Secondary: background on hover and when pressed'),
    t('secondary.label', 'role.brand.primary', 'color', 'Secondary: label'),
    t('secondary.label-hover', 'role.brand.primary-hover', 'color', 'Secondary: label and outline on hover'),
    t('secondary.label-pressed', 'role.brand.primary-pressed', 'color', 'Secondary: label and outline when pressed'),
    t('secondary.border', 'role.brand.primary', 'color', 'Secondary: outline'),
    t('tertiary.label', 'role.brand.primary', 'color', 'Tertiary: label, underlined'),
    t('tertiary.label-hover', 'role.brand.primary-hover', 'color', 'Tertiary: label on hover'),
    t('tertiary.background-hover', 'role.brand.tint', 'color', 'Tertiary: background on hover'),
    t('danger.background', 'role.action.danger', 'color', 'Danger: background'),
    t('danger.background-hover', 'role.action.danger-hover', 'color', 'Danger: background on hover'),
    t('danger.background-pressed', 'role.action.danger-pressed', 'color', 'Danger: background when pressed'),
    t('danger.label', 'role.text.on-brand', 'color', 'Danger: label'),
    t('disabled.background', 'role.disabled.surface', 'color', 'Disabled: background'),
    t('disabled.label', 'role.disabled.text', 'color', 'Disabled: label'),
    t('page', 'role.surface.default', 'color', 'The surface a button sits on, for the contrast checks'),
    t('focus.ring', 'role.focus.ring', 'color', 'Focus ring'),
    t('focus.width', 'role.focus.width', 'dimension', 'Focus ring width'),
    t('focus.offset', 'role.focus.offset', 'dimension', 'Gap between the button and its focus ring'),
    t('transition', 'role.motion.micro', 'transition', 'Hover and pressed changes; instant with reduced motion'),
  ],
  pairs: [
    pair('Primary label', 'primary.label', 'primary.background', 4.5, 'Primary'),
    pair('Primary label on hover', 'primary.label', 'primary.background-hover', 4.5, 'Primary · hover'),
    pair('Primary label when pressed', 'primary.label', 'primary.background-pressed', 4.5, 'Primary · pressed'),
    pair('Secondary label', 'secondary.label', 'secondary.background', 4.5, 'Secondary'),
    pair('Secondary label on hover', 'secondary.label-hover', 'secondary.background-hover', 4.5, 'Secondary · hover'),
    pair('Secondary label when pressed', 'secondary.label-pressed', 'secondary.background-hover', 4.5, 'Secondary · pressed'),
    pair('Secondary outline', 'secondary.border', 'page', 3, 'Secondary'),
    pair('Tertiary label', 'tertiary.label', 'page', 4.5, 'Tertiary'),
    pair('Tertiary label on hover', 'tertiary.label-hover', 'tertiary.background-hover', 4.5, 'Tertiary · hover'),
    pair('Danger label', 'danger.label', 'danger.background', 4.5, 'Danger'),
    pair('Danger label on hover', 'danger.label', 'danger.background-hover', 4.5, 'Danger · hover'),
    pair('Danger label when pressed', 'danger.label', 'danger.background-pressed', 4.5, 'Danger · pressed'),
    pair('Focus ring', 'focus.ring', 'page', 3, 'Focus'),
  ],
  targets: [
    { label: 'Small button height', token: 'height.sm' },
    { label: 'Medium button height', token: 'height.md' },
    { label: 'Large button height', token: 'height.lg' },
  ],
  limits: ['One Primary button per region of a view', 'Labels up to 30 characters; they wrap, never truncate', 'Danger is only for reporting an adverse event and destructive actions'],
  behavior: [
    'An action is a <button>; a link styled as a button is an <a> and navigates.',
    'Hover and pressed changes use the micro transition; with reduced motion they are instant.',
    'Disabled: aria-disabled, stays focusable so people can find out why. Prefer an enabled button with an error message.',
    'On mobile, buttons in forms and stacked actions are full width.',
  ],
  mlr: false,
};

// ---------------------------------------------------------------- Hero: a flexible layout
const HERO: Spec = {
  id: 'hero',
  uid: 'ds.hero',
  name: 'Hero',
  group: 'Content',
  layer: 'core',
  kinds: ['hero'],
  purpose: 'Opens a page: says what it is about and offers the next step.',
  freedom: 'High: it frames very different pages, so its content areas are open.',
  flex: [
    { level: 'locked', what: 'Type, spacing, colors of each surface, focus ring' },
    { level: 'choose', what: 'Layout (split or stacked), light or dark surface' },
    { level: 'fill', what: 'Actions slot: buttons, a form, a data callout or nothing. Media slot: an image, an illustration or nothing' },
    { level: 'extend', what: 'A campaign hero with video is an exception: logged and reviewed' },
  ],
  choices: [
    { id: 'layout', label: 'Layout', default: 'split', options: [
      { id: 'split', label: 'Split', use: 'Text beside media. Media goes above the text on mobile.' },
      { id: 'stacked', label: 'Stacked', use: 'Text only, or media below. Section and article openers.' },
    ] },
    { id: 'surface', label: 'Surface', default: 'light', options: [
      { id: 'light', label: 'Light', use: 'Default' },
      { id: 'dark', label: 'Dark', use: 'Home and campaign pages, in the brand’s dark color' },
    ] },
  ],
  fields: [
    { id: 'eyebrow', label: 'Eyebrow', type: 'text', required: false, max: 40, note: 'Who or what the page is for: “For adults with the condition”.' },
    { id: 'heading', label: 'Heading', type: 'text', required: true, max: 60, note: 'The page’s h1 on landing pages.' },
    { id: 'text', label: 'Supporting text', type: 'text', required: false, max: 180, note: 'One or two sentences. Claims come from approved copy only.' },
    { id: 'disclaimer', label: 'Disclaimer', type: 'text', required: false, max: 80, note: 'Such as “Actor portrayal”. Required by MLR when the image shows a person.' },
    { id: 'alt', label: 'Image description', type: 'text', required: 'when media is an image', max: 120, note: 'Alt text when the image carries meaning; empty when decorative.' },
  ],
  slots: [
    { id: 'actions', label: 'Actions', approved: ['Button: Primary', 'Button: Secondary', 'Form: one field and a button', 'Data Callout', 'Nothing'], max: 2, note: 'At most two actions. On a dark surface buttons take the on-dark look.' },
    { id: 'media', label: 'Media', approved: ['Image with a description', 'Illustration', 'Nothing'], max: 1, note: 'Video is an Extend request, not a slot option.' },
  ],
  states: [
    { id: 'default', applies: true, change: 'Resting look of each surface', tokens: ['surface.light', 'surface.dark'] },
    { id: 'hover', applies: false, change: 'Doesn’t apply: the hero isn’t interactive. The buttons in its actions slot carry their own states.', tokens: [] },
    { id: 'focus', applies: false, change: 'Doesn’t apply to the hero itself. Its buttons show their focus ring on both surfaces.', tokens: [] },
    { id: 'pressed', applies: false, change: 'Doesn’t apply: not interactive.', tokens: [] },
    { id: 'disabled', applies: false, change: 'Doesn’t apply: not interactive.', tokens: [] },
    { id: 'error', applies: false, change: 'Doesn’t apply. A form in the actions slot shows its own errors.', tokens: [] },
  ],
  sizes: [],
  keyboard: [
    { keys: 'Tab', does: 'Moves through the actions in reading order. The hero itself takes no focus.' },
  ],
  tokens: [
    t('surface.light', 'role.surface.subtle', 'color', 'Light surface'),
    t('surface.dark', 'role.brand.dark', 'color', 'Dark surface, in the brand’s dark color'),
    t('heading.light', 'role.text.default', 'color', 'Heading on the light surface'),
    t('heading.dark', 'role.text.inverse', 'color', 'Heading on the dark surface'),
    t('text.light', 'role.text.default', 'color', 'Supporting text on the light surface'),
    t('text.dark', 'role.text.inverse', 'color', 'Supporting text on the dark surface'),
    t('eyebrow.light', 'role.text.muted', 'color', 'Eyebrow and disclaimer on the light surface'),
    t('eyebrow.dark', 'role.text.inverse', 'color', 'Eyebrow and disclaimer on the dark surface'),
    t('on-dark.button-background', 'role.surface.default', 'color', 'Primary button on the dark surface'),
    t('on-dark.button-label', 'role.brand.primary', 'color', 'Primary button label on the dark surface'),
    t('focus.ring-dark', 'role.text.inverse', 'color', 'Focus ring of the actions on the dark surface'),
    t('heading-family', 'role.brand.font-heading', 'fontFamily', 'Heading typeface, set per brand'),
    t('text-family', 'role.font.family.text', 'fontFamily', 'Text typeface'),
    t('heading-weight', 'role.font.weight.strong', 'fontWeight', 'Heading weight'),
    t('heading-size', 'role.font.size.display', 'dimension', 'Heading size'),
    t('heading-line-height', 'role.font.line-height.display', 'dimension', 'Heading line height'),
    t('text-size', 'role.font.size.body-large', 'dimension', 'Supporting text size'),
    t('text-line-height', 'role.font.line-height.body-large', 'dimension', 'Supporting text line height'),
    t('eyebrow-size', 'role.font.size.small', 'dimension', 'Eyebrow and disclaimer size'),
    t('eyebrow-line-height', 'role.font.line-height.small', 'dimension', 'Eyebrow and disclaimer line height'),
    t('padding-block', 'role.space.stack.3xl', 'dimension', 'Space above and below the content'),
    t('padding-inline', 'role.layout.margin', 'dimension', 'Space to the screen edge'),
    t('gap', 'role.space.stack.md', 'dimension', 'Between eyebrow, heading, text and actions'),
    t('actions-gap', 'role.space.inline.md', 'dimension', 'Between the actions'),
    t('column-gap', 'role.layout.gutter', 'dimension', 'Between text and media in the split layout'),
    t('text-width', 'role.layout.container-text', 'dimension', 'Widest the text gets'),
    t('media-radius', 'role.radius.surface', 'dimension', 'Corner radius of the media'),
    t('media-ratio', 'role.media.hero', 'number', 'Shape of the media'),
  ],
  pairs: [
    pair('Heading on light', 'heading.light', 'surface.light', 3, 'Light'),
    pair('Supporting text on light', 'text.light', 'surface.light', 4.5, 'Light'),
    pair('Eyebrow on light', 'eyebrow.light', 'surface.light', 4.5, 'Light'),
    pair('Heading on dark', 'heading.dark', 'surface.dark', 3, 'Dark'),
    pair('Supporting text on dark', 'text.dark', 'surface.dark', 4.5, 'Dark'),
    pair('Eyebrow on dark', 'eyebrow.dark', 'surface.dark', 4.5, 'Dark'),
    pair('Button label on dark', 'on-dark.button-label', 'on-dark.button-background', 4.5, 'Dark'),
    pair('Button against the dark surface', 'on-dark.button-background', 'surface.dark', 3, 'Dark'),
    pair('Focus ring on dark', 'focus.ring-dark', 'surface.dark', 3, 'Dark · focus'),
  ],
  targets: [],
  limits: ['One hero per page, at the top', 'Heading up to 60 characters, supporting text up to 180', 'At most two actions', 'Safety-relevant claims need their ISI on the same page'],
  behavior: [
    'A <section> with the page’s h1 on landing pages, h2 elsewhere.',
    'Split layout: media goes above the text on mobile; actions stack full width.',
    'A decorative image has empty alt text; an image that carries meaning needs a description.',
    'Long words break onto the next line rather than spilling past the screen edge, also with text at 200%.',
    'Nothing in the hero moves on its own.',
  ],
  mlr: false,
};

// ---------------------------------------------------------------- ISI: a regulated component
const ISI: Spec = {
  id: 'isi',
  uid: 'ds.isi',
  name: 'Important Safety Information',
  group: 'Pharma: safety',
  layer: 'pharma',
  kinds: ['isi'],
  purpose: 'Shows the client’s approved safety information wherever its rules require it.',
  freedom: 'None in structure: only the approved text goes in, word for word.',
  flex: [
    { level: 'locked', what: 'Structure, order, type, spacing, colors, the top rule. The same in every brand.' },
    { level: 'choose', what: 'Placement: in the page, or pinned as a tray (set by the page template)' },
    { level: 'fill', what: 'The client’s approved ISI text, word for word' },
    { level: 'extend', what: 'None. Any change goes through the client’s MLR review, never an exception.' },
  ],
  choices: [
    { id: 'placement', label: 'Placement', default: 'inline', options: [
      { id: 'inline', label: 'In the page', use: 'The full ISI in the page flow, before the footer', covers: ['inline'] },
      { id: 'pinned', label: 'Pinned tray', use: 'Stays at the bottom of the screen with its start showing; Expand opens the full text', covers: ['pinned'] },
    ] },
  ],
  fields: [
    { id: 'heading', label: 'Heading', type: 'text', required: true, max: 60, note: '“Important Safety Information”, or the client’s approved heading.' },
    { id: 'indication', label: 'Indication', type: 'rich text', required: false, note: 'Approved wording, word for word.' },
    { id: 'body', label: 'Safety text', type: 'rich text', required: true, note: 'Approved wording, word for word. No maximum: never shortened, never cut off with an ellipsis.' },
  ],
  slots: [
    { id: 'text', label: 'Safety text', approved: ['The client’s approved ISI, word for word'], max: 1, note: 'DS Studio never writes, edits or shortens safety text.' },
  ],
  states: [
    { id: 'default', applies: true, change: 'Resting look, in the page or as a closed tray', tokens: ['background', 'text', 'rule'] },
    { id: 'hover', applies: true, change: 'Pinned tray: the Expand button’s label underlines', tokens: ['toggle'] },
    { id: 'focus', applies: true, change: 'Pinned tray: focus ring around the Expand button', tokens: ['focus.ring', 'focus.width'] },
    { id: 'pressed', applies: false, change: 'Doesn’t apply: the tray shows open or closed instead.', tokens: [] },
    { id: 'disabled', applies: false, change: 'Doesn’t apply: safety information is never disabled.', tokens: [] },
    { id: 'error', applies: false, change: 'Doesn’t apply: there is nothing to enter.', tokens: [] },
    { id: 'open', applies: true, change: 'Pinned tray opens over the page to show the full text, with the expand transition', tokens: ['shadow', 'transition'] },
  ],
  sizes: [],
  keyboard: [
    { keys: 'Tab', does: 'Pinned tray: moves focus to the Expand button. In the page: the text is read in order, nothing takes focus.' },
    { keys: 'Enter or Space', does: 'Pinned tray: opens or closes the full text (aria-expanded changes)' },
  ],
  tokens: [
    t('background', 'role.surface.default', 'color', 'Background, in every brand'),
    t('text', 'role.text.default', 'color', 'Safety text and heading'),
    t('rule', 'role.border.safety', 'color', 'Top rule'),
    t('rule-width', 'role.border-width.safety', 'dimension', 'Top rule width'),
    t('toggle', 'role.action.primary', 'color', 'Expand button label: the core color, the same in every brand'),
    t('heading-size', 'role.font.size.heading-4', 'dimension', 'Heading size'),
    t('heading-line-height', 'role.font.line-height.heading-4', 'dimension', 'Heading line height'),
    t('text-size', 'role.font.size.body', 'dimension', 'Safety text size: body size, never legal size'),
    t('text-line-height', 'role.font.line-height.body', 'dimension', 'Safety text line height'),
    t('font-family', 'role.font.family.text', 'fontFamily', 'Typeface'),
    t('heading-weight', 'role.font.weight.strong', 'fontWeight', 'Heading weight'),
    t('padding-block', 'role.space.inset.md', 'dimension', 'Space above and below'),
    t('padding-inline', 'role.layout.margin', 'dimension', 'Space to the screen edge'),
    t('gap', 'role.space.stack.sm', 'dimension', 'Between paragraphs'),
    t('radius', 'role.radius.none', 'dimension', 'Square corners'),
    t('toggle-height', 'role.size.control.md', 'dimension', 'Expand button height'),
    t('shadow', 'role.elevation.raised', 'shadow', 'Pinned tray shadow'),
    t('transition', 'role.motion.expand', 'transition', 'Tray opening; without movement under reduced motion'),
    t('focus.ring', 'role.action.primary', 'color', 'Focus ring of the Expand button: the core color, like the button'),
    t('focus.width', 'role.focus.width', 'dimension', 'Focus ring width'),
  ],
  pairs: [
    pair('Safety text', 'text', 'background', 4.5, 'Both'),
    pair('Top rule', 'rule', 'background', 3, 'Both'),
    pair('Expand button label', 'toggle', 'background', 4.5, 'Pinned'),
    pair('Focus ring', 'focus.ring', 'background', 3, 'Pinned · focus'),
  ],
  targets: [{ label: 'Expand button height', token: 'toggle-height' }],
  limits: ['The approved text, word for word: never written, paraphrased or shortened by DS Studio', 'The same structure and colors in every brand', 'Body text size, never legal size'],
  behavior: [
    'A <section> with a heading; the pinned tray is a disclosure: a <button aria-expanded> that opens the full text in place.',
    'The full ISI is also in the page flow, so the tray never hides text from anyone.',
    'Never truncated with an ellipsis, never hidden from screen readers.',
    'The tray opens with the expand transition; with reduced motion it opens without moving.',
  ],
  mlr: true,
};

export const SPECS: Spec[] = [BUTTON, HERO, ISI];
export const specById = (id: string): Spec | undefined => SPECS.find((s) => s.id === id);
/** The spec that replaces a found component, if any. Components the team split off or added stay their own. */
export const specFor = (c: { kind: Kind; splitFrom?: string }): Spec | undefined => (c.splitFrom ? undefined : SPECS.find((s) => s.kinds.includes(c.kind)));
/** The choice option a found role becomes. */
export function optionFor(s: Spec, role: string): { choice: Choice; option: ChoiceOption } | undefined {
  for (const choice of s.choices) {
    const option = choice.options.find((o) => o.covers?.includes(role));
    if (option) return { choice, option };
  }
  return undefined;
}
/** The full component token path, as in tokens.json. */
export const tokenPath = (s: Pick<Spec, 'id'>, name: string) => `component.${s.id}.${name}`;
