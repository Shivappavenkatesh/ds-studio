/**
 * DS Studio Figma plugin — the only component that writes to Figma.
 *
 * Applies op batches compiled by `packages/ops` (format "ds-studio/ops@1"):
 *   • every op is an idempotent upsert ("ensure*") or a removal
 *   • applied op keys are remembered in the file, so re-running a batch is safe
 *   • "Verify" re-reads the file and diffs it against the ops
 *   • "Undo" applies the compiled inverse batches
 *
 * Self-contained on purpose (no imports): Figma loads a single script.
 * The op types below mirror packages/ops/src/types.ts.
 */

type OpValue = { hex: string } | { number: number } | { alias: { collection: string; name: string } };
type PluginOp =
  | { op: 'ensureCollection'; key: string; name: string; modes: string[] }
  | { op: 'ensureVariable'; key: string; collection: string; name: string; type: 'COLOR' | 'FLOAT'; valuesByMode: Record<string, OpValue>; scopes: string[]; description?: string }
  | { op: 'ensureTextStyle'; key: string; name: string; family: string; fallbackFamily: string; weight: number; size: number; lineHeight: number; tracking: number; description?: string }
  | { op: 'removeVariable'; key: string; collection: string; name: string }
  | { op: 'removeTextStyle'; key: string; name: string };
interface PluginBatch { id: string; index: number; ops: PluginOp[] }
interface PluginPayload { format: string; projectId: string; toVersion: number; batches: PluginBatch[]; inverse: PluginBatch[] }

const APPLIED_KEY = 'ds-studio:applied';
const MAX_REMEMBERED = 20000;

figma.showUI(__html__, { width: 380, height: 560, themeColors: true, title: 'DS Studio' });

function hexToRgba(hex: string): RGBA {
  const h = hex.replace('#', '');
  return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255, a: 1 };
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

  async apply(op: PluginOp): Promise<void> {
    switch (op.op) {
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

async function runBatches(batches: PluginBatch[], label: string): Promise<void> {
  const w = new Writer();
  await w.load();
  const applied = readApplied();
  const failed: { key: string; error: string }[] = [];
  let done = 0, skipped = 0;
  const total = batches.reduce((n, b) => n + b.ops.length, 0);
  for (const batch of batches) {
    for (const op of batch.ops) {
      if (applied.has(op.key)) {
        skipped++;
        continue;
      }
      try {
        await w.apply(op);
        applied.add(op.key);
        done++;
      } catch (e) {
        failed.push({ key: op.key, error: String(e) });
      }
    }
    writeApplied(applied); // checkpoint after every batch → safe resume
    figma.ui.postMessage({ type: 'progress', label, batch: batch.index + 1, batches: batches.length, done: done + skipped, total });
  }
  figma.ui.postMessage({ type: 'result', label, done, skipped, failed, warnings: w.warnings });
  figma.notify(failed.length ? `DS Studio: ${failed.length} ops failed` : `DS Studio: ${label} complete (${done} applied, ${skipped} already applied)`, { error: failed.length > 0 });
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
