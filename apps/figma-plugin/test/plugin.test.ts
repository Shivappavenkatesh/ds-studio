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
import * as M from '../../web/src/mvp.ts';
import { figmaLibrary } from '../../web/src/figma.ts';
import { tokens as codeTokens } from '../../web/src/tokensExport.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

function mockFigma(fontFamilies = ['Inter', 'Arial']) {
  let n = 0;
  const id = () => `id${++n}`;
  const collections: Any[] = [];
  const variables: Any[] = [];
  const styles: Any[] = [];
  const effectStyles: Any[] = [];
  const gridStyles: Any[] = [];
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
      effectStyleId: '',
      async setEffectStyleIdAsync(sid: string) { this.effectStyleId = sid; },
      gridStyleId: '',
      async setGridStyleIdAsync(sid: string) { this.gridStyleId = sid; },
      setExplicitVariableModeForCollection(c: Any, modeId: string) { this.explicitModes[c.id] = modeId; },
      createInstance() {
        const i = frame('INSTANCE');
        i.mainComponent = this;
        i.width = this.width;
        i.height = this.height;
        // Like Figma, an instance carries copies of its main component's layers.
        const copy = (n: Any, parent: Any): Any => { const c = { ...n, id: id(), parent, fills: [...(n.fills ?? [])], strokes: [...(n.strokes ?? [])] }; if (n.children) c.children = n.children.map((x: Any) => copy(x, c)); return c; };
        i.children.push(...this.children.map((x: Any) => copy(x, i)));
        return i;
      },
      pluginData: {} as Record<string, string>,
      key: '', clipsContent: true, constraints: {} as Any, layoutPositioning: 'AUTO', componentPropertyReferences: null as Any,
      componentPropertyDefinitions: {} as Any,
      addComponentProperty(name: string, type: string, defaultValue: Any, options?: Any) { const k = `${name}#${id()}`; this.componentPropertyDefinitions[k] = { type, defaultValue, ...(options ?? {}) }; return k; },
      editComponentProperty(k: string, def: Any) {
        const { name, ...rest } = def;
        Object.assign(this.componentPropertyDefinitions[k], rest);
        if (!name || k.split('#')[0] === name) return k;
        const nk = `${name}#${k.split('#')[1]}`;
        this.componentPropertyDefinitions[nk] = this.componentPropertyDefinitions[k];
        delete this.componentPropertyDefinitions[k];
        return nk;
      },
      deleteComponentProperty(k: string) { delete this.componentPropertyDefinitions[k]; },
      // Like Figma: a slot layer and its SLOT property, on the set when the component is a variant.
      createSlot() {
        const s = frame('SLOT');
        this.appendChild(s);
        const owner = this.parent?.type === 'COMPONENT_SET' ? this.parent : this;
        const k = `Slot#${id()}`;
        owner.componentPropertyDefinitions[k] = { type: 'SLOT', preferredValues: [] };
        s.componentPropertyReferences = { slotContentId: k };
        return s;
      },
      getPluginData(k: string) { return this.pluginData[k] ?? ''; },
      setPluginData(k: string, v: string) { this.pluginData[k] = v; },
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
          // Like Figma: a new mode starts with the first mode's values; removing a mode drops its values.
          addMode(nm: string) {
            const mid = id();
            const from = this.modes[0]?.modeId;
            this.modes.push({ modeId: mid, name: nm });
            for (const v of variables.filter((x: Any) => x.variableCollectionId === this.id)) v.valuesByMode[mid] = v.valuesByMode[from];
            return mid;
          },
          removeMode(mid: string) {
            if (this.modes.length < 2) throw new Error('A collection needs at least one mode');
            this.modes = this.modes.filter((m: Any) => m.modeId !== mid);
            for (const v of variables.filter((x: Any) => x.variableCollectionId === this.id)) delete v.valuesByMode[mid];
          },
        };
        collections.push(c);
        return c;
      },
      createVariable(name: string, c: Any, type: string) {
        // Like Figma: a new variable holds its type's default (white, 0 or empty) in every mode.
        const blank = type === 'COLOR' ? { r: 1, g: 1, b: 1, a: 1 } : type === 'FLOAT' ? 0 : '';
        const v: Any = {
          id: id(), name, description: '', scopes: [], variableCollectionId: c.id, resolvedType: type, valuesByMode: Object.fromEntries(c.modes.map((m: Any) => [m.modeId, blank])),
          codeSyntax: {} as Any,
          setVariableCodeSyntax(platform: string, value: string) { this.codeSyntax[platform] = value; },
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
      const p = container({ id: id(), type: 'PAGE', name: 'Page', loaded: false, async loadAsync() { this.loaded = true; }, insertChild(i: number, child: Any) { detach(child); child.parent = this; this.children.splice(i, 0, child); } });
      pages.push(p);
      return p;
    },
    createComponent: () => { const c = frame('COMPONENT'); c.key = `key-${c.id}`; return c; },
    createVector: () => ({ id: id(), type: 'VECTOR', name: '', x: 0, y: 0, width: 24, height: 24, vectorPaths: [], fills: [], strokes: [], strokeWeight: 1, strokeCap: 'NONE', strokeJoin: 'MITER', constraints: {}, parent: null, componentPropertyReferences: null, remove() { detach(this); } }),
    createFrame: () => frame('FRAME'),
    createRectangle: () => ({
      id: id(), type: 'RECTANGLE', name: '', x: 0, y: 0, width: 100, height: 100, fills: [], strokes: [], strokeWeight: 1, strokeAlign: 'INSIDE', cornerRadius: 0, boundVariables: {} as Any, parent: null,
      resize(w: number, h: number) { this.width = w; this.height = h; },
      setBoundVariable(field: string, v: Any) { if (v) this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete this.boundVariables[field]; },
      layoutPositioning: 'AUTO', constraints: {} as Any, componentPropertyReferences: null as Any,
      effectStyleId: '',
      async setEffectStyleIdAsync(sid: string) { this.effectStyleId = sid; },
      remove() { detach(this); },
    }),
    createText: () => ({
      id: id(), type: 'TEXT', name: '', x: 0, y: 0, width: 40, height: 16, characters: '', fontName: null, fontSize: 12, fills: [], textAutoResize: 'WIDTH_AND_HEIGHT', textStyleId: '', parent: null,
      resize(w: number, h: number) { this.width = w; this.height = h; },
      async setTextStyleIdAsync(sid: string) { this.textStyleId = sid; },
      boundVariables: {} as Any, componentPropertyReferences: null as Any,
      setBoundVariable(field: string, v: Any) { if (v) this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete this.boundVariables[field]; },
      remove() { detach(this); },
    }),
    currentPage: null as Any,
    async setCurrentPageAsync(p: Any) { this.currentPage = p; },
    viewport: { zoomedTo: null as Any, scrollAndZoomIntoView(nodes: Any[]) { this.zoomedTo = nodes; } },
    combineAsVariants(nodes: Any[], parent: Any) {
      const set = frame('COMPONENT_SET');
      set.key = `key-${set.id}`;
      parent.appendChild(set);
      for (const n of nodes) {
        set.appendChild(n);
        // Like Figma, the variants' own properties (slots) move to the set.
        Object.assign(set.componentPropertyDefinitions, n.componentPropertyDefinitions);
        n.componentPropertyDefinitions = {};
      }
      return set;
    },
    showUI() {},
    getLocalTextStylesAsync: async () => [...styles],
    createTextStyle() {
      const s: Any = { id: id(), name: '', description: '', fontName: null, fontSize: 0, lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, boundVariables: {} as Any, setBoundVariable(field: string, v: Any) { if (v) this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete this.boundVariables[field]; }, remove() { styles.splice(styles.indexOf(this), 1); } };
      styles.push(s);
      return s;
    },
    getLocalEffectStylesAsync: async () => [...effectStyles],
    createEffectStyle() {
      const s: Any = { id: id(), name: '', description: '', effects: [], remove() { effectStyles.splice(effectStyles.indexOf(this), 1); } };
      effectStyles.push(s);
      return s;
    },
    getLocalGridStylesAsync: async () => [...gridStyles],
    createGridStyle() {
      const s: Any = { id: id(), name: '', description: '', layoutGrids: [], remove() { gridStyles.splice(gridStyles.indexOf(this), 1); } };
      gridStyles.push(s);
      return s;
    },
    loadFontAsync: async () => {},
    listAvailableFontsAsync: async () => fonts,
    notify() {},
    closePlugin() {},
  };
  return { figma, collections, variables, styles, effectStyles, gridStyles, messages, pages };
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

