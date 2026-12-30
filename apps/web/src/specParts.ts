/**
 * The parts of each system component (numbered on its Anatomy page; its tokens are grouped by them) and its visual
 * Do and Don't pairs. specs.ts joins these onto each record, so tokens, drawings and docs still read one record.
 * A part's id is marked in the drawing with data-anatomy or data-part.
 */
import type { Guidance, Part, SpecLook } from './specKit.ts';

const P = (id: string, label: string, required: Part['required'], tokens: string[], note?: string, drawn?: false): Part => ({ id, label, required, tokens, ...(note ? { note } : {}), ...(drawn === false ? { drawn } : {}) });
const focus = (note = 'Shown in the Focus state'): Part => P('focus', 'Focus ring', 'On focus', ['focus.*'], note, false);
const field = (value: Part): Part[] => [
  P('label', 'Label', true, ['label', 'label-size', 'label-line-height', 'label-weight'], 'Always visible above the field'),
  P('hint', 'Hint', false, ['hint', 'hint-size', 'hint-line-height'], 'What to enter, or the format'),
  P('field', 'Field', true, ['height', 'padding', 'radius', 'border*', 'background', 'disabled.*']),
  value,
  P('error', 'Error message', 'With an error', ['error'], 'Shown in the Error state, under the field', false),
  focus(),
];
const toggle = (mark: string): Part[] => [
  P('box', mark === 'Dot' ? 'Circle' : 'Box', true, ['box', 'radius', 'border*', 'checked*', 'disabled.background']),
  P('mark', mark, 'When chosen', ['mark']),
  P('label', 'Label', true, ['label', 'label-size', 'label-line-height', 'disabled.text']),
  P('hint', 'Hint', false, ['hint', 'hint-size', 'hint-line-height']),
  P('target', 'Tap area', true, ['target', 'gap'], 'The box and its label together: 44px tall on mobile', false),
  P('error', 'Error message', 'With an error', ['error'], 'Shown in the Error state', false),
  focus(),
];
const overlay = (extra: Part[], width = 'width'): Part[] => [
  P('scrim', 'Scrim', true, ['scrim'], 'Covers the page behind; the page can’t be used'),
  P('surface', 'Surface', true, ['surface', 'radius', 'shadow', 'padding', 'gap', width]),
  P('title', 'Title', true, ['title*'], 'Names the dialog for screen readers'),
  ...extra,
  focus('Focus starts in the dialog and stays there'),
];

