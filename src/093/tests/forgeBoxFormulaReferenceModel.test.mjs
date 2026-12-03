import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePreviewFormula } from '../src/render/previewValueModel.ts';
import {
  buildForgeBoxFormulaReferences,
  FORGE_BOX_FORMULA_REFERENCES_KEY,
} from '../src/statblocks/forgeBoxFormulaReferenceModel.ts';
import { FORGE_BOX_STATES_KEY } from '../src/statblocks/forgeBoxStageModel.ts';

function makeTemplate({ stages = 2, independent = true } = {}) {
  return {
    format: 'atlas-statblock-template', version: 1, id: 'test-template',
    fields: [
      { key: 'armor', label: 'Armor', type: 'number', tracks: { counts: 'up', max: 'armorMax' } },
      { key: 'armorMax', label: 'Armor Max', type: 'number' },
      { key: 'bonus', label: 'Bonus', type: 'number', formula: '{armor.box2} * 3 + {armor.box3}' },
    ],
    layout: {
      maxColumns: 12,
      blocks: [{ id: 'armor-track', type: 'track', field: 'armor', look: 'boxes', counts: 'up',
        boxClickStages: stages, ...(independent ? { independentBoxes: true } : {}) }],
    },
  };
}

function sampleWithStates(states, armor = 2) {
  return {
    armor, armorMax: 4,
    [FORGE_BOX_STATES_KEY]: { 'armor-track': states },
  };
}

function numericResolver(field, data) {
  const value = Number(data[field.key]);
  return Number.isFinite(value) ? value : null;
}

test('independent Box references return 1 for any active stage and 0 for empty positions', () => {
  const template = makeTemplate();
  const data = sampleWithStates([0, 2, 1, 0]);
  const references = buildForgeBoxFormulaReferences(template, data, numericResolver);
  assert.deepEqual(references, {
    'armor.box1': 0,
    'armor.box2': 1,
    'armor.box3': 1,
    'armor.box4': 0,
  });
  assert.deepEqual(data[FORGE_BOX_FORMULA_REFERENCES_KEY], references);
  assert.equal(Object.keys(data).includes(FORGE_BOX_FORMULA_REFERENCES_KEY), false);
  assert.equal(JSON.stringify(data).includes(FORGE_BOX_FORMULA_REFERENCES_KEY), false);
});

test('Number/Rating formulas can combine positional Box states without changing the numeric Field value', () => {
  const template = makeTemplate();
  const data = sampleWithStates([0, 2, 1, 0]);
  buildForgeBoxFormulaReferences(template, data, numericResolver);
  const result = evaluatePreviewFormula(
    '{armor.box1} + ({armor.box2} * 2) + {armor.box3}',
    data,
    undefined,
    template.fields,
  );
  assert.equal(result, 3);
  assert.equal(evaluatePreviewFormula('{armor}', data, undefined, template.fields), 2);
  assert.equal(evaluatePreviewFormula('@armor.box2 + armor.box3', data, undefined, template.fields), 2);
});

test('the live Track state takes precedence over a stale sample reference map', () => {
  const template = makeTemplate();
  const liveData = sampleWithStates([0, 2, 1, 0]);
  buildForgeBoxFormulaReferences(template, liveData, numericResolver);
  const staleSample = { ...liveData, [FORGE_BOX_FORMULA_REFERENCES_KEY]: { 'armor.box2': 0 } };
  assert.equal(evaluatePreviewFormula('{armor.box2}', staleSample, undefined, template.fields, {}, liveData), 1);
});

test('a Number Formula can depend on one independent Box', () => {
  const template = makeTemplate();
  const data = sampleWithStates([0, 2, 1, 0]);
  buildForgeBoxFormulaReferences(template, data, numericResolver);
  const bonus = template.fields.find((field) => field.key === 'bonus');
  const result = evaluatePreviewFormula(bonus.formula, data, undefined, template.fields);
  assert.equal(result, 4);
});

test('legacy tracks without stored stage metadata derive positional references from the active count', () => {
  const template = makeTemplate({ stages: 1, independent: false });
  const data = { armor: 2, armorMax: 4 };
  const references = buildForgeBoxFormulaReferences(template, data, numericResolver);
  assert.deepEqual(references, {
    'armor.box1': 1,
    'armor.box2': 1,
    'armor.box3': 0,
    'armor.box4': 0,
  });
});

test('a reference to a Box outside the configured maximum remains unresolved', () => {
  const template = makeTemplate();
  const data = sampleWithStates([0, 2, 1, 0]);
  buildForgeBoxFormulaReferences(template, data, numericResolver);
  assert.equal(evaluatePreviewFormula('{armor.box5}', data, undefined, template.fields), null);
});


test('ephemeral positional references are never bound as character Fields', async () => {
  const { bindStatblockData } = await import('../src/render/statblockDataModel.ts');
  const template = makeTemplate();
  const source = {
    armor: 2,
    armorMax: 4,
    [FORGE_BOX_FORMULA_REFERENCES_KEY]: { 'armor.box1': 1 },
  };
  const binding = bindStatblockData(template, source);
  assert.equal(Object.hasOwn(binding.data, FORGE_BOX_FORMULA_REFERENCES_KEY), false);
  assert.equal(binding.ignoredKeys.includes(FORGE_BOX_FORMULA_REFERENCES_KEY), false);
});
