import test from 'node:test';
import assert from 'node:assert/strict';
import { gaugeClickStepAfterPointerRelease, gaugePointerReleaseStep, steppedGaugeValue } from '../src/statblocks/gaugeStepModel.ts';

test('Gauge tap and hold steps add or subtract the requested amount', () => {
  assert.equal(steppedGaugeValue(20, 100, 1, 1), 21);
  assert.equal(steppedGaugeValue(20, 100, 1, 10), 30);
  assert.equal(steppedGaugeValue(20, 100, -1, 10), 10);
});

test('Gauge steps clamp at zero and at the configured maximum', () => {
  assert.equal(steppedGaugeValue(5, 100, -1, 10), 0);
  assert.equal(steppedGaugeValue(95, 100, 1, 10), 100);
  assert.equal(steppedGaugeValue(100, 100, 1, 10), 100);
  assert.equal(steppedGaugeValue(0, 100, -1, 10), 0);
});

test('Gauge step model rejects invalid values and non-positive steps', () => {
  assert.equal(steppedGaugeValue(Number.NaN, 100, 1, 10), null);
  assert.equal(steppedGaugeValue(10, Number.POSITIVE_INFINITY, 1, 10), null);
  assert.equal(steppedGaugeValue(10, 100, 1, 0), null);
});


test('Short pointer releases apply one point and long releases apply no extra point', () => {
  assert.equal(gaugePointerReleaseStep(false), 1);
  assert.equal(gaugePointerReleaseStep(true), null);
});

test('The click following either pointer gesture is suppressed', () => {
  assert.equal(gaugeClickStepAfterPointerRelease(false), 1);
  assert.equal(gaugeClickStepAfterPointerRelease(true), null);
});
