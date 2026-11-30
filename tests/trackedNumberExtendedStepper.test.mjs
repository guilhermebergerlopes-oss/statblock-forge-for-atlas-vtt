import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  gaugeClickStepAfterPointerRelease,
  gaugePointerReleaseStep,
  steppedGaugeValue,
} from '../src/statblocks/gaugeStepModel.ts';

const rendererUrl = new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url);

test('Tracked Number steps use the same single-tap and ten-point held adjustments as Gauge', () => {
  assert.equal(steppedGaugeValue(4, 30, 1, 1), 5);
  assert.equal(steppedGaugeValue(4, 30, 1, 10), 14);
  assert.equal(steppedGaugeValue(24, 30, 1, 10), 30);
  assert.equal(steppedGaugeValue(4, 30, -1, 10), 0);
  assert.equal(gaugePointerReleaseStep(false), 1);
  assert.equal(gaugePointerReleaseStep(true), null);
  assert.equal(gaugeClickStepAfterPointerRelease(true), null);
});

test('Tracked Number pointer gestures use Gauge hold timing, repeat step, and release-click suppression', async () => {
  const renderer = await readFile(rendererUrl, 'utf8');
  const start = renderer.indexOf('const bindTrackedNumberStepButton =');
  const end = renderer.indexOf('const refreshTrackedDisplay =', start);
  assert.ok(start >= 0 && end > start, 'tracked Number stepper must have its own gesture binding');
  const binding = renderer.slice(start, end);

  assert.match(binding, /const holdDelayMs = 420/);
  assert.match(binding, /const repeatDelayMs = 160/);
  assert.match(binding, /gesture\.direction \* 10/);
  assert.match(binding, /gaugePointerReleaseStep\(gesture\.longPressTriggered\)/);
  assert.match(binding, /gaugeClickStepAfterPointerRelease\(Boolean\(gesture\?\.suppressClick\)\)/);
  assert.match(binding, /pointercancel/);
  assert.match(binding, /onWindowBlur/);
});

test('Tracked Number + and - buttons are bound to extended pointer gestures', async () => {
  const renderer = await readFile(rendererUrl, 'utf8');
  assert.match(renderer, /bindTrackedNumberStepButton\(trackedDecreaseButton, -1\)/);
  assert.match(renderer, /bindTrackedNumberStepButton\(trackedIncreaseButton, 1\)/);
  assert.doesNotMatch(renderer, /trackedIncreaseButton\.addEventListener\('click'/);
  assert.doesNotMatch(renderer, /trackedDecreaseButton\.addEventListener\('click'/);
});

test('Tracked Number repeated steps always read the latest runtime Resource value', async () => {
  const renderer = await readFile(rendererUrl, 'utf8');
  const start = renderer.indexOf('const changeTrackedCurrent = async');
  const end = renderer.indexOf('const bindTrackedNumberStepButton =', start);
  assert.ok(start >= 0 && end > start);
  const change = renderer.slice(start, end);
  assert.match(change, /numericRuntime\.getCurrentData\(\)/);
  assert.match(change, /steppedGaugeValue\(latest\.current, latest\.maximum/);
  assert.match(change, /await numericRuntime\.setBaseValue\(FORGE_RESOURCE_VALUES_KEY/);
});
