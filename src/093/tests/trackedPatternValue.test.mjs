import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleWithTrackedNumberValues } from '../src/statblocks/trackedNumberDisplayModel.ts';
import { FORGE_RESOURCE_VALUES_KEY } from '../src/statblocks/forgeResourceValues.ts';

const fields = [
  { key: 'fatigue', label: 'Fatigue', type: 'number', tracks: { counts: 'down', max: 'fatigueMax' } },
  { key: 'fatigueMax', label: 'Fatigue Maximum', type: 'number' },
];

const readNumber = (field, sample) => {
  const value = sample[field.key];
  return typeof value === 'number' ? value : null;
};

test('Patterns see a tracked Number current value instead of its maximum', () => {
  const sample = {
    fatigue: 12,
    fatigueMax: 12,
    [FORGE_RESOURCE_VALUES_KEY]: { fatigue: 4 },
  };
  const projected = sampleWithTrackedNumberValues(
    sample,
    fields,
    (field) => readNumber(field, sample),
  );

  assert.equal(projected.fatigue, 4);
  assert.equal(projected.fatigueMax, 12);
  assert.equal(sample.fatigue, 12, 'projection must not mutate the source sample');
});

test('down-tracked Patterns default to full when no current value has been stored', () => {
  const sample = { fatigue: 9, fatigueMax: 9 };
  const projected = sampleWithTrackedNumberValues(
    sample,
    fields,
    (field) => readNumber(field, sample),
  );

  assert.equal(projected.fatigue, 9);
});
