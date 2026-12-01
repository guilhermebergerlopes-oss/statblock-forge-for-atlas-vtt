import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveWhenEmptyNumericFieldValues } from '../src/templates/whenEmptyFallbackModel.ts';

const difficulty = { key: 'difficulty', label: 'Difficulty', type: 'number' };

function stat(overrides = {}) {
  return { id: 'difficulty-stat', type: 'stat', field: 'difficulty', whenEmpty: 'fallback', fallback: '5', ...overrides };
}

test('Post-Roll fieldValue receives an active numeric When Empty fallback for a Stat block', () => {
  assert.deepEqual(resolveWhenEmptyNumericFieldValues([stat()], [difficulty], {}), { difficulty: 5 });
});

test('a populated numeric Field is not overwritten by its inactive When Empty fallback', () => {
  assert.deepEqual(resolveWhenEmptyNumericFieldValues([stat()], [difficulty], { difficulty: 3 }), {});
});

test('text-only When Empty fallbacks are not exposed as numeric Field values', () => {
  assert.deepEqual(resolveWhenEmptyNumericFieldValues([stat({ fallback: 'No difficulty set' })], [difficulty], {}), {});
});

test('numeric When Empty fallback can expand a Pattern value', () => {
  const base = { key: 'base', label: 'Base', type: 'number' };
  assert.deepEqual(
    resolveWhenEmptyNumericFieldValues([stat({ fallback: '{base}' })], [difficulty, base], { base: 7 }),
    { difficulty: 7 },
  );
});

test('Gauge When Empty numeric fallback is exposed as its current value when the gauge is empty', () => {
  const current = { key: 'current', label: 'Current', type: 'number', tracks: { counts: 'down', max: 'capacity' } };
  const capacity = { key: 'capacity', label: 'Capacity', type: 'number' };
  const gauge = { id: 'health-gauge', type: 'track', field: 'current', look: 'gauge', whenEmpty: 'fallback', fallback: '4' };
  assert.deepEqual(resolveWhenEmptyNumericFieldValues([gauge], [current, capacity], {}), { current: 4 });
});

test('multi-Field fallbacks are not assigned to every numeric Field', () => {
  const left = { key: 'left', label: 'Left', type: 'number' };
  const right = { key: 'right', label: 'Right', type: 'number' };
  const metric = { id: 'metric', type: 'metric', fields: ['left', 'right'], whenEmpty: 'fallback', fallback: '10' };
  assert.deepEqual(resolveWhenEmptyNumericFieldValues([metric], [left, right], {}), {});
});

test('nested blocks and tabs are included in When Empty numeric fallback resolution', () => {
  const stamina = { key: 'stamina', label: 'Stamina', type: 'number' };
  const nested = { id: 'section', type: 'section', blocks: [{ ...stat(), id: 'nested-stat' }] };
  const tabs = { id: 'tabs', type: 'tabs', tabs: [{ label: 'Main', blocks: [
    { ...stat({ field: 'stamina', fallback: '8' }), id: 'tab-stat' },
  ] }] };
  assert.deepEqual(resolveWhenEmptyNumericFieldValues([nested, tabs], [difficulty, stamina], {}), { difficulty: 5, stamina: 8 });
});

test('a formula-backed numeric Field can receive its visible When Empty fallback', () => {
  const formulaField = { ...difficulty, formula: '{strength} + {stamina}' };
  const strength = { key: 'strength', label: 'Strength', type: 'number' };
  const stamina = { key: 'stamina', label: 'Stamina', type: 'number' };
  assert.deepEqual(
    resolveWhenEmptyNumericFieldValues([stat({ fallback: '9' })], [formulaField, strength, stamina], {}),
    { difficulty: 9 },
  );
});

test('Post-Roll group conditions and visual classifications recognize a numeric When Empty fallback', async () => {
  const { evaluatePostRollRules } = await import('../src/statblocks/postRollRules.ts');
  const fields = [difficulty];
  const blocks = [stat({ fallback: '4' })];
  const fieldValues = resolveWhenEmptyNumericFieldValues(blocks, fields, {});
  const rules = [
    {
      id: 'success-count', type: 'success-count', consumeDice: false,
      when: { operator: '>=', value: 6 }, successesPerDie: 1,
    },
    {
      id: 'matching-pairs', type: 'matching-sets', consumeDice: false,
      matchSize: 2, face: 10, successesPerSet: 2,
    },
    {
      id: 'critical', type: 'critical-outcomes', consumeDice: false,
      criticalSuccessWhen: { operator: '>=', value: 10 },
      successWhen: { operator: '>=', value: 6 },
      failureWhen: { operator: '<=', value: 5 },
      criticalFailureWhen: { operator: '<=', value: 1 },
      criticalSuccessesPerDie: 0, successesPerDie: 0,
      failurePenaltyPerDie: 0, criticalFailurePenaltyPerDie: 0,
      groupId: 'eligible-tens',
      visualClassification: { label: 'Clean', color: '#22aa55', priority: 10 },
    },
  ];
  const groups = [{
    id: 'eligible-tens', name: 'Eligible tens', filter: {},
    expression: 'die.value == 10 && ruleSelected("matching-pairs") && ruleResult("success-count") + ruleResult("matching-pairs") >= fieldValue("difficulty")',
  }];
  const result = evaluatePostRollRules([
    { value: 10, sides: 10, label: 'normal' },
    { value: 10, sides: 10, label: 'hunger' },
  ], rules, groups, fieldValues);
  const critical = result.rules.find((rule) => rule.id === 'critical');
  assert.deepEqual(critical?.selectedDiceIndices, [0, 1]);
  assert.equal(critical?.visualClassification?.label, 'Clean');
});
