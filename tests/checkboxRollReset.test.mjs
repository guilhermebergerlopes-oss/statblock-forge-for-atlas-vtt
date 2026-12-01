import test from 'node:test';
import assert from 'node:assert/strict';
import { checkboxFieldsToUncheckAfterRoll, FORGE_DICE_ROLL_EXECUTED_EVENT } from '../src/statblocks/checkboxRollReset.ts';

const fields = [
  { key: 'traits', label: 'Traits', type: 'checkboxes', uncheckAfterRoll: true, allowMultiple: true, options: [{ key: 'flying', label: 'Flying' }] },
  { key: 'bonus', label: 'Bonus', type: 'number', formula: '{traits.flying} * 2' },
  { key: 'other', label: 'Other', type: 'checkboxes', uncheckAfterRoll: true, options: [{ key: 'active', label: 'Active' }] },
  { key: 'attack', label: 'Attack', type: 'dice', diceFormula: '1d20 + {bonus}' },
];

test('only configured Checkbox Fields referenced by the roll are scheduled for clearing', () => {
  assert.deepEqual(checkboxFieldsToUncheckAfterRoll('1d20 + {traits.flying}', fields), ['traits']);
  assert.deepEqual(checkboxFieldsToUncheckAfterRoll('1d20 + {other.active}', fields), ['other']);
});

test('Checkbox Fields used indirectly through a Number formula are also cleared', () => {
  assert.deepEqual(checkboxFieldsToUncheckAfterRoll('1d20 + {bonus}', fields), ['traits']);
});

test('unrelated Checkbox Fields and fields without the option are not cleared', () => {
  const noAutoClear = fields.map((field) => field.key === 'traits' ? { ...field, uncheckAfterRoll: false } : field);
  assert.deepEqual(checkboxFieldsToUncheckAfterRoll('1d20 + {traits.flying}', noAutoClear), []);
  assert.equal(FORGE_DICE_ROLL_EXECUTED_EVENT, 'forge:dice-roll-executed');
});

test('Checkbox Fields are still found when the rendered roll formula has already resolved its references', () => {
  const resolvedDiceFields = [
    { key: 'enabled', label: 'Enabled', type: 'checkboxes', uncheckAfterRoll: true, options: [{ key: 'power', label: 'Power' }] },
    { key: 'bonus', label: 'Bonus', type: 'number', formula: '{enabled.power} * 2' },
    { key: 'attack', label: 'Attack', type: 'dice', diceFormula: '1d20 + {bonus}' },
  ];

  // The renderer may have resolved `{bonus}` before creating the clickable link.
  assert.deepEqual(checkboxFieldsToUncheckAfterRoll('1d20 + 4', resolvedDiceFields, 'attack'), ['enabled']);
});

test('Checkbox dependencies are discovered from the source Dice Field itself', () => {
  const directSource = [
    { key: 'toggle', label: 'Toggle', type: 'checkboxes', uncheckAfterRoll: true, options: [{ key: 'on', label: 'On' }] },
    { key: 'roll', label: 'Roll', type: 'dice', diceFormula: '2d10 + {toggle.on}' },
  ];
  assert.deepEqual(checkboxFieldsToUncheckAfterRoll('2d10 + 1', directSource, 'roll'), ['toggle']);
});