test('MVP library: brand modes, responsive components with a variant per layout, screens per layout and brand', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  for (const g of M.groups(d).filter((x) => x.decide)) m.decisions[g.id] = 'merge';
  m.consolidated = true;
  const payload = JSON.parse(JSON.stringify(figmaLibrary('acme', m, d)));
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', payload);
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.deepEqual(mock.collections.find((c: Any) => c.name === 'Color').modes.map((x: Any) => x.name), ['Acme Health', 'Zentavi', 'Orvessa', 'Calibrin']);
  assert.deepEqual(mock.collections.find((c: Any) => c.name === 'Responsive').modes.map((x: Any) => x.name), ['Desktop', 'Tablet', 'Mobile', 'Email']);
  const comps = mock.pages.find((p: Any) => p.name === 'Components');
  for (const k of ['Header', 'Hero', 'Card', 'ISI', 'Footer']) {
    const set = comps.children.find((n: Any) => n.type === 'COMPONENT_SET' && n.name === `Responsive / ${k}`);
    assert.ok(set, `${k} set`);
    assert.deepEqual(set.children.map((c: Any) => c.name), ['Layout=Desktop', 'Layout=Tablet', 'Layout=Mobile', 'Layout=Email']);
  }
  const header = comps.children.find((n: Any) => n.name === 'Responsive / Header');
  assert.deepEqual(header.children.map((c: Any) => c.width), [1440, 768, 375, 600]);
  const all = (n: Any): Any[] => [n, ...(n.children ?? []).flatMap(all)];
  const primary = mock.variables.find((v: Any) => v.name === 'action/primary');
  assert.ok(all(header).some((n: Any) => n.type === 'TEXT' && n.fills[0]?.boundVariables?.color?.id === primary.id), 'logo bound to action/primary');
  const radius = mock.variables.find((v: Any) => v.name === 'radius/card');
  const card = comps.children.find((n: Any) => n.name === 'Responsive / Card').children[2];
  assert.equal(card.boundVariables.topLeftRadius.id, radius.id, 'card radius follows the brand');
  const mobileStyle = mock.styles.find((s: Any) => s.name === 'Mobile/Display');
  assert.ok(all(comps.children.find((n: Any) => n.name === 'Responsive / Hero').children[2]).some((n: Any) => n.textStyleId === mobileStyle.id), 'mobile hero uses the mobile display style');
  const screens = mock.pages.find((p: Any) => p.name === 'Responsive layouts');
  assert.deepEqual(screens.children.map((f: Any) => f.name), [
    'DS Studio · Screen · Desktop 1440', 'DS Studio · Screen · Tablet 768', 'DS Studio · Screen · Mobile 375', 'DS Studio · Screen · Email 600',
    'DS Studio · Screen · Acme Health · Mobile', 'DS Studio · Screen · Zentavi · Mobile', 'DS Studio · Screen · Orvessa · Mobile', 'DS Studio · Screen · Calibrin · Mobile',
  ]);
  const tablet = screens.children[1];
  assert.equal(tablet.layoutGrids[0].count, 8);
  const resp = mock.collections.find((c: Any) => c.name === 'Responsive');
  assert.equal(tablet.explicitModes[resp.id], resp.modes.find((x: Any) => x.name === 'Tablet').modeId);
  const color = mock.collections.find((c: Any) => c.name === 'Color');
  assert.equal(screens.children[5].explicitModes[color.id], color.modes.find((x: Any) => x.name === 'Zentavi').modeId, 'brand screen shows its brand mode');
  assert.ok(all(screens.children[0]).filter((n: Any) => n.type === 'INSTANCE').length >= 7, 'screens are built from component instances');
  // Every proposed component is a set, bound to the variables: safety blocks are the Boxed Warning on the ISI page.
  const isiPage = mock.pages.find((p: Any) => p.name === 'Components / ISI');
  const boxed = isiPage.children.find((n: Any) => n.type === 'COMPONENT_SET' && n.name === 'Boxed Warning');
  assert.ok(boxed, 'boxed warning set');
  const boxedBorder = mock.variables.find((v: Any) => v.name === 'boxed-warning/border');
  assert.equal(boxed.children[0].strokes[0].boundVariables.color.id, boxedBorder.id, 'boxed warning border is its component token');
  assert.equal((Object.values(boxedBorder.valuesByMode)[0] as Any).id, mock.variables.find((v: Any) => v.name === 'border/safety').id, '…which aliases border/safety');
  const forms = mock.pages.find((p: Any) => p.name === 'Components / Forms');
  const field = forms.children.find((n: Any) => n.type === 'COMPONENT_SET' && n.name === 'Text Input');
  assert.equal(field.children.length, 20, 'Text Input: State × Type');
  const modalPage = mock.pages.find((p: Any) => p.name === 'Components / Modal');
  const dialog = modalPage.children.find((n: Any) => n.type === 'COMPONENT_SET' && n.name === 'Modal');
  assert.ok(all(dialog).some((n: Any) => n.type === 'INSTANCE' && n.mainComponent?.parent?.name === 'Button'), 'dialog buttons are Button instances');
  const verify = mock.messages.find((x: Any) => x.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
  const summary = mock.messages.find((x: Any) => x.type === 'summary');
  assert.equal(summary.screens, 8);
  await mock.figma.ui.onmessage({ type: 'reveal', target: 'screens' });
  assert.equal(mock.figma.currentPage.name, 'Responsive layouts');
  // Re-apply a new version: redrawn, not duplicated. Undo removes the kit.
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d, 2))));
  const setIds = new Map([...comps.children, ...modalPage.children].filter((n: Any) => n.type === 'COMPONENT_SET').map((n: Any) => [n.name, n.children.map((c: Any) => c.id).join()]));
  await send('apply');
  assert.equal(comps.children.filter((n: Any) => n.name === 'Responsive / Header').length, 1);
  assert.equal(screens.children.length, 8);
  // The project's component sets are updated in place: same sets, same variant ids, so placed instances stay linked.
  const dialogNow = modalPage.children.find((n: Any) => n.type === 'COMPONENT_SET' && n.name === 'Modal');
  assert.equal(dialogNow.children.map((c: Any) => c.id).join(), setIds.get('Modal'));
  assert.equal(modalPage.children.filter((n: Any) => n.name === 'Modal').length, 1);
  await send('undo');
  assert.equal(screens.children.length, 0);
  assert.equal(mock.variables.length, 0);
});

test('edits made by hand in Figma: reported against the baseline, kept by updates until decided, then overwritten', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  for (const g of M.groups(d).filter((x) => x.decide)) m.decisions[g.id] = 'merge';
  m.consolidated = true;
  const lib = (v: number) => JSON.parse(JSON.stringify(figmaLibrary('acme', m, d, v)));
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  const last = (type: string) => [...mock.messages].reverse().find((x: Any) => x.type === type);
  await send('load', lib(1));
  await send('apply');
  assert.equal(last('changes').changes.length, 0, 'nothing changed right after an apply');

  // A designer edits the file by hand.
  const prim = mock.collections.find((c: Any) => c.name === 'Primitives');
  const p600 = mock.variables.find((v: Any) => v.name === 'primary/600' && v.variableCollectionId === prim.id);
  p600.valuesByMode[prim.modes[0].modeId] = { r: 0, g: 0.4, b: 0.8, a: 1 };
  mock.styles.find((s: Any) => s.name === 'Mobile/Body').fontSize = 16;
  const comps = mock.pages.find((p: Any) => p.name === 'Components');
  const forms = mock.pages.find((p: Any) => p.name === 'Components / Forms');
  const field = forms.children.find((n: Any) => n.name === 'Text Input').children.find((c: Any) => c.name === 'State=Default, Type=Default');
  const box = field.children[1];
  const primary = mock.variables.find((v: Any) => v.name === 'action/primary');
  box.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: primary.id } } }];
  box.paddingLeft = 20;
  const boxed = mock.pages.find((p: Any) => p.name === 'Components / ISI').children.find((n: Any) => n.name === 'Boxed Warning').children[0];
  boxed.appendChild(mock.figma.createRectangle());

  await send('check');
  const changes = last('changes').changes as Any[];
  const keys = changes.map((c) => `${c.key} ${c.from} → ${c.to}`);
  assert.ok(keys.includes('var:Primitives/primary/600@Value #1F5FA8 → #0066CC'), keys.join('\n'));
  assert.ok(keys.includes('style:Mobile/Body:size 15 → 16'));
  assert.ok(keys.includes('comp:Text Input|State=Default, Type=Default|1|stroke →Component/form/border → →Color/action/primary'), keys.join('\n'));
  assert.ok(keys.includes('comp:Text Input|State=Default, Type=Default|1|padding 12 16 12 16 → 12 16 12 20'));
  assert.ok(changes.some((c) => c.key === 'comp:Boxed Warning|Device=Desktop, Type=Boxed warning||structure'), 'an added layer is a structure change');
  assert.equal(changes.length, 5, keys.join('\n'));

  // An update from DS Studio that has not decided on them leaves all five alone.
  await send('load', lib(2));
  await send('apply');
  assert.equal(last('protected').changes.length, 5);
  assert.equal(p600.valuesByMode[prim.modes[0].modeId].b, 0.8, 'the edited color is kept');
  assert.equal(mock.styles.find((s: Any) => s.name === 'Mobile/Body').fontSize, 16);
  const fieldNow = forms.children.find((n: Any) => n.name === 'Text Input').children.find((c: Any) => c.name === 'State=Default, Type=Default');
  assert.equal(fieldNow.children[1].paddingLeft, 20, 'the edited component is not redrawn');
  assert.equal(last('verify').mismatches.length, 0, last('verify').mismatches.join('; '));
  assert.equal(last('changes').changes.length, 5, 'still reported after the update');

  // DS Studio rejects the color edit: the next update restores it; the others are still kept.
  const rejected = lib(3);
  rejected.decided = ['var:Primitives/primary/600@Value=#0066CC'];
  await send('load', rejected);
  await send('apply');
  assert.equal(last('protected').changes.length, 4);
  assert.equal(Math.round(p600.valuesByMode[prim.modes[0].modeId].b * 255), 0xa8, 'rejected: back to the system value');
  assert.equal(last('changes').changes.length, 4);
});

test('token edits in Figma: an unbound padding, a border width, a removed shadow and an icon size reach DS Studio and come back', async () => {
  const { mergeIncoming, acceptEdit } = await import('../../web/src/figmaEdits.ts');
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const lib = (v: number) => JSON.parse(JSON.stringify(figmaLibrary('acme', m, d, v)));
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  const last = (type: string) => [...mock.messages].reverse().find((x: Any) => x.type === type);
  await send('load', lib(1));
  await send('apply');
  assert.equal(last('changes').changes.length, 0, 'the token fields match right after an apply');

  // A designer unbinds a button's left padding, thickens a secondary border to border-width/lg,
  // drops a modal's shadow and makes a leading icon 32px on icon-size/xl.
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const set = (page: string, n: string) => mock.pages.find((p: Any) => p.name === `Components / ${page}`).children.find((x: Any) => x.type === 'COMPONENT_SET' && x.name === n);
  const variant = (s: Any, n: string) => s.children.find((c: Any) => c.name === n);
  const button = set('Button', 'Button');
  const regular = variant(button, 'Type=Primary, State=Default, Icon position=None, Theme=Light, Size=Regular');
  regular.setBoundVariable('paddingLeft', null);
  const secondary = variant(button, 'Type=Secondary, State=Default, Icon position=None, Theme=Light, Size=Regular');
  secondary.strokeWeight = 3;
  secondary.setBoundVariable('strokeWeight', tok('border-width/lg'));
  const modal = set('Modal', 'Modal').children[0];
  await modal.setEffectStyleIdAsync('');
  const leading = variant(button, 'Type=Primary, State=Default, Icon position=Leading, Theme=Light, Size=Regular');
  const iconAt = leading.children.findIndex((c: Any) => c.type === 'INSTANCE' && c.boundVariables?.width);
  const icon = leading.children[iconAt];
  icon.resize(32, 32);
  icon.setBoundVariable('width', tok('icon-size/xl'));
  icon.setBoundVariable('height', tok('icon-size/xl'));

  await send('check');
  const changes = last('changes').changes as Any[];
  const line = (c: Any) => `${c.key} ${c.from} → ${c.to}`;
  const has = (s: string) => assert.ok(changes.some((c) => line(c) === s), `${s}\n--\n${changes.map(line).join('\n')}`);
  has(`comp:Button|${regular.name}||paddingVars →Scales/space/3 →Scales/space/5 →Scales/space/3 →Scales/space/5 → →Scales/space/3 →Scales/space/5 →Scales/space/3 -`);
  has(`comp:Button|${secondary.name}||border 2→Scales/border-width/md → 3→Scales/border-width/lg`);
  has(`comp:Modal|${modal.name}||effect Elevation/3 Overlay → none`);
  has(`comp:Button|${leading.name}|${iconAt}|size 24→Scales/icon-size/lg → 32→Scales/icon-size/xl`);
  assert.equal(changes.length, 4, changes.map(line).join('\n'));
  assert.ok(changes.some((c) => c.label === `Modal · ${modal.name} · frame shadow`), 'labelled in words');

  // DS Studio accepts all four: the next library draws them, and applying it leaves nothing open.
  assert.equal(mergeIncoming(m, d, changes, 'Acme DS', 'T1'), 4);
  for (const e of [...m.figmaEdits!]) assert.doesNotMatch(acceptEdit(m, d, e.id), /cannot|Locked/, e.label);
  const next = lib(2);
  const tree = (n: string) => next.batches.flatMap((b: Any) => b.ops).find((o: Any) => o.op === 'ensureComponentTree' && o.name === n);
  const root = (n: string, v: string) => tree(n).variants.find((x: Any) => x.name === v).root;
  assert.equal(root('Button', regular.name).vars.padL, undefined);
  assert.equal(root('Button', regular.name).vars.padR.name, 'space/5');
  assert.deepEqual([root('Button', secondary.name).stroke.weight, root('Button', secondary.name).vars.stroke.name], [3, 'border-width/lg']);
  assert.equal(root('Modal', modal.name).effect, undefined);
  const nextIcon = root('Button', leading.name).children[iconAt];
  assert.deepEqual([nextIcon.size, nextIcon.sizeVar.name], [32, 'icon-size/xl']);
  await send('load', next);
  await send('apply');
  assert.equal(last('changes').changes.length, 0, 'Figma and DS Studio agree again');
  assert.equal(variant(set('Button', 'Button'), regular.name).boundVariables.paddingLeft, undefined, 'the unbound side stays unbound');
});

