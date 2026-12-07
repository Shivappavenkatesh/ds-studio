/**
 * Runs the compiled plugin (code.js) against an in-memory mock of the Figma Plugin
 * API to prove the write path: create, alias, verify, idempotent re-apply, undo.
 * Real-Figma behaviour (plan limits on modes, fonts) is covered by the warnings path.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { loadStarterRules } from '#knowledge';
import { buildNew, type BrandInput } from '#pipeline';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

function mockFigma(fontFamilies = ['Inter', 'Arial']) {
  let n = 0;
  const id = () => `id${++n}`;
  const collections: Any[] = [];
  const variables: Any[] = [];
  const styles: Any[] = [];
  const data: Record<string, string> = {};
  const messages: Any[] = [];
  const pages: Any[] = [];
  // Scene nodes: enough of the Figma node API for components (auto-layout frames, text, sets).
  const detach = (node: Any) => {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
    node.parent = null;
  };
  const container = (extra: Any) => ({
    children: [] as Any[],
    appendChild(child: Any) { detach(child); child.parent = this; this.children.push(child); },
    ...extra,
  });
  const frame = (type: string) =>
    container({
      id: id(), type, name: '', x: 0, y: 0, width: 100, height: 100, description: '', parent: null,
      layoutMode: 'NONE', fills: [], strokes: [], strokeWeight: 1, strokeAlign: 'INSIDE', cornerRadius: 0, boundVariables: {} as Any,
      resize(w: number, h: number) { this.width = w; this.height = h; },
      resizeWithoutConstraints(w: number, h: number) { this.width = w; this.height = h; },
      setBoundVariable(field: string, v: Any) { if (v) this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete this.boundVariables[field]; },
      explicitModes: {} as Any,
      setExplicitVariableModeForCollection(c: Any, modeId: string) { this.explicitModes[c.id] = modeId; },
      remove() { detach(this); },
    });
  const fonts = fontFamilies.flatMap((family) => ['Regular', 'Medium', 'Semi Bold', 'Bold'].map((style) => ({ fontName: { family, style } })));
  const figma: Any = {
    root: { children: pages, getPluginData: (k: string) => data[k] ?? '', setPluginData: (k: string, v: string) => (data[k] = v) },
    ui: { postMessage: (m: Any) => messages.push(m), onmessage: undefined },
    variables: {
      getLocalVariableCollectionsAsync: async () => [...collections],
      getLocalVariablesAsync: async () => [...variables],
      createVariableCollection(name: string) {
        const c: Any = {
          id: id(),
          name,
          modes: [{ modeId: id(), name: 'Mode 1' }],
          renameMode(mid: string, nm: string) { this.modes.find((m: Any) => m.modeId === mid).name = nm; },
          addMode(nm: string) { const mid = id(); this.modes.push({ modeId: mid, name: nm }); return mid; },
        };
        collections.push(c);
        return c;
      },
      createVariable(name: string, c: Any, type: string) {
        const v: Any = {
          id: id(), name, description: '', scopes: [], variableCollectionId: c.id, resolvedType: type, valuesByMode: {},
          setValueForMode(m: string, val: Any) { this.valuesByMode[m] = val; },
          remove() { variables.splice(variables.indexOf(this), 1); },
        };
        variables.push(v);
        return v;
      },
      createVariableAlias: (v: Any) => ({ type: 'VARIABLE_ALIAS', id: v.id }),
      setBoundVariableForPaint: (paint: Any, _field: string, v: Any) => ({ ...paint, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: v.id } } }),
    },
    createPage() {
      const p = container({ id: id(), type: 'PAGE', name: 'Page', loaded: false, async loadAsync() { this.loaded = true; } });
      pages.push(p);
      return p;
    },
    createComponent: () => frame('COMPONENT'),
    createFrame: () => frame('FRAME'),
    createRectangle: () => ({
      id: id(), type: 'RECTANGLE', name: '', x: 0, y: 0, width: 100, height: 100, fills: [], strokes: [], strokeWeight: 1, strokeAlign: 'INSIDE', cornerRadius: 0, boundVariables: {} as Any, parent: null,
      resize(w: number, h: number) { this.width = w; this.height = h; },
      setBoundVariable(field: string, v: Any) { if (v) this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete this.boundVariables[field]; },
      remove() { detach(this); },
    }),
    createText: () => ({
      id: id(), type: 'TEXT', name: '', x: 0, y: 0, width: 40, height: 16, characters: '', fontName: null, fontSize: 12, fills: [], textAutoResize: 'WIDTH_AND_HEIGHT', textStyleId: '', parent: null,
      resize(w: number, h: number) { this.width = w; this.height = h; },
      async setTextStyleIdAsync(sid: string) { this.textStyleId = sid; },
      remove() { detach(this); },
    }),
    currentPage: null as Any,
    async setCurrentPageAsync(p: Any) { this.currentPage = p; },
    viewport: { zoomedTo: null as Any, scrollAndZoomIntoView(nodes: Any[]) { this.zoomedTo = nodes; } },
    combineAsVariants(nodes: Any[], parent: Any) {
      const set = frame('COMPONENT_SET');
      parent.appendChild(set);
      for (const n of nodes) set.appendChild(n);
      return set;
    },
    showUI() {},
    getLocalTextStylesAsync: async () => [...styles],
    createTextStyle() {
      const s: Any = { id: id(), name: '', description: '', fontName: null, fontSize: 0, lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, remove() { styles.splice(styles.indexOf(this), 1); } };
      styles.push(s);
      return s;
    },
    loadFontAsync: async () => {},
    listAvailableFontsAsync: async () => fonts,
    notify() {},
    closePlugin() {},
  };
  return { figma, collections, variables, styles, messages, pages };
}

async function setup() {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const input = JSON.parse(await readFile(new URL('../../../examples/acme/brand.json', import.meta.url), 'utf8')) as BrandInput;
  const { ops } = buildNew(input, { rules: await loadStarterRules(), clock: () => 'T' });
  const mock = mockFigma();
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, payload?: unknown) => mock.figma.ui.onmessage({ type, payload });
  return { ops, mock, send };
}

test('plugin applies the compiled ops, aliases semantic colors and verifies with 0 mismatches', async () => {
  const { ops, mock, send } = await setup();
  await send('load', JSON.parse(JSON.stringify(ops)));
  await send('apply');
  const flat = ops.batches.flatMap((b) => b.ops);
  assert.equal(mock.variables.length, flat.filter((o) => o.op === 'ensureVariable').length);
  assert.equal(mock.styles.length, flat.filter((o) => o.op === 'ensureTextStyle').length);
  assert.deepEqual(mock.collections.find((c: Any) => c.name === 'Color').modes.map((m: Any) => m.name), ['Light', 'Dark']);
  assert.deepEqual(mock.collections.find((c: Any) => c.name === 'Type').modes.map((m: Any) => m.name), ['Web', 'iOS', 'Android', 'Website', 'Email']);
  const action = mock.variables.find((v: Any) => v.name === 'action/primary');
  const lightValue = Object.values(action.valuesByMode)[0] as Any;
  assert.equal(lightValue.type, 'VARIABLE_ALIAS');
  const result = mock.messages.find((m: Any) => m.type === 'result');
  assert.equal(result.failed.length, 0);
  assert.ok(result.warnings.some((w: string) => w.includes('Recoleta')), 'missing brand font is reported, not silently swapped');
  const verify = mock.messages.find((m: Any) => m.type === 'verify');
  assert.equal(verify.mismatches.length, 0);
  assert.ok(verify.checked > 100);
});

test('re-applying is idempotent and undo removes what was created', async () => {
  const { ops, mock, send } = await setup();
  await send('load', JSON.parse(JSON.stringify(ops)));
  await send('apply');
  const created = mock.variables.length;
  mock.messages.length = 0;
  await send('apply');
  const second = mock.messages.find((m: Any) => m.type === 'result');
  assert.equal(second.done, 0);
  assert.equal(second.skipped, ops.summary.total);
  assert.equal(mock.variables.length, created);
  await send('undo');
  assert.equal(mock.variables.length, 0);
  assert.equal(mock.styles.length, 0);
  assert.ok(mock.pages.every((p: Any) => p.children.length === 0), 'component sets removed');
});

test('component sets: one per channel group, variables bound, verified, re-apply keeps node ids', async () => {
  const { ops, mock, send } = await setup();
  await send('load', JSON.parse(JSON.stringify(ops)));
  await send('apply');
  const flat = ops.batches.flatMap((b) => b.ops);
  const setOps = flat.filter((o) => o.op === 'ensureComponentSet');
  assert.ok(setOps.length >= 2, 'shared Button plus channel variants');
  assert.deepEqual(mock.pages.map((p: Any) => p.name).filter((n: string) => n.startsWith('Components')).sort(), [...new Set(setOps.map((o) => (o as Any).page))].sort());
  for (const op of setOps as Any[]) {
    const page = mock.pages.find((p: Any) => p.name === op.page);
    const set = page.children.find((n: Any) => n.type === 'COMPONENT_SET' && n.name === op.name);
    assert.ok(set, `${op.page} / ${op.name}`);
    assert.equal(set.children.length, op.variants.length);
  }
  const shared = mock.pages.find((p: Any) => p.name === 'Components').children[0];
  const hover = shared.children.find((c: Any) => c.name === 'Variant=Primary, State=Hover, Size=M');
  const hoverVar = mock.variables.find((v: Any) => v.name === 'button/primary/hover/fill');
  assert.equal(hover.fills[0].boundVariables.color.id, hoverVar.id, 'hover fill bound to its component token');
  assert.equal(hover.height, 40);
  assert.equal(hover.boundVariables.topLeftRadius.id, mock.variables.find((v: Any) => v.name === 'radius/control').id);
  const focus = shared.children.find((c: Any) => c.name === 'Variant=Secondary, State=Focus, Size=M');
  assert.equal(focus.strokeAlign, 'OUTSIDE');
  const email = mock.pages.find((p: Any) => p.name === 'Components / Email')?.children[0];
  if (email) {
    assert.ok(email.children.every((c: Any) => /State=(Default|Disabled)/.test(c.name)));
    assert.equal(email.children[0].boundVariables.topLeftRadius, undefined, 'email radius is a plain value');
  }
  const verify = mock.messages.find((m: Any) => m.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
  // Re-running with fresh keys (a new version) updates in place instead of recreating nodes.
  const ids = shared.children.map((c: Any) => c.id).sort();
  const again = JSON.parse(JSON.stringify(ops).replace(/:v(\d+):fwd:/g, ':v$1-again:fwd:'));
  await send('load', again);
  await send('apply');
  const sharedAfter = mock.pages.find((p: Any) => p.name === 'Components').children.filter((n: Any) => n.type === 'COMPONENT_SET');
  assert.equal(sharedAfter.length, 1);
  assert.deepEqual(sharedAfter[0].children.map((c: Any) => c.id).sort(), ids);
});

test('apply reports progress as it goes, summarizes where things are, and opens the Components page', async () => {
  const { ops, mock, send } = await setup();
  await send('load', JSON.parse(JSON.stringify(ops)));
  await send('apply');
  const total = ops.summary.total;
  const progress = mock.messages.filter((m: Any) => m.type === 'progress');
  assert.ok(progress.length > total / 10, `${progress.length} progress updates for ${total} ops`);
  assert.match(progress[0].current, /Reading/);
  assert.ok(progress.some((m: Any) => /Component set Components \/ Button/.test(m.current)));
  assert.ok(progress.some((m: Any) => /of 96 variants/.test(m.current)), 'per-variant progress inside a set');
  const summary = mock.messages.find((m: Any) => m.type === 'summary');
  assert.equal(summary.variables.Component > 0, true);
  assert.equal(summary.componentSets.length, ops.batches.flatMap((b) => b.ops).filter((o) => o.op === 'ensureComponentSet').length);
  // After apply the Foundations page opens; "Show components" jumps to the Button set.
  assert.equal(mock.figma.currentPage.name, 'Foundations');
  assert.ok(mock.messages.some((m: Any) => m.type === 'revealed' && m.target === 'foundations'));
  await mock.figma.ui.onmessage({ type: 'reveal', target: 'components' });
  assert.equal(mock.figma.currentPage.name, 'Components');
  assert.equal(mock.figma.viewport.zoomedTo[0].type, 'COMPONENT_SET');
});

test('foundations page: one frame per section, swatches bound to variables, Light and Dark columns, styles applied', async () => {
  const { ops, mock, send } = await setup();
  await send('load', JSON.parse(JSON.stringify(ops)));
  await send('apply');
  const page = mock.pages.find((p: Any) => p.name === 'Foundations');
  assert.ok(page, 'Foundations page created');
  const sheetOp = ops.batches.flatMap((b) => b.ops).find((o) => o.op === 'ensureFoundationsSheet') as Any;
  assert.deepEqual(page.children.map((f: Any) => f.name), sheetOp.sections.map((s: Any) => `DS Studio · ${s.title}`));
  const all = (n: Any): Any[] => [n, ...(n.children ?? []).flatMap(all)];
  const nodes = page.children.flatMap(all);
  const prim = mock.variables.find((v: Any) => v.name === 'primary/700');
  assert.ok(nodes.some((n: Any) => n.type === 'RECTANGLE' && n.fills[0]?.boundVariables?.color?.id === prim.id), 'ramp swatch bound to its primitive');
  const color = mock.collections.find((c: Any) => c.name === 'Color');
  const dark = color.modes.find((m: Any) => m.name === 'Dark').modeId;
  assert.ok(nodes.some((n: Any) => n.explicitModes?.[color.id] === dark), 'a column shows the Dark mode');
  const styleIds = new Set(mock.styles.map((s: Any) => s.id));
  assert.ok(nodes.filter((n: Any) => n.type === 'TEXT' && styleIds.has(n.textStyleId)).length >= 8, 'type specimen uses the text styles');
  const space1 = mock.variables.find((v: Any) => v.name === 'space/1');
  assert.ok(nodes.some((n: Any) => n.boundVariables?.width?.id === space1.id), 'space bars bound to space variables');
  const verify = mock.messages.find((m: Any) => m.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
  // Re-applying redraws instead of duplicating; undo clears the page.
  const again = JSON.parse(JSON.stringify(ops).replace(/:v(\d+):fwd:/g, ':v$1-b:fwd:'));
  await send('load', again);
  await send('apply');
  assert.equal(page.children.length, sheetOp.sections.length);
  await send('undo');
  assert.equal(page.children.length, 0);
});
