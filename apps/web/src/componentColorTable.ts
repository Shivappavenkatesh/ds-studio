/**
 * Every Component variable the Figma library can have (all button types), with the Color or System variable it
 * aliases. No project state: specs read it to name their tokens after Figma's (specFigma.ts).
 */
import { buttonComponentColors } from './figmaRecipes.ts';
import { FAMILY_COMPONENT_COLORS } from './figmaFamilies.ts';
import { NAVIGATION_COMPONENT_COLORS } from './figmaNavigation.ts';
import { CONTENT_COMPONENT_COLORS } from './figmaContent.ts';
import { MEDIA_COMPONENT_COLORS } from './figmaMedia.ts';
import { PATTERN_COMPONENT_COLORS } from './figmaPatterns.ts';

export interface ComponentColor {
  /** Figma variable name, e.g. alert/info/bg. */
  name: string;
  /** The variable it aliases: Color (brand roles) or System (shared state and status). */
  target: { collection: string; name: string };
}

/** The family lists, without the Button family (its types depend on the project). */
export const FAMILY_COLORS: ComponentColor[] = [FAMILY_COMPONENT_COLORS, NAVIGATION_COMPONENT_COLORS, CONTENT_COMPONENT_COLORS, MEDIA_COMPONENT_COLORS, PATTERN_COMPONENT_COLORS].flatMap((l) =>
  l.map(([name, [collection, target]]) => ({ name, target: { collection, name: target } })),
);

/** Every one, all four button types included. */
export const ALL_COMPONENT_COLORS: ReadonlyMap<string, ComponentColor> = new Map(
  [...buttonComponentColors(['Primary', 'Secondary', 'Tertiary', 'Danger']).map(([name, [collection, target]]) => ({ name, target: { collection, name: target } })), ...FAMILY_COLORS].map((c) => [c.name, c]),
);

/** The code role a Figma Color or System variable is: text/primary → role.color.text-primary. */
export const roleOfTarget = (target: { name: string }) => `role.color.${target.name.replace(/\//g, '-')}`;