test('Button family at BDS depth: 144 variants, component tokens, typography variables, focus ring, icon swap, group, workbook', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d))));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  const verify = mock.messages.find((x: Any) => x.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));

  const page = mock.pages.find((p: Any) => p.name === 'Components / Button');
  const set = (n: string) => page.children.find((x: Any) => x.type === 'COMPONENT_SET' && x.name === n);
  const button = set('Button');
  const types = M.components(m, d).filter((c) => c.kind === 'button' && c.role !== 'icon').length; // Icon Button is its own component
  assert.equal(button.children.length, types * 4 * 3 * 2 * 2, 'Type × State × Icon position × Theme × Size');
  const v = (name: string) => button.children.find((c: Any) => c.name === name);
  const comp = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const coll = (n: string) => mock.collections.find((c: Any) => c.name === n);
  for (const c of ['System', 'Typography', 'Component']) assert.ok(coll(c), `${c} collection`);

  // Primary hover on light: background and label bound to the component tokens, which alias the brand semantic layer.
  const hover = v('Type=Primary, State=Hover / Pressed, Icon position=Leading, Theme=Light, Size=Regular');
  assert.equal(hover.fills[0].boundVariables.color.id, comp('button/on-light/primary/bg-hover').id);
  const bgHover = comp('button/on-light/primary/bg-hover');
  assert.equal((Object.values(bgHover.valuesByMode)[0] as Any).id, mock.variables.find((x: Any) => x.name === 'action/primary-hover').id, 'component token aliases the semantic color');
  const label = hover.children.find((c: Any) => c.name === 'Label');
  assert.equal(label.fills[0].boundVariables.color.id, comp('button/on-light/primary/text-hover').id);
  assert.equal(label.boundVariables.fontSize.id, comp('button/default/size').id, 'label size is a typography variable');
  assert.equal(label.boundVariables.fontFamily.id, comp('font/body').id);
  const icon = hover.children.find((c: Any) => c.name === 'Icon');
  assert.equal(icon.type, 'INSTANCE');
  assert.equal(icon.children.find((c: Any) => c.name === 'Vector').strokes[0].boundVariables.color.id, comp('button/on-light/primary/icon-hover').id, 'icon color is the icon token');

  // Focus: a 2px ring 4px outside, out of the auto layout. Large: 16px padding and the large label size.
  const focus = v('Type=Secondary, State=Focus, Icon position=None, Theme=Dark, Size=Regular');
  const ring = focus.children.find((c: Any) => c.name === 'Focus ring');
  assert.equal(ring.layoutPositioning, 'ABSOLUTE');
  assert.equal(ring.strokeWeight, 2);
  assert.equal(ring.strokeAlign, 'OUTSIDE');
  assert.equal(ring.x, -4);
  assert.equal(ring.strokes[0].boundVariables.color.id, comp('button/on-dark/focus-ring').id);
  assert.equal(focus.strokes[0].boundVariables.color.id, comp('button/on-dark/secondary/border').id);
  const large = v('Type=Primary, State=Default, Icon position=None, Theme=Light, Size=Large');
  assert.equal(large.paddingTop, 16);
  assert.equal(large.children[0].boundVariables.fontSize.id, comp('button/large/size').id);
  const disabled = v('Type=Primary, State=Disabled, Icon position=None, Theme=Light, Size=Regular');
  assert.equal(disabled.fills[0].boundVariables.color.id, comp('button/on-light/primary/bg-disabled').id);

  // Component properties: a Label text property and an Icon swap offering the icon set.
  const defs = Object.entries(button.componentPropertyDefinitions) as [string, Any][];
  const labelProp = defs.find(([k]) => k.startsWith('Label#'));
  const iconProp = defs.find(([k]) => k.startsWith('Icon#'));
  assert.ok(labelProp && labelProp[1].type === 'TEXT');
  assert.ok(iconProp && iconProp[1].type === 'INSTANCE_SWAP' && iconProp[1].preferredValues.length >= 15);
  assert.equal(label.componentPropertyReferences.characters, labelProp[0]);
  assert.equal(icon.componentPropertyReferences.mainComponent, iconProp[0]);
  const icons = mock.pages.find((p: Any) => p.name === 'Icons').children.filter((c: Any) => c.type === 'COMPONENT');
  assert.ok(icons.length >= 15 && icons.every((c: Any) => c.children[0].type === 'VECTOR' && c.children[0].name === 'Vector'));

  // Icon Button and Button Group.
  assert.equal(set('Icon Button').children.length, types * 2 * 4);
  const group = set('Button Group');
  const mobile = group.children.find((c: Any) => c.name.startsWith('Device=Mobile') && c.name.includes('Primary + Secondary') && c.name.endsWith('Light'));
  assert.equal(mobile.layoutMode, 'VERTICAL');
  assert.ok(mobile.children.every((c: Any) => c.type === 'INSTANCE' && c.layoutSizingHorizontal === 'FILL'));
  const groupBool = (Object.entries(group.componentPropertyDefinitions) as [string, Any][]).find(([k]) => k.startsWith('Secondary Button#'));
  assert.ok(groupBool && groupBool[1].defaultValue === true);
  assert.equal(mobile.children[1].componentPropertyReferences.visible, groupBool[0]);

  // Captions, the dark backdrop and the workbook.
  assert.ok(page.children.some((n: Any) => n.name === 'DS Studio · Labels · Button'));
  assert.ok(page.children.some((n: Any) => n.name === 'DS Studio · Backdrop · Button'));
  const wb = page.children.find((n: Any) => n.name === 'Button token architecture · Workbook');
  const texts: string[] = [];
  const all = (n: Any) => { if (n.type === 'TEXT') texts.push(n.characters); (n.children ?? []).forEach(all); };
  all(wb);
  for (const t of ['Variant coverage', 'State matrix', 'Layout & typography', 'Variable & alias registry', 'Audit notes', 'button/on-light/primary/bg-hover']) assert.ok(texts.includes(t), t);
  assert.ok(texts.some((t) => /:1 · (AA|AAA)$/.test(t)), 'contrast is checked');

  // Re-applying updates in place: same variant ids, and the same icon vectors, so the colors instances set on them survive.
  const ids = button.children.map((c: Any) => c.id).join();
  const vectors = icons.map((c: Any) => c.children[0].id).join();
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d, 2))));
  await send('apply');
  assert.equal(set('Button').children.map((c: Any) => c.id).join(), ids);
  assert.equal(icons.map((c: Any) => c.children.length === 1 && c.children[0].id).join(), vectors);
  assert.equal(page.children.filter((n: Any) => n.name === 'Button token architecture · Workbook').length, 1);
});

test('Form, link, card, accordion and tabs families: pages, component tokens, private building blocks, properties, workbooks', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d))));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  const verify = mock.messages.find((x: Any) => x.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));

  const pg = (n: string) => mock.pages.find((p: Any) => p.name === n);
  const set = (page: string, n: string) => pg(page).children.find((x: Any) => x.type === 'COMPONENT_SET' && x.name === n);
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const props = (s: Any) => Object.keys(s.componentPropertyDefinitions).map((k) => k.split('#')[0]).sort();
  const texts = (n: Any, out: Any[] = []) => { if (n.type === 'TEXT') out.push(n); (n.children ?? []).forEach((c: Any) => texts(c, out)); return out; };

  // Text Input: the field border is a component token aliasing the 3:1 control border; labels use typography variables.
  const input = set('Components / Forms', 'Text Input');
  assert.equal(input.children.length, 20);
  assert.deepEqual(props(input), ['Icon', 'Label', 'Label text', 'Supporting text']);
  const def = input.children.find((c: Any) => c.name === 'State=Default, Type=Default');
  const fieldNode = def.children[1];
  assert.equal(fieldNode.strokes[0].boundVariables.color.id, tok('form/border').id);
  assert.equal((Object.values(tok('form/border').valuesByMode)[0] as Any).id, tok('border/control').id);
  const label = def.children[0].children[0];
  assert.equal(label.boundVariables.fontSize.id, tok('body/default/size').id);
  assert.equal(label.boundVariables.fontWeight.id, tok('font-weight/cta').id);
  assert.ok(label.componentPropertyReferences.characters.startsWith('Label text#'));
  const error = input.children.find((c: Any) => c.name === 'State=Error, Type=Default');
  assert.equal(error.children[1].strokes[0].boundVariables.color.id, tok('form/border-error').id);
  assert.equal(error.children[2].children[0].width, 16, 'error icon is 16px');

  // Dropdown is built from the private option component; Checkbox focus has a ring; Toggle On moves the knob.
  assert.ok(set('Components / Forms', '_Dropdown Option'));
  const open = set('Components / Forms', 'Dropdown').children.find((c: Any) => c.name === 'State=Hover / Selected');
  const options = open.children[2].children;
  assert.ok(options.every((o: Any) => o.type === 'INSTANCE'));
  assert.deepEqual(options.map((o: Any) => texts(o)[0].characters), ['Rheumatoid arthritis', 'Psoriatic arthritis', 'Ulcerative colitis', 'Crohn’s disease']);
  const cbFocus = set('Components / Forms', 'Checkbox').children.find((c: Any) => c.name === 'Checked=True, State=Focus');
  const ring = cbFocus.children[0].children[0].children.find((c: Any) => c.name === 'Focus ring');
  assert.equal(ring.strokes[0].boundVariables.color.id, tok('form/focus-ring').id);
  assert.equal(cbFocus.children[0].clipsContent, false, 'the row around the box does not clip the ring');
  assert.equal(texts(open)[0].characters, 'Condition', 'the dropdown has its own label');
  const on = set('Components / Forms', 'Toggle').children.find((c: Any) => c.name === 'Toggle=On, State=Default');
  assert.equal(on.children[0].primaryAxisAlignItems, 'MAX');
  assert.equal(on.children[0].fills[0].boundVariables.color.id, tok('form/toggle/track-on').id);
  assert.equal(set('Components / Forms', 'Radio Button').children.length, 10);

  // Links: 48 and 36 variants; hover underlines.
  const link = set('Components / Link', 'Link');
  assert.equal(link.children.length, 48);
  assert.equal(set('Components / Link', 'Text Link').children.length, 36);
  const hover = link.children.find((c: Any) => c.name === 'Theme=Dark, Size=Regular, State=Hover / Pressed, Icon position=Trailing');
  assert.equal(hover.children[0].textDecoration, 'UNDERLINE');
  assert.equal(hover.children[0].fills[0].boundVariables.color.id, tok('link/on-dark/text-hover').id);

  // Card uses the Button Group; Accordion and Tabs are built from private items with their own labels.
  const card = set('Components / Card', 'Card');
  assert.equal(card.children.length, 8);
  assert.ok(texts(card.children[0]).length >= 3);
  assert.ok(card.children[0].children[2].children[0].type === 'INSTANCE', 'card actions are a Button Group');
  assert.deepEqual(props(card), ['Body', 'Buttons', 'Caption', 'Heading']);
  const acc = set('Components / Accordion', 'Accordion').children.find((c: Any) => c.name === 'Device=Desktop');
  const items = acc.children[1].children;
  assert.equal(texts(items[1])[0].characters, 'What if I miss a dose?');
  assert.ok(items[3].componentPropertyReferences.visible.startsWith('Item 4#'));
  const tabs = set('Components / Tabs', 'Tabs').children.find((c: Any) => c.name === 'Device=Desktop, Theme=Light');
  assert.deepEqual(tabs.children.map((t: Any) => texts(t)[0].characters), ['Overview', 'Efficacy', 'Safety', 'Dosing', 'Resources']);
  const active = set('Components / Tabs', '_Tab').children.find((c: Any) => c.name === 'Theme=Light, State=Active');
  assert.equal(active.strokeBottomWeight, 3);
  assert.equal(active.strokes[0].boundVariables.color.id, tok('tabs/on-light/indicator').id);

  // A workbook per family page, with the contrast checks.
  for (const [page, title] of [['Components / Forms', 'Form controls'], ['Components / Link', 'Links'], ['Components / Card', 'Card'], ['Components / Accordion', 'Accordion'], ['Components / Tabs', 'Tabs']]) {
    const wb = pg(page as string).children.find((n: Any) => n.name === `${title} token architecture · Workbook`);
    assert.ok(wb, `${title} workbook`);
    const t = texts(wb).map((x: Any) => x.characters);
    assert.ok(t.includes('State matrix') && t.includes('Variable & alias registry'), title as string);
    assert.ok(t.some((x: string) => /:1 · (AA|AAA)$/.test(x)), `${title}: contrast checked`);
  }
  const formsWb = texts(pg('Components / Forms').children.find((n: Any) => n.name === 'Form controls token architecture · Workbook')).map((x: Any) => x.characters);
  assert.ok(formsWb.some((x: string) => /meets 3:1/.test(x)), 'control borders are checked against 3:1');
});