export const PARTS: Record<string, { parts: Part[]; look?: SpecLook }> = {
  button: {
    look: { label: 'anatomy', choice: { emphasis: 'primary', size: 'lg', icon: 'trailing' } },
    parts: [
      P('container', 'Container', true, ['height.*', 'padding.*', 'radius', 'border-width', 'primary.background*', 'secondary.background*', 'secondary.border', 'tertiary.background-hover', 'danger.background*', 'disabled.background', 'transition']),
      P('label', 'Label', true, ['font-size.*', 'line-height.*', 'font-family', 'font-weight', 'primary.label', 'secondary.label*', 'tertiary.label*', 'danger.label', 'disabled.label'], 'Up to 30 characters; wraps, never truncates'),
      P('icon', 'Icon', false, ['icon-size.*', 'gap'], 'Leading or trailing, from the icon set'),
      focus(),
    ],
  },
  'icon-button': {
    look: { label: 'anatomy', choice: { emphasis: 'secondary', size: 'lg' } },
    parts: [
      P('container', 'Container', true, ['size.*', 'radius', 'border-width', 'primary.background*', 'secondary.border', 'secondary.background-hover', 'tertiary.background-hover', 'disabled.background', 'transition'], 'Square'),
      P('icon', 'Icon', true, ['icon.*', 'primary.icon', 'secondary.icon', 'tertiary.icon*', 'disabled.icon']),
      P('name', 'Name', true, [], 'Announced by screen readers and shown as a tooltip; never visible text', false),
      focus(),
    ],
  },
  link: {
    look: { label: 'anatomy', choice: { context: 'standalone', external: 'yes' } },
    parts: [
      P('text', 'Link text', true, ['color*', 'underline*', 'weight-standalone', 'text-size', 'text-line-height', 'font-family'], 'Underlined in text, so color isn’t the only cue'),
      P('icon', 'Icon', 'Standalone and external links', ['icon', 'gap'], 'An arrow on standalone links; the external icon when it leaves the site'),
      focus(),
    ],
  },
  'text-field': { parts: field(P('placeholder', 'Value or placeholder', true, ['value', 'value-size', 'value-line-height'], 'A placeholder is an example, never the label')) },
  select: {
    parts: [
      ...field(P('value', 'Chosen option', true, ['value', 'value-size', 'value-line-height'])),
      P('chevron', 'Chevron', true, ['chevron*'], 'Shows that it opens'),
      P('menu', 'Option list', 'When open', ['menu.*', 'option-*'], 'Shown in the Open state, on a floating surface', false),
    ],
  },
  checkbox: { parts: toggle('Check mark') },
  radio: { parts: toggle('Dot') },
  search: {
    look: { label: 'anatomy', choice: { size: 'lg', button: 'icon' } },
    parts: [
      P('label', 'Label', 'Large size only', [], 'In the value text style; on the medium size the name is announced only'),
      P('field', 'Field', true, ['height.*', 'radius', 'padding', 'border*', 'background']),
      P('icon', 'Search icon', true, ['icon', 'icon-size', 'gap']),
      P('placeholder', 'Value or placeholder', true, ['placeholder', 'value', 'value-size', 'value-line-height']),
      P('button', 'Search button', 'With a search button', [], 'An icon button inside the field'),
      focus(),
    ],
  },
  hero: {
    look: { label: 'anatomy', choice: { layout: 'split', surface: 'light' } },
    parts: [
      P('surface', 'Surface', true, ['surface.*', 'padding-*', 'column-gap']),
      P('eyebrow', 'Eyebrow', false, ['eyebrow.*', 'eyebrow-size', 'eyebrow-line-height']),
      P('heading', 'Heading', true, ['heading.*', 'heading-family', 'heading-weight', 'heading-size', 'heading-line-height'], 'The page’s h1 on landing pages; up to 60 characters'),
      P('text', 'Supporting text', false, ['text.*', 'text-family', 'text-size', 'text-line-height', 'text-width']),
      P('actions', 'Actions', false, ['actions-gap', 'on-dark.*', 'focus.ring-dark'], 'Up to two: Buttons, a form or a Data Callout'),
      P('disclaimer', 'Disclaimer', false, [], 'In the eyebrow style: “Actor portrayal”'),
      P('media', 'Media', false, ['media-*'], 'Image or illustration; above the text on mobile'),
    ],
  },
  card: {
    look: { label: 'anatomy', choice: { type: 'content' } },
    parts: [
      P('container', 'Container', true, ['background', 'border', 'border-width', 'radius', 'padding', 'shadow-hover', 'accent*'], 'The Feature type adds a brand line across the top'),
      P('media', 'Media', false, [], 'Image or icon'),
      P('label', 'Label', false, ['label', 'label-size', 'label-line-height']),
      P('title', 'Title', true, ['title*'], 'A heading at the level the page needs'),
      P('text', 'Text', false, ['text', 'text-size', 'text-line-height']),
      P('link', 'Action', false, ['link'], 'A link or a Secondary button; not used when the whole card is a link'),
      focus(),
    ],
  },
  accordion: {
    look: { label: 'anatomy', state: 'open' },
    parts: [
      P('header', 'Header', true, ['heading-hover', 'min-height', 'padding'], 'A button inside a heading'),
      P('heading', 'Header text', true, ['heading', 'heading-weight', 'heading-size', 'heading-line-height']),
      P('icon', 'Icon', true, ['icon', 'icon-size'], 'Plus when closed, minus when open'),
      P('panel', 'Panel', 'When open', ['panel', 'panel-size', 'panel-line-height', 'gap', 'transition']),
      P('divider', 'Divider', true, ['divider*'], 'The line under each section', false),
      focus(),
    ],
  },
  tabs: {
    parts: [
      P('tablist', 'Tab list', true, ['divider*', 'gap'], 'Scrolls sideways on narrow screens'),
      P('tab', 'Tab', true, ['height', 'padding', 'hover', 'pill.background', 'pill.selected', 'pill.radius']),
      P('label', 'Label', true, ['label', 'label-selected', 'pill.label-selected', 'label-size', 'label-line-height', 'weight']),
      P('indicator', 'Selected indicator', 'Underline style', ['indicator*'], 'The line under the selected tab', false),
      P('panel', 'Panel', true, [], 'Each panel starts with its own heading'),
      focus(),
    ],
  },
  table: {
    parts: [
      P('region', 'Scroll area', true, [], 'Scrolls sideways on narrow screens and takes focus so keyboards can scroll it'),
      P('caption', 'Caption', true, ['caption*'], 'Says what the table shows'),
      P('header', 'Header row', true, ['header', 'header-rule*', 'header-weight']),
      P('cells', 'Cells', true, ['cell', 'cell-size', 'cell-line-height', 'padding', 'border', 'border-width', 'stripe', 'highlight'], 'Numbers right-aligned, in tabular figures'),
      focus(),
    ],
  },
  alert: {
    look: { label: 'anatomy', choice: { tone: 'warning', dismissible: 'yes' } },
    parts: [
      P('container', 'Container', true, ['info.surface', 'success.surface', 'warning.surface', 'danger.surface', 'bar-width', 'radius', 'padding'], 'A tinted surface with a bar in the tone’s color'),
      P('icon', 'Icon', true, ['info.bar', 'success.bar', 'warning.bar', 'danger.bar', 'icon-size', 'gap'], 'One per tone, so color isn’t the only cue'),
      P('title', 'Title', false, ['title-weight']),
      P('message', 'Message', true, ['text', 'text-size', 'text-line-height']),
      P('link', 'Link', false, ['link']),
      P('close', 'Close button', 'When people can close it', ['close-size']),
      focus(),
    ],
  },
  dialog: {
    parts: overlay([
      P('close', 'Close button', true, ['close', 'close-size']),
      P('message', 'Message', false, ['text', 'text-size', 'text-line-height']),
      P('actions', 'Actions', false, ['actions-gap'], 'Up to two Buttons'),
    ], 'width.*'),
  },
  header: {
    look: { label: 'anatomy', choice: { site: 'public' } },
    parts: [
      P('bar', 'Bar', true, ['background', 'border*', 'height', 'padding-inline', 'portal.background']),
      P('logo', 'Logo', true, ['brand'], 'Named for screen readers'),
      P('nav', 'Sections', true, ['gap'], 'Up to seven'),
      P('items', 'Section link', true, ['link*', 'portal.link', 'weight']),
      P('menu', 'Menu button', 'Mobile only', ['menu-size'], 'Opens the sections over the page', false),
      focus(),
    ],
  },
  footer: {
    parts: [
      P('surface', 'Surface', true, ['background', 'padding-*', 'column-gap']),
      P('groups', 'Link groups', true, ['gap'], 'Up to four groups of six; stack on mobile'),
      P('links', 'Link', true, ['link', 'link-size', 'link-line-height', 'weight']),
      P('ae', 'Adverse event line', true, ['text'], 'The client’s approved wording'),
      P('legal', 'Legal text', true, ['legal-size', 'legal-line-height'], 'Word for word'),
      focus(),
    ],
  },
  isi: {
    look: { label: 'anatomy', choice: { placement: 'inline' } },
    parts: [
      P('surface', 'Surface', true, ['background', 'padding-*', 'radius', 'shadow']),
      P('rule', 'Top rule', true, ['rule*'], 'The heavy line across the top, the same in every brand', false),
      P('heading', 'Heading', true, ['heading-*']),
      P('indication', 'Indication', false, [], 'In the safety text style'),
      P('body', 'Safety text', true, ['text', 'text-size', 'text-line-height', 'gap'], 'Word for word; never shortened'),
      P('toggle', 'Expand button', 'Pinned tray only', ['toggle*'], 'Opens the full text in place', false),
      focus('Pinned tray: on the Expand button'),
    ],
  },
  'boxed-warning': {
    parts: [
      P('box', 'Box', true, ['background', 'border', 'border-width', 'radius', 'padding', 'gap'], 'The heavy box the label requires'),
      P('heading', 'Heading', true, ['heading-*'], 'Word for word from the label'),
      P('body', 'Warning text', true, ['text', 'text-size', 'text-line-height'], 'Word for word; never shortened'),
    ],
  },
  'safety-callout': {
    parts: [
      P('container', 'Container', true, ['surface', 'bar*', 'radius', 'padding']),
      P('icon', 'Icon', true, ['icon-size', 'gap']),
      P('heading', 'Heading', false, ['heading-weight']),
      P('body', 'Statement', true, ['text', 'text-size', 'text-line-height'], 'Word for word'),
      P('link', 'Link to the full ISI', false, ['link']),
      focus(),
    ],
  },
  references: {
    parts: [
      P('heading', 'Heading', true, ['heading', 'heading-weight']),
      P('number', 'Number', true, ['number'], 'In the order first cited'),
      P('items', 'Citation', true, ['text', 'text-size', 'text-line-height', 'gap', 'link']),
      P('divider', 'Divider', true, ['divider*', 'padding-block'], 'The line above the list', false),
      P('toggle', 'Toggle', 'Collapsed display only', ['transition'], 'Opens the list in place', false),
      focus(),
    ],
  },
  footnote: {
    parts: [
      P('marker', 'Marker', true, ['marker'], 'In the set order: *, †, ‡, §'),
      P('text', 'Note', true, ['text', 'text-size', 'text-line-height', 'gap'], 'Directly under what it qualifies'),
      focus('On a marker that links to its note'),
    ],
  },
  'data-callout': {
    look: { label: 'anatomy', choice: { surface: 'tint' } },
    parts: [
      P('surface', 'Surface', true, ['surface.*', 'padding', 'radius']),
      P('value', 'Number', true, ['value*'], 'Exactly as in the approved claim'),
      P('label', 'What it measures', true, ['label*']),
      P('source', 'Source', true, ['source*'], 'Always shown'),
    ],
  },
  'hcp-gate': {
    parts: overlay([
      P('text', 'Question', true, ['text', 'text-size', 'text-line-height']),
      P('actions', 'Answers', true, [], 'Confirm (Primary) and Leave (Secondary): both always shown'),
    ]),
  },
  'exit-notice': {
    parts: overlay([
      P('text', 'Notice', true, ['text', 'text-size', 'text-line-height']),
      P('destination', 'Destination', true, ['destination'], 'Where the link goes'),
      P('actions', 'Choices', true, ['transition'], 'Stay (Secondary) and Continue (Primary)'),
    ]),
  },
};

