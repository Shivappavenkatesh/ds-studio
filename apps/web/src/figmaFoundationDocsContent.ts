/**
 * Foundations documentation, slice 4: Content (CT00 voice, tone and writing mechanics, CT01 regulatory copy patterns)
 * and Imagery (IM00 ratios, crops and corners, IM01 photography, text on images and alt text). Laid out like the other
 * foundation pages and drawn by the same ensureDocPage op. Copy specimens use the library's text styles, image samples
 * use the card radius variable and the Icon components, so they follow the brand. Pure, no DOM.
 */

import type { ColorRef, FrameSpec, NodeSpec, RadiusRef } from './figmaComponents.ts';
import { contrast, type Cell } from './figmaRecipes.ts';
import { INK, LINE, MUTED, W, C, cssVar, fr, plain, styled, txt, widthFor, type DocFrame, type DocPage } from './figmaFoundationDocs.ts';
import { card, code, lit, mono, pair, rules } from './figmaFoundationDocsLayout.ts';

export interface ContentCtx {
  /** Semantic colors by name, as resolved in the first brand. */
  color: Record<string, string>;
  /** The product name used in examples. */
  product: string;
  /** Text style names in the layout the specimens are drawn in (Desktop), by type token (`heading.1`), with px size and line height. */
  type: Record<string, { style: string; px: number; lh: number }>;
  /** The layout the specimens are drawn in. */
  layout: string;
  /** Characters per line the text container holds. */
  measure: number;
  ratios: { name: string; label: string; css: string; w: number; h: number; use: string }[];
  /** The card radius (Shape radius/card); images inside cards take it. */
  cardRadius: number;
  icons: string;
  pages: { content: string; imagery: string };
}

const cardRadius = (value: number): RadiusRef => ({ collection: 'Shape', name: 'radius/card', value });
const tone = (ratio: number, need = 4.5): Cell => ({ text: `${ratio.toFixed(1)}:1 · ${ratio >= need ? 'passes' : 'fails'}`, tone: ratio >= need ? 'ok' : 'bad' });

export function contentDocs(x: ContentCtx): DocPage[] {
  const c = (name: string) => C(name, x.color[name] ?? '#FF00FF');
  const band = c('surface/brand-dark');
  const accent = c('action/primary-hover-on-dark');
  return [contentPage(x, c, band, accent), imageryPage(x, c, band, accent)];
}

