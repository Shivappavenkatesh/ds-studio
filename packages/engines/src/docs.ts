/**
 * Docs writer: usage guidance rendered from the model and Brand DNA.
 *
 * Pages are a projection of the model, never stored copies, so live examples always
 * use the approved tokens. Phase 0 writes from templates in the chosen voice; the
 * LLM writer plugs in behind the same DocPage shape later.
 */

import type { ChannelId, DSModel } from '#model';
import { catalogEntry, type ComponentPlan } from './components.ts';
import type { GoldenReview } from './golden.ts';

export type Voice = 'friendly' | 'neutral' | 'technical';
export type DocSection = 'Get started' | 'Foundations' | 'Components' | 'Channels';

export interface DocChecklist {
  usage: boolean;
  doDont: boolean;
  accessibility: boolean;
  channelNotes: boolean;
  example: boolean;
}

export interface DocPage {
  id: string;
  section: DocSection;
  title: string;
  intro: string;
  body: string[];
  dos: string[];
  donts: string[];
  channelNotes: { channel: ChannelId; note: string }[];
  accessibility: string[];
  /** Component id when the page documents a component (renders a live example). */
  component?: string;
  checklist: DocChecklist;
}

export interface DocSet {
  voice: Voice;
  pages: DocPage[];
  counts: { pages: number; complete: number; needsExample: number };
}

const CH_LABEL: Partial<Record<ChannelId, string>> = { web: 'Web', desktop: 'Desktop', ios: 'iOS', android: 'Android', website: 'Website', email: 'Email' };
const chName = (c: ChannelId) => CH_LABEL[c] ?? c;

export function voiceFor(model: DSModel): Voice {
  const f = model.brand.dna?.personality.formalFriendly ?? 50;
  return f >= 60 ? 'friendly' : f <= 35 ? 'technical' : 'neutral';
}

/** Small voice layer: same facts, different register. */
function say(voice: Voice, facts: { friendly: string; neutral: string; technical: string }): string {
  return facts[voice];
}

function checklist(p: Omit<DocPage, 'checklist'>): DocChecklist {
  return {
    usage: p.body.length > 0 || p.intro.length > 0,
    doDont: p.section !== 'Components' || (p.dos.length > 0 && p.donts.length > 0),
    accessibility: p.section !== 'Components' || p.accessibility.length > 0,
    channelNotes: p.section !== 'Components' || p.channelNotes.length > 0,
    // Real product screenshots come from the client; until then the page is flagged.
    example: p.section !== 'Components',
  };
}

const page = (p: Omit<DocPage, 'checklist'>): DocPage => ({ ...p, checklist: checklist(p) });

