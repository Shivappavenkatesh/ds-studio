/**
 * The pharma components of the first release, after ISI (specs.ts): safety, evidence and access. Every one needs the
 * client's MLR reviewer to reach Stable. Safety text is never written or shortened here: fields that hold it have no
 * maximum, and samples use obvious placeholders.
 */
import { focusTokens, off, on, pair, t, textTokens, type Spec } from './specKit.ts';

const page = t('page', 'role.color.surface-page', 'color', 'The surface it sits on, for the contrast checks');
const font = t('font-family', 'role.font.family.text', 'fontFamily', 'Typeface');
const strong = (name = 'heading-weight') => t(name, 'role.font.weight.strong', 'fontWeight', 'Weight of headings and labels');
const offAll = (why: string) => (['hover', 'focus', 'pressed', 'disabled', 'error'] as const).map((id) => off(id, why));
const locked = (what: string): Spec['flex'] => [
  { level: 'locked', what },
  { level: 'choose', what: 'Nothing' },
  { level: 'fill', what: 'The client’s approved text, word for word' },
  { level: 'extend', what: 'None. Any change goes through the client’s MLR review, never an exception.' },
];
const approvedText = (id: string, label: string, note: string) => ({ id, label, type: 'rich text' as const, required: true, note: `${note} Approved wording, word for word. No maximum: never shortened.` });

// ---------------------------------------------------------------- Safety
const BOXED_WARNING: Spec = {
  id: 'boxed-warning', uid: 'ds.boxed-warning', name: 'Boxed Warning', group: 'Pharma: safety', layer: 'pharma', kinds: ['safety'], roles: ['boxed-warning'], canvas: 'page',
  purpose: 'Shows the boxed warning from the prescribing information, as the label requires.',
  freedom: 'None: its look and text are set by the label.',
  flex: locked('Box, rule width, type, order, colors. The same in every brand.'),
  choices: [],
  fields: [
    { id: 'heading', label: 'Heading', type: 'text', required: true, max: 120, note: 'The label’s heading, word for word: “WARNING: …”.' },
    approvedText('body', 'Warning text', 'The boxed warning as it appears in the label.'),
  ],
  slots: [{ id: 'text', label: 'Warning text', approved: ['The boxed warning from the label, word for word'], max: 1, note: 'DS Studio never writes, edits or shortens it.' }],
  states: [on('default', 'A heavy black box around the heading and text', ['border', 'text']), ...offAll('Doesn’t apply: not interactive, never hidden or collapsed.')],
  sizes: [],
  keyboard: [{ keys: 'None', does: 'Nothing in it takes focus; screen readers read it in page order' }],
  tokens: [
    t('background', 'role.color.surface-page', 'color', 'Background, in every brand'),
    t('border', 'role.color.border-safety', 'color', 'The box'),
    t('border-width', 'role.border-width.safety', 'dimension', 'Box thickness'),
    t('radius', 'role.radius.safety', 'dimension', 'Square corners'),
    t('text', 'role.color.text-primary', 'color', 'Heading and text'),
    t('padding', 'role.space.inset.lg', 'dimension', 'Inner padding'),
    t('gap', 'role.space.stack.sm', 'dimension', 'Between heading and paragraphs'),
    strong(),
    ...textTokens('heading', 'body-large', 'Heading'),
    ...textTokens('text', 'body', 'Warning text: body size, never legal size'),
    font,
  ],
  pairs: [pair('Warning text', 'text', 'background', 4.5, 'Default'), pair('Box', 'border', 'background', 3, 'Default')],
  targets: [],
  limits: ['Shown before other content on the pages the label requires', 'Text word for word from the label', 'Never in an accordion, a tab or a tray'],
  behavior: ['A <section> with a heading, named by it (aria-labelledby).', 'Long words break; nothing is truncated, also with text at 200%.'],
  mlr: true,
};

