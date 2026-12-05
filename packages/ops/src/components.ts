/**
 * Component compiler: built component specs → component tokens + Figma component sets.
 *
 *   Collection "Component"   Light / Dark · one variable per distinct variant/state/part,
 *                            aliasing the primitive the golden review resolved
 *   Page "Components"        shared component set (channels that use the shared spec)
 *   Page "Components / iOS"  one page per channel that gets its own variant kind
 *
 * Only components that are built (status ≠ planned) and carry resolved state tokens are
 * compiled; planned specs stay in DS Studio until they are built and reviewed.
 */

import type { ChannelId, ComponentSize, ComponentSpec, DSModel, ModeId } from '#model';
import type { ColorRef, Op, VariantSpec } from './types.ts';

export const COMPONENT_COLLECTION = 'Component';
export const COMPONENTS_PAGE = 'Components';

const LABEL: Partial<Record<ChannelId, string>> = { web: 'Web', desktop: 'Desktop', website: 'Website', ios: 'iOS', android: 'Android', email: 'Email' };
const KIND_LABEL: Record<string, string> = { native: 'Native', material: 'Material', bulletproof: 'Bulletproof', 'table-safe': 'Table-safe' };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const figmaName = (token: string) => token.replace(/\./g, '/');

/** Type and padding per control height. */
function metrics(height: number): { size: number; lineHeight: number; paddingX: number } {
  if (height <= 32) return { size: 12, lineHeight: 16, paddingX: 12 };
  if (height <= 44) return { size: 14, lineHeight: 20, paddingX: 16 };
  if (height <= 48) return { size: 16, lineHeight: 24, paddingX: 20 };
  return { size: 18, lineHeight: 24, paddingX: 24 };
}

/** States a channel actually uses (no hover on touch, none but default/disabled in email). */
export function statesForChannel(ch: ChannelId | 'shared', states: string[]): string[] {
  if (ch === 'email') return states.filter((s) => s === 'default' || s === 'disabled');
  if (ch === 'ios' || ch === 'android') return states.filter((s) => s !== 'hover');
  return states;
}

interface Group {
  page: string;
  channels: ChannelId[];
  states: string[];
  sizes: ComponentSize[];
  note: string;
}

function groupsFor(spec: ComponentSpec, model: DSModel): Group[] {
  const shared = spec.channels.filter((c) => spec.variants[c] === 'shared');
  const groups: Group[] = [];
  if (shared.length) {
    const sizes = (spec.sizes ?? [{ name: 'M', height: 40 }]).filter((s) => !s.channels || s.channels.some((c) => shared.includes(c)));
    groups.push({ page: COMPONENTS_PAGE, channels: shared, states: statesForChannel('shared', spec.states), sizes, note: `Shared spec · ${shared.map((c) => LABEL[c] ?? c).join(', ')}` });
  }
  for (const ch of spec.channels) {
    const kind = spec.variants[ch];
    if (!kind || kind === 'shared') continue;
    const height = model.scales?.controlHeight[ch] ?? 44;
    groups.push({
      page: `${COMPONENTS_PAGE} / ${LABEL[ch] ?? ch}`,
      channels: [ch],
      states: statesForChannel(ch, spec.states),
      sizes: [{ name: 'M', height }],
      note: `${KIND_LABEL[kind] ?? kind} variant for ${LABEL[ch] ?? ch}${spec.adaptations?.[ch] ? ` · ${spec.adaptations[ch]}` : ''}`,
    });
  }
  return groups;
}

