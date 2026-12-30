/**
 * DS Studio Figma plugin — the only component that writes to Figma.
 *
 * Applies op batches compiled by `packages/ops` (format "ds-studio/ops@1"):
 *   • every op is an idempotent upsert ("ensure*") or a removal
 *   • applied op keys are remembered in the file, so re-running a batch is safe
 *   • "Verify" re-reads the file and diffs it against the ops
 *   • "Undo" applies the compiled inverse batches
 *   • component sets are upserted variant by variant, so instances keep their links
 *
 * Self-contained on purpose (no imports): Figma loads a single script.
 * The op types below mirror packages/ops/src/types.ts.
 */

type OpValue = { hex: string } | { number: number } | { string: string } | { alias: { collection: string; name: string } };
type PluginOp =
  | { op: 'ensureCollection'; key: string; name: string; modes: string[] }
  | { op: 'ensureVariable'; key: string; collection: string; name: string; type: 'COLOR' | 'FLOAT' | 'STRING'; valuesByMode: Record<string, OpValue>; scopes: string[]; description?: string; codeSyntax?: { WEB?: string } }
  | { op: 'ensureIcons'; key: string; page: string; icons: IconSpec[]; color: ColorRef }
  | ({ op: 'ensureWorkbook'; key: string } & WorkbookSpec)
  | ({ op: 'ensureDocPage'; key: string } & DocPageSpec)
  | { op: 'removeDocPage'; key: string; page: string; prefix: string }
  | { op: 'removeIcons'; key: string; page: string }
  | { op: 'removeWorkbook'; key: string; page: string; name: string }
  | { op: 'ensureTextStyle'; key: string; name: string; family: string; fallbackFamily: string; weight: number; size: number; lineHeight: number; tracking: number; description?: string; fontVar?: { collection: string; name: string } }
  | { op: 'ensurePage'; key: string; name: string }
  | { op: 'ensureComponentSet'; key: string; page: string; name: string; description?: string; props: { name: string; values: string[] }[]; variants: PluginVariant[] }
  | { op: 'ensureFoundationsSheet'; key: string; page: string; sections: SheetSection[] }
  | { op: 'removeFoundationsSheet'; key: string; page: string }
  | { op: 'removeVariable'; key: string; collection: string; name: string }
  /** A released rename: renames in place, so layers bound to the variable keep it. */
  | { op: 'renameVariable'; key: string; collection: string; from: string; to: string }
  | { op: 'removeTextStyle'; key: string; name: string }
  | { op: 'ensureEffectStyle'; key: string; name: string; description?: string; shadows: ShadowLayer[] }
  | { op: 'removeEffectStyle'; key: string; name: string }
  | { op: 'ensureGridStyle'; key: string; name: string; description?: string; columns: number; gutter: number; margin: number }
  | { op: 'removeGridStyle'; key: string; name: string }
  | { op: 'removeComponentSet'; key: string; page: string; name: string }
  | ({ op: 'ensureResponsiveKit'; key: string } & KitSpec)
  | { op: 'removeResponsiveKit'; key: string; componentsPage: string; screensPage: string }
  | {
      op: 'ensureComponentTree';
      key: string;
      page: string;
      name: string;
      description?: string;
      props: { name: string; values: string[] }[];
      variants: TreeVariant[];
      properties?: SetProperty[];
      grid?: { cols: string[] };
      captions?: boolean;
      backdrop?: { match: string; fill: ColorRef };
    };
/** A component property the set exposes besides its variant axes. Mirrors apps/web/src/figmaComponents.ts. */
/** Where each column and row of a laid-out set starts, and how big it is (each sized to its own content). */
interface Grid { colCombos: Record<string, string>[]; rowCombos: Record<string, string>[]; colX: number[]; colW: number[]; rowY: number[]; rowH: number[] }
interface SetProperty { name: string; type: 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP' | 'SLOT'; value: boolean | string; page?: string; preferred?: string[] }
interface IconSpec { name: string; path: string; x: number; y: number }
/** A component workbook: worksheets of tables, as BDS documents its components. Mirrors apps/web/src/figmaRecipes.ts. */
type Cell = string | { text: string; swatch?: string; mono?: boolean; tone?: 'ok' | 'warn' | 'bad'; bind?: VarRef };
interface Worksheet { col: 0 | 1; title: string; intro: string; columns: string[]; widths: number[]; rows: Cell[][]; note?: string }
interface WorkbookSpec { page: string; name: string; kicker: string; title: string; intro: string; sheets: Worksheet[] }
/** A foundations documentation page, laid out like BDS. Mirrors apps/web/src/figmaFoundationDocs.ts. */
type DocBlock = { k: 'nodes'; node: FrameSpec } | { k: 'table'; columns: string[]; widths: number[]; rows: Cell[][]; note?: string } | { k: 'text'; text: string };
interface DocSection { title: string; intro?: string; aside?: string; blocks: DocBlock[] }
interface DocFrame { name: string; kicker: string; title: string; intro: string; sections: DocSection[] }
interface DocPageSpec { page: string; prefix: string; band: ColorRef; accent: ColorRef; frames: DocFrame[] }
/**
 * A component drawn as a small tree of auto-layout frames, text and rectangles, every color bound to a Color variable,
 * radii to Shape and text to the text styles. Mirrors NodeSpec in apps/web/src/figma.ts.
 */
type Align = 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
interface RadiusRef { collection: string; name: string; value: number }
type NodeSpec =
  | {
      t: 'frame';
      name?: string;
      dir?: 'H' | 'V';
      w?: number;
      h?: number;
      /** Stretch to the parent's width (auto-layout parents only). */
      fillW?: boolean;
      pad?: number | [number, number, number, number];
      gap?: number;
      main?: Align;
      cross?: 'MIN' | 'CENTER' | 'MAX';
      fill?: ColorRef;
      stroke?: ColorRef & { weight: number; side?: 'bottom' | 'top' | 'left' };
      radius?: RadiusRef;
      children?: NodeSpec[];
      visibleProp?: string;
      /** Drawn as a slot bound to this SLOT property of the set: instances replace its content. */
      slot?: string;
      /** Shows its subtree in these variable modes (a brand, a layout). */
      modes?: { collection: string; mode: string }[];
      vars?: FrameVars;
      /** Effect style applied by name (an elevation level). */
      effect?: string;
      /** Grid style applied by name (a layout's column grid). */
      grid?: string;
    }
  | { t: 'text'; name?: string; text: string; style: string; fill: ColorRef; w?: number; fillW?: boolean; bind?: { fontSize?: VarRef; lineHeight?: VarRef; fontFamily?: VarRef; fontWeight?: VarRef }; prop?: string; visibleProp?: string; underline?: boolean; align?: 'CENTER'; size?: number; weight?: number; family?: string; lh?: number; mono?: boolean }
  | { t: 'rect'; name?: string; w: number; h: number; fill?: ColorRef; radius?: RadiusRef; fillW?: boolean; stroke?: ColorRef & { weight: number; align?: 'INSIDE' | 'OUTSIDE' | 'CENTER' }; ring?: { offset: number }; vars?: { w?: VarRef; h?: VarRef; stroke?: VarRef }; effect?: string }
  | { t: 'instance'; name?: string; page: string; set?: string; variant?: string; component?: string; text?: string; prop?: string; visibleProp?: string; vectorStroke?: ColorRef; vectorFill?: boolean; fillW?: boolean; fillH?: boolean; size?: number; sizeVar?: VarRef; texts?: Record<string, string> }
  /** A drawn line: an absolute M/L/C path whose bounds are 0,0 to w,h (an easing curve). */
  | { t: 'path'; name?: string; d: string; w: number; h: number; stroke: ColorRef & { weight: number } };
type FrameSpec = Extract<NodeSpec, { t: 'frame' }>;
interface TreeVariant { name: string; root: FrameSpec }
/** Responsive components (one variant per layout) and the screens composed from them. Mirrors apps/web/src/figma.ts. */
interface KitLayout {
  name: string;
  mode: string;
  width: number;
  columns: number;
  gutter: number;
  margin: number;
  section: number;
  cardsPerRow: number;
  nav: 'full' | 'menu' | 'logo';
  isi: 'pinned' | 'collapsed' | 'inline';
  buttonHeight: number;
  styles: { display: string; heading: string; body: string; legal: string };
}
interface KitSpec {
  componentsPage: string;
  screensPage: string;
  collections: { color: string; shape: string; responsive: string };
  hex: Record<string, string>;
  layouts: KitLayout[];
  brands: { name: string; mode: string }[];
  content: { brand: string; nav: string[]; headline: string; body: string; cta: string; cards: { title: string; text: string }[]; isiTitle: string; isiText: string; footer: string };
}
const KIT_SETS = ['Header', 'Hero', 'Card', 'ISI', 'Footer'];
/** Kit sets are named "Responsive / Header" etc., so they never collide with the project's own components (a "Footer", say). */
const KIT_PREFIX = 'Responsive / ';
const isKitSet = (n: SceneNode) => n.type === 'COMPONENT_SET' && (KIT_SETS.some((k) => n.name === KIT_PREFIX + k) || (KIT_SETS.indexOf(n.name) >= 0 && n.description === KIT_NOTES[n.name]));
const KIT_NOTES: Record<string, string> = {
  Header: 'Full menu on desktop, menu button on tablet and mobile, logo bar in email.',
  Hero: 'Display type and section spacing step down by layout; the button is full width on mobile.',
  Card: '3 across on desktop, 2 on tablet and email, 1 on mobile.',
  ISI: 'Locked structure. Pinned tray on desktop and tablet, collapsed tray on mobile, full text in the email body.',
  Footer: 'Legal links; email keeps unsubscribe and legal text.',
};
const SCREEN_PREFIX = 'DS Studio · Screen · ';
interface VarRef { collection: string; name: string }
interface ShadowLayer { x: number; y: number; blur: number; spread: number; opacity: number }
/** Variables bound over a frame's plain numbers: padding (all sides, or block/inline), gap, stroke width, fixed width. */
interface FrameVars { pad?: VarRef; padY?: VarRef; padX?: VarRef; padT?: VarRef; padR?: VarRef; padB?: VarRef; padL?: VarRef; gap?: VarRef; stroke?: VarRef; w?: VarRef }
type SheetSection =
  | { kind: 'ramps'; title: string; ramps: { name: string; swatches: { label: string; hex: string; variable: VarRef; pinned: boolean }[] }[] }
  | { kind: 'semantic'; title: string; collection: string; modes: string[]; tokens: { name: string; variable: VarRef; hex: Record<string, string> }[] }
  | { kind: 'type'; title: string; styles: { style: string; sample: string; meta: string }[] }
  | { kind: 'scale'; title: string; shape: 'bar' | 'radius'; items: { label: string; value: number; variable: VarRef }[] };
const SHEET_PREFIX = 'DS Studio · ';
interface ColorRef { collection: string; name: string; hex: string }
interface PluginVariant {
  name: string;
  height: number;
  paddingX: number;
  gap: number;
  radius: { collection: string; name: string; value: number };
  fill: ColorRef | null;
  stroke: (ColorRef & { weight: number }) | null;
  label: { text: string; family: string; fallbackFamily: string; weight: number; size: number; lineHeight: number; fill: ColorRef };
}
interface PluginBatch { id: string; index: number; ops: PluginOp[] }
interface PluginPayload {
  format: string;
  projectId: string;
  toVersion: number;
  batches: PluginBatch[];
  inverse: PluginBatch[];
  /** Figma edits DS Studio has already accepted or rejected (`key=value`): an update may overwrite these. */
  decided?: string[];
}
/** A difference between the file and what DS Studio last applied, made by hand in Figma. */
interface FigmaChange { key: string; kind: 'variable' | 'textStyle' | 'component'; label: string; from: string; to: string; set?: string; variant?: string }

const APPLIED_KEY = 'ds-studio:applied';
const MAX_REMEMBERED = 20000;

figma.showUI(__html__, { width: 380, height: 560, themeColors: true, title: 'DS Studio' });

function hexToRgba(hex: string): RGBA {
  const h = hex.replace('#', '');
  return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255, a: 1 };
}
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const { r, g, b } = hexToRgba(hex);
  return { r, g, b };
}
function rgbaToHex(c: RGBA): string {
  const x = (n: number) => Math.round(n * 255).toString(16).padStart(2, '0');
  return ('#' + x(c.r) + x(c.g) + x(c.b)).toUpperCase();
}

const WEIGHT_STYLES: Record<number, string[]> = {
  300: ['Light'],
  400: ['Regular', 'Book', 'Roman', 'Normal'],
  500: ['Medium'],
  600: ['Semi Bold', 'SemiBold', 'Semibold', 'Demi Bold', 'DemiBold'],
  700: ['Bold'],
  800: ['Extra Bold', 'ExtraBold'],
};

class Writer {
  collections = new Map<string, VariableCollection>();
  variables = new Map<string, Variable>(); // `${collectionId}:${name}`
  textStyles = new Map<string, TextStyle>();
  effectStyles = new Map<string, EffectStyle>();
  gridStyles = new Map<string, GridStyle>();
  /** Layers waiting for the set's component properties (text, swap, visibility), linked once the set exists. */
  pendingRefs: { node: SceneNode; field: 'characters' | 'mainComponent' | 'visible' | 'slotContentId'; prop: string }[] = [];
  /** The variant being drawn: slots are created on it. */
  slotOwner: ComponentNode | null = null;
  /** Focus rings waiting for their parent's final size. */
  rings: { node: RectangleNode; parent: FrameLikeNode; offset: number }[] = [];
  fonts: FontName[] = [];
  warnings: string[] = [];
  private warnedFonts = new Set<string>();
  /** Called during long ops (component sets) so the UI can show what is being built. */
  onDetail: (detail: string) => void = () => {};

  async load(): Promise<void> {
    for (const c of await figma.variables.getLocalVariableCollectionsAsync()) this.collections.set(c.name, c);
    for (const v of await figma.variables.getLocalVariablesAsync()) this.variables.set(`${v.variableCollectionId}:${v.name}`, v);
    for (const s of await figma.getLocalTextStylesAsync()) this.textStyles.set(s.name, s);
    for (const s of await figma.getLocalEffectStylesAsync()) this.effectStyles.set(s.name, s);
    for (const s of await figma.getLocalGridStylesAsync()) this.gridStyles.set(s.name, s);
    this.fonts = (await figma.listAvailableFontsAsync()).map((f) => f.fontName);
  }

  modeId(c: VariableCollection, name: string): string {
    const m = c.modes.find((x) => x.name === name);
    if (!m) throw new Error(`Mode "${name}" missing in collection "${c.name}"`);
    return m.modeId;
  }

  findVar(collection: string, name: string): Variable | undefined {
    const c = this.collections.get(collection);
    return c ? this.variables.get(`${c.id}:${name}`) : undefined;
  }