const look = (choice: Record<string, string>, content: Record<string, string> = {}, state?: SpecLook['state']): SpecLook => ({ label: '', choice, content, ...(state ? { state } : {}) });

export const GUIDANCE: Record<string, Guidance[]> = {
  button: [
    {
      title: 'One Primary button per region',
      do: { looks: [look({ emphasis: 'primary' }, { label: 'Download the PI' }), look({ emphasis: 'secondary' }, { label: 'See dosing' })], why: 'The main action stands out; the other is Secondary.' },
      dont: { looks: [look({ emphasis: 'primary' }, { label: 'Download the PI' }), look({ emphasis: 'primary' }, { label: 'See dosing' })], why: 'Two Primary buttons compete: people can’t tell which action matters.' },
    },
    {
      title: 'Start the label with a verb',
      do: { looks: [look({ emphasis: 'primary' }, { label: 'Request a sample' })], why: 'Says what happens when people press it.' },
      dont: { looks: [look({ emphasis: 'primary' }, { label: 'Click here' })], why: '“Click here” says nothing out of context, and screen reader users often list buttons out of context.' },
    },
  ],
  'text-field': [
    {
      title: 'Keep the label visible',
      do: { looks: [look({}, { label: 'Email address', placeholder: 'name@example.com', hint: '' })], why: 'The label stays while people type; the placeholder is only an example.' },
      dont: { looks: [look({}, { label: '', placeholder: 'Email address', hint: '' })], why: 'A placeholder as the label disappears as soon as people type, and its contrast is lower.' },
    },
    {
      title: 'Say how to fix an error',
      do: { looks: [look({}, { label: 'Email address', hint: '', placeholder: 'name', error: 'Enter an email address with an @, like name@example.com' }, 'error')], why: 'Says what is wrong and how to fix it, next to the field.' },
      dont: { looks: [look({}, { label: 'Email address', hint: '', placeholder: 'name', error: 'Invalid input' }, 'error')], why: 'People can see something is wrong, but not what to do.' },
    },
  ],
  isi: [
    {
      title: 'The approved text, word for word',
      do: { looks: [look({ placement: 'inline' })], why: 'The approved heading and the full approved text, at body size.' },
      dont: { looks: [look({ placement: 'inline' }, { heading: 'Safety info', indication: '', body: '[Approved text cut short to fit the layout]…' })], why: 'Renamed and shortened. Safety text is never edited or truncated; the layout makes room for it.' },
    },
    {
      title: 'Spell out the heading in the pinned tray',
      do: { looks: [look({ placement: 'pinned' })], why: 'The closed tray still says what it holds, so everyone knows safety information is there.' },
      dont: { looks: [look({ placement: 'pinned' }, { heading: 'ISI' })], why: 'Patients don’t know the abbreviation, and screen readers read it as letters or a word.' },
    },
  ],
};
