/**
 * The Figma library's Component collection, as data the code export also reads: every component color variable,
 * its name and the Color or System variable it aliases. Figma and code get the same names and the same values.
 */
import { BUTTON_VARIANT } from './figmaComponents.ts';
import { buttonComponentColors, type ButtonType } from './figmaRecipes.ts';
import { FAMILY_COMPONENT_COLORS } from './figmaFamilies.ts';
import { NAVIGATION_COMPONENT_COLORS } from './figmaNavigation.ts';
import { CONTENT_COMPONENT_COLORS } from './figmaContent.ts';
import { MEDIA_COMPONENT_COLORS } from './figmaMedia.ts';
import { PATTERN_COMPONENT_COLORS } from './figmaPatterns.ts';
import { components, type MvpState } from './mvp.ts';
import type { Discovery } from './discovery.ts';

export interface ComponentColor {
  /** Figma variable name, e.g. alert/info/bg. */
  name: string;
  /** The variable it aliases: Color (brand roles) or System (shared state and status). */
  target: { collection: string; name: string };
}

/** The Button Type values the project has: its button components decide (a merged-away button drops out). */
export function buttonTypes(m: MvpState, d: Discovery): ButtonType[] {
  const found = new Set(components(m, d).filter((c) => c.kind === 'button').map((c) => BUTTON_VARIANT[c.role]).filter((v): v is ButtonType => !!v));
  return (['Primary', 'Secondary', 'Tertiary', 'Danger'] as ButtonType[]).filter((v) => !found.size || found.has(v));
}

export function componentColors(m: MvpState, d: Discovery): ComponentColor[] {
  const lists = [FAMILY_COMPONENT_COLORS, NAVIGATION_COMPONENT_COLORS, CONTENT_COMPONENT_COLORS, MEDIA_COMPONENT_COLORS, PATTERN_COMPONENT_COLORS];
  return [
    ...buttonComponentColors(buttonTypes(m, d)).map(([name, [collection, target]]) => ({ name, target: { collection, name: target } })),
    ...lists.flatMap((l) => l.map(([name, [collection, target]]) => ({ name, target: { collection, name: target } }))),
  ];
}
