import test from 'node:test';
import assert from 'node:assert/strict';
import { expandStatblockPattern } from '../src/templates/patternValueModel.ts';
import { patternDependencyExpression } from '../src/templates/templateLookupModel.ts';

const format = (value) => value === undefined || value === null ? '' : String(value);

test('Atlas lookup filters resolve exact numeric keys to display text', () => {
  const text = expandStatblockPattern(
    'Fatigue: {fatigue|lookup:fatigueStatus}',
    { fatigue: 2 },
    format,
    { fatigueStatus: { '0': 'No Fatigue', '1': 'Light', '2': 'Moderate', '3': 'Heavy' } },
  );
  assert.equal(text, 'Fatigue: Moderate');
});

test('lookup filters resolve string values and leave unmapped values readable', () => {
  const lookups = { condition: { Ready: 'Prepared', Exhausted: 'Worn out' } };
  assert.equal(expandStatblockPattern('{state|lookup:condition}', { state: 'Ready' }, format, lookups), 'Prepared');
  assert.equal(expandStatblockPattern('{state|lookup:condition}', { state: 'Unknown' }, format, lookups), 'Unknown');
});

test('lookup supports nested object and array paths', () => {
  const text = expandStatblockPattern(
    '{resources.0.current|lookup:states}',
    { resources: [{ current: 3 }] },
    format,
    { states: { '3': 'Critical' } },
  );
  assert.equal(text, 'Critical');
});

test('lookup filters compose with case and join filters', () => {
  const text = expandStatblockPattern(
    '{state|lookup:condition|upper} · {tags|join:, }',
    { state: 'ready', tags: ['fire', 'cold'] },
    format,
    { condition: { ready: 'Prepared' } },
  );
  assert.equal(text, 'PREPARED · fire, cold');
});

test('Atlas avg filter calculates the mean of numeric arrays', () => {
  assert.equal(expandStatblockPattern('{scores|avg}', { scores: [2, '5', 6] }, format), '4');
  assert.equal(expandStatblockPattern('{scores|avg}', { scores: ['x'] }, format), 'x');
});

test('Atlas avg filter estimates dice expressions and rounds down', () => {
  assert.equal(expandStatblockPattern('{damage|avg}', { damage: '7d10 + 14' }, format), '52');
});

test('plain Atlas field placeholders continue to expand without lookup tables', () => {
  assert.equal(expandStatblockPattern('{name} — {level}', { name: 'Goblin', level: 2 }, format), 'Goblin — 2');
});

test('lookup pattern dependencies expose the source Field key', () => {
  assert.equal(patternDependencyExpression('{fatigue|lookup:fatigueStatus} + {tier}'), '{fatigue} + {tier}');
  assert.equal(patternDependencyExpression('{fatigue|lookup:fatigueStatus|upper}'), '{fatigue}');
});