test('Navigation and footer families: slots shared across variants, preferred building blocks, tokens, workbooks', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d))));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));

  const pg = (n: string) => mock.pages.find((p: Any) => p.name === n);
  const set = (page: string, n: string) => pg(page).children.find((x: Any) => x.type === 'COMPONENT_SET' && x.name === n);
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const props = (s: Any) => Object.keys(s.componentPropertyDefinitions).map((k) => k.split('#')[0]).sort();
  const find = (n: Any, f: (x: Any) => boolean, out: Any[] = []): Any[] => { if (f(n)) out.push(n); (n.children ?? []).forEach((c: Any) => find(c, f, out)); return out; };
  const texts = (n: Any) => find(n, (x) => x.type === 'TEXT').map((x) => x.characters);

  // Local Navigation: every Desktop variant's links sit in one "Links" slot; Mobile ones in "Mobile links".
  const S = 'Components / Section navigation';
  const local = set(S, 'Local Navigation');
  assert.equal(local.children.length, 6);
  assert.deepEqual(props(local), ['Links', 'Mobile links', 'Section']);
  const slotDefs = Object.entries(local.componentPropertyDefinitions).filter(([, v]: Any) => v.type === 'SLOT');
  assert.deepEqual(slotDefs.map(([k]) => k.split('#')[0]).sort(), ['Links', 'Mobile links'], 'one property per slot name, duplicates removed');
  const linksKey = slotDefs.find(([k]) => k.startsWith('Links#'))![0];
  const slots = find(local, (x) => x.type === 'SLOT');
  assert.equal(slots.length, 4, 'two desktop variants and two open mobile variants');
  for (const s of slots) assert.ok(s.componentPropertyReferences.slotContentId.startsWith(s.name), s.name);
  assert.equal(slots.filter((s: Any) => s.componentPropertyReferences.slotContentId === linksKey).length, 2);
  const deskSlot = slots.find((s: Any) => s.name === 'Links');
  assert.deepEqual(deskSlot.children.map((c: Any) => texts(c)[0]), ['Overview', 'Dosing', 'Side effects', 'Storage', 'Travel']);
  assert.equal(deskSlot.children[1].mainComponent.name, 'Theme=Light, State=Current');
  const linkSet = set(S, '_Local Nav Link');
  assert.equal(JSON.stringify((local.componentPropertyDefinitions[linksKey] as Any).preferredValues), JSON.stringify([{ type: 'COMPONENT_SET', key: linkSet.key }]));
  assert.ok(linkSet.key.startsWith('key-'));

  // Right Rail: a slot per device, offered _Right Rail Item.
  const rail = set('Components / Right Rail', 'Right Rail');
  assert.deepEqual(props(rail), ['Desktop content', 'Heading', 'Mobile content']);
  const railSlot = find(rail, (x) => x.type === 'SLOT')[0];
  assert.equal(railSlot.children.length, 2);
  assert.equal(railSlot.children[0].mainComponent.parent.name, '_Right Rail Item');

  // Header: tokens bound, building blocks instanced, the logo placeholder shared with the footer.
  const H = 'Components / Header';
  const desk = set(H, 'Global Navigation').children.find((c: Any) => c.name === 'Device=Desktop, State=Default, Theme=Light');
  assert.equal(desk.children[0].fills[0].boundVariables.color.id, tok('global-nav/on-light/bg').id);
  const menu = desk.children[1];
  assert.equal(menu.children.length, 7);
  assert.ok(menu.children[6].componentPropertyReferences.visible.startsWith('Link 7#'));
  assert.deepEqual(props(set(H, 'Global Navigation')), ['Button', 'Link 5', 'Link 6', 'Link 7', 'Search']);
  assert.equal(set(H, 'Global Navigation').children.length, 6);
  const hover = set(H, '_Header Link').children.find((c: Any) => c.name === 'Theme=Light, State=Hover / Active');
  assert.equal(hover.strokeBottomWeight, 3);
  assert.equal(hover.strokes[0].boundVariables.color.id, tok('nav-link/on-light/underline').id);
  const footer = set('Components / Footer', 'Footer');
  assert.equal(footer.children.length, 8);
  const logos = find(footer, (x) => x.type === 'INSTANCE' && x.mainComponent?.parent?.name === '_Logo');
  assert.equal(logos.length, 8, 'every footer uses the header’s logo placeholder');
  assert.ok(tok('footer/on-light/social-facebook'), 'social tokens');

  // A workbook per page, slots listed in the coverage sheet.
  for (const [page, title] of [[H, 'Header'], [S, 'Section navigation'], ['Components / Right Rail', 'Right Rail'], ['Components / Footer', 'Footer']]) {
    const wb = pg(page as string).children.find((n: Any) => n.name === `${title} token architecture · Workbook`);
    assert.ok(wb, `${title} workbook`);
    const t = texts(wb);
    assert.ok(t.some((x: string) => /:1 · (AA|AAA)$/.test(x)), `${title}: contrast checked`);
    assert.ok(!t.some((x: string) => /fails AA/.test(x)), `${title}: no failing pairs`);
  }
  assert.ok(texts(pg(S).children.find((n: Any) => n.name === 'Section navigation token architecture · Workbook')).some((x: string) => /Links slot · _Local Nav Link/.test(x)));

  // Re-applying keeps one property per slot and the same variants.
  const ids = local.children.map((c: Any) => c.id).join();
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d, 2))));
  await send('apply');
  assert.equal(set(S, 'Local Navigation').children.map((c: Any) => c.id).join(), ids);
  const after = Object.entries(set(S, 'Local Navigation').componentPropertyDefinitions).filter(([, v]: Any) => v.type === 'SLOT');
  assert.equal(after.length, 2);
  for (const s of find(set(S, 'Local Navigation'), (x) => x.type === 'SLOT')) assert.ok(set(S, 'Local Navigation').componentPropertyDefinitions[s.componentPropertyReferences.slotContentId], 'slots point at live properties');
});

test('Content families: the ISI tray and its slots, alerts on status colors, references, data, tables and quotes, workbooks', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d))));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));

  const pg = (n: string) => mock.pages.find((p: Any) => p.name === n);
  const set = (page: string, n: string) => pg(page).children.find((x: Any) => x.type === 'COMPONENT_SET' && x.name === n);
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const props = (s: Any) => Object.keys(s.componentPropertyDefinitions).map((k) => k.split('#')[0]).sort();
  const find = (n: Any, f: (x: Any) => boolean, out: Any[] = []): Any[] => { if (f(n)) out.push(n); (n.children ?? []).forEach((c: Any) => find(c, f, out)); return out; };
  const texts = (n: Any) => find(n, (x) => x.type === 'TEXT').map((x) => x.characters);

  // ISI: on-page and the docked tray; the approved text goes in two slots, the boxed warning inside.
  const I = 'Components / ISI';
  const isi = set(I, 'ISI');
  assert.equal(isi.children.length, 8);
  assert.deepEqual(props(isi), ['Indication', 'Safety information']);
  const isiSlots = find(isi, (x) => x.type === 'SLOT');
  assert.equal(isiSlots.length, 12, 'both slots in every variant but Collapsed');
  for (const s of isiSlots) assert.ok(isi.componentPropertyDefinitions[s.componentPropertyReferences.slotContentId], `${s.name} points at a live property`);
  const safetySlot = isiSlots.find((s: Any) => s.name === 'Safety information');
  assert.ok(safetySlot.children.some((c: Any) => c.type === 'INSTANCE' && c.mainComponent.parent.name === 'Boxed Warning'), 'the boxed warning sits in the ISI');
  assert.equal(isi.children.find((c: Any) => c.name === 'Variant=Collapsed, Device=Desktop').children[0].mainComponent.name, 'Device=Desktop, Action=Expand');
  assert.equal(isi.children.find((c: Any) => c.name === 'Variant=Default, Device=Desktop').children[0].mainComponent.name, 'Device=Desktop, Action=Both');
  assert.equal(set(I, '_ISI Header').children.length, 5);

  // Alerts: four types, the status ones on the shared System colors.
  const alert = set('Components / Alerts', 'Alert');
  assert.equal(alert.children.length, 8);
  assert.deepEqual(props(alert), ['Dismiss', 'Heading', 'Message']);
  const warn = alert.children.find((c: Any) => c.name === 'Type=Warning, Device=Desktop');
  assert.equal(warn.fills[0].boundVariables.color.id, tok('alert/warning/bg').id);
  assert.equal((Object.values(tok('alert/warning/bg').valuesByMode)[0] as Any).id, tok('status/warning/bg').id, 'warning aliases the shared status color');
  assert.equal((Object.values(tok('alert/info/bg').valuesByMode)[0] as Any).id, tok('fill/accent').id, 'info follows the brand');

  // References, footnotes, data callout and quotes hold their items in slots.
  const refs = set('Components / References', 'References');
  const refSlot = find(refs, (x) => x.type === 'SLOT')[0];
  assert.equal(refSlot.children.length, 4);
  assert.match(texts(refSlot.children[1])[0], /^2\. /);
  assert.deepEqual(props(set('Components / References', 'Footnote')), ['Footnotes']);
  const callout = set('Components / Data Callout', 'Data Callout');
  assert.deepEqual(props(callout), ['Footnote', 'Heading', 'Items']);
  const items = find(callout.children[0], (x) => x.type === 'SLOT')[0].children;
  assert.deepEqual(items.map((c: Any) => texts(c)[0]), ['62%', '3 in 4', '24 wks']);
  assert.equal(set('Components / Data Callout', '_Data Callout Item').children.length, 6);
  const quote = set('Components / Quote', 'Quote');
  assert.equal(quote.children.length, 12);
  const cards = find(quote.children.find((c: Any) => c.name === 'Layout=Cards, Theme=Default, Device=Desktop'), (x) => x.type === 'SLOT')[0].children;
  assert.deepEqual(cards.map((c: Any) => c.mainComponent.name), ['Device=Desktop, Theme=White', 'Device=Desktop, Theme=White']);

  // Table rows are _Table Cell instances; Data Visualization uses the _Chart building block.
  const table = set('Components / Table', 'Table').children.find((c: Any) => c.name === 'Device=Desktop, Style=Striped');
  const rows = table.children[1].children;
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map((r: Any) => r.children[0].mainComponent.name), ['Variant=Heading, Device=Desktop', 'Variant=Body, Device=Desktop', 'Variant=Body alt, Device=Desktop', 'Variant=Body, Device=Desktop']);
  assert.equal(rows[1].children.length, 4);
  // Cells take the tallest cell's height, so a wrapped heading keeps the row rules aligned.
  assert.ok(rows.every((r: Any) => r.children.every((c: Any) => c.layoutSizingVertical === 'FILL')));
  const viz = set('Components / Data Visualization', 'Data Visualization');
  assert.equal(viz.children.length, 12);
  assert.ok(viz.children.every((v: Any) => find(v, (x) => x.type === 'INSTANCE' && x.mainComponent?.parent?.name === '_Chart').length === 1));
  assert.ok(find(set('Components / Highlight', 'Highlight'), (x) => x.type === 'INSTANCE' && x.mainComponent?.parent?.name === 'Button').length > 0, 'highlight buttons are Button instances');

  // A workbook per page; every text pair passes.
  for (const [page, title] of [['ISI', 'ISI'], ['Alerts', 'Alerts'], ['References', 'References & footnotes'], ['Data Callout', 'Data Callout'], ['Highlight', 'Highlight'], ['Table', 'Table'], ['Data Visualization', 'Data Visualization'], ['Quote', 'Quote']]) {
    const wb = pg(`Components / ${page}`).children.find((n: Any) => n.name === `${title} token architecture · Workbook`);
    assert.ok(wb, `${title} workbook`);
    const t = texts(wb);
    assert.ok(t.some((x: string) => /:1 · (AA|AAA)$/.test(x)), `${title}: contrast checked`);
    assert.ok(!t.some((x: string) => /fails AA/.test(x)), `${title}: no failing pairs: ${t.filter((x: string) => /fails/.test(x)).join(', ')}`);
  }

  // Re-applying keeps the same variants and one property per slot.
  const ids = isi.children.map((c: Any) => c.id).join();
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d, 2))));
  await send('apply');
  assert.equal(set(I, 'ISI').children.map((c: Any) => c.id).join(), ids);
  assert.equal(Object.values(set(I, 'ISI').componentPropertyDefinitions).filter((v: Any) => v.type === 'SLOT').length, 2);
});

