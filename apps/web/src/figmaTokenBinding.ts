/**
 * Binds the component trees to the foundation tokens, from the values they are drawn with:
 *
 *   padding    a spacing role that is the same on every layout (inset/xs, sm, md), else the space scale step, and the
 *              desktop margin to layout/margin. Roles that change per layout are not used: component pages show the
 *              default (Desktop) mode, so a Mobile variant bound to inset/lg would draw at the desktop value.
 *   gaps       stack roles in vertical frames, inline roles in horizontal ones, by the same rule
 *   borders    border-width/sm, md, lg (1, 2, 3px), on frames and rectangles
 *   icons      icon-size/* on Icon/* instances (24px when no size is given)
 *   elevation  the effect style for each overlay: tooltips and open menus Floating, dialogs Overlay, the pinned ISI Raised
 *
 * Values off the scales stay plain numbers. Existing bindings are kept. Pure, no DOM.
 */

import type { FrameSpec, FrameVars, NodeSpec, TreeSet, VarRef } from './figmaComponents.ts';

export interface BindingScales {
  /** Scales `space/<n>`, 1-based. */
  space: number[];
  /** Spacing roles: px per layout. Only roles with one value on every layout are used. */
  roles: { group: 'inset' | 'stack' | 'inline'; size: string; px: number[] }[];
  /** Scales `border-width/<name>`. */
  borders: { name: string; px: number }[];
  /** Scales `icon-size/<name>`. */
  icons: { name: string; px: number }[];
  /** The desktop margin, bound to Responsive layout/margin when it pads a frame's sides. */
  margin: number;
  /** Effect style names by level. */
  elevation: Record<1 | 2 | 3, string>;
}

/** Which frames get an elevation level: by set, variant and frame name (undefined name = the variant root). */
const ELEVATED: { set: string; variant?: (v: string) => boolean; frame?: string; level: 1 | 2 | 3 }[] = [
  { set: 'Tooltip', frame: 'Bubble', level: 2 },
  { set: 'Dropdown', frame: 'Options', level: 2 },
  { set: 'Modal', level: 3 },
  { set: 'HCP Gate', level: 3 },
  { set: 'ISI', variant: (v) => !v.startsWith('Variant=On-page'), level: 1 },
];

export interface BindingCount {
  padding: number;
  gap: number;
  border: number;
  icon: number;
  effect: number;
  /** Values left plain because they are off the scales. */
  plain: number;
}

export function tokenBinder(x: BindingScales) {
  const sv = (name: string): VarRef => ({ collection: 'Scales', name });
  const rv = (name: string): VarRef => ({ collection: 'Responsive', name });
  const fixed = (group: string, px: number) => x.roles.find((r) => r.group === group && r.px.every((v) => v === px));
  const count: BindingCount = { padding: 0, gap: 0, border: 0, icon: 0, effect: 0, plain: 0 };

  /** The variable for a spacing value, or undefined (0 and values off the scale). */
  const space = (px: number, group: 'inset' | 'stack' | 'inline', side = false): VarRef | undefined => {
    if (!px) return undefined;
    const role = fixed(group, px);
    if (role) return rv(`space/${group}/${role.size}`);
    if (side && px === x.margin) return rv('layout/margin');
    const step = x.space.indexOf(px);
    if (step >= 0) return sv(`space/${step + 1}`);
    count.plain++;
    return undefined;
  };
  const border = (px: number): VarRef | undefined => {
    const b = x.borders.find((k) => k.px === px);
    if (b) count.border++;
    else count.plain++;
    return b ? sv(`border-width/${b.name}`) : undefined;
  };

  const frame = (f: FrameSpec, effect?: string): FrameSpec => {
    const vars: FrameVars = { ...(f.vars ?? {}) };
    const has = (k: keyof FrameVars) => vars[k] !== undefined;
    const [t, r, b, l] = typeof f.pad === 'number' ? [f.pad, f.pad, f.pad, f.pad] : (f.pad ?? [0, 0, 0, 0]);
    if (!has('pad') && !has('padY') && !has('padX')) {
      const sides: [keyof FrameVars, number, boolean][] = [['padT', t, false], ['padR', r, true], ['padB', b, false], ['padL', l, true]];
      for (const [k, px, side] of sides) {
        const v = space(px, 'inset', side);
        if (v) {
          vars[k] = v as never;
          count.padding++;
        }
      }
    }
    if (f.gap && !has('gap')) {
      const v = space(f.gap, f.dir === 'H' ? 'inline' : 'stack');
      if (v) {
        vars.gap = v;
        count.gap++;
      }
    }
    if (f.stroke && !has('stroke')) {
      const v = border(f.stroke.weight);
      if (v) vars.stroke = v;
    }
    if (effect && !f.effect) count.effect++;
    return {
      ...f,
      ...(Object.keys(vars).length ? { vars } : {}),
      ...(effect && !f.effect ? { effect } : {}),
    };
  };

  const node = (n: NodeSpec, effectFor: (f: FrameSpec, root: boolean) => string | undefined, root = false): NodeSpec => {
    if (n.t === 'frame') {
      const f = frame(n, effectFor(n, root));
      return f.children ? { ...f, children: f.children.map((c) => node(c, effectFor)) } : f;
    }
    if (n.t === 'rect' && n.stroke && !n.vars?.stroke) {
      const v = border(n.stroke.weight);
      return v ? { ...n, vars: { ...(n.vars ?? {}), stroke: v } } : n;
    }
    if (n.t === 'instance' && n.component?.startsWith('Icon/') && !n.sizeVar) {
      const icon = x.icons.find((k) => k.px === (n.size ?? 24));
      if (!icon) {
        count.plain++;
        return n;
      }
      count.icon++;
      return { ...n, sizeVar: sv(`icon-size/${icon.name}`) };
    }
    return n;
  };

  const set = (s: TreeSet): TreeSet => ({
    ...s,
    variants: s.variants.map((v) => {
      const rules = ELEVATED.filter((e) => e.set === s.name && (!e.variant || e.variant(v.name)));
      const effectFor = (f: FrameSpec, root: boolean) => {
        const e = rules.find((k) => (k.frame ? f.name === k.frame : root));
        return e ? x.elevation[e.level] : undefined;
      };
      return { ...v, root: node(v.root, effectFor, true) as FrameSpec };
    }),
  });
  return { set, count };
}