// ---------------------------------------------------------------- content
function contentPage(x: ContentCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Content · ';
  const P = x.product;
  const st = (token: string) => x.type[token]?.style ?? '';
  const say = (text: string, token: string, w: number, fill: ColorRef = c('text/primary')): NodeSpec => styled(text, st(token), fill, w);
  const cw = widthFor(2) - 40;

  // CT00 · the same message for each audience.
  const voice = (title: string, eyebrow: string, heading: string, body: string, cta: string): NodeSpec => card(title, widthFor(2), [
    txt(eyebrow, 11, 700, MUTED),
    say(heading, 'heading.3', cw),
    say(body, 'body', cw, c('text/muted')),
    fr({ name: 'Button', dir: 'H', pad: [10, 16, 10, 16], fill: c('action/primary'), radius: { collection: 'Shape', name: 'radius/control', value: 4 }, children: [txt(cta, 13, 700, c('action/on-primary'))] }),
  ]);
  const LIMITS: [string, string, string, string][] = [
    ['Display headline', 'display', 'Up to 40 characters', 'Care, simplified'],
    ['Page heading', 'heading.1', 'Up to 60 characters', `How ${P} works`],
    ['Section heading', 'heading.2', 'Up to 60 characters; a statement, not a teaser', 'What to expect at your first visit'],
    ['Body paragraph', 'body', `Up to 3 sentences; lines of about ${x.measure} characters (the text container)`, 'Your nurse calls within two days to set a time that works for you.'],
    ['Button', 'body', '1 to 3 words, up to 24 characters; starts with a verb', 'Find a doctor'],
    ['Link', 'body', 'Says where it goes; never “click here” or “learn more” alone', 'Read the dosing guide'],
    ['Caption', 'small', 'Up to 2 lines; says what the image shows', 'A nurse shows a patient the injection pen. Actor portrayal.'],
    ['Footnote, reference', 'legal', 'No limit; set in full', '1. Data on file. Study 301, 2026.'],
  ];
  const MECHANICS: [string, string, string, string][] = [
    ['Capitals', 'Sentence case everywhere: headings, buttons, tabs, menus', 'Talk to your doctor', 'Talk To Your Doctor'],
    ['Numbers', 'Numerals for every number; % with no space; ranges with an en dash', '3 in 4 people · 45% · 2–4 weeks', 'Three out of four people · 45 %'],
    ['Dates', 'Month spelled out, so readers in every country read it the same way', 'March 12, 2027', '03/12/27'],
    ['Abbreviations', 'Spelled out on first use on each page, then shortened', 'healthcare provider (HCP)', 'HCP (on first use)'],
    ['Trademarks', '® or ™ on the first prominent use on each page, not on every mention', `${P}® then ${P}`, `${P}® on every line`],
    ['Exclamation marks', 'Never in claims, safety or medical copy', 'Fewer flares in 12 weeks.', 'Fewer flares in 12 weeks!'],
    ['Symptoms and conditions', 'People first: the person, then the condition', 'people living with psoriasis', 'psoriasis sufferers'],
  ];
  const overview: DocFrame = {
    name: `${prefix}CT00 Voice, tone & writing`,
    kicker: 'Foundations / Content',
    title: 'Voice, tone & writing',
    intro: 'One voice across every brand: clear, accurate and kind. Tone shifts with the reader. A patient and a prescriber get the same facts in different words.',
    sections: [
      { title: 'Principles', blocks: [{ k: 'nodes', node: rules([
        ['Clear first', 'Short words, short sentences, one idea per paragraph. If a reader has to look it up, rewrite it.'],
        ['Accurate & balanced', 'Every claim is approved, referenced and shown with its risks. Copy never goes further than the data.'],
        ['Human, not clinical', 'Talk to the reader as “you”. Explain what a result means for their day, not only the number.'],
        ['Consistent', 'The same thing has the same name on every page, in every component and in every email.'],
      ], 2) }] },
      { title: 'Tone by audience', aside: `Specimens set in ${x.layout} text styles`, intro: 'Same message, two readers.', blocks: [
        { k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [
          voice('Patients & caregivers', 'FOR PATIENTS', 'Fewer flares, so you can plan your week', 'In studies, most people had fewer flares after 12 weeks. Ask your doctor if it could help you.', 'Find a doctor'),
          voice('Healthcare professionals', 'FOR US HEALTHCARE PROFESSIONALS', 'Reduced flare rate at week 12', 'Primary endpoint met: flare rate reduced versus placebo at week 12 (p<0.001).¹ See full Prescribing Information.', 'View the data'),
        ] }) },
        { k: 'table', columns: ['Audience', 'Sounds', 'Reading level', 'Terms', 'Numbers'], widths: [200, 260, 160, 260, W - 880], rows: [
          ['Patients & caregivers', 'Warm, plain, encouraging; never promises', 'US grade 6 to 8', 'Everyday words; medical terms explained once', 'Natural frequencies: “3 in 4 people”'],
          ['Healthcare professionals', 'Precise, evidence-led, concise', 'Professional', 'Clinical terms, generic names, study names', 'Endpoints, p-values and confidence intervals'],
        ] },
      ] },
      { title: 'Length', aside: `${x.layout} text styles`, intro: 'Limits keep copy inside its component on every layout. Past them, text wraps badly on Mobile or pushes the safety information down.', blocks: [{ k: 'table', columns: ['Element', 'Text style', 'Limit', 'Example'], widths: [180, 180, 400, W - 760], rows: LIMITS.map(([el, tk, lim, ex]) => [el, mono(st(tk)), lim, ex]) }] },
      { title: 'Mechanics', blocks: [{ k: 'table', columns: ['Topic', 'Rule', 'Write', 'Not'], widths: [180, 420, 260, W - 860], rows: MECHANICS.map(([t, r, ok, no]) => [t, r, { text: ok, tone: 'ok' }, { text: no, tone: 'bad' }]) }] },
      { title: 'Do & don’t', blocks: [{ k: 'nodes', node: fr({ dir: 'V', gap: 16, children: [
        fr({ dir: 'H', gap: 16, cross: 'MIN', children: [
          pair(true, 'say what the button does', fr({ dir: 'H', gap: 8, children: ['Find a doctor', 'Download the guide'].map((t) => fr({ dir: 'H', pad: [10, 16, 10, 16], fill: c('action/primary'), radius: { collection: 'Shape', name: 'radius/control', value: 4 }, children: [txt(t, 13, 700, c('action/on-primary'))] })) }), 'A reader scanning only the buttons still knows what each one does.'),
          pair(false, 'vague or shouted labels', fr({ dir: 'H', gap: 8, children: ['Click here', 'SUBMIT'].map((t) => fr({ dir: 'H', pad: [10, 16, 10, 16], fill: c('action/primary'), radius: { collection: 'Shape', name: 'radius/control', value: 4 }, children: [txt(t, 13, 700, c('action/on-primary'))] })) }), 'Screen readers list links and buttons out of context, so “click here” says nothing.'),
        ] }),
        fr({ dir: 'H', gap: 16, cross: 'MIN', children: [
          pair(true, 'the benefit, then the evidence', say('Most people had clearer skin by week 16.¹', 'body', cw), 'Plain claim first, with its reference marker.'),
          pair(false, 'promises the data can’t keep', say('Get clear skin fast — guaranteed!', 'body', cw), 'Overstated, unreferenced and absolute. It would not pass medical, legal and regulatory review.'),
        ] }),
      ] }) }] },
    ],
  };

  // CT01 · regulatory copy patterns, anchored by an annotated hero.
  const sw = W - 400;
  const n = (i: number): NodeSpec => fr({ name: `Marker ${i}`, dir: 'H', w: 22, h: 22, main: 'CENTER', cross: 'CENTER', fill: c('action/primary'), radius: lit(11), children: [txt(String(i), 11, 700, c('action/on-primary'))] });
  const line = (i: number, node: NodeSpec): NodeSpec => fr({ dir: 'H', gap: 12, cross: 'MIN', children: [n(i), node] });
  const tw = sw - 40 - 34;
  const anatomy = fr({ name: 'Claim anatomy', dir: 'V', w: sw, pad: 20, gap: 14, fill: c('surface/page'), stroke: { ...LINE, weight: 1 }, radius: lit(8), children: [
    line(1, say('Fewer flares, so you can plan your week', 'heading.1', tw)),
    line(2, say('In a 12-week study, 3 in 4 people had fewer flares than with placebo.¹*', 'body.large', tw)),
    line(3, fr({ name: 'Indication', dir: 'V', w: tw, pad: 12, gap: 4, fill: c('surface/subtle'), children: [
      say(`What is ${P}?`, 'heading.4', tw - 24),
      say(`${P} is a prescription medicine used to treat adults with moderate to severe plaque psoriasis.`, 'body', tw - 24),
    ] })),
    line(4, say('Please see Important Safety Information below and full Prescribing Information.', 'body', tw)),
    line(5, say('*Compared with placebo. Individual results may vary.', 'legal', tw, c('text/muted'))),
    line(6, say('1. Data on file. Study 301, 2026.', 'legal', tw, c('text/muted'))),
    line(7, say('XX-US-0001 · 12/2026', 'legal', tw, c('text/muted'))),
  ] });
  const ANATOMY: Cell[][] = [
    ['1', 'Headline', 'A benefit in plain words. It is a claim, so it needs the same support as the body copy.'],
    ['2', 'Claim', 'Every efficacy claim ends with its reference number, then any footnote symbol.'],
    ['3', 'Indication', 'Who the medicine is for, in the approved words, before or right beside the first benefit.'],
    ['4', 'Safety pointer', 'Sends the reader to the ISI and the Prescribing Information; never says “see below” without the ISI below.'],
    ['5', 'Footnote', 'Qualifies a claim. Same page, same order as the symbols appear.'],
    ['6', 'Reference', 'The source of a claim, numbered in the order cited.'],
    ['7', 'Job code', 'The approval code and date, on every page and email.'],
  ];
  const REQUIRED: [string, string, string, string][] = [
    ['Indication statement', 'Hero or right under it', 'Approved wording, word for word', 'Locked'],
    ['Important Safety Information', 'In the page after the content, and the ISI tray', 'Supplied by the client; never shortened, reordered or restyled beyond the ISI component', 'Locked'],
    ['Boxed warning', 'Top of the ISI, in its box', 'Supplied word for word', 'Locked'],
    ['Actor portrayal', 'Caption or corner of any image of a person who is not a real patient', '“Actor portrayal.” or “Not an actual patient.”', 'Fixed text'],
    ['Adverse event line', 'Footer and the end of the ISI', 'How to report side effects, with the phone number and the regulator’s site', 'Fixed text'],
    ['Exit notice', 'Before any link that leaves the site', 'Says the reader is leaving and that the company does not control the next site', 'Template'],
    ['HCP gate', 'Before any HCP-only page', 'Asks whether the reader is a US healthcare professional; two clear answers', 'Template'],
    ['Job code and date', 'Footer of every page and email', 'Code and month/year of approval', 'Per asset'],
  ];
  const SYMBOLS = ['*', '†', '‡', '§', '‖', '¶'];
  const regulatory: DocFrame = {
    name: `${prefix}CT01 Regulatory copy patterns`,
    kicker: 'Foundations / Content',
    title: 'Regulatory copy patterns',
    intro: 'The pieces every promotional page carries, where they go and who may change them. Copy written by the team sits around these; it never replaces them.',
    sections: [
      { title: 'Anatomy of a claim', aside: `${x.layout} text styles`, blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 24, cross: 'MIN', children: [anatomy, fr({ name: 'Key', dir: 'V', w: W - sw - 24, gap: 10, children: ANATOMY.map((r) => txt(`${r[0]}  ${r[1]}: ${r[2]}`, 12, 400, INK, { w: W - sw - 24 })) })] }) }] },
      { title: 'Fair balance', blocks: [{ k: 'nodes', node: rules([
        ['Risk beside benefit', 'Safety information has the same prominence as the benefits: same page, readable size, never hidden behind a click.'],
        ['No softer type for risks', 'The ISI uses the body and legal styles at full contrast. Never lighter, smaller or tighter than the claims.'],
        ['Claims stay in their lane', 'Only claims in the approved claims library, in their approved words. New wording goes back through review.'],
      ]) }] },
      { title: 'Footnotes & references', intro: 'Footnote symbols run in this order on each page; references are numbered in the order they are first cited.', blocks: [
        { k: 'table', columns: ['Order', ...SYMBOLS.map((_, i) => String(i + 1))], widths: [160, ...SYMBOLS.map(() => Math.floor((W - 160) / SYMBOLS.length))], rows: [['Footnote symbol', ...SYMBOLS.map((s) => mono(s))], ['Doubled after 6', ...SYMBOLS.map((s) => mono(s + s))]] },
        { k: 'table', columns: ['Rule', 'Example'], widths: [520, W - 520], rows: [
          ['Reference number first, then the footnote symbol, both superscript, after punctuation', mono('…than with placebo.¹*')],
          ['Several sources: commas, ranges with an en dash', mono('…in two studies.¹,³–⁵')],
          ['The footnote text sits on the same page or slide as its symbol, above the references', mono('*Compared with placebo.')],
        ] },
      ] },
      { title: 'Required text', intro: 'What the system places, and who may edit it. Locked text comes from the client’s approved source and is shown exactly as supplied.', blocks: [{ k: 'table', columns: ['Element', 'Where', 'Wording', 'Edit'], widths: [220, 300, 440, W - 960], rows: REQUIRED.map(([el, where, words, edit]) => [el, where, words, { text: edit, tone: edit === 'Locked' ? 'bad' : edit === 'Fixed text' ? 'warn' : 'ok' }]) }] },
      { title: 'Do & don’t', blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [
        pair(true, 'the indication before the benefit', fr({ dir: 'V', w: cw, gap: 6, children: [say(`${P} is a prescription medicine for adults with plaque psoriasis.`, 'small', cw, c('text/muted')), say('Fewer flares, so you can plan your week.¹', 'body', cw)] }), 'The reader knows who it is for before reading what it does.'),
        pair(false, 'safety only behind a link', fr({ dir: 'V', w: cw, gap: 6, children: [say('Fewer flares, so you can plan your week.', 'body', cw), say('Safety information', 'small', cw, c('text/link'))] }), 'Risks must appear in the page with the same prominence, not one click away.'),
      ] }) }] },
    ],
  };
  return { page: x.pages.content, prefix, band, accent, frames: [overview, regulatory] };
}