export function componentOps(model: DSModel): Op[] {
  const built = model.components.filter((c) => c.status !== 'planned' && c.stateTokens && Object.keys(c.stateTokens).length);
  if (!built.length) return [];
  const hex = (prim: string) => model.tokens.primitives.find((p) => p.name === prim)?.hex ?? '#FF00FF';
  const dna = model.brand.dna;
  const uiFace = dna?.typefaces.find((t) => t.role === 'ui')?.family ?? 'Inter';
  const emailFace = dna?.typefaces.find((t) => t.role === 'email')?.family ?? 'Arial';
  const radius = model.scales?.radius.control ?? 8;
  const ops: Op[] = [{ op: 'ensureCollection', key: '', name: COMPONENT_COLLECTION, modes: ['Light', 'Dark'] }];
  const pages = new Set<string>();
  const sets: Op[] = [];

  for (const spec of built) {
    const tokens = spec.stateTokens as Record<string, Record<ModeId, string>>;
    const variants = spec.props.find((p) => p.name === 'variant')?.values ?? ['default'];
    // Component tokens: one per distinct value; states equal to their default reuse the default token.
    const tokenName = new Map<string, string>();
    for (const [key, modes] of Object.entries(tokens)) {
      const [v, s, part] = key.split('/') as [string, string, string];
      const def = tokens[`${v}/default/${part}`];
      if (s !== 'default' && def && def.light === modes.light && def.dark === modes.dark) continue;
      const name = `${spec.id}/${key}`;
      tokenName.set(key, name);
      ops.push({
        op: 'ensureVariable',
        key: '',
        collection: COMPONENT_COLLECTION,
        name,
        type: 'COLOR',
        valuesByMode: {
          Light: { alias: { collection: 'Primitives', name: figmaName(modes.light) } },
          Dark: { alias: { collection: 'Primitives', name: figmaName(modes.dark) } },
        },
        scopes: part === 'label' ? ['TEXT_FILL'] : part === 'fill' ? ['FRAME_FILL', 'SHAPE_FILL'] : ['STROKE_COLOR'],
      });
    }
    const ref = (v: string, s: string, part: string): ColorRef | null => {
      const key = tokens[`${v}/${s}/${part}`] ? `${v}/${s}/${part}` : tokens[`${v}/default/${part}`] && s !== 'focus' && s !== 'disabled' ? `${v}/default/${part}` : null;
      if (!key) return null;
      const name = tokenName.get(key) ?? tokenName.get(`${v}/default/${part}`) ?? `${spec.id}/${key}`;
      return { collection: COMPONENT_COLLECTION, name, hex: hex((tokens[key] as Record<ModeId, string>).light) };
    };

    for (const g of groupsFor(spec, model)) {
      pages.add(g.page);
      const family = g.channels.length === 1 && g.channels[0] === 'email' ? emailFace : uiFace;
      const variantSpecs: VariantSpec[] = [];
      for (const size of g.sizes) {
        const m = metrics(size.height);
        for (const v of variants) {
          for (const s of g.states) {
            const label = ref(v, s, 'label');
            if (!label) continue;
            const ring = s === 'focus' ? ref(v, s, 'ring') : null;
            const border = ref(v, s, 'border');
            variantSpecs.push({
              name: `Variant=${cap(v)}, State=${cap(s)}, Size=${size.name}`,
              height: size.height,
              paddingX: m.paddingX,
              gap: 8,
              // Email clients cap radius at 4, so email buttons keep a plain value instead of the bound variable.
              radius: g.channels.includes('email') ? { collection: '', name: '', value: Math.min(radius, 4) } : { collection: 'Scales', name: 'radius/control', value: radius },
              fill: ref(v, s, 'fill'),
              stroke: ring ? { ...ring, weight: 2 } : border ? { ...border, weight: 1 } : null,
              label: { text: s === 'loading' ? 'Loading…' : spec.name, family, fallbackFamily: uiFace === family ? 'Inter' : uiFace, weight: 500, size: m.size, lineHeight: m.lineHeight, fill: label },
            });
          }
        }
      }
      if (!variantSpecs.length) continue;
      sets.push({
        op: 'ensureComponentSet',
        key: '',
        page: g.page,
        name: spec.name,
        description: `${g.note}. Generated by DS Studio from the approved golden review.`,
        props: [
          { name: 'Variant', values: variants.map(cap) },
          { name: 'State', values: g.states.map(cap) },
          { name: 'Size', values: g.sizes.map((s) => s.name) },
        ],
        variants: variantSpecs,
      });
    }
  }
  for (const page of pages) ops.push({ op: 'ensurePage', key: '', name: page });
  return [...ops, ...sets];
}
