import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePreviewFormula } from '../src/render/previewValueModel.ts';
import { evaluateRestFormula } from '../src/statblocks/restFormulaModel.ts';
import { diceFieldFormulaReferences, resolveDiceFieldFormula } from '../src/statblocks/diceFieldFormulaModel.ts';
import { refreshForgeBoxFormulaReferences } from '../src/statblocks/forgeBoxFormulaReferenceModel.ts';
import { FORGE_BOX_STATES_KEY } from '../src/statblocks/forgeBoxStageModel.ts';

const template = {
  format: 'atlas-statblock-template', version: 1, id: 'box-context-template',
  fields: [
    { key: 'armor', label: 'Armor', type: 'number', tracks: { counts: 'up', max: 'armorMax' } },
    { key: 'armorMax', label: 'Armor Max', type: 'number' },
    { key: 'pool', label: 'Pool', type: 'dice', diceFormula: '{armor.box2}d6' },
  ],
  layout: { maxColumns: 12, blocks: [{ id: 'armor-track', type: 'track', field: 'armor', look: 'boxes', counts: 'up', independentBoxes: true }] },
};

const data = {
  armor: 2,
  armorMax: 4,
  [FORGE_BOX_STATES_KEY]: { 'armor-track': [0, 1, 1, 0] },
};

function resolver(field, values) {
  const value = Number(values[field.key]);
  return Number.isFinite(value) ? value : null;
}

test('Rest formula can substitute braced and @ individual Box positions', () => {
  const result = evaluateRestFormula('{armor.box2} + @armor.box3 + 2', template, data, 'Box reference');
  assert.deepEqual(result, { value: 4 });
});

test('Dice Formula can resolve a positional Box reference from an independent Track', () => {
  const sample = { ...data };
  refreshForgeBoxFormulaReferences(template, sample, resolver);
  const pool = template.fields.find((field) => field.key === 'pool');
  const resolved = resolveDiceFieldFormula(pool, template.fields, sample, undefined, (reference) =>
    evaluatePreviewFormula(`{${reference}}`, sample, undefined, template.fields));
  assert.equal(resolved, '1d6');
  assert.deepEqual(diceFieldFormulaReferences(pool.diceFormula, template.fields), ['armor.box2']);
});