test('Media and page-level families: sparse hero and banner layouts, carousel slots of Cards, video building blocks, finder and glossary, workbooks', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d))));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));

  const pg = (n: string) => mock.pages.find((p: Any) => p.name === n);
  const set = (page: string, n: string) => pg(`Components / ${page}`).children.find((x: Any) => x.type === 'COMPONENT_SET' && x.name === n);
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const props = (s: Any) => Object.keys(s.componentPropertyDefinitions).map((k) => k.split('#')[0]).sort();
  const find = (n: Any, f: (x: Any) => boolean, out: Any[] = []): Any[] => { if (f(n)) out.push(n); (n.children ?? []).forEach((c: Any) => find(c, f, out)); return out; };
  const texts = (n: Any) => find(n, (x) => x.type === 'TEXT').map((x) => x.characters);
  const variant = (s: Any, name: string) => s.children.find((c: Any) => c.name === name);
  const uses = (n: Any, setName: string) => find(n, (x) => x.type === 'INSTANCE' && x.mainComponent?.parent?.name === setName);

  // Hero and Internal Banner: only the layouts each device has, as in BDS.
  const hero = set('Hero', 'Hero');
  assert.equal(hero.children.length, 10);
  assert.ok(!variant(hero, 'Device=Mobile, Layout=Image Right, Theme=Light') && variant(hero, 'Device=Mobile, Layout=Image Top, Theme=Dark'));
  assert.deepEqual(props(hero), ['Buttons', 'Description', 'Disclaimer', 'Eyebrow', 'Heading']);
  const full = variant(hero, 'Device=Desktop, Layout=Full Width Image, Theme=Dark');
  assert.equal(full.children[0].fills[0].boundVariables.color.id, tok('hero/on-dark/panel').id, 'full-width text sits on the panel, not the photo');
  assert.ok(uses(full, 'Button').length === 2, 'hero buttons are Button instances');
  assert.equal(set('Internal Banner', 'Internal Banner').children.length, 12);

  // Carousel: Card slides are Card instances in the Slides slot; controls are built from dots.
  const carousel = set('Carousel', 'Carousel');
  assert.equal(carousel.children.length, 18);
  const slides = find(variant(carousel, 'Type=Card, Theme=White, Device=Desktop'), (x) => x.type === 'SLOT')[0];
  assert.deepEqual(slides.children.map((c: Any) => c.mainComponent.parent.name), ['Card', 'Card', 'Card']);
  assert.equal(uses(variant(set('Carousel', '_Carousel Controls'), 'Device=Desktop, Theme=Dark'), '_Carousel Dot').length, 5);
  assert.equal(set('Carousel', '_Carousel Dot').children.length, 6);

  // Video: the player holds the play button; the section reuses the player and the transcript.
  const video = set('Video', 'Video');
  assert.equal(video.children.length, 3);
  assert.equal(uses(set('Video', '_Video Player'), '_Play Button').length, 4);
  const right = variant(video, 'Layout=Heading Right, Device=Desktop');
  assert.equal(uses(right, '_Video Player')[0].mainComponent.name, 'Size=Medium');
  assert.equal(uses(right, '_Transcript').length, 1);

  // Location Finder: real form fields, results in a slot; Glossary: letter index with disabled letters, terms in a slot.
  const finder = set('Location Finder', 'Location Finder');
  const withResults = variant(finder, 'Device=Desktop, Variant=With results');
  assert.equal(uses(withResults, 'Text Input').length, 1);
  assert.equal(uses(withResults, 'Dropdown').length, 1);
  const results = find(withResults, (x) => x.type === 'SLOT')[0].children;
  assert.deepEqual(results.map((r: Any) => find(r, (x) => x.name === 'Distance' && x.type === 'TEXT')[0].characters), ['1.2 mi', '3.8 mi', '7.5 mi'], 'each result has its own texts');
  assert.ok(texts(uses(withResults, 'Dropdown')[0]).includes('Within 25 miles'), 'fields carry their own placeholder');
  assert.equal(find(variant(finder, 'Device=Desktop, Variant=Without results'), (x) => x.type === 'SLOT').length, 0);
  const glossary = set('Glossary', 'Glossary');
  const letters = uses(variant(glossary, 'Device=Desktop'), '_Letter');
  assert.equal(letters.length, 26);
  assert.equal(letters.filter((l: Any) => l.mainComponent.name === 'State=Disabled').length, 4);
  assert.ok(uses(variant(glossary, 'Device=Mobile'), 'Dropdown').length === 1, 'mobile jumps to a letter from a dropdown');
  const terms = find(variant(glossary, 'Device=Desktop'), (x) => x.type === 'SLOT')[0].children.map((t: Any) => texts(t));
  assert.equal(new Set(terms.map((t: string[]) => t[1])).size, 3, 'each term has its own definition');
  assert.equal((Object.values(tok('glossary/letter-bg-disabled').valuesByMode)[0] as Any).id, tok('state/disabled/bg').id);

  // A workbook per page; every text pair passes.
  for (const page of ['Image', 'Hero', 'Internal Banner', 'Carousel', 'Video', 'Location Finder', 'Glossary']) {
    const wb = pg(`Components / ${page}`).children.find((n: Any) => n.name === `${page} token architecture · Workbook`);
    assert.ok(wb, `${page} workbook`);
    const t = texts(wb);
    assert.ok(t.some((x: string) => /:1 · (AA|AAA)$/.test(x)), `${page}: contrast checked`);
    assert.ok(!t.some((x: string) => /fails AA/.test(x)), `${page}: no failing pairs: ${t.filter((x: string) => /fails/.test(x)).join(', ')}`);
  }
});

test('Foundations documentation: Color and Typography pages laid out like BDS, bound to the library, redrawn not duplicated', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const payload = figmaLibrary('acme', m, d);
  const docOps = payload.batches.flatMap((b) => b.ops).filter((o) => o.op === 'ensureDocPage') as Any[];
  assert.deepEqual(docOps.map((o) => o.page), ['Foundations / Color', 'Foundations / Typography', 'Foundations / Spacing', 'Foundations / Shape', 'Foundations / Elevation', 'Foundations / Grid & Layout', 'Foundations / Responsive', 'Foundations / Motion', 'Foundations / Iconography', 'Foundations / Content', 'Foundations / Imagery']);
  assert.ok(!JSON.stringify(docOps).includes('#FF00FF'), 'every documented color resolves');
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(payload)));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));

  const pg = (n: string) => mock.pages.find((p: Any) => p.name === n);
  const find = (n: Any, f: (x: Any) => boolean, out: Any[] = []): Any[] => { if (f(n)) out.push(n); (n.children ?? []).forEach((c: Any) => find(c, f, out)); return out; };
  const texts = (n: Any) => find(n, (x) => x.type === 'TEXT').map((x) => x.characters);
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const color = pg('Foundations / Color');
  assert.deepEqual(color.children.map((f: Any) => f.name.replace('Foundations · Color · ', '')), ['C00 Overview', 'C01 Brand palettes', 'C02 Primitive ramps', 'C03 Semantic roles', 'C04 Contrast matrix']);
  const [overview, palettes, , semantic, matrix] = color.children;
  // Header band in the brand's dark surface; numbered section cards.
  assert.equal(overview.children[0].fills[0].boundVariables.color.id, tok('surface/brand-dark').id);
  assert.ok(find(overview, (x) => x.name === '01 One design for every brand').length === 1);
  // One card per brand, each showing its own Color and Shape mode.
  const coll = (n: string) => mock.collections.find((c: Any) => c.name === n);
  for (const brand of ['Acme Health', 'Zentavi', 'Orvessa', 'Calibrin']) {
    const card = find(overview, (x) => x.type === 'FRAME' && x.name === brand && x.explicitModes?.[coll('Color').id])[0];
    assert.ok(card, `${brand} card`);
    assert.equal(card.explicitModes[coll('Color').id], coll('Color').modes.find((x: Any) => x.name === brand).modeId);
    assert.equal(card.explicitModes[coll('Shape').id], coll('Shape').modes.find((x: Any) => x.name === brand).modeId);
    assert.ok(find(card, (x) => x.name === 'Primary')[0].boundVariables.topLeftRadius, 'button radius bound to Shape');
  }
  // The alias chain ends at the Button's component token.
  assert.ok(find(overview, (x) => x.fills?.[0]?.boundVariables?.color?.id === tok('button/on-light/primary/bg').id).length >= 1);
  // Brand ramps bound to their primitives; tables list the roles each step feeds.
  const boundTo = (x: Any) => mock.variables.find((v: Any) => v.id === x.fills?.[0]?.boundVariables?.color?.id)?.name ?? '';
  assert.ok(find(palettes, (x) => x.type === 'RECTANGLE' && /^brand\/.+\/600$/.test(boundTo(x))).length >= 4, 'a 600 swatch per brand, bound to its primitive');
  assert.ok(texts(palettes).some((t: string) => t.includes('action/primary')), 'roles fed by the 600 step');
  // Semantic roles: swatches bound to Color; one hex column per brand.
  assert.ok(find(semantic, (x) => x.fills?.[0]?.boundVariables?.color?.id === tok('text/link').id).length >= 1);
  assert.ok(texts(semantic).includes('Orvessa'));
  // Contrast: a computed summary and per-pair verdicts.
  assert.match(texts(matrix).join('\n'), /\d+ of \d+ checks pass/);
  assert.ok(texts(matrix).some((t: string) => /^\d+\.\d:1 · (AA|AAA)/.test(t)));

  const type = pg('Foundations / Typography');
  assert.deepEqual(type.children.map((f: Any) => f.name.replace('Foundations · Typography · ', '')), ['T00 Overview & typefaces', 'T01 Type scale', 'T02 Weight, leading, tracking & measure']);
  const styleOf = (n: string) => mock.styles.find((s: Any) => s.name === n).id;
  const scale = type.children[1];
  for (const s of ['Desktop/Display', 'Mobile/Heading 1', 'Email/Legal']) assert.ok(find(scale, (x) => x.textStyleId === styleOf(s)).length === 1, `${s} specimen`);
  assert.ok(texts(scale).some((t: string) => t.startsWith('.ds-display { font-size: clamp(')), 'fluid display type');
  const typoMode = coll('Typography');
  assert.ok(find(type.children[0], (x) => x.explicitModes?.[typoMode.id]).length === 4, 'a typeface card per brand, in its Typography mode');

  const verify = mock.messages.find((x: Any) => x.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
  // A new version redraws the frames instead of adding more; undo removes them.
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d, 2))));
  await send('apply');
  assert.equal(color.children.length, 5);
  assert.equal(type.children.length, 3);
  await send('undo');
  assert.equal(color.children.length + type.children.length, 0);
});

