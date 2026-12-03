import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_DICE_FIELD_FORMULA_LENGTH,
  setDiceFieldFormula,
} from '../src/statblocks/diceFieldFormulaModel.ts';
import { MAX_MATH_FORMULA_LENGTH } from '../src/templates/formulaLimits.ts';

test('Dice Formula uses the same maximum length as Number/Rating Formula', () => {
  assert.equal(MAX_DICE_FIELD_FORMULA_LENGTH, MAX_MATH_FORMULA_LENGTH);
  assert.equal(MAX_DICE_FIELD_FORMULA_LENGTH, 5000);
});

test('Dice Formula stores the full formula up to the shared 5,000-character limit', () => {
  const formula = 'x'.repeat(MAX_MATH_FORMULA_LENGTH);
  const field = { key: 'attack', label: 'Attack', type: 'dice', diceFormula: '' };
  assert.equal(setDiceFieldFormula(field, formula), true);
  assert.equal(field.diceFormula, formula);
  assert.equal(field.diceFormula.length, MAX_MATH_FORMULA_LENGTH);
});

test('Dice Formula rejects formulas over the limit instead of silently truncating them', () => {
  const field = { key: 'attack', label: 'Attack', type: 'dice', diceFormula: '2d6' };
  const previous = field.diceFormula;
  assert.equal(setDiceFieldFormula(field, 'x'.repeat(MAX_MATH_FORMULA_LENGTH + 1)), false);
  assert.equal(field.diceFormula, previous);
});
