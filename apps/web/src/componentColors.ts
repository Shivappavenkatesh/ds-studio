/**
 * The Figma library's Component collection for one project, as data the code export also reads: the same names and
 * the same values in Figma and code.
 */
import { BUTTON_VARIANT } from './figmaComponents.ts';
import { buttonComponentColors, type ButtonType } from './figmaRecipes.ts';
import { FAMILY_COLORS, type ComponentColor } from './componentColorTable.ts';
import { components, type MvpState } from './mvp.ts';
import type { Discovery } from './discovery.ts';

export type { ComponentColor };

/** The Button Type values the project has: its button components decide (a merged-away button drops out). */
export function buttonTypes(m: MvpState, d: Discovery): ButtonType[] {
  const found = new Set(components(m, d).filter((c) => c.kind === 'button').map((c) => BUTTON_VARIANT[c.role]).filter((v): v is ButtonType => !!v));
  return (['Primary', 'Secondary', 'Tertiary', 'Danger'] as ButtonType[]).filter((v) => !found.size || found.has(v));
}

export function componentColors(m: MvpState, d: Discovery): ComponentColor[] {
  return [...buttonComponentColors(buttonTypes(m, d)).map(([name, [collection, target]]) => ({ name, target: { collection, name: target } })), ...FAMILY_COLORS];
}