test('Foundations documentation: Spacing, Shape and Elevation, with spacing roles, border widths and elevation styles bound', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const payload = figmaLibrary('acme', m, d);
  const flat = payload.batches.flatMap((b) => b.ops) as Any[];
  // The new tokens: border widths, spacing roles aliasing the scale, an effect style per elevation level.
  assert.deepEqual(flat.filter((o) => o.op === 'ensureVariable' && o.name.startsWith('border-width/')).map((o) => [o.name, o.valuesByMode.Value.number]), [['border-width/sm', 1], ['border-width/md', 2], ['border-width/lg', 3]]);
  const lg = flat.find((o) => o.op === 'ensureVariable' && o.name === 'space/inset/lg');
  assert.deepEqual([lg.collection, lg.valuesByMode.Desktop.alias.name, lg.valuesByMode.Mobile.alias.name], ['Responsive', 'space/5', 'space/4'], 'inset/lg: 24 wide, 16 narrow');
  assert.deepEqual(flat.filter((o) => o.op === 'ensureEffectStyle').map((o) => [o.name, o.shadows.length]), [['Elevation/0 Flat', 0], ['Elevation/1 Raised', 2], ['Elevation/2 Floating', 2], ['Elevation/3 Overlay', 2]]);
  // The code export has the same tokens.
  const t = codeTokens(m, d) as Any;
  assert.deepEqual(t.base['border-width'].md.$value, { value: 2, unit: 'px' });
  assert.equal(t.base.shadow['2'].$value.length, 2);
  assert.equal(t.base.shadow['0'], undefined, 'level 0 has no shadow');
  assert.equal(t.role.space.inset.lg.$value, '{base.space.5}');
  assert.equal(t.role.space.inset.lg.$extensions['com.ds-studio'].modes.layout.mobile, '{base.space.4}');

  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(payload)));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));
  const raised = mock.effectStyles.find((s: Any) => s.name === 'Elevation/1 Raised');
  assert.equal(raised.effects[0].type, 'DROP_SHADOW');
  assert.equal(raised.effects[0].color.a, 0.1);

  const pg = (n: string) => mock.pages.find((p: Any) => p.name === n);
  const find = (n: Any, f: (x: Any) => boolean, out: Any[] = []): Any[] => { if (f(n)) out.push(n); (n.children ?? []).forEach((c: Any) => find(c, f, out)); return out; };
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const coll = (n: string) => mock.collections.find((c: Any) => c.name === n);
  const names = (page: string, prefix: string) => pg(page).children.map((f: Any) => f.name.replace(prefix, ''));
  assert.deepEqual(names('Foundations / Spacing', 'Foundations · Spacing · '), ['SP00 Overview & scale', 'SP01 Spacing roles']);
  assert.deepEqual(names('Foundations / Shape', 'Foundations · Shape · '), ['S00 Overview & radius', 'S01 Border widths & dividers']);
  assert.deepEqual(names('Foundations / Elevation', 'Foundations · Elevation · '), ['E00 Overview & shadow scale', 'E01 Levels by component']);

  // Spacing: true-size squares bound to the scale; the card in every layout bound to the roles, in its layout's mode.
  const [sp0, sp1] = pg('Foundations / Spacing').children;
  assert.ok(find(sp0, (x) => x.type === 'RECTANGLE' && x.boundVariables?.width?.id === tok('space/8').id && x.width === 64).length === 1);
  assert.ok(find(sp0, (x) => x.name === 'Inset sample')[0].boundVariables.paddingTop.id === tok('space/inset/md').id);
  const resp = coll('Responsive');
  for (const layout of ['Desktop', 'Tablet', 'Mobile', 'Email']) {
    const col = find(sp1, (x) => x.name === layout && x.explicitModes?.[resp.id])[0];
    assert.equal(col.explicitModes[resp.id], resp.modes.find((x: Any) => x.name === layout).modeId, `${layout} column in its mode`);
    const cardNode = find(col, (x) => x.name === 'Card')[0];
    assert.equal(cardNode.boundVariables.paddingLeft.id, tok('space/inset/lg').id);
    assert.equal(cardNode.boundVariables.itemSpacing.id, tok('space/stack/sm').id);
  }
  assert.equal(find(sp1, (x) => x.name === 'Mobile' && x.explicitModes?.[resp.id])[0].children[1].paddingTop, 16, 'drawn at the layout’s value');

  // Shape: radius samples bound to the Shape roles, per brand; widths and dividers bound to border-width.
  const [s0, s1] = pg('Foundations / Shape').children;
  const shapeColl = coll('Shape');
  assert.equal(find(s0, (x) => x.explicitModes?.[shapeColl.id] && x.name === 'Orvessa').length, 1);
  assert.ok(find(s0, (x) => x.name === 'ISI')[0].boundVariables.topLeftRadius.id === tok('radius/safety').id);
  assert.ok(find(s1, (x) => x.name === 'Line' && x.boundVariables?.height?.id === tok('border-width/lg').id).length === 1);
  assert.ok(find(s1, (x) => x.name === 'Item' && x.boundVariables?.strokeBottomWeight?.id === tok('border-width/sm').id).length >= 3, 'dividers are bottom borders bound to sm');

  // Elevation: a card per level wearing its style; the gallery uses levels 1-3.
  const [e0, e1] = pg('Foundations / Elevation').children;
  const styleId = (n: string) => mock.effectStyles.find((s: Any) => s.name === n).id;
  for (const n of ['Elevation/0 Flat', 'Elevation/1 Raised', 'Elevation/2 Floating', 'Elevation/3 Overlay']) assert.equal(find(e0, (x) => x.name === n && x.effectStyleId === styleId(n)).length, 1, n);
  assert.equal(find(e1, (x) => x.effectStyleId).length, 3);

  const verify = mock.messages.find((x: Any) => x.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
  await send('undo');
  assert.equal(mock.effectStyles.length, 0, 'undo removes the effect styles');
  assert.equal(pg('Foundations / Elevation').children.length, 0);
});

test('Foundations documentation: Grid & Layout, Responsive, Motion and Iconography, with grid styles, motion and icon tokens bound', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const payload = figmaLibrary('acme', m, d);
  const flat = payload.batches.flatMap((b) => b.ops) as Any[];
  // The new tokens: easing strings, icon sizes, text and narrow containers per layout, a grid style per layout.
  const v = (n: string) => flat.find((o) => o.op === 'ensureVariable' && o.name === n);
  assert.equal(v('easing/standard').valuesByMode.Value.string, 'cubic-bezier(0.2, 0, 0, 1)');
  assert.deepEqual(flat.filter((o) => o.op === 'ensureVariable' && o.name.startsWith('icon-size/')).map((o) => o.valuesByMode.Value.number), [16, 20, 24, 32]);
  assert.deepEqual([v('layout/container-text').valuesByMode.Desktop.number, v('layout/container-text').valuesByMode.Mobile.number], [720, 343]);
  assert.deepEqual(flat.filter((o) => o.op === 'ensureGridStyle').map((o) => [o.name, o.columns, o.gutter, o.margin]), [['Grid/Desktop · 12 columns', 12, 24, 120], ['Grid/Tablet · 8 columns', 8, 24, 32], ['Grid/Mobile · 4 columns', 4, 16, 16], ['Grid/Email · 2 columns', 2, 20, 24]]);
  // The code export: easing curves, transitions aliasing duration and easing, icon sizes, containers.
  const t = codeTokens(m, d) as Any;
  assert.deepEqual(t.base.easing.exit.$value, [0.3, 0, 1, 1]);
  assert.deepEqual(t.base.transition.dialog.$value, { duration: '{base.duration.slow}', delay: { value: 0, unit: 'ms' }, timingFunction: '{base.easing.enter}' });
  assert.deepEqual(t.base['icon-size'].lg.$value, { value: 24, unit: 'px' });
  assert.deepEqual(t.role.layout['container-text'].$extensions['com.ds-studio'].modes.layout.tablet, { value: 640, unit: 'px' });

  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(payload)));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));
  assert.deepEqual(JSON.parse(JSON.stringify(mock.gridStyles.find((s: Any) => s.name === 'Grid/Tablet · 8 columns').layoutGrids[0])), { pattern: 'COLUMNS', alignment: 'STRETCH', gutterSize: 24, count: 8, offset: 32, visible: true, color: { r: 0.91, g: 0.3, b: 0.24, a: 0.1 } });

  const pg = (n: string) => mock.pages.find((p: Any) => p.name === n);
  const find = (n: Any, f: (x: Any) => boolean, out: Any[] = []): Any[] => { if (f(n)) out.push(n); (n.children ?? []).forEach((c: Any) => find(c, f, out)); return out; };
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const coll = (n: string) => mock.collections.find((c: Any) => c.name === n);
  const names = (page: string, prefix: string) => pg(page).children.map((f: Any) => f.name.replace(prefix, ''));
  assert.deepEqual(names('Foundations / Grid & Layout', 'Foundations · Grid & Layout · '), ['G00 Grid & breakpoints', 'G01 Containers, recipes & placement']);
  assert.deepEqual(names('Foundations / Responsive', 'Foundations · Responsive · '), ['R00 Overview & breakpoints', 'R01 Mode switching & content adaptation']);
  assert.deepEqual(names('Foundations / Motion', 'Foundations · Motion · '), ['M00 Overview, duration & easing', 'M01 Presets & components']);
  assert.deepEqual(names('Foundations / Iconography', 'Foundations · Iconography · '), ['I00 Overview & library', 'I01 Sizes, keylines & touch targets']);
  const resp = coll('Responsive');
  const modeOf = (n: Any) => resp.modes.find((x: Any) => x.modeId === n.explicitModes[resp.id])?.name;

  // Grid: true-size grids in their layout's mode, margins and gutters bound, with the layout's grid style.
  const [g0] = pg('Foundations / Grid & Layout').children;
  const gridId = (n: string) => mock.gridStyles.find((s: Any) => s.name === n).id;
  for (const [layout, cols, w] of [['Tablet', 8, 768], ['Mobile', 4, 375], ['Email', 2, 600]] as const) {
    const f = find(g0, (x) => x.name === `${layout} grid`)[0];
    assert.equal(modeOf(f), layout);
    assert.equal(f.width, w);
    assert.equal(f.gridStyleId, gridId(`Grid/${layout} · ${cols} columns`));
    assert.equal(f.boundVariables.paddingLeft.id, tok('layout/margin').id);
    assert.equal(f.boundVariables.itemSpacing.id, tok('layout/gutter').id);
    assert.equal(f.children.length, cols);
  }

  // Responsive: the specimen's heading and padding bound, each column in its mode.
  const [, r1] = pg('Foundations / Responsive').children;
  for (const layout of ['Desktop', 'Tablet', 'Mobile', 'Email']) {
    const col = find(r1, (x) => x.name === layout && x.explicitModes?.[resp.id])[0];
    assert.equal(modeOf(col), layout);
    const section = find(col, (x) => x.name === 'Section')[0];
    assert.equal(section.boundVariables.paddingTop.id, tok('space/inset/xl').id);
    assert.equal(find(section, (x) => x.type === 'TEXT' && x.boundVariables?.fontSize?.id === tok('font-size/heading-1').id).length, 1);
  }

  // Motion: duration bars bound to the tokens; one curve per easing.
  const [m0] = pg('Foundations / Motion').children;
  assert.equal(find(m0, (x) => x.name === 'Bar' && x.boundVariables?.width?.id === tok('duration/slow').id && x.width === 320).length, 1);
  assert.deepEqual(find(m0, (x) => x.type === 'VECTOR').map((x) => x.name), ['standard', 'enter', 'exit', 'linear']);
  assert.ok(find(m0, (x) => x.type === 'VECTOR' && x.name === 'standard')[0].vectorPaths[0].data.includes(' C '));

  // Iconography: every icon in the library as an instance; sizes bound to icon-size.
  const [i0, i1] = pg('Foundations / Iconography').children;
  const icons = mock.pages.find((p: Any) => p.name === 'Icons').children.filter((n: Any) => n.type === 'COMPONENT');
  const library = find(i0, (x) => x.name === 'Library' || /^\d\d Library$/.test(x.name))[0] ?? i0;
  for (const ic of icons) assert.ok(find(library, (x) => x.type === 'INSTANCE' && x.mainComponent === ic).length >= 1, `${ic.name} in the library`);
  assert.ok(find(i1, (x) => x.type === 'INSTANCE' && x.boundVariables?.width?.id === tok('icon-size/xl').id && x.width === 32).length >= 1);

  const verify = mock.messages.find((x: Any) => x.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
  await send('undo');
  assert.equal(mock.gridStyles.length, 0, 'undo removes the grid styles');
  assert.equal(pg('Foundations / Motion').children.length, 0);
});