const SAFETY_CALLOUT: Spec = {
  id: 'safety-callout', uid: 'ds.safety-callout', name: 'Safety Callout', group: 'Pharma: safety', layer: 'pharma', kinds: ['safety'], roles: ['callout'], canvas: 'inline',
  purpose: 'Puts a short, approved safety statement next to the claim it belongs to.',
  freedom: 'None in structure: only the approved statement goes in.',
  flex: locked('Bar, icon, type, colors. The same in every brand.'),
  choices: [],
  fields: [
    { id: 'heading', label: 'Heading', type: 'text', required: false, max: 60, note: 'Such as “Important safety consideration”.' },
    approvedText('body', 'Statement', 'The approved statement.'),
  ],
  slots: [{ id: 'link', label: 'Link', approved: ['Link to the full ISI', 'Nothing'], max: 1, note: 'Points to the full safety information on the page.' }],
  states: [
    on('default', 'Warning bar and icon on a light warning surface', ['surface', 'bar', 'text']),
    on('focus', 'Focus ring on its link to the full ISI', ['focus.ring', 'focus.width']),
    ...(['hover', 'pressed', 'disabled', 'error'] as const).map((id) => off(id, 'Doesn’t apply: not interactive, never hidden.')),
  ],
  sizes: [],
  keyboard: [{ keys: 'Tab', does: 'Moves to its link to the full ISI, if it has one' }],
  tokens: [
    t('surface', 'role.color.status-warning-bg', 'color', 'Background'),
    t('bar', 'role.color.border-safety', 'color', 'Bar on the left and icon: the safety color, not the brand'),
    t('bar-width', 'role.border-width.safety', 'dimension', 'Bar thickness'),
    t('text', 'role.color.text-primary', 'color', 'Heading and statement'),
    t('link', 'role.color.text-primary', 'color', 'Link to the full ISI: underlined'),
    t('radius', 'role.radius.safety', 'dimension', 'Square corners'),
    t('padding', 'role.space.inset.md', 'dimension', 'Inner padding'),
    t('gap', 'role.space.inline.sm', 'dimension', 'Between icon and text'),
    t('icon-size', 'role.icon.md', 'dimension', 'Icon size'),
    strong(),
    ...textTokens('text', 'body', 'Statement: body size, never legal size'),
    font,
    t('focus.ring', 'role.color.action-primary', 'color', 'Focus ring: the core color, the same in every brand'),
    t('focus.width', 'role.focus.width', 'dimension', 'Focus ring width'),
  ],
  pairs: [
    pair('Statement', 'text', 'surface', 4.5, 'Default'),
    pair('Bar and icon', 'bar', 'surface', 3, 'Default'),
    pair('Focus ring', 'focus.ring', 'surface', 3, 'Focus'),
  ],
  limits: ['Next to the claim it qualifies, never further down the page', 'Never replaces the ISI: the full ISI is still on the page', 'Statement word for word'],
  targets: [],
  behavior: ['An <aside> named by its heading. The icon is aria-hidden; “Safety:” is in the text for screen readers.'],
  mlr: true,
};