export function generateDocs(model: DSModel, plan: ComponentPlan, golden?: GoldenReview, voice: Voice = voiceFor(model)): DocSet {
  const dna = model.brand.dna;
  const client = model.project.client;
  const channels = model.project.channels.map((c) => c.id);
  const color = (role: string) => dna?.colors.find((c) => c.role === role);
  const scales = model.scales;
  const pages: DocPage[] = [];

  pages.push(
    page({
      id: 'introduction',
      section: 'Get started',
      title: 'Introduction',
      intro: say(voice, {
        friendly: `Welcome to the ${client} design system. Everything here helps you build screens that feel like ${client}, on every channel.`,
        neutral: `The ${client} design system defines the foundations and components used across ${channels.map(chName).join(', ')}.`,
        technical: `${model.project.name}: tokens, type scales and ${plan.counts.total} components for ${channels.map(chName).join(', ')}.`,
      }),
      body: [dna?.summary ?? '', `${plan.counts.total} components · ${channels.length} channels · ${model.tokens.semantic.length} semantic colour tokens.`].filter(Boolean),
      dos: [],
      donts: [],
      channelNotes: [],
      accessibility: [],
    }),
  );

  const primary = color('primary');
  const accent = color('accent');
  pages.push(
    page({
      id: 'color',
      section: 'Foundations',
      title: 'Color',
      intro: say(voice, {
        friendly: `Colour carries the ${client} brand. ${primary ? `Blue ${primary.hex} is for action` : 'The primary colour is for action'}${accent ? `; ${accent.hex} is for highlights, used sparingly` : ''}.`,
        neutral: `Use semantic tokens, not raw values. ${primary ? `Primary ${primary.hex}: ${primary.usage}.` : ''}`,
        technical: `${model.tokens.primitives.length} primitives in OKLCH ramps; ${model.tokens.semantic.length} semantic tokens with light and dark modes.`,
      }),
      body: (dna?.colors ?? []).map((c) => `${c.role}: ${c.usage}`),
      dos: ['Reference semantic tokens (text/primary, action/primary) in designs and code'],
      donts: ['Hard-coding hex values', ...(accent ? ['Accent colour for body text'] : [])],
      channelNotes: channels.includes('email') ? [{ channel: 'email', note: 'Email uses the light palette only; dark mode is left to the client.' }] : [],
      accessibility: ['Text tokens meet 4.5:1 against their surface in both modes'],
    }),
  );

  const display = dna?.typefaces.find((t) => t.role === 'display');
  const ui = dna?.typefaces.find((t) => t.role === 'ui');
  pages.push(
    page({
      id: 'type',
      section: 'Foundations',
      title: 'Type',
      intro: say(voice, {
        friendly: `${display ? `${display.family} gives headlines their character` : 'Headlines set the tone'}; ${ui?.family ?? 'the UI face'} keeps everything else easy to read.`,
        neutral: `${display?.family ?? 'Display'} for headings${display?.minSize ? ` at ${display.minSize}px and up` : ''}; ${ui?.family ?? 'UI typeface'} for interface and body text.`,
        technical: `${model.type.length} type tokens, translated per channel (rem, Dynamic Type, sp, px).`,
      }),
      body: model.type.map((t) => `${t.name}: ${Object.entries(t.perChannel).map(([c, v]) => `${chName(c as ChannelId)} ${v?.display}`).join(' · ')}`),
      dos: ['Use the type tokens; never set sizes by hand'],
      donts: display?.minSize ? [`${display.family} below ${display.minSize}px`] : [],
      channelNotes: channels.filter((c) => c === 'ios' || c === 'email').map((c) => ({ channel: c, note: c === 'ios' ? 'Text scales with Dynamic Type; styles map to the nearest system style.' : 'Email uses a web-safe font stack.' })),
      accessibility: ['Body text is at least 16px on web'],
    }),
  );

  if (scales) {
    pages.push(
      page({
        id: 'space-shape',
        section: 'Foundations',
        title: 'Space & shape',
        intro: say(voice, {
          friendly: `Generous spacing and soft corners make ${client} feel calm and approachable.`,
          neutral: `Spacing follows a ${scales.spaceBase}pt base; controls use radius ${scales.radius.control}, cards ${scales.radius.card}.`,
          technical: `space: [${scales.space.join(', ')}] · radius: control ${scales.radius.control}, card ${scales.radius.card} · motion ${scales.motion.fastMs}/${scales.motion.baseMs}ms.`,
        }),
        body: scales.rationale,
        dos: ['Pick spacing from the scale'],
        donts: ['One-off values between steps'],
        channelNotes: [],
        accessibility: [],
      }),
    );
  }

  for (const spec of plan.components) {
    const entry = catalogEntry(spec.id);
    const isGolden = spec.id === 'button' && golden;
    const notes: { channel: ChannelId; note: string }[] = [];
    for (const ch of spec.channels) {
      const kind = spec.variants[ch];
      if (isGolden && golden.adaptations[ch]) notes.push({ channel: ch, note: golden.adaptations[ch] as string });
      else if (kind && kind !== 'shared') notes.push({ channel: ch, note: kind === 'native' ? 'Built as a native iOS variant of the shared spec' : kind === 'material' ? 'Built as a Material variant of the shared spec' : kind === 'bulletproof' ? 'Table-based so it renders in every email client; keep labels under 25 characters' : 'Table-based layout for email clients' });
    }
    const interactive = spec.states.includes('focus');
    pages.push(
      page({
        id: `component-${spec.id}`,
        section: 'Components',
        title: spec.name,
        component: spec.id,
        intro: entry?.purpose ?? `${spec.name}.`,
        body: [
          say(voice, {
            friendly: `Available on ${spec.channels.map(chName).join(', ')}.`,
            neutral: `Channels: ${spec.channels.map(chName).join(', ')}. States: ${spec.states.join(', ')}.`,
            technical: `Anatomy: ${spec.anatomy.join(', ')}. Bindings: ${Object.entries(spec.bindings).map(([k, v]) => `${k} → ${v}`).join(', ')}.`,
          }),
        ],
        dos: entry?.dos ?? [],
        donts: entry?.donts ?? [],
        channelNotes: notes,
        accessibility: interactive ? ['Visible focus ring on keyboard focus', 'Meets the channel’s minimum target size'] : ['Do not rely on colour alone'],
      }),
    );
  }

  for (const ch of channels) {
    const specific = plan.components.filter((x) => x.group === 'channel' && x.variants[ch]);
    const variants = plan.components.filter((x) => x.variants[ch] && x.variants[ch] !== 'shared');
    pages.push(
      page({
        id: `channel-${ch}`,
        section: 'Channels',
        title: `${chName(ch)} notes`,
        intro: `How the system adapts to ${chName(ch)}.`,
        body: [
          `${plan.counts.perChannel[ch] ?? 0} components on ${chName(ch)}${variants.length ? `, ${variants.length} as channel variants` : ''}.`,
          ...(specific.length ? [`Channel-specific: ${specific.map((x) => x.name).join(', ')}.`] : []),
          ...(scales?.controlHeight[ch] ? [`Minimum control height ${scales.controlHeight[ch]}.`] : []),
        ],
        dos: [],
        donts: [],
        channelNotes: [],
        accessibility: [],
      }),
    );
  }

  const complete = pages.filter((p) => Object.values(p.checklist).every(Boolean)).length;
  return { voice, pages, counts: { pages: pages.length, complete, needsExample: pages.filter((p) => !p.checklist.example).length } };
}

/** "Apply to all docs": one scoped terminology change across every page. Whole words, case-preserving. */
export function applyTerminology(set: DocSet, from: string, to: string): { set: DocSet; changes: number } {
  if (!from.trim()) return { set, changes: 0 };
  let changes = 0;
  // Whole words only, and never inside token names such as "action/primary" or "on-action".
  const re = new RegExp(`(?<![\\w/-]|\\w\\.)${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w/-]|\\.\\w)`, 'gi');
  const fix = (s: string) =>
    s.replace(re, (m) => {
      changes++;
      return m[0] === m[0]?.toUpperCase() ? to.charAt(0).toUpperCase() + to.slice(1) : to;
    });
  const pages = set.pages.map((p) => ({
    ...p,
    intro: fix(p.intro),
    body: p.body.map(fix),
    dos: p.dos.map(fix),
    donts: p.donts.map(fix),
    channelNotes: p.channelNotes.map((n) => ({ ...n, note: fix(n.note) })),
  }));
  return { set: { ...set, pages }, changes };
}
