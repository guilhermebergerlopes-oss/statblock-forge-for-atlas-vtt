import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDiceFormulaCondition,
  resolveConditionalDiceFormula,
  splitDiceFormulaConditional,
  validateConditionalDiceFormula,
} from '../src/statblocks/atlasDiceEngine/conditionalDiceFormula.ts';
import {
  isDiceFieldFormulaSyntaxValid,
  resolveDiceFieldFormula,
} from '../src/statblocks/diceFieldFormulaModel.ts';

const formula = `(({pool}-{hunger})>=0 ? (({pool}-{hunger})d10cs>5+({hunger})d10cs>5[hunger]) : ({pool})d10cs>5[hunger])`;

function refMap(pool, hunger) {
  return { pool, hunger };
}

test('Dice Formula condition expressions evaluate comparisons, arithmetic and logical operators safely', () => {
  assert.equal(evaluateDiceFormulaCondition('(8 - 3) >= 0'), true);
  assert.equal(evaluateDiceFormulaCondition('(2 - 4) >= 0'), false);
  assert.equal(evaluateDiceFormulaCondition('2 + 3 * 4 == 14 && !(1 > 2)'), true);
  assert.equal(evaluateDiceFormulaCondition('1 / 0 > 2'), null);
  assert.equal(evaluateDiceFormulaCondition('process.exit()'), null);
  assert.equal(evaluateDiceFormulaCondition('floor(4.9) == 4 && ceil(4.1) == 5'), true);
  assert.equal(evaluateDiceFormulaCondition('round(4.6) == 5 && abs(-3) == 3'), true);
  assert.equal(evaluateDiceFormulaCondition('min(2, 5, 1) == 1 && max(2, 5, 1) == 5'), true);
});

test('conditional splitter preserves dice labels and nested ternary branches', () => {
  assert.deepEqual(splitDiceFormulaConditional('3 >= 1 ? 2d10[fire] : 1d10[cold]'), {
    kind: 'conditional', parts: { condition: '3 >= 1', whenTrue: '2d10[fire]', whenFalse: '1d10[cold]' },
  });
  assert.equal(resolveConditionalDiceFormula('0 ? 1d6 : 1 ? 2d8 : 3d10'), '2d8');
  assert.equal(resolveConditionalDiceFormula('1 ? 2d6 : 3d6'), '2d6');
});

test('conditional formula validation checks both dice branches', () => {
  assert.equal(validateConditionalDiceFormula('1 >= 0 ? 2d10 : 3d10[hunger]', (branch) => /d10/.test(branch)), true);
  assert.equal(validateConditionalDiceFormula('1 >= 0 ? 2d10 : invalid', (branch) => /d10/.test(branch)), false);
});

test('Dice Formula editor accepts the full attribute-vs-Hunger conditional', () => {
  assert.equal(isDiceFieldFormulaSyntaxValid(formula), true);
});

test('Dice Formula resolves the normal and Hunger branches from current character values', () => {
  const field = { key: 'pool', label: 'Pool', type: 'dice', diceFormula: formula };
  const fields = [field];
  const normal = resolveDiceFieldFormula(field, fields, {}, undefined, (reference) => refMap(8, 3)[reference] ?? null);
  assert.equal(normal, '(5d10cs>5+3d10cs>5[hunger])');
  const hungerOnly = resolveDiceFieldFormula(field, fields, {}, undefined, (reference) => refMap(2, 4)[reference] ?? null);
  assert.equal(hungerOnly, '2d10cs>5[hunger]');
});

test('full attribute Counter pool expression switches to the Hunger-only branch when needed', () => {
  const terms = [
    '{physical_selection.strength}*{physical.0.remaining}',
    '{physical_selection.dexterity}*{physical.1.remaining}',
    '{physical_selection.stamina}*{physical.2.remaining}',
    '{social_selection.charisma}*{social.0.remaining}',
    '{social_selection.manipulation}*{social.1.remaining}',
    '{social_selection.composure}*{social.2.remaining}',
    '{mental_selection.intelligence}*{mental.0.remaining}',
    '{mental_selection.wits}*{mental.1.remaining}',
    '{mental_selection.resolve}*{mental.2.remaining}',
    '{athletics.0.remaining}',
  ];
  const sum = terms.join('+');
  const source = `((${sum})-{hunger})>=0 ? (((${sum})-{hunger})d10cs>5+({hunger})d10cs>5[hunger]) : ((${sum})d10cs>5[hunger])`;
  const values = Object.fromEntries([
    ['physical_selection.strength', 1], ['physical.0.remaining', 3],
    ['physical_selection.dexterity', 1], ['physical.1.remaining', 1],
    ['physical_selection.stamina', 0], ['physical.2.remaining', 0],
    ['social_selection.charisma', 0], ['social.0.remaining', 1],
    ['social_selection.manipulation', 0], ['social.1.remaining', 1],
    ['social_selection.composure', 0], ['social.2.remaining', 1],
    ['mental_selection.intelligence', 0], ['mental.0.remaining', 1],
    ['mental_selection.wits', 0], ['mental.1.remaining', 1],
    ['mental_selection.resolve', 0], ['mental.2.remaining', 1],
    ['athletics.0.remaining', 0], ['hunger', 2],
  ]);
  const field = { key: 'pool', label: 'Pool', type: 'dice', diceFormula: source };
  assert.equal(isDiceFieldFormulaSyntaxValid(source), true);
  const selected = resolveDiceFieldFormula(field, [field], {}, undefined, (reference) => values[reference] ?? null);
  assert.equal(selected, '(2d10cs>5+2d10cs>5[hunger])');

  values['physical_selection.strength'] = 0;
  values['physical_selection.dexterity'] = 0;
  values['physical_selection.stamina'] = 0;
  values.hunger = 2;
  const hungerOnly = resolveDiceFieldFormula(field, [field], {}, undefined, (reference) => values[reference] ?? null);
  assert.equal(hungerOnly, '(0d10cs>5[hunger])');
});

test('Dice Formula rejects a malformed branch even when the current condition selects the valid branch', () => {
  assert.equal(isDiceFieldFormulaSyntaxValid('1 >= 0 ? 2d10 : not-a-dice-formula'), false);
});