// ---------------------------------------------------------------- Evidence
const REFERENCES: Spec = {
  id: 'references', uid: 'ds.references', name: 'References', group: 'Pharma: evidence', layer: 'pharma', kinds: ['references'], roles: ['list'], canvas: 'inline',
  purpose: 'Lists the sources of a page’s claims, numbered in the order they are cited.',
  freedom: 'Low: the format of a citation is set.',
  flex: [
    { level: 'locked', what: 'Numbering, type, spacing, colors' },
    { level: 'choose', what: 'Open, or collapsed behind “References” on long pages' },
    { level: 'fill', what: 'Citations from the client’s approved reference list' },
    { level: 'extend', what: 'None: changes go through MLR' },
  ],
  choices: [{ id: 'display', label: 'Display', default: 'open', options: [
    { id: 'open', label: 'Open', use: 'Default', covers: ['list'] },
    { id: 'collapsed', label: 'Collapsed', use: 'Long lists; opens in place' },
  ] }],
  fields: [
    { id: 'heading', label: 'Heading', type: 'text', required: true, max: 30, note: '“References”.' },
    { id: 'items', label: 'Citations', type: 'rich text', required: true, note: 'From the approved list, in citation order.' },
  ],
  slots: [],
  states: [
    on('default', 'Numbered list in small text', ['text', 'number']),
    on('hover', 'Links in citations underline', ['link']),
    on('focus', 'Focus ring on links and on the toggle when collapsed', ['focus.ring', 'focus.width']),
    off('pressed', 'Doesn’t apply.'),
    off('disabled', 'Doesn’t apply.'),
    off('error', 'Doesn’t apply.'),
    on('open', 'Collapsed list opens in place', ['transition']),
  ],
  sizes: [],
  keyboard: [
    { keys: 'Tab', does: 'Moves through the toggle and any links in citations' },
    { keys: 'Enter or Space', does: 'Opens or closes a collapsed list' },
  ],
  tokens: [
    t('text', 'role.color.text-muted', 'color', 'Citations'),
    t('heading', 'role.color.text-primary', 'color', 'Heading'),
    t('number', 'role.color.text-primary', 'color', 'Citation numbers'),
    t('link', 'role.color.action-primary', 'color', 'Links in citations'),
    t('divider', 'role.color.border-default', 'color', 'Line above the list'),
    t('divider-width', 'role.border-width.default', 'dimension', 'Line width'),
    t('gap', 'role.space.stack.xs', 'dimension', 'Between citations'),
    t('padding-block', 'role.space.stack.md', 'dimension', 'Space above'),
    t('transition', 'role.motion.expand', 'transition', 'Opening; instant with reduced motion'),
    strong(),
    ...textTokens('text', 'small', 'Citations'),
    font,
    page,
    ...focusTokens(),
  ],
  pairs: [
    pair('Citations', 'text', 'page', 4.5, 'Default'),
    pair('Heading', 'heading', 'page', 4.5, 'Default'),
    pair('Links', 'link', 'page', 4.5, 'Default'),
    pair('Focus ring', 'focus.ring', 'page', 3, 'Focus'),
  ],
  targets: [],
  limits: ['Numbered in the order they are first cited', 'Small text, never legal size', 'Every number cited on the page is in the list'],
  behavior: ['An <ol> under a heading. Each citation has an id so the markers in the text link to it.', 'Collapsed: a <button aria-expanded>; the list is still in the page for search and print.'],
  mlr: true,
};

const FOOTNOTE: Spec = {
  id: 'footnote', uid: 'ds.footnote', name: 'Footnote', group: 'Pharma: evidence', layer: 'pharma', kinds: ['references'], roles: ['footnote'], canvas: 'inline',
  purpose: 'Qualifies a claim, a chart or a table: abbreviations, study details, symbols.',
  freedom: 'Low: the marker and its note look the same everywhere.',
  flex: locked('Symbols, type, spacing, colors'),
  choices: [],
  fields: [
    { id: 'marker', label: 'Marker', type: 'text', required: true, max: 3, note: 'A symbol in the set order: *, †, ‡, §, then doubled.' },
    approvedText('text', 'Note', 'The approved footnote.'),
  ],
  slots: [],
  states: [
    on('default', 'Marker in the text, note below in small text', ['text', 'marker']),
    on('focus', 'Markers that link to their note show the focus ring', ['focus.ring', 'focus.width']),
    ...(['hover', 'pressed', 'disabled', 'error'] as const).map((id) => off(id, 'Doesn’t apply.')),
  ],
  sizes: [],
  keyboard: [{ keys: 'Tab and Enter', does: 'A linked marker moves to its note, and the note links back' }],
  tokens: [
    t('text', 'role.color.text-muted', 'color', 'Note'),
    t('marker', 'role.color.text-primary', 'color', 'Marker in the text'),
    t('gap', 'role.space.stack.xs', 'dimension', 'Between notes'),
    ...textTokens('text', 'small', 'Note'),
    font,
    page,
    ...focusTokens(),
  ],
  pairs: [pair('Note', 'text', 'page', 4.5, 'Default'), pair('Marker', 'marker', 'page', 4.5, 'Default'), pair('Focus ring', 'focus.ring', 'page', 3, 'Focus')],
  targets: [],
  limits: ['Directly under what it qualifies', 'Symbols in the set order on every page', 'Small text, never legal size'],
  behavior: ['The marker is a <sup>; a linked marker is an <a> to the note’s id with a name (“Footnote 1”).'],
  mlr: true,
};

