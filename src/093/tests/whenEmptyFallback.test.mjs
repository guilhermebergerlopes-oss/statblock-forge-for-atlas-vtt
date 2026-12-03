import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldShowWhenEmptyFallback, whenEmptyFallbackSourceFieldKeys } from '../src/templates/whenEmptyFallbackModel.ts';

const checkboxField = {
  key: 'traits', label: 'Traits', type: 'checkboxes', allowMultiple: true,
  options: [{ key: 'flying', label: 'Flying' }, { key: 'fire', label: 'Fire' }],
};

function block(overrides = {}) {
  return { id: 'block1', type: 'checkboxes', field: 'traits', whenEmpty: 'fallback', fallback: 'Choose a trait', ...overrides };
}

test('When Empty treats an initialized Checkbox Field with all options unchecked as empty', () => {
  assert.equal(shouldShowWhenEmptyFallback(block(), { traits: { flying: false, fire: false } }, [checkboxField]), true);
});

test('When Empty hides the fallback as soon as a Checkbox Field option is selected', () => {
  assert.equal(shouldShowWhenEmptyFallback(block(), { traits: { flying: false, fire: true } }, [checkboxField]), false);
});

test('When Empty handles an absent Checkbox Field value as an empty set', () => {
  assert.equal(shouldShowWhenEmptyFallback(block(), {}, [checkboxField]), true);
});

test('When Empty tracks both current and external maximum Fields for Boxes/Gauges', () => {
  const current = { key: 'current', label: 'Current', type: 'number', tracks: { counts: 'down', max: 'capacity' } };
  const capacity = { key: 'capacity', label: 'Capacity', type: 'number' };
  const track = block({ id: 'track1', type: 'track', field: 'current', look: 'gauge' });
  assert.deepEqual(whenEmptyFallbackSourceFieldKeys(track, [current, capacity]), ['current', 'capacity']);
  assert.equal(shouldShowWhenEmptyFallback(track, {}, [current, capacity]), true);
  assert.equal(shouldShowWhenEmptyFallback(track, { capacity: 8 }, [current, capacity]), false);
});

test('zero remains a valid populated value for Boxes and Gauges', () => {
  const current = { key: 'current', label: 'Current', type: 'number', tracks: { counts: 'down', max: 'capacity' } };
  const capacity = { key: 'capacity', label: 'Capacity', type: 'number' };
  for (const look of ['boxes', 'gauge']) {
    const track = block({ id: `track-${look}`, type: 'track', field: 'current', look });
    assert.equal(shouldShowWhenEmptyFallback(track, { current: 0, capacity: 8 }, [current, capacity]), false);
  }
});