  resolveFont(family: string, fallback: string, weight: number): { font: FontName; substituted: boolean } {
    // Exact weight first, then the nearest weights in the same family (Arial has no Semi Bold: use Bold).
    const weights = [weight, ...[100, 200, 300].flatMap((d) => [weight + d, weight - d])].filter((w) => WEIGHT_STYLES[w]);
    if (!weights.length) weights.push(400);
    for (const fam of [family, fallback, 'Inter']) {
      for (const w of weights) {
        for (const st of WEIGHT_STYLES[w] ?? []) {
          if (this.fonts.some((f) => f.family === fam && f.style === st)) return { font: { family: fam, style: st }, substituted: fam !== family };
        }
      }
    }
    return { font: { family: 'Inter', style: 'Regular' }, substituted: true };
  }

  async page(name: string, create = true): Promise<PageNode | undefined> {
    let p = figma.root.children.find((x) => x.name === name);
    if (!p && create) {
      p = figma.createPage();
      p.name = name;
    }
    if (p) await p.loadAsync(); // pages load on demand ("dynamic-page" document access)
    return p;
  }

  async findSet(pageName: string, name: string): Promise<ComponentSetNode | undefined> {
    const p = await this.page(pageName, false);
    return p?.children.find((n): n is ComponentSetNode => n.type === 'COMPONENT_SET' && n.name === name);
  }

  /** Solid paint bound to a variable; falls back to the raw colour if the variable is missing. */
  paint(ref: ColorRef): SolidPaint {
    const base: SolidPaint = { type: 'SOLID', color: hexToRgb(ref.hex) };
    if (!ref.name) return base; // a plain color (an accepted Figma edit that unlinked the token)
    const v = this.findVar(ref.collection, ref.name);
    if (!v) {
      this.warnings.push(`Variable ${ref.collection}/${ref.name} not found — used ${ref.hex} unbound`);
      return base;
    }
    return figma.variables.setBoundVariableForPaint(base, 'color', v);
  }

