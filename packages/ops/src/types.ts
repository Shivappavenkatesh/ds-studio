/**
 * The Figma operation catalog. The plugin is the only writer to Figma and it only
 * understands these operations. All "ensure*" operations are upserts, so replaying
 * a batch is safe (idempotent); every op also carries a key the plugin records.
 */

export type VariableValue =
  | { hex: string }
  | { number: number }
  | { alias: { collection: string; name: string } };

export type FigmaScope =
  | 'ALL_FILLS'
  | 'FRAME_FILL'
  | 'SHAPE_FILL'
  | 'TEXT_FILL'
  | 'STROKE_COLOR'
  | 'EFFECT_COLOR'
  | 'CORNER_RADIUS'
  | 'GAP'
  | 'WIDTH_HEIGHT'
  | 'FONT_SIZE'
  | 'LINE_HEIGHT'
  | 'LETTER_SPACING';

export type Op =
  | { op: 'ensureCollection'; key: string; name: string; modes: string[] }
  | {
      op: 'ensureVariable';
      key: string;
      collection: string;
      name: string;
      type: 'COLOR' | 'FLOAT';
      valuesByMode: Record<string, VariableValue>;
      scopes: FigmaScope[];
      description?: string;
    }
  | {
      op: 'ensureTextStyle';
      key: string;
      name: string;
      family: string;
      fallbackFamily: string;
      weight: number;
      size: number;
      lineHeight: number;
      /** Percent of font size. */
      tracking: number;
      description?: string;
    }
  | { op: 'ensurePage'; key: string; name: string }
  | {
      op: 'ensureComponentSet';
      key: string;
      page: string;
      name: string;
      description?: string;
      /** Variant properties in display order, e.g. Variant · State · Size. */
      props: { name: string; values: string[] }[];
      variants: VariantSpec[];
    }
  | { op: 'ensureFoundationsSheet'; key: string; page: string; sections: SheetSection[] }
  | { op: 'removeFoundationsSheet'; key: string; page: string }
  | { op: 'removeVariable'; key: string; collection: string; name: string }
  | { op: 'removeTextStyle'; key: string; name: string }
  | { op: 'removeComponentSet'; key: string; page: string; name: string };

/** A paint bound to a variable; `hex` is the light-mode value, used as fallback and for verification. */
export interface ColorRef {
  collection: string;
  name: string;
  hex: string;
}

export interface VariantSpec {
  /** Figma variant name, e.g. "Variant=Primary, State=Hover, Size=M". */
  name: string;
  height: number;
  paddingX: number;
  gap: number;
  /** Bound to a Scales variable when `name` is set; an empty name means a plain value. */
  radius: { collection: string; name: string; value: number };
  fill: ColorRef | null;
  stroke: (ColorRef & { weight: number }) | null;
  label: {
    text: string;
    family: string;
    fallbackFamily: string;
    weight: number;
    size: number;
    lineHeight: number;
    fill: ColorRef;
  };
}

export interface OpBatch {
  id: string;
  index: number;
  ops: Op[];
}

export interface CompiledOps {
  format: 'ds-studio/ops@1';
  projectId: string;
  fromVersion: number | null;
  toVersion: number;
  batches: OpBatch[];
  /** Applying these reverts the file to `fromVersion`. */
  inverse: OpBatch[];
  summary: { creates: number; updates: number; removes: number; total: number };
}

export interface VarRef {
  collection: string;
  name: string;
}

/**
 * A visible specimen of the foundations, drawn on its own page from the same variables
 * and text styles the library uses. Each section becomes one frame named "DS Studio · <title>".
 */
export type SheetSection =
  | { kind: 'ramps'; title: string; ramps: { name: string; swatches: { label: string; hex: string; variable: VarRef; pinned: boolean }[] }[] }
  | { kind: 'semantic'; title: string; collection: string; modes: string[]; tokens: { name: string; variable: VarRef; hex: Record<string, string> }[] }
  | { kind: 'type'; title: string; styles: { style: string; sample: string; meta: string }[] }
  | { kind: 'scale'; title: string; shape: 'bar' | 'radius'; items: { label: string; value: number; variable: VarRef }[] };