// ---------------------------------------------------------------- imagery
function imageryPage(x: ContentCtx, c: (n: string) => ColorRef, band: ColorRef, accent: ColorRef): DocPage {
  const prefix = 'Foundations · Imagery · ';
  const R = x.ratios;
  const r = cardRadius(x.cardRadius);
  const placeholder = (w: number, h: number, children: NodeSpec[] = [], o: { name?: string; radius?: RadiusRef; fill?: ColorRef; iconSize?: number } = {}): FrameSpec =>
    fr({ name: o.name ?? 'Image', dir: 'V', w, h, main: 'CENTER', cross: 'CENTER', gap: 8, fill: o.fill ?? c('border/default'), radius: o.radius ?? r, children: children.length ? children : [{ t: 'instance', name: 'image', page: x.icons, component: 'Icon/image', vectorStroke: c('icon/default'), size: o.iconSize ?? 32 }] });

  // IM00 · every ratio at the same height.
  const rh = 160;
  const ratios = fr({ name: 'Ratios', dir: 'H', gap: 16, cross: 'MIN', children: R.map((k) => fr({ name: k.label, dir: 'V', gap: 8, children: [
    placeholder(Math.round((rh * k.w) / k.h), rh, [], { name: `Image ${k.label}` }),
    txt(`${k.label} · ratio/${k.name}`, 12, 700, INK, { mono: true }),
  ] })) });
  // IM00 · one subject cropped to each ratio: the focal point stays in the middle third.
  const ch = 140;
  const focal = (w: number, h: number, label: string): NodeSpec => fr({ name: label, dir: 'V', gap: 8, children: [
    fr({ name: `Crop ${label}`, dir: 'V', w, h, main: 'CENTER', cross: 'CENTER', fill: c('border/default'), radius: r, children: [
      { t: 'rect', name: 'Focal point', w: 28, h: 28, fill: c('action/primary'), radius: lit(14), stroke: { ...plain('#FFFFFF'), weight: 3 } },
    ] }),
    txt(label, 12, 700, INK, { mono: true }),
  ] });
  const crops = fr({ name: 'Crops', dir: 'H', gap: 16, cross: 'MIN', children: R.map((k) => focal(Math.round((ch * k.w) / k.h), ch, k.label)) });
  const corners = fr({ dir: 'H', gap: 16, cross: 'MIN', children: [
    card('Inside a card', widthFor(3), [placeholder(widthFor(3) - 40, 120)], `Takes radius/card (${x.cardRadius}px) so it lines up with the card’s corners.`),
    card('Full bleed', widthFor(3), [placeholder(widthFor(3) - 40, 120, [], { radius: lit(0) })], 'Edge to edge in heroes and banners: square corners, the frame edge is the edge.'),
    card('Thumbnail', widthFor(3), [fr({ dir: 'H', gap: 12, cross: 'CENTER', children: [placeholder(64, 64, [], { iconSize: 20 }), txt('Starting treatment · 2:45', 13, 400, INK)] })], 'Small images keep the same radius token, so a brand’s corners stay consistent.'),
  ] });
  const overview: DocFrame = {
    name: `${prefix}IM00 Ratios, crops & corners`,
    kicker: 'Foundations / Imagery',
    title: 'Imagery',
    intro: `${R.length} ratios cover every image slot. Images fill their column and crop to the ratio around a focal point, so one photo works on every layout.`,
    sections: [
      { title: 'Ratios', aside: 'Scales · ratio/* (string variables, for code) · same height', blocks: [{ k: 'nodes', node: ratios }, { k: 'table', columns: ['Token', 'Ratio', 'CSS', 'Use'], widths: [180, 100, 260, W - 540], rows: R.map((k) => [mono(`ratio/${k.name}`), k.label, mono(`aspect-ratio: var(${cssVar('ratio', k.name)})`), k.use]) }] },
      { title: 'Cropping', aside: 'The same subject at each ratio', intro: 'Pick photos with room around the subject. Set a focal point and keep it in the middle third; crops never cut through faces or hands.', blocks: [{ k: 'nodes', node: crops }, { k: 'nodes', node: rules([
        ['Crop, never stretch', 'Images cover their frame and crop. They are never squashed or letterboxed.'],
        ['One photo, every layout', 'Supply the largest size once; code crops it per layout around the focal point.'],
        ['Text is not part of the image', 'Headlines and claims are live text over or beside the photo, so they translate, scale and can be read aloud.'],
      ]) }] },
      { title: 'Corners', aside: 'Shape · radius/card', blocks: [{ k: 'nodes', node: corners }] },
      { title: 'In code', blocks: [{ k: 'nodes', node: code([
        ':root {', ...R.map((k) => `  ${cssVar('ratio', k.name)}: ${k.css};`), '}',
        '.ds-image {', `  aspect-ratio: var(${cssVar('ratio', '16-9')});`, '  width: 100%;', '  object-fit: cover;', '  object-position: var(--focal-x, 50%) var(--focal-y, 50%);', `  border-radius: var(${cssVar('radius', 'card')});`, '}',
      ]) }] },
    ],
  };

  // IM01 · photography, text on images, alt text.
  const iw = widthFor(2) - 40;
  const mid = '#8A8F98';
  const onMid = contrast('#FFFFFF', mid);
  const panelInk = contrast(x.color['text/primary'] ?? '#17181C', x.color['surface/page'] ?? '#FFFFFF');
  const textOn = (ok: boolean): NodeSpec => pair(ok, ok ? 'text on a solid panel' : 'text straight on the photo',
    placeholder(iw, 180, ok
      ? [fr({ name: 'Panel', dir: 'V', w: iw - 80, pad: 16, gap: 4, fill: c('surface/page'), radius: r, children: [txt('Fewer flares, so you can plan your week', 16, 700, c('text/primary'), { w: iw - 112 }), txt(`${panelInk.toFixed(1)}:1 on the panel, whatever the photo`, 11, 400, c('text/muted'))] })]
      : [txt('Fewer flares, so you can plan your week', 16, 700, plain('#FFFFFF')), txt(`${onMid.toFixed(1)}:1 on the mid-tones`, 11, 400, plain('#FFFFFF'))],
      { name: ok ? 'Image with panel' : 'Image with text', fill: ok ? c('border/default') : plain(mid) }),
    ok ? 'The panel (hero/*/panel) guarantees contrast on any crop of any photo.' : 'Contrast changes with every photo and every crop; light areas make the text unreadable.');
  const ALT: [string, string, Cell][] = [
    ['Informative photo', 'What it shows and why it is there, in a sentence', 'A nurse shows a woman how to hold the injection pen.'],
    ['Decorative', 'Empty alt text, so screen readers skip it', mono('alt=""')],
    ['Chart or data', 'The finding, then the full numbers in the page or a table', '3 in 4 people had fewer flares at week 12; data table below.'],
    ['Image of text', 'The same words as the image, word for word', 'Once-daily tablet. Take with or without food.'],
    ['Linked image', 'Where the link goes, not what the image looks like', 'Read the patient guide (PDF)'],
    ['Logo', 'The brand name, nothing more', x.product],
  ];
  const photography: DocFrame = {
    name: `${prefix}IM01 Photography, text on images & alt text`,
    kicker: 'Foundations / Imagery',
    title: 'Photography · Text on images · Alt text',
    intro: 'Photos show real moments in people’s lives with the condition, never the medicine working. Every image is described for people who cannot see it.',
    sections: [
      { title: 'Photography', blocks: [{ k: 'nodes', node: rules([
        ['Real moments', 'People doing ordinary things they care about, in natural light. No staged before-and-after, no glowing pills.'],
        ['Representative', 'Ages, skin tones, body types and abilities that match the people who live with the condition.'],
        ['Honest', 'Images never suggest a result the data does not support. Models are labelled “Actor portrayal.”'],
        ['Brand through light, not filters', 'Brand color comes from wardrobe, setting and the components around the image, not tints on the photo.'],
      ], 2) }] },
      { title: 'Text on images', aside: 'WCAG 1.4.3 · 4.5:1 for body, 3:1 for 24px+', intro: 'Live text over a photo always sits on a solid panel or beside the image. A scrim is for dialogs, not for photos.', blocks: [
        { k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [textOn(true), textOn(false)] }) },
        { k: 'table', columns: ['Approach', 'Contrast', 'Use'], widths: [280, 200, W - 480], rows: [
          ['Solid panel (hero/*/panel)', tone(panelInk), 'Heroes and banners with copy over the image'],
          ['Text beside the image', tone(panelInk), 'Image with text, cards, carousels'],
          ['White text on photo mid-tones', tone(onMid), 'Never: contrast depends on the photo'],
        ] },
      ] },
      { title: 'Alternative text', intro: 'Every image has alt text or is marked decorative. Captions add to the alt text; they do not replace it.', blocks: [{ k: 'table', columns: ['Image', 'Alt text says', 'Example'], widths: [200, 420, W - 620], rows: ALT.map(([k, rule, ex]) => [k, rule, ex]) }] },
      { title: 'Do & don’t', blocks: [{ k: 'nodes', node: fr({ dir: 'H', gap: 16, cross: 'MIN', children: [
        pair(true, 'label actors', fr({ dir: 'V', w: iw, gap: 8, children: [placeholder(iw, 140), txt('A father and daughter cook dinner together. Actor portrayal.', 12, 400, c('text/muted'), { w: iw })] }), 'The caption says what the image shows and that the people are actors.'),
        pair(false, 'show the medicine working', fr({ dir: 'V', w: iw, gap: 8, children: [fr({ dir: 'H', w: iw, gap: 8, children: [placeholder(Math.floor((iw - 8) / 2), 140, [txt('Before', 13, 700, INK)]), placeholder(Math.floor((iw - 8) / 2), 140, [txt('After', 13, 700, INK)])] })] }), 'Before-and-after pairs imply a result for everyone. Results go in referenced claims instead.'),
      ] }) }] },
    ],
  };
  return { page: x.pages.imagery, prefix, band, accent, frames: [overview, photography] };
}