const DATA_CALLOUT: Spec = {
  id: 'data-callout', uid: 'ds.data-callout', name: 'Data Callout', group: 'Pharma: evidence', layer: 'pharma', kinds: ['clinical'], roles: ['endpoint-stat'], canvas: 'inline',
  purpose: 'Highlights one result from a study, with its source.',
  freedom: 'Low: a result always shows with its context and source.',
  flex: [
    { level: 'locked', what: 'Type, spacing, colors; the source is always shown' },
    { level: 'choose', what: 'Surface: plain or tinted' },
    { level: 'fill', what: 'The number, what it measures, and the reference marker, from approved claims' },
    { level: 'extend', what: 'A chart is a separate component on the backlog' },
  ],
  choices: [{ id: 'surface', label: 'Surface', default: 'plain', options: [
    { id: 'plain', label: 'Plain', use: 'Default', covers: ['endpoint-stat'] },
    { id: 'tint', label: 'Tinted', use: 'Inside a hero or next to a chart' },
  ] }],
  fields: [
    { id: 'value', label: 'Number', type: 'text', required: true, max: 12, note: 'Exactly as in the approved claim: “47%”.' },
    { id: 'label', label: 'What it measures', type: 'text', required: true, max: 120, note: 'Approved wording, with the comparison.' },
    { id: 'source', label: 'Source', type: 'text', required: true, max: 160, note: 'Study name and reference marker.' },
  ],
  slots: [],
  states: [on('default', 'Large number in the brand color above its label and source', ['value', 'label', 'source']), ...offAll('Doesn’t apply: not interactive.')],
  sizes: [],
  keyboard: [{ keys: 'None', does: 'Nothing in it takes focus; it reads as number, label, source' }],
  tokens: [
    t('value', 'role.color.action-primary', 'color', 'The number'),
    t('label', 'role.color.text-primary', 'color', 'What it measures'),
    t('source', 'role.color.text-muted', 'color', 'Source'),
    t('surface.plain', 'role.color.surface-page', 'color', 'Plain surface'),
    t('surface.tint', 'role.color.fill-accent', 'color', 'Tinted surface'),
    t('padding', 'role.space.inset.md', 'dimension', 'Inner padding'),
    t('gap', 'role.space.stack.xs', 'dimension', 'Between number, label and source'),
    t('radius', 'role.radius.card', 'dimension', 'Corners of the tinted surface'),
    t('value-family', 'role.font.body', 'fontFamily', 'Number typeface'),
    strong('value-weight'),
    ...textTokens('value', 'display', 'Number'),
    ...textTokens('label', 'body', 'Label'),
    ...textTokens('source', 'small', 'Source'),
    font,
  ],
  pairs: [
    pair('Number', 'value', 'surface.plain', 3, 'Plain'),
    pair('Label', 'label', 'surface.plain', 4.5, 'Plain'),
    pair('Source', 'source', 'surface.plain', 4.5, 'Plain'),
    pair('Number on tint', 'value', 'surface.tint', 3, 'Tinted'),
    pair('Label on tint', 'label', 'surface.tint', 4.5, 'Tinted'),
    pair('Source on tint', 'source', 'surface.tint', 4.5, 'Tinted'),
  ],
  targets: [],
  limits: ['One result per callout', 'Never without its label and source', 'Numbers exactly as in the approved claim'],
  behavior: ['The number, label and source are one block, read in that order; the number isn’t a heading.'],
  mlr: true,
};