test('Foundations documentation: Content and Imagery, with ratio tokens, specimens in the text styles and images on the card radius', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const payload = figmaLibrary('acme', m, d);
  const flat = payload.batches.flatMap((b) => b.ops) as Any[];
  // Ratio tokens: CSS aspect-ratio strings in Scales, numbers in the code export.
  assert.deepEqual(flat.filter((o) => o.op === 'ensureVariable' && o.name.startsWith('ratio/')).map((o) => [o.name, o.valuesByMode.Value.string]), [['ratio/16-9', '16 / 9'], ['ratio/3-2', '3 / 2'], ['ratio/4-3', '4 / 3'], ['ratio/1-1', '1 / 1'], ['ratio/4-5', '4 / 5']]);
  const t = codeTokens(m, d) as Any;
  assert.equal(t.base['aspect-ratio']['16-9'].$value, 1.7778);
  assert.equal(t.base['aspect-ratio']['4-5'].$value, 0.8);
  const docs = flat.filter((o) => o.op === 'ensureDocPage');
  assert.ok(!JSON.stringify(docs).includes('#FF00FF'), 'every documented color resolves');

  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(payload)));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));

  const pg = (n: string) => mock.pages.find((p: Any) => p.name === n);
  const find = (n: Any, f: (x: Any) => boolean, out: Any[] = []): Any[] => { if (f(n)) out.push(n); (n.children ?? []).forEach((c: Any) => find(c, f, out)); return out; };
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const names = (page: string, prefix: string) => pg(page).children.map((f: Any) => f.name.replace(prefix, ''));
  assert.deepEqual(names('Foundations / Content', 'Foundations · Content · '), ['CT00 Voice, tone & writing', 'CT01 Regulatory copy patterns']);
  assert.deepEqual(names('Foundations / Imagery', 'Foundations · Imagery · '), ['IM00 Ratios, crops & corners', 'IM01 Photography, text on images & alt text']);

  // Content: specimens set in the Desktop text styles; the claim anatomy has its 7 numbered parts.
  const [ct0, ct1] = pg('Foundations / Content').children;
  const style = (n: string) => mock.styles.find((s: Any) => s.name === n).id;
  assert.ok(find(ct0, (x) => x.type === 'TEXT' && x.textStyleId === style('Desktop/Heading 3')).length >= 2, 'audience specimens use Heading 3');
  const anatomy = find(ct1, (x) => x.name === 'Claim anatomy')[0];
  assert.equal(find(anatomy, (x) => /^Marker \d$/.test(x.name)).length, 7);
  assert.ok(find(anatomy, (x) => x.type === 'TEXT' && x.textStyleId === style('Desktop/Heading 1')).length === 1);
  assert.ok(find(anatomy, (x) => x.type === 'TEXT' && x.textStyleId === style('Desktop/Legal')).length >= 3, 'footnote, reference and job code in Legal');
  assert.ok(find(ct1, (x) => x.type === 'TEXT' && x.characters.includes('is a prescription medicine')).length >= 1, 'indication is in the specimen');

  // Imagery: one sample per ratio at the true ratio, on the card radius, with the image icon.
  const [im0, im1] = pg('Foundations / Imagery').children;
  for (const [label, w] of [['16:9', 284], ['3:2', 240], ['4:3', 213], ['1:1', 160], ['4:5', 128]] as const) {
    const img = find(im0, (x) => x.name === `Image ${label}`)[0];
    assert.deepEqual([img.width, img.height], [w, 160], label);
    assert.equal(img.boundVariables.topLeftRadius.id, tok('radius/card').id, `${label} on radius/card`);
    assert.equal(find(img, (x) => x.type === 'INSTANCE' && x.mainComponent?.name === 'Icon/image').length, 1);
  }
  assert.equal(find(im0, (x) => x.name === 'Focal point').length, 5);
  assert.ok(find(im1, (x) => x.type === 'TEXT' && /Actor portrayal\.$/.test(x.characters)).length >= 1);

  const verify = mock.messages.find((x: Any) => x.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
  await send('undo');
  assert.equal(pg('Foundations / Imagery').children.length, 0);
  assert.ok(!mock.variables.some((x: Any) => x.name.startsWith('ratio/')), 'undo removes the ratio tokens');
});

test('Components bound to the foundation tokens: padding, gaps, borders, icon sizes and overlay elevation', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d))));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));

  const find = (n: Any, f: (x: Any) => boolean, out: Any[] = []): Any[] => { if (f(n)) out.push(n); (n.children ?? []).forEach((c: Any) => find(c, f, out)); return out; };
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const effect = (n: string) => mock.effectStyles.find((s: Any) => s.name === n).id;
  const set = (page: string, n: string) => mock.pages.find((p: Any) => p.name === `Components / ${page}`).children.find((x: Any) => x.type === 'COMPONENT_SET' && x.name === n);
  const components = mock.pages.filter((p: Any) => p.name.startsWith('Components'));
  const all = (f: (x: Any) => boolean) => components.flatMap((p: Any) => find(p, f));
  const boundTo = (field: string, name: string) => all((x) => x.boundVariables?.[field]?.id === tok(name).id);

  // Buttons: every padding side and the icon-to-label gap from the spacing tokens.
  const button = set('Button', 'Button');
  const regular = button.children.find((v: Any) => v.name === 'Type=Primary, State=Default, Icon position=None, Theme=Light, Size=Regular');
  assert.equal(regular.boundVariables.paddingTop.id, tok('space/3').id);
  assert.equal(regular.boundVariables.itemSpacing.id, tok('space/inline/sm').id);
  assert.ok(button.children.every((v: Any) => v.paddingLeft === 24 && v.boundVariables.paddingLeft.id === tok('space/5').id && v.boundVariables.paddingRight.id === tok('space/5').id));
  assert.equal(button.children.find((v: Any) => v.name.endsWith('Size=Large')).boundVariables.paddingTop.id, tok('space/inset/md').id);
  assert.ok(set('Tabs', '_Tab').children.every((v: Any) => v.paddingLeft === 24 && v.boundVariables.paddingLeft.id === tok('space/5').id && v.boundVariables.paddingTop.id === tok('space/3').id), 'tabs pad 12/24 on the scale');
  // Borders: 1px and 2px outlines on border-width, current-item markers on lg.
  assert.ok(boundTo('strokeWeight', 'border-width/sm').length > 20);
  assert.ok(boundTo('strokeWeight', 'border-width/md').length > 20);
  assert.ok(all((x) => x.boundVariables?.strokeLeftWeight?.id === tok('border-width/lg').id).length >= 1, 'the playlist marker is 3px, on border-width/lg');
  // Icons: on icon-size, at the size they are drawn.
  for (const [name, px] of [['sm', 16], ['lg', 24], ['xl', 32]] as const) {
    const icons = all((x) => x.type === 'INSTANCE' && x.boundVariables?.width?.id === tok(`icon-size/${name}`).id);
    assert.ok(icons.length > 0 && icons.every((x) => x.width === px && x.boundVariables.height), `icon-size/${name}`);
  }
  // Spacing roles only where every layout agrees, so Mobile variants keep their drawn values in the default mode.
  for (const role of ['space/inset/lg', 'space/inset/xl', 'space/stack/lg', 'space/inline/xl']) {
    assert.equal(boundTo('paddingTop', role).length + boundTo('paddingLeft', role).length + boundTo('itemSpacing', role).length, 0, role);
  }
  assert.ok(boundTo('itemSpacing', 'space/inline/xs').length > 0 && boundTo('itemSpacing', 'space/stack/md').length > 0);
  assert.ok(boundTo('paddingLeft', 'layout/margin').length > 0, 'the desktop margin');

  // Elevation: dialogs Overlay, tooltips and open menus Floating, the pinned ISI Raised; the on-page ISI stays flat.
  assert.ok(set('Modal', 'Modal').children.every((v: Any) => v.effectStyleId === effect('Elevation/3 Overlay')));
  assert.ok(find(set('Tooltip', 'Tooltip'), (x) => x.name === 'Bubble').every((x) => x.effectStyleId === effect('Elevation/2 Floating')));
  assert.ok(find(set('Forms', 'Dropdown'), (x) => x.name === 'Options').every((x) => x.effectStyleId === effect('Elevation/2 Floating')));
  for (const v of set('ISI', 'ISI').children) assert.equal(v.effectStyleId, v.name.startsWith('Variant=On-page') ? '' : effect('Elevation/1 Raised'), v.name);

  const verify = mock.messages.find((x: Any) => x.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
});

