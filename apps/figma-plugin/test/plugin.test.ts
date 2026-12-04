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
  const fonts = fontFamilies.flatMap((family) => ['Regular', 'Medium', 'Semi Bold', 'Bold'].map((style) => ({ fontName: { family, style } })));
  const figma: Any = {
    root: { getPluginData: (k: string) => data[k] ?? '', setPluginData: (k: string, v: string) => (data[k] = v) },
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
  return { figma, collections, variables, styles, messages };
}

async function setup() {
  const code = await readFile(new URL('../code.js', import.meta.url), 'utf8');
  const input = JSON.parse(await readFile(new URL('../../../examples/acme/brand.json', import.meta.url), 'utf8')) as BrandInput;
  const { ops } = buildNew(input, { rules: await loadStarterRules(), clock: () => 'T' });
  const mock = mockFigma();
  vm.runInNewContext(code, { figma: mock.figma, __html__: '', console });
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
});
