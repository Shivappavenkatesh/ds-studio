/**
 * The canonical design system model.
 *
 * Everything DS Studio produces — Figma libraries, docs, reports, exports — is a
 * projection of one DSModel document per project. The model is versioned: every
 * change is a JSON Patch with an author and a reason (see patch.ts / store.ts).
 *
 * Dimensions decided on day one (even if only one value ships in Phase 0):
 *   channel × mode × locale × brand
 */

export type ChannelId =
  | 'web'
  | 'ios'
  | 'android'
  | 'desktop'
  | 'website'
  | 'email'
  | 'icva'
  | 'social'
  | 'presentations'
  | 'print'
  | 'signage';

export const PRODUCT_CHANNELS: readonly ChannelId[] = ['web', 'ios', 'android', 'desktop'];

export interface ChannelSelection {
  id: ChannelId;
  primary: boolean;
}

export type ModeId = 'light' | 'dark';
export const MODES: readonly ModeId[] = ['light', 'dark'];

export type StageId = 'setup' | 'intake' | 'dna' | 'foundations' | 'components' | 'docs' | 'handoff';
export const STAGES: readonly StageId[] = ['setup', 'intake', 'dna', 'foundations', 'components', 'docs', 'handoff'];

export interface Citation {
  source: string;
  ref?: string;
}

// ---------- Brand ----------

/**
 * Where a brand input came from. 'uikit' is a client's previous design system or UI kit;
 * 'inspiration' is a reference the client likes: it informs Brand DNA but never supplies
 * brand values, so it carries no signals.
 */
export type SourceKind = 'pdf' | 'url' | 'logo' | 'screens' | 'manual' | 'uikit' | 'inspiration';

export interface BrandSource {
  id: string;
  kind: SourceKind;
  name: string;
  /** 1 = most trusted. Higher-ranked sources win conflicts automatically. */
  rank: number;
}

export type ColorRoleId = 'primary' | 'accent' | 'neutral' | 'ink' | 'success' | 'warning' | 'danger' | 'info';

export interface BrandSignal {
  id: string;
  sourceId: string;
  type: 'color' | 'font' | 'tone' | 'density';
  /** Hex for colors, family name for fonts, free text otherwise. */
  value: string;
  /** Role hint for colors ('primary', 'accent'…) or fonts ('display', 'ui'). */
  role?: string;
  confidence: number;
  citation?: Citation;
}

export interface ColorRole {
  role: ColorRoleId;
  hex: string;
  usage: string;
  origin: 'dna' | 'generated';
  citation?: Citation;
}

export interface Personality {
  /** 0 = formal, 100 = friendly */
  formalFriendly: number;
  /** 0 = calm, 100 = energetic */
  calmEnergetic: number;
  /** 0 = classic, 100 = modern */
  classicModern: number;
  /** 0 = dense, 100 = spacious */
  denseSpacious: number;
}

export type TypefaceRole = 'display' | 'ui' | 'mono' | 'email';

export interface Typeface {
  role: TypefaceRole;
  family: string;
  fallbacks: string[];
  license: 'ok' | 'needs-client' | 'unknown';
  /** Display faces may only be used at or above this size (px). */
  minSize?: number;
  citation?: Citation;
}

export interface BrandDNA {
  summary: string;
  colors: ColorRole[];
  typefaces: Typeface[];
  personality: Personality;
  constraints: string[];
}

// ---------- Foundations ----------

export interface PrimitiveToken {
  /** e.g. "primary.600" */
  name: string;
  ramp: string;
  step: number;
  hex: string;
  /** [L 0–1, C, H degrees] */
  oklch: [number, number, number];
  origin: 'dna' | 'generated';
  pinned?: boolean;
}

export type SemanticUsage = 'text' | 'large-text' | 'surface' | 'border' | 'non-text' | 'action' | 'on-action';

export interface SemanticToken {
  /** e.g. "action/primary" */
  name: string;
  usage: SemanticUsage;
  /** Primitive token name per mode, e.g. { light: "primary.600", dark: "primary.300" } */
  modes: Record<ModeId, string>;
  /** Semantic token this one is drawn on, for contrast checks, e.g. "surface/page". */
  against?: string;
  /** Computed contrast ratio per mode against `against`. */
  contrast?: Partial<Record<ModeId, number>>;
  rationale?: string;
}

export type TypeRole = 'display' | 'heading' | 'body' | 'label' | 'caption';
export type SizeUnit = 'rem' | 'pt' | 'sp' | 'px';