// ---------------------------------------------------------------- Access
const HCP_GATE: Spec = {
  id: 'hcp-gate', uid: 'ds.hcp-gate', name: 'HCP Gate', group: 'Pharma: access', layer: 'pharma', kinds: ['hcp-gate'], canvas: 'page',
  purpose: 'Asks visitors to confirm they are a healthcare professional before HCP content.',
  freedom: 'None in structure: the question and both answers are required.',
  flex: [
    { level: 'locked', what: 'Scrim, surface, both answers, their order and emphasis' },
    { level: 'choose', what: 'Nothing' },
    { level: 'fill', what: 'The client’s approved question and answer labels' },
    { level: 'extend', what: 'None: changes go through MLR' },
  ],
  choices: [],
  fields: [
    { id: 'title', label: 'Title', type: 'text', required: true, max: 60, note: '“This site is for US healthcare professionals”: approved wording.' },
    { id: 'text', label: 'Question', type: 'text', required: true, max: 200, note: 'Approved wording.' },
    { id: 'yes', label: 'Confirm label', type: 'text', required: true, max: 40, note: '“I am a healthcare professional”.' },
    { id: 'no', label: 'Leave label', type: 'text', required: true, max: 40, note: '“Take me to the patient site”: never just “No”.' },
  ],
  slots: [],
  states: [
    on('default', 'Surface over a scrim; Confirm is Primary, Leave is Secondary', ['surface', 'scrim']),
    on('focus', 'Focus starts on the title; both buttons show the focus ring', ['focus.ring']),
    ...(['hover', 'pressed', 'disabled', 'error'] as const).map((id) => off(id, 'Doesn’t apply to the gate itself: its buttons carry their own states.')),
    on('open', 'Shown before HCP content; the page behind can’t be used', ['scrim']),
  ],
  sizes: [],
  keyboard: [
    { keys: 'Tab and Shift+Tab', does: 'Move between the two answers only' },
    { keys: 'Escape', does: 'Same as Leave: takes people to the patient site' },
  ],
  tokens: [
    t('scrim', 'role.color.overlay-scrim', 'color', 'Covers the page behind'),
    t('surface', 'role.color.surface-page', 'color', 'Background'),
    t('radius', 'role.radius.card', 'dimension', 'Corner radius'),
    t('shadow', 'role.elevation.overlay', 'shadow', 'Shadow'),
    t('padding', 'role.space.inset.2xl', 'dimension', 'Inner padding'),
    t('gap', 'role.space.stack.md', 'dimension', 'Between title, question and answers'),
    t('width', 'role.layout.container-narrow', 'dimension', 'Width'),
    t('title', 'role.color.text-primary', 'color', 'Title'),
    t('text', 'role.color.text-primary', 'color', 'Question'),
    t('title-family', 'role.font.body', 'fontFamily', 'Title typeface'),
    strong('title-weight'),
    ...textTokens('title', 'heading-3', 'Title'),
    ...textTokens('text', 'body', 'Question'),
    font,
    ...focusTokens(),
  ],
  pairs: [pair('Title', 'title', 'surface', 4.5, 'Default'), pair('Question', 'text', 'surface', 4.5, 'Default'), pair('Focus ring', 'focus.ring', 'surface', 3, 'Focus')],
  targets: [],
  limits: ['Both answers always shown', 'Leaving is never hidden or made hard to find', 'Remembered for the visit, never for longer without consent'],
  behavior: ['A modal <dialog> named by its title. The answers are Buttons: Primary and Secondary.', 'Shown once per visit; the answer is kept for the visit only.'],
  mlr: true,
};

