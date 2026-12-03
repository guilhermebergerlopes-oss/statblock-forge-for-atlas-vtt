import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveInlineCounterRows, updateInlineCounterPipValue } from '../src/statblocks/inlineCountersFieldEditorModel.ts';
import { resolveCounterFormulaReference } from '../src/statblocks/counterFormulaReferenceModel.ts';

const field = { key: 'spell_slots', type: 'counters', counterRows: [{ name: 'Slots', max: 4, independentPips: true }] };

test('independent Counter pips toggle without changing neighboring pips', () => {
  let value = [{ name: 'Slots', max: 4, used: 0, independentPips: true }];
  value = updateInlineCounterPipValue(value, field, 0, 2, false);
  const rows = resolveInlineCounterRows(value, field);
  assert.deepEqual(rows[0].pipStates, [true, true, false, true]);
  assert.equal(rows[0].used, 1);
});

test('Counter pip formula references are 1-based and return availability', () => {
  const value = [{ name: 'Slots', max: 4, used: 1, independentPips: true, pipStates: [true, false, true, true] }];
  assert.equal(resolveCounterFormulaReference(field, value, ['0', 'pip1']).value, 1);
  assert.equal(resolveCounterFormulaReference(field, value, ['0', 'pip2']).value, 0);
  assert.equal(resolveCounterFormulaReference(field, value, ['0', 'pip4']).value, 1);
});

test('legacy Counter rows keep progressive pips and resolve pip references', () => {
  const value = [{ name: 'Slots', max: 4, used: 2 }];
  assert.equal(resolveCounterFormulaReference({ ...field, counterRows: [{ name: 'Slots', max: 4 }] }, value, ['0', 'pip1']).value, 1);
  assert.equal(resolveCounterFormulaReference({ ...field, counterRows: [{ name: 'Slots', max: 4 }] }, value, ['0', 'pip3']).value, 0);
});
