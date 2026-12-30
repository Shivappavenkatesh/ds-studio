/**
 * Foundations sheet: a "Foundations" page that shows the library on the canvas.
 * Every swatch, bar and text sample is bound to the same variables and text styles the
 * library defines, so the page updates when the tokens do and doubles as a visual check.
 */

import type { ChannelId, DSModel } from '#model';
import type { Op, SheetSection } from './types.ts';

export const FOUNDATIONS_PAGE = 'Foundations';

const figmaName = (token: string) => token.replace(/\./g, '/');
const slug = (token: string) => token.replace(/\//g, '-');

const SAMPLE: Record<string, string> = {
  display: 'Care that feels close',
  heading: 'Book an appointment',
  body: 'Your appointments, reminders and results in one place.',
  label: 'Reschedule visit',
  caption: 'Updated 2 minutes ago',
};

export function foundationsSheetOp(model: DSModel, primary: ChannelId, channelLabel: string): Op | null {
  const prims = model.tokens.primitives;
  if (!prims.length) return null;
  const hexOf = (name: string) => prims.find((p) => p.name === name)?.hex ?? '#FF00FF';
  const sections: SheetSection[] = [];

  const ramps = [...new Set(prims.filter((p) => p.ramp !== 'base').map((p) => p.ramp))];
  sections.push({
    kind: 'ramps',
    title: 'Color · Primitives',
    ramps: ramps.map((ramp) => ({
      name: ramp,
      swatches: prims
        .filter((p) => p.ramp === ramp)
        .sort((a, b) => a.step - b.step)
        .map((p) => ({ label: String(p.step), hex: p.hex, variable: { collection: 'Primitives', name: figmaName(p.name) }, pinned: !!p.pinned })),
    })),
  });

  if (model.tokens.semantic.length) {
    sections.push({
      kind: 'semantic',
      title: 'Color · Semantic',
      collection: 'Color',
      modes: ['Light', 'Dark'],
      tokens: model.tokens.semantic.map((t) => ({ name: t.name, variable: { collection: 'Color', name: t.name }, hex: { Light: hexOf(t.modes.light), Dark: hexOf(t.modes.dark) } })),
    });
  }

  const styles = model.type
    .filter((t) => t.perChannel[primary])
    .map((t) => {
      const v = t.perChannel[primary];
      return { style: `${channelLabel}/${slug(t.name)}`, sample: SAMPLE[t.role] ?? t.name, meta: `${t.name} · ${v?.display ?? ''} / ${v?.lineHeight ?? ''} · ${v?.family ?? ''} ${t.weight}` };
    });
  if (styles.length) sections.push({ kind: 'type', title: `Type · ${channelLabel}`, styles });

  const s = model.scales;
  if (s) {
    sections.push({ kind: 'scale', title: 'Space', shape: 'bar', items: s.space.map((v, i) => ({ label: `space/${i + 1} · ${v}`, value: v, variable: { collection: 'Scales', name: `space/${i + 1}` } })) });
    sections.push({
      kind: 'scale',
      title: 'Radius',
      shape: 'radius',
      items: Object.entries(s.radius)
        .filter(([k]) => k !== 'pill')
        .map(([k, v]) => ({ label: `radius/${k} · ${v}`, value: v, variable: { collection: 'Scales', name: `radius/${k}` } })),
    });
  }
  return { op: 'ensureFoundationsSheet', key: '', page: FOUNDATIONS_PAGE, sections };
}