const EXIT_NOTICE: Spec = {
  id: 'exit-notice', uid: 'ds.exit-notice', name: 'Exit-Site Notice', group: 'Pharma: access', layer: 'pharma', kinds: ['modal'], roles: ['exit'], canvas: 'page',
  purpose: 'Tells people they are leaving the brand’s site before an external link opens.',
  freedom: 'None in structure: the notice and both choices are required.',
  flex: [
    { level: 'locked', what: 'Scrim, surface, both choices, their order' },
    { level: 'choose', what: 'Nothing' },
    { level: 'fill', what: 'The client’s approved notice; the destination is filled in by the link' },
    { level: 'extend', what: 'None: changes go through MLR' },
  ],
  choices: [],
  fields: [
    { id: 'title', label: 'Title', type: 'text', required: true, max: 60, note: '“You are leaving this site”: approved wording.' },
    { id: 'text', label: 'Notice', type: 'text', required: true, max: 300, note: 'Approved wording: who runs the other site and that the client isn’t responsible for it.' },
    { id: 'continue', label: 'Continue label', type: 'text', required: true, max: 30, note: '“Continue”.' },
    { id: 'cancel', label: 'Stay label', type: 'text', required: true, max: 30, note: '“Stay on this site”.' },
  ],
  slots: [],
  states: [
    on('default', 'Surface over a scrim, showing where the link goes', ['surface', 'scrim', 'destination']),
    on('focus', 'Focus starts on the title; both buttons show the focus ring', ['focus.ring']),
    ...(['hover', 'pressed', 'disabled', 'error'] as const).map((id) => off(id, 'Doesn’t apply to the notice itself: its buttons carry their own states.')),
    on('open', 'Opens when an external link is followed', ['scrim', 'transition']),
  ],
  sizes: [],
  keyboard: [
    { keys: 'Tab and Shift+Tab', does: 'Move between Stay and Continue only' },
    { keys: 'Escape', does: 'Same as Stay; focus returns to the link' },
  ],
  tokens: [
    t('scrim', 'role.color.overlay-scrim', 'color', 'Covers the page behind'),
    t('surface', 'role.color.surface-page', 'color', 'Background'),
    t('radius', 'role.radius.card', 'dimension', 'Corner radius'),
    t('shadow', 'role.elevation.overlay', 'shadow', 'Shadow'),
    t('padding', 'role.space.inset.lg', 'dimension', 'Inner padding'),
    t('gap', 'role.space.stack.md', 'dimension', 'Between title, notice and choices'),
    t('width', 'role.layout.container-narrow', 'dimension', 'Width'),
    t('title', 'role.color.text-primary', 'color', 'Title'),
    t('text', 'role.color.text-primary', 'color', 'Notice'),
    t('destination', 'role.color.text-muted', 'color', 'Where the link goes'),
    t('title-family', 'role.font.body', 'fontFamily', 'Title typeface'),
    strong('title-weight'),
    ...textTokens('title', 'heading-3', 'Title'),
    ...textTokens('text', 'body', 'Notice'),
    t('transition', 'role.motion.dialog', 'transition', 'Opening; a fade only with reduced motion'),
    font,
    ...focusTokens(),
  ],
  pairs: [
    pair('Title', 'title', 'surface', 4.5, 'Default'),
    pair('Notice', 'text', 'surface', 4.5, 'Default'),
    pair('Destination', 'destination', 'surface', 4.5, 'Default'),
    pair('Focus ring', 'focus.ring', 'surface', 3, 'Focus'),
  ],
  targets: [],
  limits: ['Every link that leaves the brand’s sites opens it', 'Shows the destination', 'Staying is as easy as continuing'],
  behavior: ['A modal <dialog> named by its title. Stay is Secondary, Continue is Primary.', 'Continue opens the link; Stay and Escape close the notice and return focus to the link.'],
  mlr: true,
};

export const PHARMA_SPECS: Spec[] = [BOXED_WARNING, SAFETY_CALLOUT, REFERENCES, FOOTNOTE, DATA_CALLOUT, HCP_GATE, EXIT_NOTICE];
