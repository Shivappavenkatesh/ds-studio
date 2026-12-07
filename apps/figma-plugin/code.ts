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

type OpValue = { hex: string } | { number: number } | { alias: { collection: string; name: string } };
type PluginOp =
  | { op: 'ensureCollection'; key: string; name: string; modes: string[] }
  | { op: 'ensureVariable'; key: string; collection: string; name: string; type: 'COLOR' | 'FLOAT'; valuesByMode: Record<string, OpValue>; scopes: string[]; description?: string }
  | { op: 'ensureTextStyle'; key: string; name: string; family: string; fallbackFamily: string; weight: number; size: number; lineHeight: number; tracking: number; description?: string }
  | { op: 'ensurePage'; key: string; name: string }
  | { op: 'ensureComponentSet'; key: string; page: string; name: string; description?: string; props: { name: string; values: string[] }[]; variants: PluginVariant[] }
  | { op: 'ensureFoundationsSheet'; key: string; page: string; sections: SheetSection[] }
  | { op: 'removeFoundationsSheet'; key: string; page: string }
  | { op: 'removeVariable'; key: string; collection: string; name: string }
  | { op: 'removeTextStyle'; key: string; name: string }
  | { op: 'removeComponentSet'; key: string; page: string; name: string };
interface VarRef { collection: string; name: string }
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
interface PluginPayload { format: string; projectId: string; toVersion: number; batches: PluginBatch[]; inverse: PluginBatch[] }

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
  fonts: FontName[] = [];
  warnings: string[] = [];
  private warnedFonts = new Set<string>();
  /** Called during long ops (component sets) so the UI can show what is being built. */
  onDetail: (detail: string) => void = () => {};

  async load(): Promise<void> {
    for (const c of await figma.variables.getLocalVariableCollectionsAsync()) this.collections.set(c.name, c);
    for (const v of await figma.variables.getLocalVariablesAsync()) this.variables.set(`${v.variableCollectionId}:${v.name}`, v);
    for (const s of await figma.getLocalTextStylesAsync()) this.textStyles.set(s.name, s);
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
    const styles = WEIGHT_STYLES[weight] ?? ['Regular'];
    for (const fam of [family, fallback, 'Inter']) {
      for (const st of styles) {
        if (this.fonts.some((f) => f.family === fam && f.style === st)) return { font: { family: fam, style: st }, substituted: fam !== family };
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

  async apply(op: PluginOp): Promise<void> {
    switch (op.op) {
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
        for (const m of op.modes) {
          if (!c.modes.some((x) => x.name === m)) {
            try {
              c.addMode(m);
            } catch (e) {
              this.warnings.push(`Could not add mode "${m}" to ${op.name} (your Figma plan may limit modes): ${String(e)}`);
            }
          }
        }
        return;
      }
      case 'ensureVariable': {
        const c = this.collections.get(op.collection);
        if (!c) throw new Error(`Collection "${op.collection}" not found`);
        let v = this.findVar(op.collection, op.name);
        if (!v) {
          v = figma.variables.createVariable(op.name, c, op.type);
          this.variables.set(`${c.id}:${op.name}`, v);
        }
        for (const [mode, val] of Object.entries(op.valuesByMode)) {
          if (!c.modes.some((m) => m.name === mode)) continue; // mode unavailable (warned above)
          const modeId = this.modeId(c, mode);
          if ('hex' in val) v.setValueForMode(modeId, hexToRgba(val.hex));
          else if ('number' in val) v.setValueForMode(modeId, val.number);
          else {
            const target = this.findVar(val.alias.collection, val.alias.name);
            if (!target) throw new Error(`Alias target ${val.alias.collection}/${val.alias.name} not found`);
            v.setValueForMode(modeId, figma.variables.createVariableAlias(target));
          }
        }
        v.scopes = op.scopes;
        if (op.description !== undefined) v.description = op.description;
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
        if (op.description !== undefined) s.description = op.description;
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
    case 'removeTextStyle': return `Remove text style ${op.name}`;
    case 'removeComponentSet': return `Remove component set ${op.page} / ${op.name}`;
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
      if (op.op === 'ensureComponentSet' || op.op === 'ensureFoundationsSheet' || op.op === 'ensureTextStyle' || (done + skipped) % 10 === 0) {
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
  for (const op of ops) {
    if (op.op === 'ensureFoundationsSheet') sheet.push(...op.sections.map((x) => x.title));
    if (op.op === 'ensureVariable') vars[op.collection] = (vars[op.collection] ?? 0) + 1;
    else if (op.op === 'ensureTextStyle') styles++;
    else if (op.op === 'ensureComponentSet') sets.push({ page: op.page, name: op.name, variants: op.variants.length });
  }
  figma.ui.postMessage({ type: 'summary', variables: vars, textStyles: styles, componentSets: sets, sheet });
}

/** Opens the Foundations page, or the first page with a component set, and zooms to it. */
async function reveal(payload: PluginPayload, target: 'foundations' | 'components'): Promise<boolean> {
  const w = new Writer();
  for (const op of payload.batches.flatMap((b) => b.ops)) {
    if (target === 'foundations' && op.op === 'ensureFoundationsSheet') {
      const page = await w.page(op.page, false);
      const frames = page ? page.children.filter((n) => n.name.startsWith(SHEET_PREFIX)) : [];
      if (!page || !frames.length) continue;
      await figma.setCurrentPageAsync(page);
      figma.viewport.scrollAndZoomIntoView(frames);
      return true;
    }
    if (target !== 'components' || op.op !== 'ensureComponentSet') continue;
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
    if (op.op === 'ensureVariable') {
      const v = w.findVar(op.collection, op.name);
      const c = w.collections.get(op.collection);
      if (!v || !c) {
        mismatches.push(`missing variable ${op.collection}/${op.name}`);
        continue;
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
        } else {
          const target = w.findVar(val.alias.collection, val.alias.name);
          if (!target || typeof actual !== 'object' || !('type' in actual) || actual.id !== target.id) mismatches.push(`${op.name} (${mode}) is not aliased to ${val.alias.name}`);
        }
      }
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

figma.ui.onmessage = async (msg: { type: string; payload?: PluginPayload }) => {
  try {
    if (msg.type === 'load' && msg.payload) {
      if (msg.payload.format !== 'ds-studio/ops@1') throw new Error(`Unsupported format ${msg.payload.format}`);
      lastPayload = msg.payload;
      figma.ui.postMessage({ type: 'loaded', projectId: msg.payload.projectId, version: msg.payload.toVersion, ops: msg.payload.batches.reduce((n, b) => n + b.ops.length, 0) });
    } else if (msg.type === 'apply' && lastPayload) {
      await runBatches(lastPayload.batches, 'Apply');
      await verify(lastPayload);
      summarize(lastPayload);
      if (await reveal(lastPayload, 'foundations')) figma.ui.postMessage({ type: 'revealed', target: 'foundations' });
      else if (await reveal(lastPayload, 'components')) figma.ui.postMessage({ type: 'revealed', target: 'components' });
    } else if (msg.type === 'reveal' && lastPayload) {
      const target = (msg as { target?: string }).target === 'foundations' ? 'foundations' : 'components';
      if (!(await reveal(lastPayload, target))) figma.notify(`DS Studio: nothing to show on the ${target} page yet — Apply first`);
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