test('Overlays, wayfinding and video collections: modal and HCP gate families, tooltip, pagination, search, list, video carousel and playlist', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  m.consolidated = true;
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  const lib = figmaLibrary('acme', m, d);
  await send('load', JSON.parse(JSON.stringify(lib)));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  assert.equal(result.warnings?.length ?? 0, 0, (result.warnings ?? []).join('; '));

  const pg = (n: string) => mock.pages.find((p: Any) => p.name === n);
  const set = (page: string, n: string) => pg(`Components / ${page}`).children.find((x: Any) => x.type === 'COMPONENT_SET' && x.name === n);
  const tok = (n: string) => mock.variables.find((x: Any) => x.name === n);
  const find = (n: Any, f: (x: Any) => boolean, out: Any[] = []): Any[] => { if (f(n)) out.push(n); (n.children ?? []).forEach((c: Any) => find(c, f, out)); return out; };
  const texts = (n: Any) => find(n, (x) => x.type === 'TEXT').map((x) => x.characters);
  const variant = (s: Any, name: string) => s.children.find((c: Any) => c.name === name);
  const uses = (n: Any, setName: string) => find(n, (x) => x.type === 'INSTANCE' && x.mainComponent?.parent?.name === setName);

  // The sites' dialogs and HCP gates are drawn by the Modal family, not as sets of their own.
  const sets = lib.components.map((c) => c.set);
  assert.ok(sets.includes('HCP Gate') && sets.includes('Modal'), sets.join(', '));
  assert.ok(!pg('Components / Pharma')?.children.some((x: Any) => /HCP|dialog/i.test(x.name)));
  const modal = set('Modal', 'Modal');
  assert.equal(modal.children.length, 4);
  const exit = variant(modal, 'Type=Exit, Device=Desktop');
  assert.equal(uses(exit, '_Modal Close').length, 1);
  assert.deepEqual(uses(exit, 'Button').map((b: Any) => texts(b)[0]), ['Stay on this site', 'Continue'], 'primary last on Desktop');
  assert.equal(texts(exit)[0], 'You are leaving this site', 'each type keeps its own heading');
  assert.deepEqual(uses(variant(modal, 'Type=Exit, Device=Mobile'), 'Button').map((b: Any) => texts(b)[0]), ['Continue', 'Stay on this site'], 'primary first when stacked');
  const gate = set('Modal', 'HCP Gate');
  assert.equal(uses(gate, '_Modal Close').length, 0, 'the gate has no close button');
  assert.match(gate.description, /compliance/);

  // Tooltip: every arrow position, both themes, both line counts.
  assert.equal(set('Tooltip', 'Tooltip').children.length, 24);
  const tip = variant(set('Tooltip', 'Tooltip'), 'Theme=Dark, Arrow=Top left, Lines=Multiple');
  assert.match(texts(tip)[0] ?? '', /one or two sentences/, 'Multiple keeps its longer text');
  const caret = find(tip, (x) => x.type === 'VECTOR')[0];
  assert.equal(caret.fills[0].boundVariables.color.id, tok('tooltip/dark/bg').id, 'the caret is a solid shape in the bubble color');

  // Pagination: sparse states per type; the current page is filled; Search Results reuses it.
  const item = set('Pagination', '_Pagination Item');
  assert.equal(item.children.length, 20);
  assert.ok(!variant(item, 'Type=Number, State=Disabled') && !variant(item, 'Type=Next, State=Current'));
  assert.equal(variant(item, 'Type=Number, State=Current').fills[0].boundVariables.color.id, tok('pagination/bg-current').id);
  const pages = uses(variant(set('Pagination', 'Pagination'), 'Device=Desktop'), '_Pagination Item');
  assert.deepEqual(pages.map((p: Any) => texts(p)[0]), ['Previous', '1', '2', '3', '4', '10', 'Next']);
  assert.equal(uses(variant(set('Search', 'Search Results'), 'Device=Desktop'), 'Pagination').length, 1);
  const hits = find(variant(set('Search', 'Search Results'), 'Device=Desktop'), (x) => x.type === 'SLOT')[0].children;
  assert.equal(new Set(hits.map((h: Any) => texts(h)[0])).size, 3, 'each result has its own title');

  // List: numbered items carry their own numbers; bullets nest a sub-item.
  const numbered = find(variant(set('List', 'List'), 'Type=Number, Theme=Light'), (x) => x.type === 'SLOT')[0].children;
  assert.deepEqual(numbered.map((i: Any) => texts(i)[0]), ['1.', '2.', '3.']);
  assert.ok(uses(variant(set('List', 'List'), 'Type=Bullet, Theme=Dark'), '_List Item').some((i: Any) => i.mainComponent.name === 'Type=Sub-item, Theme=Dark'));

  // Video collections reuse the Video page's player, play button and transcript, and the Carousel's dots.
  const vc = variant(set('Video Carousel', 'Video Carousel'), 'Device=Desktop, Theme=Dark');
  assert.equal(uses(vc, '_Carousel Dot').length, 4);
  assert.equal(uses(vc, '_Video Player')[0].mainComponent.name, 'Size=Medium');
  const playlist = set('Video Playlist', 'Video Playlist');
  assert.equal(playlist.children.length, 6);
  const split = variant(playlist, 'Device=Desktop, Layout=70:30, Transcript=Expanded');
  assert.equal(uses(split, '_Video Player')[0].mainComponent.name, 'Size=Wide');
  assert.equal(uses(split, '_Transcript')[0].mainComponent.name, 'State=Expanded, Device=Desktop');
  const queue = find(split, (x) => x.type === 'SLOT')[0].children;
  assert.deepEqual(queue.map((q: Any) => q.mainComponent.name.split(',')[0]), ['State=Now playing', 'State=Default', 'State=Default', 'State=Default']);
  assert.equal(new Set(queue.map((q: Any) => texts(q).at(-2))).size, 4, 'each video has its own title');

  // A workbook per page; every text pair passes.
  for (const page of ['Video Carousel', 'Video Playlist', 'Modal', 'Tooltip', 'Pagination', 'Search', 'List']) {
    const wb = pg(`Components / ${page}`).children.find((n: Any) => n.name === `${page} token architecture · Workbook`);
    assert.ok(wb, `${page} workbook`);
    const t = texts(wb);
    assert.ok(t.some((x: string) => /:1 · (AA|AAA)$/.test(x)), `${page}: contrast checked`);
    assert.ok(!t.some((x: string) => /fails AA/.test(x)), `${page}: no failing pairs: ${t.filter((x: string) => /fails/.test(x)).join(', ')}`);
  }
});

test('brand modes stay in step with the system: removed modes go, no variable is left at Figma’s white, every variable has its code name, web styles follow the brand font', async () => {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const m = M.sampleState('acme');
  const d = M.sampleDiscovery('acme')!;
  m.discovery = d;
  for (const g of M.groups(d).filter((x) => x.decide)) m.decisions[g.id] = 'merge';
  m.consolidated = true;
  const mock = mockFigma(['Inter', 'Arial']);
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console, setTimeout });
  const send = (type: string, p?: unknown) => mock.figma.ui.onmessage({ type, payload: p });
  // First sync with an extra brand, the way a site typed in as a brand reached the Acme Health file.
  const extra = structuredClone(m);
  extra.brands.push({ id: 'placeholder-site', name: 'https://placeholder.example/', area: 'Placeholder', hex: '#3366AA' });
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', extra, d, 1))));
  await send('apply');
  const color = mock.collections.find((c: Any) => c.name === 'Color');
  assert.equal(color.modes.length, 5);
  // The next sync no longer has it: the mode is removed and the file verifies clean.
  mock.messages.length = 0;
  await send('load', JSON.parse(JSON.stringify(figmaLibrary('acme', m, d, 2))));
  await send('apply');
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.equal(result.failed.length, 0, result.failed.map((f: Any) => f.error).join('; '));
  for (const name of ['Color', 'Shape', 'Typography']) assert.deepEqual(mock.collections.find((c: Any) => c.name === name).modes.map((x: Any) => x.name), ['Acme Health', 'Zentavi', 'Orvessa', 'Calibrin'], name);
  assert.ok(result.warnings.some((w: string) => /Removed mode "https:\/\/placeholder\.example\/" from Color/.test(w)), result.warnings.join('\n'));
  const verify = mock.messages.find((x: Any) => x.type === 'verify');
  assert.equal(verify.mismatches.length, 0, verify.mismatches.join('; '));
  // No color that should point at a primitive is left as a raw white in any mode.
  const white = (x: Any) => x && typeof x === 'object' && 'r' in x && x.r === 1 && x.g === 1 && x.b === 1;
  const colorVars = mock.variables.filter((v: Any) => v.variableCollectionId === color.id);
  const left = colorVars.filter((v: Any) => color.modes.some((md: Any) => white(v.valuesByMode[md.modeId])));
  assert.deepEqual(left.map((v: Any) => v.name), []);
  // Every variable carries its CSS name.
  const noName = mock.variables.filter((v: Any) => !/^var\(--ds-[a-z0-9-]+\)$/.test(v.codeSyntax.WEB ?? ''));
  assert.deepEqual(noName.map((v: Any) => v.name), []);
  assert.equal(mock.variables.find((v: Any) => v.name === 'text/primary').codeSyntax.WEB, 'var(--ds-color-text-primary)');
  assert.equal(mock.variables.find((v: Any) => v.name === 'space/2' && mock.collections.find((c: Any) => c.id === v.variableCollectionId).name === 'Scales').codeSyntax.WEB, 'var(--ds-space-2)');
  // Web text styles follow the brand font; email styles stay Arial.
  const fontVar = mock.variables.find((v: Any) => v.name === 'font/body');
  assert.equal(mock.styles.find((s: Any) => s.name === 'Desktop/Heading 1').boundVariables.fontFamily.id, fontVar.id);
  assert.equal(mock.styles.find((s: Any) => s.name === 'Email/Heading 1').boundVariables.fontFamily, undefined);
});

test('a variable added after a mode exists gets a value there, never Figma’s default', async () => {
  const { mock, send } = await setup();
  await send('load', { format: 'ds-studio/ops@1', projectId: 't', fromVersion: null, toVersion: 1, summary: { creates: 3, updates: 0, removes: 0, total: 3 }, inverse: [], batches: [{ id: 'b1', index: 0, ops: [
    { op: 'ensureCollection', key: 'k1', name: 'P', modes: ['Value'] },
    { op: 'ensureVariable', key: 'k2', collection: 'P', name: 'blue', type: 'COLOR', valuesByMode: { Value: { hex: '#2255AA' } }, scopes: [] },
    { op: 'ensureCollection', key: 'k3', name: 'C', modes: ['One', 'Two'] },
    { op: 'ensureVariable', key: 'k4', collection: 'C', name: 'link', type: 'COLOR', valuesByMode: { One: { alias: { collection: 'P', name: 'blue' } } }, scopes: [] },
  ] }] });
  await send('apply');
  const link = mock.variables.find((v: Any) => v.name === 'link');
  const blue = mock.variables.find((v: Any) => v.name === 'blue');
  assert.deepEqual(Object.values(link.valuesByMode).map((x: Any) => x.id), [blue.id, blue.id]);
  const result = mock.messages.find((x: Any) => x.type === 'result');
  assert.ok(result.warnings.some((w: string) => /C\/link: no value for "Two"/.test(w)), result.warnings.join('\n'));
});
