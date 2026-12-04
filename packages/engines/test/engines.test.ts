import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScales,
  buildSemanticTokens,
  buildTypeScale,
  contrastRatio,
  deltaE,
  generateRamp,
  hexToOklch,
  MIN_RATIO,
  oklchToHex,
  resolveSemantic,
  STATUS_DEFAULTS,
} from '#engines';

test('OKLCH conversion: white, black and round-trip', () => {
  const [L] = hexToOklch('#FFFFFF');
  assert.ok(Math.abs(L - 1) < 1e-6);
  assert.deepEqual(hexToOklch('#000000').map((x) => Math.round(x * 1000)), [0, 0, 0]);
  for (const hex of ['#2B59C3', '#E86F14', '#F4EFE8', '#1D2433', '#00FF00']) assert.equal(oklchToHex(hexToOklch(hex)), hex);
});

test('out-of-gamut colors are mapped into sRGB', () => {
  assert.match(oklchToHex([0.7, 0.5, 140]), /^#[0-9A-F]{6}$/);
});

test('WCAG contrast matches known values', () => {
  assert.equal(contrastRatio('#000000', '#FFFFFF'), 21);
  assert.ok(Math.abs(contrastRatio('#767676', '#FFFFFF') - 4.54) < 0.01);
});

test('ΔE treats drifted brand blues as the same color', () => {
  assert.ok(deltaE('#2B59C3', '#2D5BC5') < 2.5);
  assert.ok(deltaE('#2B59C3', '#E86F14') > 20);
});

test('ramps pin the brand color exactly and get darker monotonically', () => {
  const ramp = generateRamp('primary', '#2B59C3');
  assert.equal(ramp.length, 11);
  const pinned = ramp.filter((t) => t.pinned);
  assert.equal(pinned.length, 1);
  assert.equal(pinned[0]?.hex, '#2B59C3');
  for (let i = 1; i < ramp.length; i++) assert.ok((ramp[i]?.oklch[0] ?? 0) < (ramp[i - 1]?.oklch[0] ?? 1), `L decreases at ${ramp[i]?.name}`);
});

test('anchorStep forces the brand color onto a chosen step', () => {
  const ramp = generateRamp('primary', '#2B59C3', { anchorStep: 600 });
  assert.equal(ramp.find((t) => t.step === 600)?.hex, '#2B59C3');
});

const fullRamps = () => [
  ...generateRamp('primary', '#2B59C3'),
  ...generateRamp('accent', '#E86F14'),
  ...generateRamp('neutral', '#F4EFE8', { maxChroma: 0.03 }),
  ...generateRamp('success', STATUS_DEFAULTS.success),
  ...generateRamp('danger', STATUS_DEFAULTS.danger),
];

test('semantic tokens meet their contrast targets in both modes (auto-fixed)', () => {
  const prims = fullRamps();
  const { tokens, extraPrimitives } = buildSemanticTokens(prims);
  const all = [...prims, ...extraPrimitives];
  const byName = new Map(tokens.map((t) => [t.name, t]));
  for (const t of tokens) {
    const min = MIN_RATIO[t.usage];
    if (!t.against || min === undefined) continue;
    for (const mode of ['light', 'dark'] as const) {
      const bg = byName.get(t.against);
      assert.ok(bg);
      const ratio = contrastRatio(resolveSemantic(t, mode, all), resolveSemantic(bg, mode, all));
      assert.ok(ratio >= min, `${t.name} (${mode}) ${ratio.toFixed(2)} < ${min}`);
    }
  }
  assert.ok(tokens.some((t) => t.rationale), 'at least one auto-fix is explained');
});

test('actions use the pinned brand color', () => {
  const prims = fullRamps();
  const action = buildSemanticTokens(prims).tokens.find((t) => t.name === 'action/primary');
  const pinned = prims.find((p) => p.ramp === 'primary' && p.pinned);
  assert.equal(action?.modes.light, pinned?.name);
});

test('type scale translates per channel and skips channels without adapters', () => {
  const { tokens, skippedChannels } = buildTypeScale({
    base: 16,
    ratio: 1.25,
    channels: ['web', 'ios', 'android', 'email', 'icva'],
    typefaces: [
      { role: 'display', family: 'Recoleta', fallbacks: ['Georgia'], license: 'needs-client', minSize: 24 },
      { role: 'ui', family: 'Inter', fallbacks: ['Arial'], license: 'ok' },
      { role: 'email', family: 'Arial', fallbacks: ['Helvetica'], license: 'ok' },
    ],
  });
  const body = tokens.find((t) => t.name === 'body/md');
  assert.equal(body?.perChannel.web?.display, '1rem');
  assert.equal(body?.perChannel.ios?.platformStyle, 'Body');
  assert.equal(body?.perChannel.ios?.size, 17);
  assert.equal(body?.perChannel.android?.unit, 'sp');
  const display = tokens.find((t) => t.name === 'display/lg');
  assert.ok((display?.perChannel.email?.size ?? 99) <= 32);
  assert.equal(display?.perChannel.email?.family, 'Arial');
  assert.equal(display?.perChannel.web?.family, 'Recoleta');
  assert.equal(tokens.find((t) => t.name === 'caption')?.perChannel.web?.family, 'Inter');
  assert.deepEqual(skippedChannels, ['icva']);
});

test('scales follow personality and channel conventions', () => {
  const s = buildScales({ formalFriendly: 65, calmEnergetic: 30, classicModern: 70, denseSpacious: 62 }, ['web', 'ios', 'android']);
  assert.equal(s.radius.control, 8);
  assert.equal(s.controlHeight.ios, 44);
  assert.equal(s.controlHeight.android, 48);
  assert.ok(s.rationale.every((r) => r.includes('←')));
});
