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
  | { op: 'removeVariable'; key: string; collection: string; name: string }
  | { op: 'removeTextStyle'; key: string; name: string };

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