  async buildVariant(c: ComponentNode, spec: PluginVariant): Promise<void> {
    c.name = spec.name;
    c.layoutMode = 'HORIZONTAL';
    c.primaryAxisAlignItems = 'CENTER';
    c.counterAxisAlignItems = 'CENTER';
    c.paddingLeft = spec.paddingX;
    c.paddingRight = spec.paddingX;
    c.paddingTop = 0;
    c.paddingBottom = 0;
    c.itemSpacing = spec.gap;
    c.resize(Math.max(1, c.width), spec.height);
    c.primaryAxisSizingMode = 'AUTO'; // width hugs the label
    c.counterAxisSizingMode = 'FIXED'; // height is the control height
    c.fills = spec.fill ? [this.paint(spec.fill)] : [];
    if (spec.stroke) {
      c.strokes = [this.paint(spec.stroke)];
      c.strokeWeight = spec.stroke.weight;
      c.strokeAlign = spec.stroke.weight > 1 ? 'OUTSIDE' : 'INSIDE'; // focus ring sits outside the control
    } else {
      c.strokes = [];
    }
    c.cornerRadius = spec.radius.value;
    const rv = spec.radius.name ? this.findVar(spec.radius.collection, spec.radius.name) : undefined;
    for (const corner of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'] as const) c.setBoundVariable(corner, rv ?? null);

    let t = c.children.find((n): n is TextNode => n.type === 'TEXT');
    if (!t) {
      t = figma.createText();
      c.appendChild(t);
    }
    const l = spec.label;
    const { font, substituted } = this.resolveFont(l.family, l.fallbackFamily, l.weight);
    if (substituted && !this.warnedFonts.has(l.family)) {
      this.warnedFonts.add(l.family);
      this.warnings.push(`Components: "${l.family}" not available — labels use ${font.family} ${font.style}`);
    }
    await figma.loadFontAsync(font);
    t.name = 'Label';
    t.fontName = font;
    t.characters = l.text;
    t.fontSize = l.size;
    t.lineHeight = { unit: 'PIXELS', value: l.lineHeight };
    t.fills = [this.paint(l.fill)];
  }

  // ---------------------------------------------------------------- foundations sheet
  async label(chars: string, size: number, weight: number, color: SolidPaint): Promise<TextNode> {
    const { font } = this.resolveFont('Inter', 'Inter', weight);
    await figma.loadFontAsync(font);
    const t = figma.createText();
    t.fontName = font;
    t.characters = chars;
    t.fontSize = size;
    t.lineHeight = { unit: 'PIXELS', value: Math.round(size * 1.4) };
    t.fills = [color];
    return t;
  }

  stack(dir: 'HORIZONTAL' | 'VERTICAL', gap: number, pad = 0): FrameNode {
    const f = figma.createFrame();
    f.layoutMode = dir;
    f.primaryAxisSizingMode = 'AUTO';
    f.counterAxisSizingMode = 'AUTO';
    f.counterAxisAlignItems = dir === 'HORIZONTAL' ? 'CENTER' : 'MIN';
    f.itemSpacing = gap;
    f.paddingLeft = f.paddingRight = f.paddingTop = f.paddingBottom = pad;
    f.fills = [];
    return f;
  }

  swatch(w: number, h: number, fill: SolidPaint, radius = 8): RectangleNode {
    const r = figma.createRectangle();
    r.resize(w, h);
    r.cornerRadius = radius;
    r.fills = [fill];
    return r;
  }

  async ensureSheet(op: { page: string; sections: SheetSection[] }): Promise<void> {
    const page = (await this.page(op.page)) as PageNode;
    // The sheet is a projection: redraw it each time (nothing links to these frames).
    for (const n of page.children.slice()) if (n.name.startsWith(SHEET_PREFIX)) n.remove();
    const ink: SolidPaint = { type: 'SOLID', color: hexToRgb('#17181C') };
    const muted: SolidPaint = { type: 'SOLID', color: hexToRgb('#5C5F66') };
    const white: SolidPaint = { type: 'SOLID', color: hexToRgb('#FFFFFF') };
    let y = 0;
    for (const sec of op.sections) {
      this.onDetail(`Foundations page: ${sec.title}`);
      await tick();
      const frame = this.stack('VERTICAL', 20, 40);
      frame.name = SHEET_PREFIX + sec.title;
      frame.fills = [white];
      frame.cornerRadius = 16;
      page.appendChild(frame);
      frame.x = 0;
      frame.y = y;
      frame.appendChild(await this.label(sec.title, 24, 600, ink));

      if (sec.kind === 'ramps') {
        for (const ramp of sec.ramps) {
          const row = this.stack('HORIZONTAL', 8);
          const name = await this.label(ramp.name, 13, 600, ink);
          name.textAutoResize = 'NONE';
          name.resize(96, 18);
          row.appendChild(name);
          for (const sw of ramp.swatches) {
            const cell = this.stack('VERTICAL', 4);
            const rect = this.swatch(64, 56, this.paint({ ...sw.variable, hex: sw.hex }));
            if (sw.pinned) {
              rect.strokes = [ink];
              rect.strokeWeight = 2;
              rect.strokeAlign = 'OUTSIDE';
            }
            cell.appendChild(rect);
            cell.appendChild(await this.label(sw.label + (sw.pinned ? ' · brand' : ''), 11, 500, ink));
            cell.appendChild(await this.label(sw.hex, 10, 400, muted));
            row.appendChild(cell);
          }
          frame.appendChild(row);
        }
      } else if (sec.kind === 'semantic') {
        const cols = this.stack('HORIZONTAL', 24);
        const collection = this.collections.get(sec.collection);
        for (const mode of sec.modes) {
          const col = this.stack('VERTICAL', 10, 24);
          col.cornerRadius = 12;
          const page = this.paint({ collection: sec.collection, name: 'surface/page', hex: mode === 'Dark' ? '#17181C' : '#FFFFFF' });
          const text = this.paint({ collection: sec.collection, name: 'text/primary', hex: mode === 'Dark' ? '#FFFFFF' : '#17181C' });
          col.fills = [page];
          // Show this column in its mode, so the same variables render Light and Dark side by side.
          const m = collection?.modes.find((x) => x.name === mode);
          if (collection && m) col.setExplicitVariableModeForCollection(collection, m.modeId);
          col.appendChild(await this.label(mode, 16, 600, text));
          for (const t of sec.tokens) {
            const row = this.stack('HORIZONTAL', 10);
            row.appendChild(this.swatch(32, 32, this.paint({ ...t.variable, hex: t.hex[mode] ?? '#FF00FF' }), 6));
            row.appendChild(await this.label(t.name, 12, 500, text));
            col.appendChild(row);
          }
          cols.appendChild(col);
        }
        frame.appendChild(cols);
      } else if (sec.kind === 'type') {
        for (const st of sec.styles) {
          const style = this.textStyles.get(st.style);
          const row = this.stack('VERTICAL', 4);
          const sample = await this.label(st.sample, 16, 400, ink);
          if (style) {
            await figma.loadFontAsync(style.fontName);
            await sample.setTextStyleIdAsync(style.id);
          } else {
            this.warnings.push(`Foundations page: text style ${st.style} not found`);
          }
          row.appendChild(sample);
          row.appendChild(await this.label(st.meta, 11, 400, muted));
          frame.appendChild(row);
        }
      } else {
        for (const it of sec.items) {
          const row = this.stack('HORIZONTAL', 16);
          const v = this.findVar(it.variable.collection, it.variable.name);
          const brand = this.paint({ collection: 'Color', name: 'action/primary', hex: '#5B4BDB' });
          if (sec.shape === 'bar') {
            const bar = this.swatch(Math.max(1, it.value), 16, brand, 2);
            if (v) bar.setBoundVariable('width', v);
            row.appendChild(bar);
          } else {
            const box = this.swatch(64, 64, this.paint({ collection: 'Color', name: 'fill/accent', hex: '#EFEDFF' }), it.value);
            if (v) for (const corner of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'] as const) box.setBoundVariable(corner, v);
            row.appendChild(box);
          }
          row.appendChild(await this.label(it.label, 12, 500, ink));
          frame.appendChild(row);
        }
      }
      y += frame.height + 80;
    }
  }

  /** Grid: one column per state, one row per variant × size. */
  layoutSet(set: ComponentSetNode, props: { name: string; values: string[] }[]): void {
    const parse = (name: string): Record<string, string> => {
      const out: Record<string, string> = {};
      for (const part of name.split(',')) {
        const [k, v] = part.split('=').map((x) => x.trim());
        if (k && v) out[k] = v;
      }
      return out;
    };
    const [rowsA, cols, rowsB] = props;
    const comps = set.children.filter((n): n is ComponentNode => n.type === 'COMPONENT');
    const colW = Math.max(120, ...comps.map((c) => c.width)) + 24;
    const rowH = Math.max(...comps.map((c) => c.height), 32) + 24;
    const nA = rowsA ? rowsA.values.length : 1;
    for (const c of comps) {
      const p = parse(c.name);
      const col = cols ? Math.max(0, cols.values.indexOf(p[cols.name] ?? '')) : 0;
      const a = rowsA ? Math.max(0, rowsA.values.indexOf(p[rowsA.name] ?? '')) : 0;
      const b = rowsB ? Math.max(0, rowsB.values.indexOf(p[rowsB.name] ?? '')) : 0;
      c.x = 24 + col * colW;
      c.y = 24 + (b * nA + a) * rowH;
    }
    const nCols = cols ? cols.values.length : 1;
    const nRows = nA * (rowsB ? rowsB.values.length : 1);
    set.resizeWithoutConstraints(24 + nCols * colW, 24 + nRows * rowH);
  }

  // ---------------------------------------------------------------- responsive kit
  async styledText(chars: string, style: string, fill: SolidPaint, width?: number, name?: string): Promise<TextNode> {
    const s = this.textStyles.get(style);
    const font = s && s.fontName ? s.fontName : this.resolveFont('Inter', 'Inter', 400).font;
    await figma.loadFontAsync(font);
    const t = figma.createText();
    t.fontName = font;
    t.characters = chars;
    if (s) await t.setTextStyleIdAsync(s.id);
    else this.warnings.push(`Text style ${style} not found: used ${font.family} ${font.style}`);
    t.fills = [fill];
    if (name) t.name = name;
    if (width) {
      t.textAutoResize = 'HEIGHT';
      t.resize(width, t.height);
    }
    return t;
  }

  bindRadius(node: FrameLikeNode | RectangleNode, collection: string, name: string): void {
    const v = this.findVar(collection, name);
    for (const corner of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'] as const) node.setBoundVariable(corner, v ?? null);
  }

  async buildPiece(kind: string, c: ComponentNode, l: KitLayout, op: KitSpec): Promise<void> {
    const P = (name: string) => this.paint({ collection: op.collections.color, name, hex: op.hex[name] ?? '#FF00FF' });
    const inner = l.width - l.margin * 2;
    c.name = `Layout=${l.name}`;
    c.fills = [];
    c.strokes = [];
    c.itemSpacing = 0;
    c.paddingTop = c.paddingBottom = c.paddingLeft = c.paddingRight = 0;
    if (kind === 'Header') {
      c.layoutMode = 'HORIZONTAL';
      c.resize(l.width, l.nav === 'menu' ? 56 : 64);
      c.primaryAxisSizingMode = 'FIXED';
      c.counterAxisSizingMode = 'FIXED';
      c.primaryAxisAlignItems = l.nav === 'logo' ? 'CENTER' : 'SPACE_BETWEEN';
      c.counterAxisAlignItems = 'CENTER';
      c.paddingLeft = c.paddingRight = l.margin;
      c.fills = [P('surface/page')];
      c.strokes = [P('border/default')];
      c.strokeWeight = 1;
      c.strokeAlign = 'INSIDE';
      c.appendChild(await this.styledText(op.content.brand, l.styles.heading, P('action/primary'), undefined, 'Logo'));
      if (l.nav === 'full') {
        const nav = this.stack('HORIZONTAL', 24);
        nav.name = 'Menu';
        for (const x of op.content.nav) nav.appendChild(await this.styledText(x, l.styles.body, P('text/primary')));
        c.appendChild(nav);
      } else if (l.nav === 'menu') c.appendChild(await this.styledText('Menu ☰', l.styles.body, P('text/primary'), undefined, 'Menu button'));
    } else if (kind === 'Hero') {
      c.layoutMode = 'VERTICAL';
      c.resize(l.width, 100);
      c.counterAxisSizingMode = 'FIXED';
      c.primaryAxisSizingMode = 'AUTO';
      c.counterAxisAlignItems = 'MIN';
      c.paddingLeft = c.paddingRight = l.margin;
      c.paddingTop = c.paddingBottom = l.section;
      c.itemSpacing = 16;
      c.fills = [P('fill/accent')];
      c.appendChild(await this.styledText(op.content.headline, l.styles.display, P('text/primary'), Math.min(inner, 720), 'Headline'));
      c.appendChild(await this.styledText(op.content.body, l.styles.body, P('text/muted'), Math.min(inner, 560), 'Body'));
      const b = this.stack('HORIZONTAL', 8);
      b.name = 'Button';
      b.primaryAxisAlignItems = 'CENTER';
      b.paddingLeft = b.paddingRight = 20;
      b.fills = [P('action/primary')];
      b.appendChild(await this.styledText(op.content.cta, l.styles.heading, P('action/on-primary'), undefined, 'Label'));
      b.resize(l.nav === 'menu' && l.width < 600 ? inner : Math.max(b.width, 120), l.buttonHeight);
      b.primaryAxisSizingMode = l.nav === 'menu' && l.width < 600 ? 'FIXED' : 'AUTO';
      b.counterAxisSizingMode = 'FIXED';
      this.bindRadius(b, op.collections.shape, 'radius/control');
      c.appendChild(b);
    } else if (kind === 'Card') {
      const w = Math.floor((inner - l.gutter * (l.cardsPerRow - 1)) / l.cardsPerRow);
      c.layoutMode = 'VERTICAL';
      c.resize(w, 100);
      c.counterAxisSizingMode = 'FIXED';
      c.primaryAxisSizingMode = 'AUTO';
      c.counterAxisAlignItems = 'MIN';
      c.paddingLeft = c.paddingRight = c.paddingTop = c.paddingBottom = 16;
      c.itemSpacing = 8;
      c.fills = [P('surface/page')];
      c.strokes = [P('border/default')];
      c.strokeWeight = 1;
      c.strokeAlign = 'INSIDE';
      this.bindRadius(c, op.collections.shape, 'radius/card');
      const img = this.swatch(w - 32, l.width < 600 ? 140 : 120, P('surface/subtle'), 4);
      img.name = 'Image';
      c.appendChild(img);
      const card = op.content.cards[0] ?? { title: 'Card', text: '' };
      c.appendChild(await this.styledText(card.title, l.styles.heading, P('text/primary'), w - 32, 'Title'));
      c.appendChild(await this.styledText(card.text, l.styles.body, P('text/muted'), w - 32, 'Text'));
    } else if (kind === 'ISI') {
      c.layoutMode = 'VERTICAL';
      c.resize(l.width, 100);
      c.counterAxisSizingMode = 'FIXED';
      c.primaryAxisSizingMode = 'AUTO';
      c.counterAxisAlignItems = 'MIN';
      c.paddingLeft = c.paddingRight = l.margin;
      c.paddingTop = c.paddingBottom = 16;
      c.itemSpacing = 6;
      c.fills = [P('surface/page')];
      this.bindRadius(c, op.collections.shape, 'radius/safety');
      const rule = this.swatch(inner, 3, P('border/safety'), 0);
      rule.name = 'Safety rule';
      c.appendChild(rule);
      const head = this.stack('HORIZONTAL', 8);
      head.name = 'Title row';
      head.primaryAxisAlignItems = 'SPACE_BETWEEN';
      head.appendChild(await this.styledText(op.content.isiTitle, l.styles.legal, P('text/primary'), undefined, 'Title'));
      if (l.isi !== 'inline') head.appendChild(await this.styledText('Expand ▴', l.styles.legal, P('action/primary'), undefined, 'Expand'));
      head.resize(inner, head.height);
      head.primaryAxisSizingMode = 'FIXED';
      c.appendChild(head);
      const text = l.isi === 'collapsed' ? `${op.content.isiText.slice(0, 80)}…` : op.content.isiText;
      c.appendChild(await this.styledText(text, l.styles.legal, P('text/primary'), inner, 'Text'));
    } else {
      c.layoutMode = 'VERTICAL';
      c.resize(l.width, 100);
      c.counterAxisSizingMode = 'FIXED';
      c.primaryAxisSizingMode = 'AUTO';
      c.paddingLeft = c.paddingRight = l.margin;
      c.paddingTop = c.paddingBottom = 24;
      c.fills = [P('surface/inverse')];
      c.appendChild(await this.styledText(l.isi === 'inline' ? `${op.content.footer} · Unsubscribe` : op.content.footer, l.styles.legal, P('text/inverse'), inner, 'Legal'));
    }
  }

  async ensureKit(op: KitSpec): Promise<void> {
    const page = (await this.page(op.componentsPage)) as PageNode;
    const screens = (await this.page(op.screensPage)) as PageNode;
    // A projection, like the foundations sheet: redrawn on every apply.
    for (const n of page.children.slice()) if (isKitSet(n)) n.remove(); // also unprefixed sets from older versions
    for (const n of screens.children.slice()) if (n.name.indexOf(SCREEN_PREFIX) === 0) n.remove();
    const sets = new Map<string, ComponentSetNode>();
    let y = page.children.reduce((m, n) => Math.max(m, n.y + n.height), -120) + 120;
    for (const kind of KIT_SETS) {
      this.onDetail(`${op.componentsPage} / ${kind}: ${op.layouts.length} layouts`);
      await tick();
      const comps: ComponentNode[] = [];
      for (const l of op.layouts) {
        const c = figma.createComponent();
        page.appendChild(c);
        await this.buildPiece(kind, c, l, op);
        comps.push(c);
      }
      const set = figma.combineAsVariants(comps, page);
      set.name = KIT_PREFIX + kind;
      set.description = KIT_NOTES[kind] ?? '';
      let x = 40;
      let h = 0;
      for (const c of comps) {
        c.x = x;
        c.y = 40;
        x += c.width + 40;
        h = Math.max(h, c.height);
      }
      set.resizeWithoutConstraints(x, h + 80);
      set.x = 0;
      set.y = y;
      y += set.height + 80;
      sets.set(kind, set);
    }
    const variant = (kind: string, l: KitLayout) => sets.get(kind)?.children.find((n): n is ComponentNode => n.type === 'COMPONENT' && n.name === `Layout=${l.name}`);
    const coll = (name: string) => this.collections.get(name);
    const setMode = (f: FrameNode, collection: string, mode: string) => {
      const c = coll(collection);
      const m = c?.modes.find((x) => x.name === mode);
      if (c && m) f.setExplicitVariableModeForCollection(c, m.modeId);
    };
    const screen = async (l: KitLayout, brand?: { name: string; mode: string }): Promise<FrameNode> => {
      this.onDetail(`${op.screensPage}: ${brand ? brand.name : l.name}`);
      await tick();
      const f = figma.createFrame();
      screens.appendChild(f);
      f.name = SCREEN_PREFIX + (brand ? `${brand.name} · ${l.name}` : `${l.name} ${l.width}`);
      f.layoutMode = 'VERTICAL';
      f.resize(l.width, 100);
      f.counterAxisSizingMode = 'FIXED';
      f.primaryAxisSizingMode = 'AUTO';
      f.itemSpacing = 0;
      f.fills = [this.paint({ collection: op.collections.color, name: 'surface/page', hex: op.hex['surface/page'] ?? '#FFFFFF' })];
      f.layoutGrids = [{ pattern: 'COLUMNS', alignment: 'STRETCH', gutterSize: l.gutter, count: l.columns, offset: l.margin, visible: true, color: { r: 0.91, g: 0.3, b: 0.24, a: 0.06 } }];
      setMode(f, op.collections.responsive, l.mode);
      if (brand) {
        setMode(f, op.collections.color, brand.mode);
        setMode(f, op.collections.shape, brand.mode);
      }
      const place = (kind: string, into: FrameNode | ComponentNode = f) => {
        const v = variant(kind, l);
        if (!v) return null;
        const i = v.createInstance();
        into.appendChild(i);
        return i;
      };
      place('Header');
      place('Hero');
      const grid = this.stack('VERTICAL', l.gutter);
      grid.name = 'Cards';
      grid.paddingLeft = grid.paddingRight = l.margin;
      grid.paddingTop = grid.paddingBottom = Math.round(l.section / 2);
      let row: FrameNode | null = null;
      for (let i = 0; i < op.content.cards.length; i++) {
        if (i % l.cardsPerRow === 0) {
          row = this.stack('HORIZONTAL', l.gutter);
          row.counterAxisAlignItems = 'MIN';
          grid.appendChild(row);
        }
        const inst = place('Card', row as FrameNode);
        const card = op.content.cards[i];
        if (inst && card && i > 0) {
          for (const n of inst.children) {
            if (n.type !== 'TEXT' || (n.name !== 'Title' && n.name !== 'Text')) continue;
            await figma.loadFontAsync(n.fontName);
            n.characters = n.name === 'Title' ? card.title : card.text;
          }
        }
      }
      f.appendChild(grid);
      place('ISI');
      place('Footer');
      return f;
    };
    let x = 0;
    let rowH = 0;
    for (const l of op.layouts) {
      const f = await screen(l);
      f.x = x;
      f.y = 0;
      x += f.width + 120;
      rowH = Math.max(rowH, f.height);
    }
    const small = op.layouts.find((l) => l.name === 'Mobile') ?? op.layouts[op.layouts.length - 1];
    if (small && op.brands.length > 1) {
      x = 0;
      for (const b of op.brands) {
        const f = await screen(small, b);
        f.x = x;
        f.y = rowH + 240;
        x += f.width + 80;
      }
    }
  }

  /** Draws one tree node. Frames are auto-layout; colors, radii and text styles are bound wherever a variable exists. */
  /** Documentation text: no text style, a given family (Inter by default), size, weight and line height. */
  async docText(spec: Extract<NodeSpec, { t: 'text' }>): Promise<TextNode> {
    // A brand family the file lacks falls back to Inter. Not a warning: the Typography page says so on the canvas.
    const font = spec.mono ? await this.monoFont() : this.resolveFont(spec.family ?? 'Inter', 'Inter', spec.weight ?? 400).font;
    await figma.loadFontAsync(font);
    const t = figma.createText();
    t.fontName = font;
    t.characters = spec.text;
    t.fontSize = spec.size ?? 14;
    t.lineHeight = { unit: 'PIXELS', value: spec.lh ?? Math.round((spec.size ?? 14) * 1.45) };
    t.fills = [this.paint(spec.fill)];
    if (spec.name) t.name = spec.name;
    if (spec.w) {
      t.textAutoResize = 'HEIGHT';
      t.resize(spec.w, t.height);
    }
    return t;
  }

  private mono: FontName | null = null;
  async monoFont(): Promise<FontName> {
    if (!this.mono) {
      const fam = ['Roboto Mono', 'JetBrains Mono', 'IBM Plex Mono', 'Source Code Pro', 'Courier New'].find((f) => this.fonts.some((x) => x.family === f && x.style === 'Regular'));
      this.mono = fam ? { family: fam, style: 'Regular' } : this.resolveFont('Inter', 'Inter', 400).font;
    }
    return this.mono;
  }

  async buildNode(spec: NodeSpec, parent: FrameLikeNode): Promise<void> {
    if (spec.t === 'text') {
      const t = spec.style ? await this.styledText(spec.text, spec.style, this.paint(spec.fill), spec.w, spec.name) : await this.docText(spec);
      parent.appendChild(t);
      if (spec.fillW) {
        t.textAutoResize = 'HEIGHT';
        t.layoutSizingHorizontal = 'FILL';
      }
      if (spec.bind) await this.bindType(t, spec.bind);
      if (spec.underline) t.textDecoration = 'UNDERLINE';
      if (spec.align) t.textAlignHorizontal = spec.align;
      if (spec.prop) this.pendingRefs.push({ node: t, field: 'characters', prop: spec.prop });
      if (spec.visibleProp) this.pendingRefs.push({ node: t, field: 'visible', prop: spec.visibleProp });
      return;
    }
    if (spec.t === 'rect') {
      const r = figma.createRectangle();
      r.name = spec.name ?? 'Shape';
      r.resize(spec.w, spec.h);
      r.fills = spec.fill ? [this.paint(spec.fill)] : [];
      if (spec.stroke) {
        r.strokes = [this.paint(spec.stroke)];
        r.strokeWeight = spec.stroke.weight;
        r.strokeAlign = spec.stroke.align ?? 'INSIDE';
      }
      r.cornerRadius = spec.radius?.value ?? 0;
      if (spec.radius?.name) this.bindRadius(r, spec.radius.collection, spec.radius.name);
      parent.appendChild(r);
      if (spec.vars) this.bindNumbers(r, [['width', spec.vars.w], ['height', spec.vars.h], ['strokeWeight', spec.vars.stroke]]);
      if (spec.effect) await this.applyEffect(r, spec.effect);
      if (spec.fillW) r.layoutSizingHorizontal = 'FILL';
      if (spec.ring) {
        // Out of the auto layout, `offset` px around the parent on every side, stretching with it.
        r.layoutPositioning = 'ABSOLUTE';
        this.rings.push({ node: r, parent, offset: spec.ring.offset });
      }
      return;
    }
    if (spec.t === 'path') {
      const v = figma.createVector();
      v.name = spec.name ?? 'Path';
      v.vectorPaths = [{ windingRule: 'NONE', data: spec.d }];
      v.fills = [];
      v.strokes = [this.paint(spec.stroke)];
      v.strokeWeight = spec.stroke.weight;
      v.strokeCap = 'ROUND';
      v.strokeJoin = 'ROUND';
      parent.appendChild(v);
      return;
    }
    if (spec.t === 'instance') {
      const main = spec.component ? await this.findComponent(spec.page, spec.component) : (await this.findSet(spec.page, spec.set ?? ''))?.children.find((n): n is ComponentNode => n.type === 'COMPONENT' && n.name === spec.variant);
      if (!main) {
        this.warnings.push(`Component ${spec.component ?? `${spec.set} / ${spec.variant}`} not found: drew a label instead`);
        parent.appendChild(await this.label(spec.text ?? spec.component ?? spec.variant ?? '?', 14, 600, { type: 'SOLID', color: hexToRgb('#5C5F66') }));
        return;
      }
      const inst = main.createInstance();
      if (spec.name) inst.name = spec.name;
      parent.appendChild(inst);
      if (spec.size) inst.resize(spec.size, spec.size);
      if (spec.sizeVar) this.bindNumbers(inst, [['width', spec.sizeVar], ['height', spec.sizeVar]]);
      if (spec.fillW) inst.layoutSizingHorizontal = 'FILL';
      if (spec.fillH) inst.layoutSizingVertical = 'FILL';
      if (spec.vectorStroke) {
        // Icon color: the inner vector's stroke, bound to the token. Kept when the icon is swapped (same layer name).
        const paint = this.paint(spec.vectorStroke);
        const walk = (n: SceneNode): void => {
          if (n.type === 'VECTOR' && n.name === 'Vector') {
            n.strokes = [paint];
            if (spec.vectorFill) n.fills = [paint];
          }
          if ('children' in n) for (const c of n.children) walk(c);
        };
        walk(inst);
      }
      if (spec.prop) this.pendingRefs.push({ node: inst, field: 'mainComponent', prop: spec.prop });
      if (spec.visibleProp) this.pendingRefs.push({ node: inst, field: 'visible', prop: spec.visibleProp });
      // The first text layer, however deep (a tab's label, an accordion item's title).
      const firstText = (n: SceneNode): TextNode | undefined => {
        if (n.type === 'TEXT') return n;
        if ('children' in n) for (const c of n.children) {
          const t = firstText(c);
          if (t) return t;
        }
        return undefined;
      };
      const label = spec.text ? firstText(inst) : undefined;
      if (label && spec.text) {
        await figma.loadFontAsync(label.fontName);
        label.characters = spec.text;
      }
      // Named text layers, however deep (a result's address, a field's placeholder and helper).
      for (const [layer, value] of Object.entries(spec.texts ?? {})) {
        const named = (n: SceneNode): TextNode | undefined => {
          if (n.type === 'TEXT' && n.name === layer) return n;
          if ('children' in n) for (const c of n.children) {
            const t = named(c);
            if (t) return t;
          }
          return undefined;
        };
        const t = named(inst);
        if (!t) {
          this.warnings.push(`${spec.set ?? spec.component}: no text layer “${layer}” to set`);
          continue;
        }
        await figma.loadFontAsync(t.fontName);
        t.characters = value;
      }
      return;
    }
    const owner = spec.slot ? this.slotOwner : null;
    if (spec.slot && !owner?.createSlot && !this.warnedFonts.has('slot')) {
      this.warnings.push('This version of Figma cannot create slots: drew plain frames instead');
      this.warnedFonts.add('slot');
    }
    const f: FrameNode | SlotNode = owner?.createSlot ? owner.createSlot() : figma.createFrame();
    parent.appendChild(f);
    await this.styleFrame(f, spec);
    if (spec.slot && f.type === 'SLOT') {
      // Figma names the slot's property after the layer.
      f.name = spec.slot;
      this.pendingRefs.push({ node: f, field: 'slotContentId', prop: spec.slot });
    }
    if (spec.visibleProp) this.pendingRefs.push({ node: f, field: 'visible', prop: spec.visibleProp });
  }

  /** Binds number variables (padding, gap, stroke width, size) over the values already set; a missing variable leaves the value and warns once. */
  bindNumbers(node: FrameLikeNode | RectangleNode, binds: [VariableBindableNodeField, VarRef | undefined][]): void {
    for (const [field, ref] of binds) {
      if (!ref) continue;
      const v = this.findVar(ref.collection, ref.name);
      if (!v) {
        if (!this.warnedFonts.has(`var:${ref.collection}/${ref.name}`)) this.warnings.push(`Variable ${ref.collection}/${ref.name} not found: kept the plain value`);
        this.warnedFonts.add(`var:${ref.collection}/${ref.name}`);
        continue;
      }
      node.setBoundVariable(field, v);
    }
  }

  /** Applies a local effect style by name. */
  async applyEffect(node: FrameLikeNode | RectangleNode, name: string): Promise<void> {
    const s = this.effectStyles.get(name);
    if (!s) {
      if (!this.warnedFonts.has(`effect:${name}`)) this.warnings.push(`Effect style ${name} not found: drawn without it`);
      this.warnedFonts.add(`effect:${name}`);
      return;
    }
    await node.setEffectStyleIdAsync(s.id);
  }

  /** Binds typography variables on a text node, as BDS binds its labels; the font for the bound family and weight is loaded first. */
  async bindType(t: TextNode, bind: { fontSize?: VarRef; lineHeight?: VarRef; fontFamily?: VarRef; fontWeight?: VarRef }): Promise<void> {
    const first = (ref?: VarRef): VariableValue | undefined => {
      const v = ref ? this.findVar(ref.collection, ref.name) : undefined;
      return v ? Object.values(v.valuesByMode)[0] : undefined;
    };
    const family = first(bind.fontFamily);
    const weight = first(bind.fontWeight);
    if (typeof family === 'string') {
      const { font } = this.resolveFont(family, 'Inter', typeof weight === 'number' ? weight : 700);
      await figma.loadFontAsync(font);
      t.fontName = font;
    }
    for (const field of ['fontSize', 'lineHeight', 'fontFamily', 'fontWeight'] as const) {
      const ref = bind[field];
      const v = ref ? this.findVar(ref.collection, ref.name) : undefined;
      if (!ref) continue;
      if (!v) {
        this.warnings.push(`Typography variable ${ref.collection}/${ref.name} not found`);
        continue;
      }
      try {
        t.setBoundVariable(field, v);
      } catch (e) {
        if (!this.warnedFonts.has(`bind:${field}`)) this.warnings.push(`Could not bind ${field} to ${ref.name}: ${String(e)}`);
        this.warnedFonts.add(`bind:${field}`);
      }
    }
  }

  async findComponent(page: string, name: string): Promise<ComponentNode | undefined> {
    const p = await this.page(page, false);
    return p?.children.find((n): n is ComponentNode => n.type === 'COMPONENT' && n.name === name);
  }

  /** Applies a frame spec to a frame or a component (the variant itself), then draws its children. */
  async styleFrame(f: FrameLikeNode, spec: FrameSpec): Promise<void> {
    if (spec.name) f.name = spec.name;
    f.layoutMode = spec.dir === 'H' ? 'HORIZONTAL' : 'VERTICAL';
    const [pt, pr, pb, pl] = typeof spec.pad === 'number' ? [spec.pad, spec.pad, spec.pad, spec.pad] : (spec.pad ?? [0, 0, 0, 0]);
    f.paddingTop = pt;
    f.paddingRight = pr;
    f.paddingBottom = pb;
    f.paddingLeft = pl;
    f.itemSpacing = spec.gap ?? 0;
    f.primaryAxisAlignItems = spec.main ?? 'MIN';
    f.counterAxisAlignItems = spec.cross ?? (spec.dir === 'H' ? 'CENTER' : 'MIN');
    f.fills = spec.fill ? [this.paint(spec.fill)] : [];
    if (spec.stroke) {
      f.strokes = [this.paint(spec.stroke)];
      f.strokeAlign = 'INSIDE';
      if (spec.stroke.side) {
        f.strokeTopWeight = spec.stroke.side === 'top' ? spec.stroke.weight : 0;
        f.strokeBottomWeight = spec.stroke.side === 'bottom' ? spec.stroke.weight : 0;
        f.strokeLeftWeight = spec.stroke.side === 'left' ? spec.stroke.weight : 0;
        f.strokeRightWeight = 0;
      } else f.strokeWeight = spec.stroke.weight;
    } else f.strokes = [];
    f.cornerRadius = spec.radius?.value ?? 0;
    this.bindRadius(f, spec.radius?.collection ?? '', spec.radius?.name ?? '');
    for (const m of spec.modes ?? []) {
      const c = this.collections.get(m.collection);
      const mode = c?.modes.find((x) => x.name === m.mode);
      if (c && mode) f.setExplicitVariableModeForCollection(c, mode.modeId);
      else this.warnings.push(`Mode ${m.collection} / ${m.mode} not found: shown in the default mode`);
    }
    if (spec.vars) {
      const v = spec.vars;
      const side = spec.stroke?.side;
      const strokeField = side === 'bottom' ? 'strokeBottomWeight' : side === 'top' ? 'strokeTopWeight' : side === 'left' ? 'strokeLeftWeight' : 'strokeWeight';
      this.bindNumbers(f, [
        ['paddingTop', v.padT ?? v.padY ?? v.pad], ['paddingBottom', v.padB ?? v.padY ?? v.pad], ['paddingLeft', v.padL ?? v.padX ?? v.pad], ['paddingRight', v.padR ?? v.padX ?? v.pad],
        ['itemSpacing', v.gap], [strokeField, v.stroke],
      ]);
    }
    if (spec.effect) await this.applyEffect(f, spec.effect);
    if (spec.grid) {
      const g = this.gridStyles.get(spec.grid);
      if (g) await f.setGridStyleIdAsync(g.id);
      else if (!this.warnedFonts.has(`grid:${spec.grid}`)) {
        this.warnings.push(`Grid style ${spec.grid} not found: drawn without it`);
        this.warnedFonts.add(`grid:${spec.grid}`);
      }
    }
    // Fixed size on an axis only when the spec gives one; otherwise hug the content.
    f.resize(Math.max(1, spec.w ?? f.width), Math.max(1, spec.h ?? f.height));
    const horizontal = spec.dir === 'H';
    f.primaryAxisSizingMode = (horizontal ? spec.w : spec.h) !== undefined ? 'FIXED' : 'AUTO';
    f.counterAxisSizingMode = (horizontal ? spec.h : spec.w) !== undefined ? 'FIXED' : 'AUTO';
    if (spec.vars?.w && spec.w !== undefined) this.bindNumbers(f, [['width', spec.vars.w]]);
    for (const c of spec.children ?? []) await this.buildNode(c, f);
    if (spec.fillW && (f.type === 'FRAME' || f.type === 'SLOT')) f.layoutSizingHorizontal = 'FILL';
    // Focus rings: sized once the frame has its final size, then stretch with it.
    for (const r of this.rings.filter((x) => x.parent === f)) {
      r.node.x = -r.offset;
      r.node.y = -r.offset;
      r.node.resize(f.width + r.offset * 2, f.height + r.offset * 2);
      r.node.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
      f.clipsContent = false;
      // The ring draws outside this frame, so the frames around it must not clip it either (a checkbox inside its row).
      for (let p = f.parent; p && p.type === 'FRAME'; p = p.parent) p.clipsContent = false;
    }
    this.rings = this.rings.filter((x) => x.parent !== f);
  }

  /**
   * Creates the set, or updates it in place: variants are matched by name and redrawn inside the same component,
   * so instances designers have already placed stay linked. Variants no longer in the spec are removed.
   */
  async ensureTree(op: Extract<PluginOp, { op: 'ensureComponentTree' }>): Promise<void> {
    const page = await this.page(op.page) as PageNode;
    let set = page.children.find((n): n is ComponentSetNode => n.type === 'COMPONENT_SET' && n.name === op.name);
    const wanted = new Set(op.variants.map((v) => v.name));
    if (set) {
      const existing = new Map<string, ComponentNode>();
      for (const n of set.children) if (n.type === 'COMPONENT') existing.set(n.name, n);
      for (const v of op.variants) {
        let c = existing.get(v.name);
        if (!c) {
          c = figma.createComponent();
          set.appendChild(c);
        } else for (const ch of c.children.slice()) ch.remove();
        this.slotOwner = c;
        await this.styleFrame(c, v.root);
        this.slotOwner = null;
        c.name = v.name;
      }
      for (const [name, c] of existing) if (!wanted.has(name)) c.remove();
    } else {
      const made: ComponentNode[] = [];
      for (const v of op.variants) {
        const c = figma.createComponent();
        page.appendChild(c);
        this.slotOwner = c;
        await this.styleFrame(c, v.root);
        this.slotOwner = null;
        c.name = v.name;
        made.push(c);
      }
      const bottom = page.children.filter((n) => n.type === 'COMPONENT_SET').reduce((y, n) => Math.max(y, n.y + n.height), -80);
      set = figma.combineAsVariants(made, page);
      set.name = op.name;
      set.x = 0;
      set.y = bottom + 80;
    }
    set.description = op.description ?? '';
    await this.applyProperties(set, op.properties ?? []);
    if (op.grid) {
      const g = this.layoutGrid(set, op.props, op.grid.cols);
      await this.decorate(page, set, op, g);
    } else this.layoutSet(set, op.props);
  }

  /** Adds or updates the set's component properties, then points the recorded layers at them. */
  async applyProperties(set: ComponentSetNode, props: SetProperty[]): Promise<void> {
    const keys = new Map<string, string>();
    for (const p of props) {
      if (p.type === 'SLOT') {
        const key = await this.slotProperty(set, p);
        if (key) keys.set(p.name, key);
        continue;
      }
      const defs = set.componentPropertyDefinitions;
      const existing = Object.keys(defs).find((k) => k.split('#')[0] === p.name && defs[k]?.type === p.type);
      let value: string | boolean = p.value;
      let preferred: { type: 'COMPONENT'; key: string }[] | undefined;
      if (p.type === 'INSTANCE_SWAP') {
        const main = await this.findComponent(p.page ?? '', String(p.value));
        if (!main) {
          this.warnings.push(`${set.name}: default ${p.name} component ${String(p.value)} not found`);
          continue;
        }
        value = main.id;
        const offered: { type: 'COMPONENT'; key: string }[] = [];
        for (const n of p.preferred ?? []) {
          const c = await this.findComponent(p.page ?? '', n);
          if (c) offered.push({ type: 'COMPONENT', key: c.key });
        }
        preferred = offered;
      }
      try {
        if (existing) {
          set.editComponentProperty(existing, { defaultValue: value, ...(preferred ? { preferredValues: preferred } : {}) });
          keys.set(p.name, existing);
        } else keys.set(p.name, set.addComponentProperty(p.name, p.type, value, preferred ? { preferredValues: preferred } : undefined));
      } catch (e) {
        this.warnings.push(`${set.name}: could not set up property ${p.name}: ${String(e)}`);
      }
    }
    for (const r of this.pendingRefs) {
      const key = keys.get(r.prop);
      if (!key) continue;
      try {
        r.node.componentPropertyReferences = { ...(r.node.componentPropertyReferences ?? {}), [r.field]: key };
      } catch (e) {
        this.warnings.push(`${set.name}: could not link ${r.node.name} to ${r.prop}: ${String(e)}`);
      }
    }
    this.pendingRefs = [];
    // Every variant's slot now points at one property per name: drop the copies Figma made with each slot.
    const used = new Set<string>();
    const walk = (n: SceneNode): void => {
      const k = n.type === 'SLOT' ? n.componentPropertyReferences?.slotContentId : undefined;
      if (k) used.add(k);
      if ('children' in n && n.type !== 'INSTANCE') for (const c of n.children) walk(c);
    };
    for (const v of set.children) walk(v);
    const defs = set.componentPropertyDefinitions;
    for (const k of Object.keys(defs))
      if (defs[k]?.type === 'SLOT' && !used.has(k))
        try {
          set.deleteComponentProperty(k);
        } catch {
          /* Figma still holds it: leave it */
        }
  }

  /**
   * One SLOT property for every variant's slot of that name: the set's existing one, or the one Figma made with the
   * first slot, named and given its preferred components (the building blocks designers are offered).
   */
  async slotProperty(set: ComponentSetNode, p: SetProperty): Promise<string | undefined> {
    const defs = set.componentPropertyDefinitions;
    const mine = this.pendingRefs.filter((r) => r.field === 'slotContentId' && r.prop === p.name);
    let key = Object.keys(defs).find((k) => k.split('#')[0] === p.name && defs[k]?.type === 'SLOT') ?? mine.map((r) => r.node.componentPropertyReferences?.slotContentId).find((k): k is string => !!k && !!defs[k]);
    if (!key) {
      if (mine.length) this.warnings.push(`${set.name}: slot ${p.name} has no property`);
      return undefined;
    }
    const offered: { type: 'COMPONENT' | 'COMPONENT_SET'; key: string }[] = [];
    for (const n of p.preferred ?? []) {
      const s = await this.findSet(p.page ?? '', n);
      const c = s ? undefined : await this.findComponent(p.page ?? '', n);
      if (s) offered.push({ type: 'COMPONENT_SET', key: s.key });
      else if (c) offered.push({ type: 'COMPONENT', key: c.key });
    }
    try {
      key = set.editComponentProperty(key, { ...(key.split('#')[0] !== p.name ? { name: p.name } : {}), preferredValues: offered });
    } catch (e) {
      this.warnings.push(`${set.name}: could not set up slot ${p.name}: ${String(e)}`);
    }
    return key;
  }

  /** Lays variants out as a table: `cols` axes across, the other axes down. */
  layoutGrid(set: ComponentSetNode, props: { name: string; values: string[] }[], cols: string[]): Grid {
    const parse = (name: string): Record<string, string> => {
      const out: Record<string, string> = {};
      for (const part of name.split(',')) {
        const [k, v] = part.split('=').map((y) => y.trim());
        if (k && v) out[k] = v;
      }
      return out;
    };
    const colAxes = cols.map((c) => props.find((p) => p.name === c)).filter((p): p is { name: string; values: string[] } => !!p);
    const rowAxes = props.filter((p) => cols.indexOf(p.name) < 0);
    const combos = (axes: { name: string; values: string[] }[]): Record<string, string>[] => axes.reduce<Record<string, string>[]>((acc, a) => acc.flatMap((c) => a.values.map((v) => ({ ...c, [a.name]: v }))), [{}]);
    const colCombos = combos(colAxes);
    const rowCombos = combos(rowAxes);
    const comps = set.children.filter((c): c is ComponentNode => c.type === 'COMPONENT');
    const pad = 32;
    const match = (combo: Record<string, string>, v: Record<string, string>) => Object.keys(combo).every((k) => combo[k] === v[k]);
    const at = comps.map((c) => {
      const v = parse(c.name);
      return { c, col: Math.max(0, colCombos.findIndex((x) => match(x, v))), row: Math.max(0, rowCombos.findIndex((x) => match(x, v))) };
    });
    // Each column as wide as its widest variant (at least wide enough for its caption), each row as tall as its tallest.
    const colW = colCombos.map((_, i) => Math.max(128, ...at.filter((a) => a.col === i).map((a) => a.c.width)) + 40);
    const rowH = rowCombos.map((_, i) => Math.max(0, ...at.filter((a) => a.row === i).map((a) => a.c.height)) + 32);
    const colX = colW.map((_, i) => pad + colW.slice(0, i).reduce((a, b) => a + b, 0));
    const rowY = rowH.map((_, i) => pad + rowH.slice(0, i).reduce((a, b) => a + b, 0));
    for (const a of at) {
      a.c.x = colX[a.col] as number;
      a.c.y = rowY[a.row] as number;
    }
    set.resizeWithoutConstraints(pad * 2 + colW.reduce((a, b) => a + b, 0) - 40, pad * 2 + rowH.reduce((a, b) => a + b, 0) - 32);
    return { colCombos, rowCombos, colX, colW, rowY, rowH };
  }

  /** Captions for the grid's rows and columns, and a dark backdrop behind the dark-surface variants. */
  async decorate(page: PageNode, set: ComponentSetNode, op: Extract<PluginOp, { op: 'ensureComponentTree' }>, g: Grid): Promise<void> {
    const labels = `${SHEET_PREFIX}Labels · ${op.name}`;
    const back = `${SHEET_PREFIX}Backdrop · ${op.name}`;
    for (const n of page.children.slice()) if (n.name === labels || n.name === back) n.remove();
    const bd = op.backdrop;
    if (bd) {
      const dark = set.children.filter((c) => c.name.indexOf(bd.match) >= 0);
      if (dark.length) {
        // The cells the dark variants occupy, so the backdrop lines up with the grid.
        const cols = new Set(dark.map((c) => g.colX.indexOf(c.x)));
        const rows = new Set(dark.map((c) => g.rowY.indexOf(c.y)));
        const x0 = Math.min(...[...cols].map((i) => g.colX[i] ?? 0)) - 16;
        const y0 = Math.min(...[...rows].map((i) => g.rowY[i] ?? 0)) - 16;
        const x1 = Math.max(...[...cols].map((i) => (g.colX[i] ?? 0) + (g.colW[i] ?? 0) - 40)) + 16;
        const y1 = Math.max(...[...rows].map((i) => (g.rowY[i] ?? 0) + (g.rowH[i] ?? 0) - 32)) + 16;
        const r = figma.createRectangle();
        r.name = back;
        r.resize(x1 - x0, y1 - y0);
        r.cornerRadius = 12;
        r.fills = [this.paint(bd.fill)];
        page.insertChild(Math.max(0, page.children.indexOf(set)), r);
        r.x = set.x + x0;
        r.y = set.y + y0;
      }
    }
    if (!op.captions) return;
    const grey: SolidPaint = { type: 'SOLID', color: hexToRgb('#5C5F66') };
    const frame = figma.createFrame();
    frame.name = labels;
    frame.fills = [];
    frame.clipsContent = false;
    page.appendChild(frame);
    const rowW = 260;
    frame.resize(rowW + set.width, set.height + 40);
    frame.x = set.x - rowW;
    frame.y = set.y - 40;
    const place = async (text: string, x: number, y: number, w: number) => {
      const t = await this.label(text, 12, 500, grey);
      t.textAutoResize = 'HEIGHT';
      t.resize(w, t.height);
      frame.appendChild(t);
      t.x = x;
      t.y = y;
    };
    for (const [i, c] of g.colCombos.entries()) await place(Object.values(c).join(' · '), rowW + (g.colX[i] ?? 0), 12, (g.colW[i] ?? 168) - 40);
    for (const [i, r] of g.rowCombos.entries()) await place(Object.values(r).join(' · '), 0, 40 + (g.rowY[i] ?? 0) + 8, rowW - 24);
  }

  // ---------------------------------------------------------------- icons and workbooks
  async ensureIcons(op: Extract<PluginOp, { op: 'ensureIcons' }>): Promise<void> {
    const page = (await this.page(op.page)) as PageNode;
    const paint = this.paint(op.color);
    for (const [i, icon] of op.icons.entries()) {
      let c = page.children.find((n): n is ComponentNode => n.type === 'COMPONENT' && n.name === icon.name);
      if (!c) {
        c = figma.createComponent();
        page.appendChild(c);
      }
      c.name = icon.name;
      c.resize(24, 24);
      c.fills = [];
      c.clipsContent = false;
      c.description = '24px line icon, 2px round stroke. Its color comes from the component it sits in.';
      // Redraw the existing vector in place: replacing it would drop the color every instance in the file sets on it.
      let v = c.children.find((n): n is VectorNode => n.type === 'VECTOR' && n.name === 'Vector');
      for (const ch of c.children.slice()) if (ch !== v) ch.remove();
      if (!v) {
        v = figma.createVector();
        v.name = 'Vector';
        c.appendChild(v);
      }
      v.vectorPaths = [{ windingRule: 'NONE', data: icon.path }];
      v.fills = [];
      v.strokes = [paint];
      v.strokeWeight = 2;
      v.strokeCap = 'ROUND';
      v.strokeJoin = 'ROUND';
      v.x = icon.x;
      v.y = icon.y;
      v.constraints = { horizontal: 'SCALE', vertical: 'SCALE' };
      c.x = (i % 8) * 72;
      c.y = Math.floor(i / 8) * 72;
    }
  }

  /** A table of cells: a dark header row, zebra rows; swatches bound to their variable, tones for verdicts. */
  async drawTable(columns: string[], widths: number[], rows: Cell[][], headFill?: SolidPaint): Promise<FrameNode> {
    const paintOf = (hex: string): SolidPaint => ({ type: 'SOLID', color: hexToRgb(hex) });
    const ink = paintOf('#17181C');
    const white = paintOf('#FFFFFF');
    const head = headFill ?? paintOf('#1D3B32');
    const zebra = paintOf('#F6F7F9');
    const line = paintOf('#E4E6EA');
    const tones: Record<string, SolidPaint> = { ok: paintOf('#067647'), warn: paintOf('#B54708'), bad: paintOf('#B42318') };
    const monoFont = await this.monoFont();
    await figma.loadFontAsync(monoFont);
    const text = async (chars: string, size: number, weight: number, fill: SolidPaint, width: number, mono: boolean): Promise<TextNode> => {
      let t: TextNode;
      if (mono) {
        t = figma.createText();
        t.fontName = monoFont;
        t.characters = chars;
        t.fontSize = size;
        t.fills = [fill];
      } else t = await this.label(chars, size, weight, fill);
      t.textAutoResize = 'HEIGHT';
      t.resize(width, t.height);
      return t;
    };
    const table = this.stack('VERTICAL', 0);
    table.name = 'Table';
    const row = async (cells: Cell[], header: boolean, n: number) => {
      const r = this.stack('HORIZONTAL', 0);
      r.counterAxisAlignItems = 'MIN';
      r.fills = header ? [head] : n % 2 ? [zebra] : [];
      for (const [j, cell] of cells.entries()) {
        const w = widths[j] ?? 120;
        const c = this.stack('HORIZONTAL', 6, 0);
        c.paddingLeft = c.paddingRight = 10;
        c.paddingTop = c.paddingBottom = 8;
        c.resize(w, 20);
        c.primaryAxisSizingMode = 'FIXED';
        c.counterAxisSizingMode = 'AUTO'; // resize() fixes both axes: let the row grow with wrapped text
        const cl = typeof cell === 'string' ? { text: cell } : cell;
        if ('swatch' in cl && cl.swatch) {
          const sw = figma.createRectangle();
          sw.resize(14, 14);
          sw.cornerRadius = 3;
          sw.fills = [cl.bind ? this.paint({ collection: cl.bind.collection, name: cl.bind.name, hex: cl.swatch }) : paintOf(cl.swatch)];
          sw.strokes = [line];
          sw.strokeWeight = 1;
          c.appendChild(sw);
        }
        const tone = 'tone' in cl && cl.tone ? tones[cl.tone] : undefined;
        c.appendChild(await text(cl.text, header ? 11 : 12, header || tone ? 600 : 400, header ? white : tone ?? ink, w - 20 - ('swatch' in cl && cl.swatch ? 20 : 0), !header && 'mono' in cl && !!cl.mono));
        r.appendChild(c);
      }
      table.appendChild(r);
    };
    await row(columns, true, 0);
    for (const [n, cells] of rows.entries()) {
      await row(cells, false, n);
      if (n % 20 === 19) await tick();
    }
    return table;
  }

  async ensureWorkbook(op: WorkbookSpec): Promise<void> {
    const page = (await this.page(op.page)) as PageNode;
    for (const n of page.children.slice()) if (n.name === op.name) n.remove();
    const paintOf = (hex: string): SolidPaint => ({ type: 'SOLID', color: hexToRgb(hex) });
    const ink = paintOf('#17181C');
    const muted = paintOf('#5C5F66');
    const white = paintOf('#FFFFFF');
    const line = paintOf('#E4E6EA');
    const accent = paintOf('#067647');
    const text = async (chars: string, size: number, weight: number, fill: SolidPaint, width?: number): Promise<TextNode> => {
      const t = await this.label(chars, size, weight, fill);
      if (width) {
        t.textAutoResize = 'HEIGHT';
        t.resize(width, t.height);
      }
      return t;
    };
    const root = this.stack('VERTICAL', 40, 64);
    root.name = op.name;
    root.fills = [white];
    root.cornerRadius = 24;
    page.appendChild(root);
    root.appendChild(await text(op.kicker, 13, 600, accent));
    root.appendChild(await text(op.title, 44, 600, ink));
    root.appendChild(await text(op.intro, 18, 400, muted));
    const index = this.stack('HORIZONTAL', 24);
    for (const [i, sh] of op.sheets.entries()) index.appendChild(await text(`${String(i + 1).padStart(2, '0')} ${sh.title}`, 14, 500, muted));
    root.appendChild(index);
    const body = this.stack('HORIZONTAL', 48);
    body.counterAxisAlignItems = 'MIN';
    const cols = [this.stack('VERTICAL', 48), this.stack('VERTICAL', 48)];
    for (const c of cols) body.appendChild(c);
    root.appendChild(body);
    for (const [i, sh] of op.sheets.entries()) {
      this.onDetail(`Workbook: ${sh.title}`);
      await tick();
      const width = sh.widths.reduce((a, b) => a + b, 0);
      const card = this.stack('VERTICAL', 12, 32);
      card.name = `${String(i + 1).padStart(2, '0')} ${sh.title}`;
      card.fills = [white];
      card.strokes = [line];
      card.strokeWeight = 1;
      card.cornerRadius = 16;
      card.appendChild(await text(`${String(i + 1).padStart(2, '0')} / WORKSHEET`, 11, 600, muted));
      card.appendChild(await text(sh.title, 26, 600, ink));
      card.appendChild(await text(sh.intro, 13, 400, muted, width));
      const table = await this.drawTable(sh.columns, sh.widths, sh.rows);
      card.appendChild(table);
      if (sh.note) card.appendChild(await text(sh.note, 12, 400, muted, width));
      (cols[sh.col] ?? (cols[0] as FrameNode)).appendChild(card);
    }
    // Beside the component sets.
    const right = page.children.filter((n) => n !== root).reduce((x, n) => Math.max(x, n.x + n.width), 0);
    root.x = right + 240;
    root.y = 0;
  }

  /**
   * A documentation page drawn like the BDS foundations: per frame a header band in the brand's dark surface, then
   * numbered section cards holding tables and drawn examples (node trees bound to the variables and text styles).
   * A projection, like the foundations sheet: the frames with the op's prefix are redrawn each time.
   */
  async ensureDocPage(op: DocPageSpec): Promise<void> {
    const page = (await this.page(op.page)) as PageNode;
    for (const n of page.children.slice()) if (n.name.indexOf(op.prefix) === 0) n.remove();
    const paintOf = (hex: string): SolidPaint => ({ type: 'SOLID', color: hexToRgb(hex) });
    const ink = paintOf('#17181C');
    const muted = paintOf('#5C5F66');
    const white = paintOf('#FFFFFF');
    const band = this.paint(op.band);
    const accent = this.paint(op.accent);
    const text = async (chars: string, size: number, weight: number, fill: SolidPaint, width?: number): Promise<TextNode> => {
      const t = await this.label(chars, size, weight, fill);
      t.lineHeight = { unit: 'PIXELS', value: Math.round(size * (size >= 28 ? 1.2 : 1.5)) };
      if (width) {
        t.textAutoResize = 'HEIGHT';
        t.resize(width, t.height);
      }
      return t;
    };
    const fixedWidth = (f: FrameNode, w: number) => {
      f.resize(w, Math.max(1, f.height));
      if (f.layoutMode === 'VERTICAL') {
        f.counterAxisSizingMode = 'FIXED';
        f.primaryAxisSizingMode = 'AUTO';
      } else {
        f.primaryAxisSizingMode = 'FIXED';
        f.counterAxisSizingMode = 'AUTO';
      }
    };
    let x = 0;
    for (const fr of op.frames) {
      this.onDetail(`${op.page}: ${fr.title}`);
      await tick();
      const root = this.stack('VERTICAL', 0);
      root.name = fr.name;
      root.fills = [paintOf('#F2F3F5')];
      page.appendChild(root);
      fixedWidth(root, 1440);
      const header = this.stack('VERTICAL', 16);
      header.name = 'Header';
      header.paddingTop = 72;
      header.paddingBottom = 72;
      header.paddingLeft = header.paddingRight = 120;
      header.fills = [band];
      root.appendChild(header);
      fixedWidth(header, 1440);
      header.appendChild(await text(fr.kicker.toUpperCase(), 13, 700, accent));
      header.appendChild(await text(fr.title, 48, 700, white, 960));
      header.appendChild(await text(fr.intro, 18, 400, white, 760));
      const body = this.stack('VERTICAL', 32);
      body.name = 'Body';
      body.paddingTop = 48;
      body.paddingBottom = 96;
      body.paddingLeft = body.paddingRight = 120;
      root.appendChild(body);
      fixedWidth(body, 1440);
      for (const [i, sec] of fr.sections.entries()) {
        const card = this.stack('VERTICAL', 20, 40);
        card.name = `${String(i + 1).padStart(2, '0')} ${sec.title}`;
        card.fills = [white];
        card.cornerRadius = 16;
        body.appendChild(card);
        fixedWidth(card, 1200);
        const titleRow = this.stack('HORIZONTAL', 24);
        titleRow.name = 'Title';
        titleRow.primaryAxisAlignItems = 'SPACE_BETWEEN';
        card.appendChild(titleRow);
        fixedWidth(titleRow, 1120);
        const left = this.stack('HORIZONTAL', 12);
        const chip = this.stack('HORIZONTAL', 0);
        chip.paddingLeft = chip.paddingRight = 8;
        chip.paddingTop = chip.paddingBottom = 2;
        chip.cornerRadius = 4;
        chip.fills = [band];
        chip.appendChild(await text(String(i + 1).padStart(2, '0'), 13, 700, white));
        left.appendChild(chip);
        left.appendChild(await text(sec.title, 28, 700, ink));
        titleRow.appendChild(left);
        if (sec.aside) titleRow.appendChild(await text(sec.aside, 12, 400, muted));
        if (sec.intro) card.appendChild(await text(sec.intro, 15, 400, muted, 1120));
        for (const b of sec.blocks) {
          await tick();
          if (b.k === 'nodes') await this.buildNode(b.node, card);
          else if (b.k === 'text') card.appendChild(await text(b.text, 14, 400, muted, 1120));
          else {
            card.appendChild(await this.drawTable(b.columns, b.widths, b.rows, band));
            if (b.note) card.appendChild(await text(b.note, 12, 400, muted, 1120));
          }
        }
      }
      root.x = x;
      root.y = 0;
      x += 1440 + 160;
    }
  }

  async apply(op: PluginOp): Promise<void> {
    switch (op.op) {
      case 'ensureIcons': {
        await this.ensureIcons(op);
        return;
      }
      case 'ensureWorkbook': {
        await this.ensureWorkbook(op);
        return;
      }
      case 'ensureDocPage': {
        await this.ensureDocPage(op);
        return;
      }
      case 'removeDocPage': {
        const pg = await this.page(op.page, false);
        if (pg) for (const n of pg.children.slice()) if (n.name.indexOf(op.prefix) === 0) n.remove();
        return;
      }
      case 'removeIcons': {
        const pg = await this.page(op.page, false);
        if (pg) for (const n of pg.children.slice()) if (n.type === 'COMPONENT' && n.name.indexOf('Icon/') === 0) n.remove();
        return;
      }
      case 'removeWorkbook': {
        const pg = await this.page(op.page, false);
        if (pg) for (const n of pg.children.slice()) if (n.name === op.name) n.remove();
        return;
      }
      case 'ensureComponentTree': {
        this.onDetail(`${op.page} / ${op.name}: ${op.variants.length} variants`);
        await this.ensureTree(op);
        return;
      }
      case 'ensureResponsiveKit': {
        await this.ensureKit(op);
        return;
      }
      case 'removeResponsiveKit': {
        const page = await this.page(op.componentsPage, false);
        if (page) for (const n of page.children.slice()) if (isKitSet(n)) n.remove();
        const screens = await this.page(op.screensPage, false);
        if (screens) for (const n of screens.children.slice()) if (n.name.indexOf(SCREEN_PREFIX) === 0) n.remove();
        return;
      }
      case 'ensureFoundationsSheet': {
        await this.ensureSheet(op);
        return;
      }
      case 'removeFoundationsSheet': {
        const page = await this.page(op.page, false);
        if (page) for (const n of page.children.slice()) if (n.name.startsWith(SHEET_PREFIX)) n.remove();
        return;
      }
      case 'ensurePage': {
        await this.page(op.name);
        return;
      }
      case 'ensureComponentSet': {
        const page = (await this.page(op.page)) as PageNode;
        let set = page.children.find((n): n is ComponentSetNode => n.type === 'COMPONENT_SET' && n.name === op.name);
        const wanted = new Set(op.variants.map((v) => v.name));
        if (!set) {
          const comps: ComponentNode[] = [];
          for (const v of op.variants) {
            const c = figma.createComponent();
            page.appendChild(c);
            await this.buildVariant(c, v);
            comps.push(c);
            if (comps.length % 8 === 0) {
              this.onDetail(`${op.page} / ${op.name}: ${comps.length} of ${op.variants.length} variants`);
              await tick();
            }
          }
          const below = page.children.filter((n) => n.type === 'COMPONENT_SET').reduce((m, n) => Math.max(m, n.y + n.height), -80);
          set = figma.combineAsVariants(comps, page);
          set.name = op.name;
          set.x = 0;
          set.y = below + 80;
        } else {
          // Upsert in place: existing variants keep their node ids, so instances in the file stay linked.
          const existing = new Map<string, ComponentNode>();
          for (const n of set.children) if (n.type === 'COMPONENT') existing.set(n.name, n);
          let n = 0;
          for (const v of op.variants) {
            let c = existing.get(v.name);
            if (!c) {
              c = figma.createComponent();
              set.appendChild(c);
            }
            await this.buildVariant(c, v);
            if (++n % 8 === 0) {
              this.onDetail(`${op.page} / ${op.name}: ${n} of ${op.variants.length} variants`);
              await tick();
            }
          }
          for (const [name, c] of existing) if (!wanted.has(name)) c.remove();
        }
        set.description = op.description ?? '';
        this.layoutSet(set, op.props);
        return;
      }
      case 'removeComponentSet': {
        const set = await this.findSet(op.page, op.name);
        if (set) set.remove();
        return;
      }
      case 'ensureCollection': {
        let c = this.collections.get(op.name);
        if (!c) {
          c = figma.variables.createVariableCollection(op.name);
          this.collections.set(op.name, c);
          const first = c.modes[0];
          if (first && op.modes[0]) c.renameMode(first.modeId, op.modes[0]);
        }
        // Modes the system no longer has (a brand or layout removed or renamed) are removed: left in place, they keep
        // stale values and every variable added later starts there at Figma's default (white, 0 or empty). Before
        // adding (to free plan slots) and after (so a lone stale mode goes once its replacement exists).
        const prune = () => {
          for (const x of [...c!.modes]) {
            if (op.modes.includes(x.name) || c!.modes.length < 2) continue;
            try {
              c!.removeMode(x.modeId);
              this.warnings.push(`Removed mode "${x.name}" from ${op.name}: the system no longer has it.`);
            } catch (e) {
              this.warnings.push(`Could not remove mode "${x.name}" from ${op.name}: ${String(e)}`);
            }
          }
        };
        prune();
        for (const m of op.modes) {
          if (!c.modes.some((x) => x.name === m)) {
            try {
              c.addMode(m);
            } catch (e) {
              this.warnings.push(`Could not add mode "${m}" to ${op.name} (your Figma plan may limit modes): ${String(e)}`);
            }
          }
        }
        prune();
        return;
      }
      case 'ensureVariable': {
        const c = this.collections.get(op.collection);
        if (!c) throw new Error(`Collection "${op.collection}" not found`);
        let v = this.findVar(op.collection, op.name);
        const created = !v;
        if (!v) {
          v = figma.variables.createVariable(op.name, c, op.type);
          this.variables.set(`${c.id}:${op.name}`, v);
        }
        const valueOf = (val: OpValue): VariableValue => {
          if ('hex' in val) return hexToRgba(val.hex);
          if ('number' in val) return val.number;
          if ('string' in val) return val.string;
          const target = this.findVar(val.alias.collection, val.alias.name);
          if (!target) throw new Error(`Alias target ${val.alias.collection}/${val.alias.name} not found`);
          return figma.variables.createVariableAlias(target);
        };
        for (const [mode, val] of Object.entries(op.valuesByMode)) {
          if (!c.modes.some((m) => m.name === mode)) continue; // mode unavailable (warned above)
          v.setValueForMode(this.modeId(c, mode), valueOf(val));
        }
        // A new variable starts at Figma's default (white, 0 or empty) in every mode. A mode the batch gives no value
        // for takes the first mode's, so nothing is left white by accident. (An existing variable's missing modes are
        // left alone: those are values kept from someone's edit in Figma.)
        const given = Object.keys(op.valuesByMode);
        const fallback = op.valuesByMode[given[0] as string];
        if (created && fallback) {
          const missing = c.modes.filter((m) => !given.includes(m.name));
          for (const m of missing) v.setValueForMode(m.modeId, valueOf(fallback));
          if (missing.length) this.warnings.push(`${op.collection}/${op.name}: no value for ${missing.map((m) => `"${m.name}"`).join(', ')}, so it uses "${given[0]}"'s.`);
        }
        v.scopes = op.scopes;
        if (op.description !== undefined) v.description = op.description;
        if (op.codeSyntax?.WEB && v.codeSyntax?.WEB !== op.codeSyntax.WEB) v.setVariableCodeSyntax('WEB', op.codeSyntax.WEB);
        return;
      }
      case 'ensureTextStyle': {
        let s = this.textStyles.get(op.name);
        if (!s) {
          s = figma.createTextStyle();
          s.name = op.name;
          this.textStyles.set(op.name, s);
        }
        const { font, substituted } = this.resolveFont(op.family, op.fallbackFamily, op.weight);
        if (substituted) this.warnings.push(`${op.name}: "${op.family}" not available — used ${font.family} ${font.style}`);
        await figma.loadFontAsync(font);
        s.fontName = font;
        s.fontSize = op.size;
        s.lineHeight = { unit: 'PIXELS', value: op.lineHeight };
        s.letterSpacing = { unit: 'PERCENT', value: op.tracking };
        // The typeface follows the brand mode: bound to that brand's font variable, as component labels are (bindType).
        // A brand font that isn't installed shows as missing in that mode, as it does on the components.
        if (op.fontVar) {
          const fv = this.findVar(op.fontVar.collection, op.fontVar.name);
          if (!fv) this.warnings.push(`Typography variable ${op.fontVar.collection}/${op.fontVar.name} not found`);
          else if (s.boundVariables?.fontFamily?.id !== fv.id) {
            try {
              s.setBoundVariable('fontFamily', fv);
            } catch (e) {
              if (!this.warnedFonts.has('style:fontFamily')) this.warnings.push(`Could not link text styles to ${op.fontVar.name}: ${String(e)}`);
              this.warnedFonts.add('style:fontFamily');
            }
          }
        }
        if (op.description !== undefined) s.description = op.description;
        return;
      }
      case 'renameVariable': {
        const c = this.collections.get(op.collection);
        const old = this.findVar(op.collection, op.from);
        if (!c || !old) return; // already renamed, or never there
        if (this.findVar(op.collection, op.to)) {
          this.warnings.push(`${op.collection}/${op.from} was renamed to ${op.to}, but both exist: layers bound to the old one keep it until they're rebound`);
          return;
        }
        old.name = op.to;
        this.variables.delete(`${c.id}:${op.from}`);
        this.variables.set(`${c.id}:${op.to}`, old);
        return;
      }
      case 'removeVariable': {
        const v = this.findVar(op.collection, op.name);
        if (v) {
          v.remove();
          const c = this.collections.get(op.collection);
          if (c) this.variables.delete(`${c.id}:${op.name}`);
        }
        return;
      }
      case 'ensureEffectStyle': {
        let s = this.effectStyles.get(op.name);
        if (!s) {
          s = figma.createEffectStyle();
          s.name = op.name;
          this.effectStyles.set(op.name, s);
        }
        s.effects = op.shadows.map((l): DropShadowEffect => ({ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: l.opacity }, offset: { x: l.x, y: l.y }, radius: l.blur, spread: l.spread, visible: true, blendMode: 'NORMAL' }));
        if (op.description !== undefined) s.description = op.description;
        return;
      }
      case 'ensureGridStyle': {
        let s = this.gridStyles.get(op.name);
        if (!s) {
          s = figma.createGridStyle();
          s.name = op.name;
          this.gridStyles.set(op.name, s);
        }
        s.layoutGrids = [{ pattern: 'COLUMNS', alignment: 'STRETCH', gutterSize: op.gutter, count: op.columns, offset: op.margin, visible: true, color: { r: 0.91, g: 0.3, b: 0.24, a: 0.1 } }];
        if (op.description !== undefined) s.description = op.description;
        return;
      }
      case 'removeGridStyle': {
        const s = this.gridStyles.get(op.name);
        if (s) {
          s.remove();
          this.gridStyles.delete(op.name);
        }
        return;
      }
      case 'removeEffectStyle': {
        const s = this.effectStyles.get(op.name);
        if (s) {
          s.remove();
          this.effectStyles.delete(op.name);
        }
        return;
      }
      case 'removeTextStyle': {
        const s = this.textStyles.get(op.name);
        if (s) {
          s.remove();
          this.textStyles.delete(op.name);
        }
        return;
      }
    }
  }
}

// ---------------------------------------------------------------- edits made by hand in Figma
// After every apply the plugin records a baseline of what it drew: variable values and text styles on the file,
// and for each component set the tokens, padding, gap and layer structure of every variant, on the set itself.
// Comparing the file with that baseline later shows what designers changed by hand.
const BASELINE_KEY = 'ds-studio:baseline';
type Snap = Record<string, string>;
const CORNERS = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'] as const;

function varName(w: Writer, id: string): string {
  for (const [k, v] of w.variables) {
    if (v.id !== id) continue;
    const coll = Array.from(w.collections.values()).find((c) => c.id === v.variableCollectionId);
    return `${coll ? coll.name : k.split(':')[0]}/${v.name}`;
  }
  return '?';
}
function varValue(w: Writer, v: Variable, modeId: string): string {
  const x = v.valuesByMode[modeId];
  if (x && typeof x === 'object' && 'type' in x) return `→${varName(w, x.id)}`;
  if (typeof x === 'number') return String(Math.round(x * 100) / 100);
  if (x && typeof x === 'object' && 'r' in x) return rgbaToHex(x);
  return String(x);
}
const paintRef = (w: Writer, p: SolidPaint | undefined): string => (!p ? 'none' : p.boundVariables?.color ? `→${varName(w, p.boundVariables.color.id)}` : rgbaToHex({ ...p.color, a: 1 }));
function radiusRef(w: Writer, n: FrameLikeNode | RectangleNode): string {
  const b = n.boundVariables?.[CORNERS[0]];
  return b && !Array.isArray(b) ? `→${varName(w, b.id)}` : String(n.cornerRadius);
}
/** A number and the variable bound over it, if any: "24", or "24→Scales/space/5". */
function boundNum(w: Writer, n: { boundVariables?: Record<string, VariableAlias | VariableAlias[] | undefined> }, field: string, value: number): string {
  const b = n.boundVariables?.[field];
  return `${Math.round(value * 100) / 100}${b && !Array.isArray(b) ? `→${varName(w, b.id)}` : ''}`;
}
const SIDES = ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'] as const;
/** Stroke width and its border-width variable: one value, or top right bottom left when the sides differ. */
function borderRef(w: Writer, n: FrameLikeNode | RectangleNode): string {
  if (!n.strokes.length) return 'none';
  const f = n as FrameLikeNode;
  const sides = SIDES.every((k) => typeof f[k] === 'number') ? SIDES.map((k) => f[k]) : [];
  if (sides.length && sides.some((x) => x !== sides[0])) return SIDES.map((k) => boundNum(w, n, k, f[k])).join(' ');
  return boundNum(w, n, 'strokeWeight', n.strokeWeight);
}
/** The effect style by name, 'custom' for effects without a style, or 'none'. */
function effectRef(w: Writer, n: FrameLikeNode | RectangleNode): string {
  if (n.effectStyleId) return Array.from(w.effectStyles.values()).find((s) => s.id === n.effectStyleId)?.name ?? 'custom';
  return n.effects?.length ? 'custom' : 'none';
}
/** What a baseline field is called in the change list. */
const FIELD_LABEL: Record<string, string> = { paddingVars: 'padding tokens', gapVar: 'gap token', border: 'border width', effect: 'shadow', size: 'icon size' };

/** The current value behind a baseline key, or undefined when the variable or style is gone. */
function currentValue(w: Writer, key: string): string | undefined {
  if (key.startsWith('var:')) {
    const at = key.lastIndexOf('@');
    const path = key.slice(4, at);
    const coll = path.slice(0, path.indexOf('/'));
    const c = w.collections.get(coll);
    const v = w.findVar(coll, path.slice(coll.length + 1));
    const m = c?.modes.find((x) => x.name === key.slice(at + 1));
    return v && m ? varValue(w, v, m.modeId) : undefined;
  }
  if (key.startsWith('style:')) {
    const cut = key.lastIndexOf(':');
    const st = w.textStyles.get(key.slice(6, cut));
    if (!st) return undefined;
    const field = key.slice(cut + 1);
    return field === 'size' ? String(st.fontSize) : field === 'lineHeight' ? (st.lineHeight.unit === 'PIXELS' ? String(st.lineHeight.value) : 'auto') : `${st.fontName.family} ${st.fontName.style}`;
  }
  return undefined;
}
function foundationsSnap(w: Writer, payload: PluginPayload): Snap {
  const snap: Snap = {};
  for (const op of payload.batches.flatMap((b) => b.ops)) {
    if (op.op === 'ensureVariable') for (const mode of Object.keys(op.valuesByMode)) snap[`var:${op.collection}/${op.name}@${mode}`] = '';
    else if (op.op === 'ensureTextStyle') for (const f of ['size', 'lineHeight', 'font']) snap[`style:${op.name}:${f}`] = '';
  }
  for (const k of Object.keys(snap)) {
    const v = currentValue(w, k);
    if (v === undefined) delete snap[k];
    else snap[k] = v;
  }
  return snap;
}
/** Every variant of a set: tokens, padding and gap per layer (by path), and the layer structure. Instances are not entered. */
function setSnap(w: Writer, set: ComponentSetNode): { snap: Snap; names: Record<string, string> } {
  const snap: Snap = {};
  const names: Record<string, string> = {};
  for (const variant of set.children) {
    if (variant.type !== 'COMPONENT') continue;
    const base = `comp:${set.name}|${variant.name}|`;
    const walk = (n: SceneNode, path: string): string => {
      names[base + path] = n.name || n.type.toLowerCase();
      if (n.type === 'TEXT') {
        snap[`${base}${path}|fill`] = paintRef(w, n.fills[0]);
        return 'T';
      }
      if (n.type === 'RECTANGLE') {
        snap[`${base}${path}|fill`] = paintRef(w, n.fills[0]);
        snap[`${base}${path}|radius`] = radiusRef(w, n);
        snap[`${base}${path}|border`] = borderRef(w, n);
        return 'R';
      }
      if (n.type === 'COMPONENT_SET') return 'S';
      if (n.type === 'VECTOR') return 'V';
      snap[`${base}${path}|fill`] = paintRef(w, n.fills[0]);
      snap[`${base}${path}|stroke`] = n.strokes.length ? paintRef(w, n.strokes[0]) : 'none';
      snap[`${base}${path}|radius`] = radiusRef(w, n);
      if (n.type === 'INSTANCE') {
        // Icons: their square size and the icon-size variable over it.
        if (n.boundVariables?.width || (n.width === n.height && n.width <= 48)) snap[`${base}${path}|size`] = boundNum(w, n, 'width', n.width);
        return 'I';
      }
      snap[`${base}${path}|padding`] = `${n.paddingTop} ${n.paddingRight} ${n.paddingBottom} ${n.paddingLeft}`;
      snap[`${base}${path}|gap`] = String(n.itemSpacing);
      // The tokens over padding, gap and stroke width, and the shadow: a binding removed in Figma is an edit too.
      const tok = (field: string) => {
        const b = n.boundVariables?.[field];
        return b && !Array.isArray(b) ? `→${varName(w, b.id)}` : '-';
      };
      snap[`${base}${path}|paddingVars`] = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].map(tok).join(' ');
      snap[`${base}${path}|gapVar`] = tok('itemSpacing');
      snap[`${base}${path}|border`] = borderRef(w, n);
      snap[`${base}${path}|effect`] = effectRef(w, n);
      return `F(${n.children.map((c, i) => walk(c, path ? `${path}/${i}` : String(i))).join(',')})`;
    };
    snap[`${base}|structure`] = walk(variant, '');
  }
  return { snap, names };
}
const setOps = (payload: PluginPayload) => payload.batches.flatMap((b) => b.ops).flatMap((op) => (op.op === 'ensureComponentTree' || op.op === 'ensureComponentSet' ? [op] : []));

/** Records what is in the file now as the baseline. Keys in `keep` (undecided edits) keep their old baseline. */
async function takeBaseline(w: Writer, payload: PluginPayload, keep: Set<string>, skippedSets: Set<string>): Promise<void> {
  const old = JSON.parse(figma.root.getPluginData(BASELINE_KEY) || '{}') as Snap;
  const snap = { ...old, ...foundationsSnap(w, payload) };
  for (const k of keep) if (k in old) snap[k] = old[k] as string;
  figma.root.setPluginData(BASELINE_KEY, JSON.stringify(snap));
  for (const op of setOps(payload)) {
    if (skippedSets.has(op.name)) continue;
    const set = await w.findSet(op.page, op.name);
    if (set) set.setPluginData(BASELINE_KEY, JSON.stringify(setSnap(w, set).snap));
  }
}

/** Everything changed by hand since the last apply, in variables, text styles and the component sets DS Studio drew. */
async function readChanges(w: Writer): Promise<FigmaChange[]> {
  const out: FigmaChange[] = [];
  const base = JSON.parse(figma.root.getPluginData(BASELINE_KEY) || '{}') as Snap;
  for (const [key, from] of Object.entries(base)) {
    const to = currentValue(w, key);
    if (to === undefined || to === from) continue;
    const isVar = key.startsWith('var:');
    const label = isVar ? `${key.slice(4, key.lastIndexOf('@'))} · ${key.slice(key.lastIndexOf('@') + 1)}` : `${key.slice(6, key.lastIndexOf(':'))} · ${key.slice(key.lastIndexOf(':') + 1)}`;
    out.push({ key, kind: isVar ? 'variable' : 'textStyle', label, from, to });
  }
  for (const page of figma.root.children) {
    await page.loadAsync();
    for (const set of page.children) {
      if (set.type !== 'COMPONENT_SET') continue;
      const raw = set.getPluginData(BASELINE_KEY);
      if (!raw) continue;
      const before = JSON.parse(raw) as Snap;
      const { snap, names } = setSnap(w, set);
      for (const [key, from] of Object.entries(before)) {
        const to = snap[key] ?? 'removed';
        if (to === from) continue;
        const [, variant = '', path = '', field = ''] = key.slice(5).split('|');
        if (field !== 'structure' && to === 'removed' && snap[`comp:${set.name}|${variant}||structure`] !== before[`comp:${set.name}|${variant}||structure`]) continue; // reported once, as a structure change
        const layer = field === 'structure' ? 'layers' : `${path ? names[`comp:${set.name}|${variant}|${path}`] ?? path : 'frame'} ${FIELD_LABEL[field] ?? field}`;
        out.push({ key, kind: 'component', label: `${set.name} · ${variant} · ${layer}`, from, to, set: set.name, variant });
      }
    }
  }
  return out;
}

/**
 * Before an update: edits made in Figma that DS Studio has not decided on are kept. Their variable modes,
 * text styles and component sets are left out of the update, and stay in the change list.
 */
function protect(payload: PluginPayload, changes: FigmaChange[]): { batches: PluginBatch[]; open: FigmaChange[]; keep: Set<string>; skippedSets: Set<string> } {
  const decided = new Set(payload.decided ?? []);
  const open = changes.filter((c) => !decided.has(`${c.key}=${c.to}`));
  const keep = new Set(open.map((c) => c.key));
  const styles = new Set(open.filter((c) => c.kind === 'textStyle').map((c) => c.key.slice(6, c.key.lastIndexOf(':'))));
  const skippedSets = new Set(open.flatMap((c) => (c.set ? [c.set] : [])));
  const batches = payload.batches.map((b) => ({
    ...b,
    ops: b.ops.flatMap((op): PluginOp[] => {
      if (op.op === 'ensureVariable') {
        const modes = Object.keys(op.valuesByMode).filter((m) => !keep.has(`var:${op.collection}/${op.name}@${m}`));
        if (modes.length === Object.keys(op.valuesByMode).length) return [op];
        return modes.length ? [{ ...op, valuesByMode: Object.fromEntries(modes.map((m) => [m, op.valuesByMode[m] as OpValue])) }] : [];
      }
      if (op.op === 'ensureTextStyle' && styles.has(op.name)) return [];
      if ((op.op === 'ensureComponentTree' || op.op === 'ensureComponentSet') && skippedSets.has(op.name)) return [];
      return [op];
    }),
  }));
  return { batches, open, keep, skippedSets };
}

function readApplied(): Set<string> {
  try {
    return new Set(JSON.parse(figma.root.getPluginData(APPLIED_KEY) || '[]') as string[]);
  } catch {
    return new Set();
  }
}
function writeApplied(keys: Set<string>): void {
  const arr = Array.from(keys);
  figma.root.setPluginData(APPLIED_KEY, JSON.stringify(arr.slice(Math.max(0, arr.length - MAX_REMEMBERED))));
}

/** Yields to Figma so progress messages reach the UI during long runs. */
function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function describe(op: PluginOp): string {
  switch (op.op) {
    case 'ensureCollection': return `Variable collection “${op.name}”`;
    case 'ensureVariable': return `Variable ${op.collection} / ${op.name}`;
    case 'ensureTextStyle': return `Text style ${op.name}`;
    case 'ensurePage': return `Page “${op.name}”`;
    case 'ensureComponentSet': return `Component set ${op.page} / ${op.name} (${op.variants.length} variants)`;
    case 'ensureFoundationsSheet': return `Foundations page (${op.sections.length} frames)`;
    case 'removeFoundationsSheet': return `Remove foundations frames from ${op.page}`;
    case 'removeVariable': return `Remove variable ${op.collection} / ${op.name}`;
    case 'renameVariable': return `Rename variable ${op.collection} / ${op.from} to ${op.to}`;
    case 'removeTextStyle': return `Remove text style ${op.name}`;
    case 'ensureEffectStyle': return `Effect style ${op.name}`;
    case 'removeEffectStyle': return `Remove effect style ${op.name}`;
    case 'ensureGridStyle': return `Grid style ${op.name}`;
    case 'removeGridStyle': return `Remove grid style ${op.name}`;
    case 'removeComponentSet': return `Remove component set ${op.page} / ${op.name}`;
    case 'ensureResponsiveKit': return `Responsive components and screens (${op.layouts.map((l) => l.name).join(', ')})`;
    case 'removeResponsiveKit': return `Remove responsive components and screens`;
    case 'ensureComponentTree': return `Component set ${op.page} / ${op.name} (${op.variants.length} variants)`;
    case 'ensureIcons': return `${op.icons.length} icons on ${op.page}`;
    case 'ensureWorkbook': return `Workbook “${op.name}” (${op.sheets.length} worksheets)`;
    case 'ensureDocPage': return `${op.page} (${op.frames.length} frames)`;
    case 'removeDocPage': return `Remove documentation frames from ${op.page}`;
    case 'removeIcons': return `Remove icons from ${op.page}`;
    case 'removeWorkbook': return `Remove workbook “${op.name}”`;
  }
}

async function runBatches(batches: PluginBatch[], label: string): Promise<void> {
  const total = batches.reduce((n, b) => n + b.ops.length, 0);
  const progress = (done: number, batch: number, current: string) =>
    figma.ui.postMessage({ type: 'progress', label, batch, batches: batches.length, done, total, current });
  figma.notify(`DS Studio: ${label === 'Apply' ? 'applying' : 'reverting'} ${total} operations…`, { timeout: 3000 });
  progress(0, 1, 'Reading this file’s variables, styles and fonts…');
  await tick();
  const w = new Writer();
  await w.load();
  const applied = readApplied();
  const failed: { key: string; error: string }[] = [];
  let done = 0, skipped = 0;
  for (const batch of batches) {
    for (const op of batch.ops) {
      if (applied.has(op.key)) {
        skipped++;
        continue;
      }
      const what = describe(op);
      w.onDetail = (detail) => progress(done + skipped, batch.index + 1, detail);
      // Report before slow ops and every few fast ones, then yield so the UI repaints.
      if (op.op === 'ensureComponentSet' || op.op === 'ensureComponentTree' || op.op === 'ensureIcons' || op.op === 'ensureWorkbook' || op.op === 'ensureDocPage' || op.op === 'ensureFoundationsSheet' || op.op === 'ensureResponsiveKit' || op.op === 'ensureTextStyle' || (done + skipped) % 10 === 0) {
        progress(done + skipped, batch.index + 1, what);
        await tick();
      }
      try {
        await w.apply(op);
        applied.add(op.key);
        done++;
      } catch (e) {
        failed.push({ key: op.key, error: `${what}: ${String(e)}` });
      }
    }
    writeApplied(applied); // checkpoint after every batch → safe resume
    progress(done + skipped, batch.index + 1, `Batch ${batch.index + 1} of ${batches.length} saved`);
    await tick();
  }
  figma.ui.postMessage({ type: 'result', label, done, skipped, failed, warnings: w.warnings });
  figma.notify(failed.length ? `DS Studio: ${failed.length} ops failed — see the plugin log` : `DS Studio: ${label} complete (${done} applied, ${skipped} already applied)`, { error: failed.length > 0 });
}

/** What the ops put in the file, and where to find it in Figma. */
function summarize(payload: PluginPayload): void {
  const ops = payload.batches.flatMap((b) => b.ops);
  const vars: Record<string, number> = {};
  let styles = 0;
  const sets: { page: string; name: string; variants: number }[] = [];
  const sheet: string[] = [];
  let screens = 0;
  for (const op of ops) {
    if (op.op === 'ensureFoundationsSheet') sheet.push(...op.sections.map((x) => x.title));
    if (op.op === 'ensureResponsiveKit') {
      for (const k of KIT_SETS) sets.push({ page: op.componentsPage, name: KIT_PREFIX + k, variants: op.layouts.length });
      screens += op.layouts.length + (op.brands.length > 1 ? op.brands.length : 0);
    }
    if (op.op === 'ensureVariable') vars[op.collection] = (vars[op.collection] ?? 0) + 1;
    else if (op.op === 'ensureTextStyle') styles++;
    else if (op.op === 'ensureComponentSet' || op.op === 'ensureComponentTree') sets.push({ page: op.page, name: op.name, variants: op.variants.length });
  }
  figma.ui.postMessage({ type: 'summary', variables: vars, textStyles: styles, componentSets: sets, sheet, screens });
}

/** Opens the Foundations page, or the first page with a component set, and zooms to it. */
async function reveal(payload: PluginPayload, target: 'foundations' | 'components' | 'screens'): Promise<boolean> {
  const w = new Writer();
  for (const op of payload.batches.flatMap((b) => b.ops)) {
    if (target === 'screens' && op.op === 'ensureResponsiveKit') {
      const page = await w.page(op.screensPage, false);
      const frames = page ? page.children.filter((n) => n.name.indexOf(SCREEN_PREFIX) === 0) : [];
      if (!page || !frames.length) continue;
      await figma.setCurrentPageAsync(page);
      figma.viewport.scrollAndZoomIntoView(frames);
      return true;
    }
    if (target === 'foundations' && op.op === 'ensureFoundationsSheet') {
      const page = await w.page(op.page, false);
      const frames = page ? page.children.filter((n) => n.name.startsWith(SHEET_PREFIX)) : [];
      if (!page || !frames.length) continue;
      await figma.setCurrentPageAsync(page);
      figma.viewport.scrollAndZoomIntoView(frames);
      return true;
    }
    if (target !== 'components' || (op.op !== 'ensureComponentSet' && op.op !== 'ensureComponentTree')) continue;
    const page = await w.page(op.page, false);
    const set = await w.findSet(op.page, op.name);
    if (!page || !set) continue;
    await figma.setCurrentPageAsync(page);
    figma.viewport.scrollAndZoomIntoView([set]);
    return true;
  }
  return false;
}

async function verify(payload: PluginPayload): Promise<void> {
  const w = new Writer();
  await w.load();
  const mismatches: string[] = [];
  let checked = 0;
  for (const op of payload.batches.flatMap((b) => b.ops)) {
    if (op.op === 'renameVariable' || op.op === 'removeVariable') {
      // A released rename or removal: the old name must be gone from the file.
      const gone = op.op === 'renameVariable' ? op.from : op.name;
      checked++;
      if (w.findVar(op.collection, gone)) mismatches.push(`${op.collection}/${gone} should be ${op.op === 'renameVariable' ? `renamed to ${op.to}` : 'removed'}`);
      continue;
    }
    if (op.op === 'ensureCollection') {
      const c = w.collections.get(op.name);
      checked++;
      const extra = (c?.modes ?? []).filter((m) => !op.modes.includes(m.name)).map((m) => m.name);
      if (extra.length) mismatches.push(`${op.name} has modes the system doesn’t: ${extra.join(', ')}`);
      continue;
    }
    if (op.op === 'ensureVariable') {
      const v = w.findVar(op.collection, op.name);
      const c = w.collections.get(op.collection);
      if (!v || !c) {
        mismatches.push(`missing variable ${op.collection}/${op.name}`);
        continue;
      }
      if (op.codeSyntax?.WEB) {
        checked++;
        if (v.codeSyntax?.WEB !== op.codeSyntax.WEB) mismatches.push(`${op.name}: code name ${v.codeSyntax?.WEB ?? 'not set'} ≠ ${op.codeSyntax.WEB}`);
      }
      for (const [mode, val] of Object.entries(op.valuesByMode)) {
        const m = c.modes.find((x) => x.name === mode);
        if (!m) continue;
        const actual = v.valuesByMode[m.modeId];
        checked++;
        if ('hex' in val) {
          if (!actual || typeof actual !== 'object' || !('r' in actual) || rgbaToHex(actual) !== val.hex.toUpperCase()) mismatches.push(`${op.name} (${mode}) ≠ ${val.hex}`);
        } else if ('number' in val) {
          if (actual !== val.number) mismatches.push(`${op.name} (${mode}) ≠ ${val.number}`);
        } else if ('string' in val) {
          if (actual !== val.string) mismatches.push(`${op.name} (${mode}) ≠ ${val.string}`);
        } else {
          const target = w.findVar(val.alias.collection, val.alias.name);
          if (!target || typeof actual !== 'object' || !('type' in actual) || actual.id !== target.id) mismatches.push(`${op.name} (${mode}) is not aliased to ${val.alias.name}`);
        }
      }
    } else if (op.op === 'ensureEffectStyle') {
      const s = w.effectStyles.get(op.name);
      checked++;
      if (!s) mismatches.push(`missing effect style ${op.name}`);
      else if (s.effects.length !== op.shadows.length) mismatches.push(`${op.name}: ${s.effects.length} shadows ≠ ${op.shadows.length}`);
    } else if (op.op === 'ensureGridStyle') {
      const s = w.gridStyles.get(op.name);
      const g = s?.layoutGrids[0];
      checked++;
      if (!s || !g) mismatches.push(`missing grid style ${op.name}`);
      else if (g.count !== op.columns || g.gutterSize !== op.gutter || g.offset !== op.margin) mismatches.push(`${op.name}: ${g.count}/${g.gutterSize}/${g.offset} ≠ ${op.columns}/${op.gutter}/${op.margin}`);
    } else if (op.op === 'ensureTextStyle') {
      const s = w.textStyles.get(op.name);
      checked++;
      if (!s) mismatches.push(`missing text style ${op.name}`);
      else if (s.fontSize !== op.size) mismatches.push(`${op.name} size ${s.fontSize} ≠ ${op.size}`);
    } else if (op.op === 'ensureFoundationsSheet') {
      const page = await w.page(op.page, false);
      for (const sec of op.sections) {
        checked++;
        if (!page || !page.children.some((n) => n.name === SHEET_PREFIX + sec.title)) mismatches.push(`missing frame “${SHEET_PREFIX + sec.title}” on ${op.page}`);
      }
    } else if (op.op === 'ensureResponsiveKit') {
      for (const k of KIT_SETS) {
        const set = await w.findSet(op.componentsPage, KIT_PREFIX + k);
        checked++;
        if (!set) mismatches.push(`missing component set ${op.componentsPage} / ${KIT_PREFIX + k}`);
        else if (set.children.length !== op.layouts.length) mismatches.push(`${k}: ${set.children.length} layouts ≠ ${op.layouts.length}`);
      }
      const page = await w.page(op.screensPage, false);
      const want = op.layouts.length + (op.brands.length > 1 ? op.brands.length : 0);
      const got = page ? page.children.filter((n) => n.name.indexOf(SCREEN_PREFIX) === 0).length : 0;
      checked++;
      if (got !== want) mismatches.push(`${op.screensPage}: ${got} screens ≠ ${want}`);
    } else if (op.op === 'ensureIcons') {
      for (const icon of op.icons) {
        checked++;
        if (!(await w.findComponent(op.page, icon.name))) mismatches.push(`missing icon ${icon.name}`);
      }
    } else if (op.op === 'ensureWorkbook') {
      const page = await w.page(op.page, false);
      checked++;
      if (!page || !page.children.some((n) => n.name === op.name)) mismatches.push(`missing workbook “${op.name}” on ${op.page}`);
    } else if (op.op === 'ensureDocPage') {
      const page = await w.page(op.page, false);
      for (const f of op.frames) {
        checked++;
        if (!page || !page.children.some((n) => n.name === f.name)) mismatches.push(`missing “${f.name}” on ${op.page}`);
      }
    } else if (op.op === 'ensureComponentTree') {
      const set = await w.findSet(op.page, op.name);
      checked++;
      if (!set) {
        mismatches.push(`missing component set ${op.page} / ${op.name}`);
        continue;
      }
      for (const v of op.variants) {
        const c = set.children.find((n): n is ComponentNode => n.type === 'COMPONENT' && n.name === v.name);
        checked++;
        if (!c) mismatches.push(`${op.name}: missing variant ${v.name}`);
        else if (v.root.fill) {
          const target = w.findVar(v.root.fill.collection, v.root.fill.name);
          const p = c.fills[0];
          if (!p || (target && p.boundVariables?.color?.id !== target.id)) mismatches.push(`${op.name} ${v.name}: fill is not ${v.root.fill.name}`);
        }
      }
      if (set.children.length !== op.variants.length) mismatches.push(`${op.name}: ${set.children.length} variants ≠ ${op.variants.length}`);
    } else if (op.op === 'ensureComponentSet') {
      const set = await w.findSet(op.page, op.name);
      checked++;
      if (!set) {
        mismatches.push(`missing component set ${op.page} / ${op.name}`);
        continue;
      }
      const byName = new Map<string, ComponentNode>();
      for (const n of set.children) if (n.type === 'COMPONENT') byName.set(n.name, n);
      for (const v of op.variants) {
        const c = byName.get(v.name);
        checked++;
        if (!c) {
          mismatches.push(`${op.name}: missing variant ${v.name}`);
          continue;
        }
        if (c.height !== v.height) mismatches.push(`${op.name} ${v.name}: height ${c.height} ≠ ${v.height}`);
        const bound = (p: SolidPaint | undefined, ref: ColorRef | null, what: string) => {
          if (!ref) return;
          const target = w.findVar(ref.collection, ref.name);
          if (!p) mismatches.push(`${op.name} ${v.name}: no ${what}`);
          else if (target ? p.boundVariables?.color?.id !== target.id : rgbaToHex({ ...p.color, a: 1 }) !== ref.hex.toUpperCase()) mismatches.push(`${op.name} ${v.name}: ${what} is not ${ref.name}`);
        };
        bound(c.fills[0], v.fill, 'fill');
        bound(c.strokes[0], v.stroke, 'stroke');
        const t = c.children.find((n): n is TextNode => n.type === 'TEXT');
        if (!t || t.characters !== v.label.text) mismatches.push(`${op.name} ${v.name}: label ≠ "${v.label.text}"`);
        else bound(t.fills[0], v.label.fill, 'label colour');
      }
    }
  }
  figma.ui.postMessage({ type: 'verify', checked, mismatches });
}

let lastPayload: PluginPayload | null = null;
// The file remembers which DS Studio project it is paired with, so reopening the plugin picks up updates.
const PAIR_KEY = 'ds-studio:pair';
figma.ui.postMessage({ type: 'file', name: figma.root.name, pair: figma.root.getPluginData(PAIR_KEY) });

figma.ui.onmessage = async (msg: { type: string; payload?: PluginPayload; pair?: string }) => {
  try {
    if (msg.type === 'pair') {
      figma.root.setPluginData(PAIR_KEY, msg.pair ?? '');
      return;
    }
    if (msg.type === 'load' && msg.payload) {
      if (msg.payload.format !== 'ds-studio/ops@1') throw new Error(`Unsupported format ${msg.payload.format}`);
      lastPayload = msg.payload;
      figma.ui.postMessage({ type: 'loaded', projectId: msg.payload.projectId, version: msg.payload.toVersion, ops: msg.payload.batches.reduce((n, b) => n + b.ops.length, 0) });
    } else if (msg.type === 'apply' && lastPayload) {
      const w = new Writer();
      await w.load();
      const guard = protect(lastPayload, await readChanges(w));
      if (guard.open.length) figma.ui.postMessage({ type: 'protected', changes: guard.open });
      await runBatches(guard.batches, 'Apply');
      const after = new Writer();
      await after.load();
      await takeBaseline(after, lastPayload, guard.keep, guard.skippedSets);
      figma.ui.postMessage({ type: 'changes', changes: await readChanges(after) });
      await verify({ ...lastPayload, batches: guard.batches });
      summarize(lastPayload);
      if (await reveal(lastPayload, 'foundations')) figma.ui.postMessage({ type: 'revealed', target: 'foundations' });
      else if (await reveal(lastPayload, 'components')) figma.ui.postMessage({ type: 'revealed', target: 'components' });
    } else if (msg.type === 'reveal' && lastPayload) {
      const t = (msg as { target?: string }).target;
      const target = t === 'foundations' ? 'foundations' : t === 'screens' ? 'screens' : 'components';
      if (!(await reveal(lastPayload, target))) figma.notify(`DS Studio: nothing to show on the ${target} page yet — Apply first`);
    } else if (msg.type === 'check') {
      const w = new Writer();
      await w.load();
      figma.ui.postMessage({ type: 'changes', changes: await readChanges(w) });
    } else if (msg.type === 'verify' && lastPayload) {
      await verify(lastPayload);
    } else if (msg.type === 'undo' && lastPayload) {
      await runBatches(lastPayload.inverse, 'Undo');
    } else if (msg.type === 'close') {
      figma.closePlugin();
    }
  } catch (e) {
    figma.ui.postMessage({ type: 'error', message: String(e) });
  }
};