export interface ChannelTypeValue {
  /** Size in the channel's base unit expressed as px-equivalent. */
  size: number;
  lineHeight: number;
  unit: SizeUnit;
  /** Display string in the channel's unit, e.g. "1.5rem", "17pt". */
  display: string;
  family: string;
  /** Native style name where the platform has one, e.g. iOS "Body". */
  platformStyle?: string;
}

export interface TypeToken {
  /** e.g. "heading/1" */
  name: string;
  role: TypeRole;
  weight: number;
  /** Letter spacing in percent of font size. */
  tracking: number;
  perChannel: Partial<Record<ChannelId, ChannelTypeValue>>;
}

export interface Scales {
  spaceBase: number;
  space: number[];
  radius: { control: number; card: number; pill: number };
  /** Minimum interactive height per channel, px-equivalent. */
  controlHeight: Partial<Record<ChannelId, number>>;
  motion: { fastMs: number; baseMs: number; easing: string };
  rationale: string[];
}

// ---------- Components ----------

/**
 * How a channel gets a component:
 *   shared      — the core spec as-is
 *   native      — iOS variant generated from the shared spec (HIG conventions)
 *   material    — Android variant generated from the shared spec (Material conventions)
 *   bulletproof — email: table-based markup that renders in every client
 *   table-safe  — email: layout-only variant built from tables
 */
export type ChannelVariantKind = 'shared' | 'native' | 'material' | 'bulletproof' | 'table-safe';

export type ComponentGroup = 'golden' | 'controls' | 'core' | 'channel';
export type ComponentSetId = 'starter' | 'product' | 'enterprise';

export interface ComponentSize {
  name: 'S' | 'M' | 'L' | 'XL';
  height: number;
  /** Omitted = every channel; otherwise only these channels get the size. */
  channels?: ChannelId[];
  note?: string;
}

export interface ComponentSpec {
  id: string;
  name: string;
  tier: 0 | 1 | 2 | 3;
  group: ComponentGroup;
  /** Channels that get this component (keys of `variants`). */
  channels: ChannelId[];
  variants: Partial<Record<ChannelId, ChannelVariantKind>>;
  anatomy: string[];
  props: { name: string; type: 'variant' | 'boolean' | 'text' | 'instance'; values?: string[] }[];
  states: string[];
  sizes?: ComponentSize[];
  /** part.property → semantic token name */
  bindings: Record<string, string>;
  /** Per-channel adaptations of the shared spec, in plain language. */
  adaptations?: Partial<Record<ChannelId, string>>;
  /**
   * Resolved colours for built components: "variant/state/part" (part = fill · label ·
   * border · ring) → primitive token per mode. Compiled into component tokens in Figma.
   */
  stateTokens?: Record<string, Record<ModeId, string>>;
  status: 'planned' | 'built' | 'approved';
}

// ---------- Governance ----------

export interface Decision {
  /** JSON Pointer into the model. */
  path: string;
  value: unknown;
  author: string;
  reason: string;
  dnaRef?: string;
  /** Pinned paths are read-only to agents. */
  pinned: boolean;
  at: string;
}

export interface Approval {
  stage: StageId;
  version: number;
  approver: string;
  at: string;
  comment?: string;
}

export interface Conflict {
  id: string;
  kind: 'color' | 'font';
  role: string;
  candidates: { value: string; sourceId: string; rank: number }[];
  /** Chosen value once resolved. */
  resolved?: string;
  note?: string;
}

export interface Project {
  id: string;
  tenantId: string;
  name: string;
  client: string;
  mode: 'build_new';
  stage: StageId;
  channels: ChannelSelection[];
  locales: string[];
  brands: string[];
}

export interface DSModel {
  schemaVersion: 1;
  project: Project;
  brand: {
    sources: BrandSource[];
    signals: BrandSignal[];
    conflicts: Conflict[];
    dna?: BrandDNA;
  };
  tokens: {
    primitives: PrimitiveToken[];
    semantic: SemanticToken[];
  };
  type: TypeToken[];
  scales?: Scales;
  components: ComponentSpec[];
  decisions: Decision[];
  approvals: Approval[];
}

export function emptyModel(project: Project): DSModel {
  return {
    schemaVersion: 1,
    project,
    brand: { sources: [], signals: [], conflicts: [] },
    tokens: { primitives: [], semantic: [] },
    type: [],
    components: [],
    decisions: [],
    approvals: [],
  };
}

export function primaryChannel(model: DSModel): ChannelId {
  return model.project.channels.find((c) => c.primary)?.id ?? model.project.channels[0]?.id ?? 'web';
}
