import test from 'node:test';
import assert from 'node:assert/strict';
import { gaugeSegmentGeometry, normalizeGaugeSegmentDefinitions, normalizeGaugeValuePosition } from '../src/templates/gaugeSegmentsModel.ts';

const fields = [
  { key: 'hp', label: 'Health', type: 'number' },
  { key: 'hp_max', label: 'Health maximum', type: 'number' },
  { key: 'temp_hp', label: 'Temporary health', type: 'number' },
  { key: 'temp_hp_max', label: 'Temporary health maximum', type: 'number' },
  { key: 'tracked_hp', label: 'Tracked HP', type: 'number', tracks: { counts: 'down' } },
  { key: 'shield', label: 'Shield', type: 'number' },
  { key: 'notes', label: 'Notes', type: 'text' },
];

test('normalizes extra Gauge segments and rejects invalid or duplicate fields', () => {
  const normalized = normalizeGaugeSegmentDefinitions([
    { field: 'temp_hp', maxField: 'temp_hp_max', color: '#00AA55' },
    { field: 'hp', maxField: 'hp_max', color: '#ff0000' },
    { field: 'temp_hp', maxField: 'hp_max', color: '#ffffff' },
    { field: 'notes', maxField: 'hp_max', color: '#ffffff' },
    { field: 'shield', maxField: 'shield', color: '#ffffff' },
    { field: 'temp_hp', maxField: 'temp_hp_max', color: 'green' },
    { field: 'tracked_hp', maxField: '', color: '#cc0000' },
  ], fields, 'hp');

  assert.deepEqual(normalized, [
    { field: 'temp_hp', maxField: 'temp_hp_max', color: '#00aa55' },
    { field: 'shield', maxField: 'shield', color: '#ffffff' },
    { field: 'tracked_hp', maxField: '', color: '#cc0000' },
  ]);
});

test('allocates Gauge widths by each segment maximum and fills by its current value', () => {
  const geometry = gaugeSegmentGeometry([
    { field: 'hp', maxField: 'hp_max', color: '#d9534f', current: 20, maximum: 30 },
    { field: 'temp_hp', maxField: 'temp_hp_max', color: '#2eae68', current: 5, maximum: 10 },
  ]);

  assert.equal(geometry.length, 2);
  assert.equal(geometry[0].trackShare, 0.75);
  assert.equal(geometry[0].fillShare, 2 / 3);
  assert.equal(geometry[1].trackShare, 0.25);
  assert.equal(geometry[1].fillShare, 0.5);
  assert.equal(geometry[0].trackShare * geometry[0].fillShare, 0.5);
  assert.equal(geometry[1].trackShare * geometry[1].fillShare, 0.125);
});

test('supports an additional segment that uses the same Number Field as current and maximum', () => {
  const normalized = normalizeGaugeSegmentDefinitions([
    { field: 'shield', maxField: 'shield', color: '#ffffff' },
  ], fields, 'hp');

  assert.deepEqual(normalized, [
    { field: 'shield', maxField: 'shield', color: '#ffffff' },
  ]);

  const geometry = gaugeSegmentGeometry([
    { ...normalized[0], current: 7, maximum: 7 },
  ]);
  assert.equal(geometry.length, 1);
  assert.equal(geometry[0].trackShare, 1);
  assert.equal(geometry[0].fillShare, 1);
});

test('clamps overfilled and negative segment values and ignores zero maxima', () => {
  const geometry = gaugeSegmentGeometry([
    { field: 'hp', maxField: 'hp_max', color: '#d9534f', current: 50, maximum: 30 },
    { field: 'temp_hp', maxField: 'temp_hp_max', color: '#2eae68', current: -2, maximum: 10 },
    { field: 'zero', maxField: 'zero_max', color: '#000000', current: 0, maximum: 0 },
  ]);

  assert.equal(geometry.length, 2);
  assert.equal(geometry[0].current, 30);
  assert.equal(geometry[0].fillShare, 1);
  assert.equal(geometry[1].current, 0);
  assert.equal(geometry[1].fillShare, 0);
});


test('Gauge current-value placement defaults inside the bar and accepts all supported positions', () => {
  assert.equal(normalizeGaugeValuePosition(undefined), 'inside');
  assert.equal(normalizeGaugeValuePosition('above'), 'above');
  assert.equal(normalizeGaugeValuePosition('inside'), 'inside');
  assert.equal(normalizeGaugeValuePosition('below'), 'below');
  assert.equal(normalizeGaugeValuePosition('hidden'), 'hidden');
  assert.equal(normalizeGaugeValuePosition('unsupported'), 'inside');
});
