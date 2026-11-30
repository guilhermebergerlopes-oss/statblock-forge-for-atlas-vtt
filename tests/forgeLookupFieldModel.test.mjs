import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createForgeLookupDataView,
  forgeLookupDependencyKeys,
  normalizeForgeLookupDefinition,
  renameForgeLookupFieldReferences,
  resolveForgeLookupValue,
  setForgeLookupDefinition,
} from '../src/templates/forgeLookupFieldModel.ts';
import { createBlankTemplate, createForgeLayout, parseForgeLayout, serializeForgeLayout } from '../src/templates/forgeTemplate.ts';
import { findFieldReferences } from '../src/templates/fieldEditorModel.ts';
import { buildFieldDependentsIndex, affectedFieldKeys } from '../src/statblocks/fieldDependencyModel.ts';
import { sampleWithTrackedNumberValues } from '../src/statblocks/trackedNumberDisplayModel.ts';
import { FORGE_RESOURCE_VALUES_KEY } from '../src/statblocks/forgeResourceValues.ts';
import { evaluatePreviewFormula } from '../src/render/previewValueModel.ts';

function lookupDefinition() {
  return {
    sourceField: 'currentFatigue',
    rules: [
      { id: 'zero', operator: 'equals', value: '0', output: 'No Fatigue' },
      { id: 'light', operator: 'less-than', value: '{fatigueMaximum} * 0.25', output: 'Light Fatigue' },
      { id: 'moderate', operator: 'less-than', value: '{fatigueMaximum} * 0.5', output: 'Moderate Fatigue' },
      { id: 'heavy', operator: 'less-than', value: '{fatigueMaximum}', output: 'Heavy Fatigue' },
      { id: 'critical', operator: 'greater-or-equal', value: '{fatigueMaximum}', output: 'Critical Fatigue' },
    ],
    fallback: 'Unknown',
  };
}

function evaluate(formula, sample) {
  const substituted = formula.replace(/\{([A-Za-z_][A-Za-z0-9_-]*)\}/g, (_, key) => String(sample[key] ?? '0'));
  if (!/^[\d\s.+*/()-]+$/.test(substituted)) return null;
  try {
    // Test-only evaluator for fixed arithmetic expressions in the fixtures.
    return Function(`"use strict"; return (${substituted});`)();
  } catch {
    return null;
  }
}

test('Forge Lookup evaluates ordered exact and numeric threshold rules', () => {
  const definition = lookupDefinition();
  const calculate = (currentFatigue) => resolveForgeLookupValue(
    definition,
    { currentFatigue, fatigueMaximum: 20 },
    evaluate,
  );
  assert.equal(calculate(0), 'No Fatigue');
  assert.equal(calculate(2), 'Light Fatigue');
  assert.equal(calculate(7), 'Moderate Fatigue');
  assert.equal(calculate(15), 'Heavy Fatigue');
  assert.equal(calculate(20), 'Critical Fatigue');
});


test('numeric equality rules can compare against a dynamic Number Formula', () => {
  const definition = {
    sourceField: 'current',
    rules: [{ id: 'equal-to-max', operator: 'equals', value: '{tier} + {power}', output: 'At Capacity' }],
    fallback: 'Below Capacity',
  };
  assert.equal(resolveForgeLookupValue(definition, { current: 7, tier: 3, power: 4 }, evaluate), 'At Capacity');
  assert.equal(resolveForgeLookupValue(definition, { current: 6, tier: 3, power: 4 }, evaluate), 'Below Capacity');
});

test('Forge Lookup supports text operators, empty checks, and fallback', () => {
  const sample = { condition: 'Exhausted' };
  assert.equal(resolveForgeLookupValue({ sourceField: 'condition', rules: [
    { id: 'contains', operator: 'contains', value: 'haust', output: 'Tired' },
  ] }, sample, evaluate), 'Tired');
  assert.equal(resolveForgeLookupValue({ sourceField: 'missing', rules: [
    { id: 'empty', operator: 'is-empty', value: '', output: 'Unset' },
  ] }, sample, evaluate), 'Unset');
  assert.equal(resolveForgeLookupValue({ sourceField: 'condition', rules: [], fallback: 'Other' }, sample, evaluate), 'Other');
  assert.equal(resolveForgeLookupValue({ sourceField: 'condition', rules: [] }, sample, evaluate), 'Exhausted');
});

test('Forge Lookup proxy computes a read-only projection while preserving ordinary writes', () => {
  const template = createBlankTemplate('Lookup');
  const current = { key: 'currentFatigue', label: 'Current Fatigue', type: 'number', sample: 8 };
  const maximum = { key: 'fatigueMaximum', label: 'Fatigue Maximum', type: 'number', sample: 20 };
  const status = { key: 'fatigueStatus', label: 'Fatigue Status', type: 'text', sample: '' };
  template.fields.push(current, maximum, status);
  const layout = createForgeLayout(template);
  setForgeLookupDefinition(layout, status, lookupDefinition());
  const data = { currentFatigue: 8, fatigueMaximum: 20, fatigueStatus: 'stored value', name: 'Test' };
  const view = createForgeLookupDataView(data, template.fields, layout, () => ({ ...data }), evaluate);
  assert.equal(view.fatigueStatus, 'Moderate Fatigue');
  view.name = 'Changed';
  view.fatigueStatus = 'manual override';
  delete view.fatigueStatus;
  assert.equal(data.name, 'Changed');
  assert.equal(data.fatigueStatus, 'stored value');
  data.currentFatigue = 19;
  assert.equal(view.fatigueStatus, 'Heavy Fatigue');
});

test('Forge Lookup supports one computed Text Field as another Lookup source', () => {
  const template = createBlankTemplate('Chained lookup');
  const source = { key: 'fatigue', label: 'Fatigue', type: 'number', sample: 8 };
  const first = { key: 'fatigueBand', label: 'Fatigue Band', type: 'text', sample: '' };
  const second = { key: 'fatigueLabel', label: 'Fatigue Label', type: 'text', sample: '' };
  template.fields.push(source, first, second);
  const layout = createForgeLayout(template);
  setForgeLookupDefinition(layout, first, {
    sourceField: 'fatigue',
    rules: [{ id: 'one', operator: 'greater-or-equal', value: '5', output: 'High' }],
    fallback: 'Low',
  });
  setForgeLookupDefinition(layout, second, {
    sourceField: 'fatigueBand',
    rules: [{ id: 'two', operator: 'equals', value: 'High', output: 'Danger' }],
    fallback: 'Safe',
  });
  const data = { fatigue: 8 };
  const view = createForgeLookupDataView(data, template.fields, layout, () => ({ ...data }), evaluate);
  assert.equal(view.fatigueBand, 'High');
  assert.equal(view.fatigueLabel, 'Danger');
});


test('Forge Lookup reads current tracked Number values instead of the stored maximum', () => {
  const template = createBlankTemplate('Tracked source');
  const current = { key: 'currentFatigue', label: 'Current Fatigue', type: 'number', sample: 20, tracks: { max: 'fatigueMaximum', counts: 'down' } };
  const maximum = { key: 'fatigueMaximum', label: 'Fatigue Maximum', type: 'number', sample: 20 };
  const status = { key: 'fatigueStatus', label: 'Fatigue Status', type: 'text', sample: '' };
  template.fields.push(current, maximum, status);
  const layout = createForgeLayout(template);
  setForgeLookupDefinition(layout, status, {
    sourceField: 'currentFatigue',
    rules: [
      { id: 'empty', operator: 'equals', value: '0', output: 'No Fatigue' },
      { id: 'low', operator: 'less-than', value: '{fatigueMaximum} * 0.5', output: 'Low Fatigue' },
    ],
    fallback: 'High Fatigue',
  });
  const data = { currentFatigue: 20, fatigueMaximum: 20, [FORGE_RESOURCE_VALUES_KEY]: { currentFatigue: 4 } };
  const tracked = () => sampleWithTrackedNumberValues(
    data,
    template.fields,
    (field) => Number(data[field.key] ?? 0),
    [],
    undefined,
  );
  const view = createForgeLookupDataView(data, template.fields, layout, tracked, evaluate);
  // The raw field remains its maximum for the resource widget; the Lookup source reads current.
  assert.equal(view.currentFatigue, 20);
  assert.equal(view.fatigueStatus, 'Low Fatigue');
  data[FORGE_RESOURCE_VALUES_KEY].currentFatigue = 0;
  assert.equal(view.fatigueStatus, 'No Fatigue');
});

test('Forge Lookup thresholds read current values from other tracked Number Fields', () => {
  const template = createBlankTemplate('Tracked threshold');
  const source = { key: 'fatigueCurrent', label: 'Current Fatigue', type: 'number', sample: 5 };
  const trackedLimit = {
    key: 'fatigueLimit', label: 'Fatigue Limit', type: 'number', sample: 10,
    tracks: { max: 'fatigueLimitMaximum', counts: 'down' },
  };
  const trackedMaximum = { key: 'fatigueLimitMaximum', label: 'Fatigue Limit Maximum', type: 'number', sample: 10 };
  const status = { key: 'fatigueStatus', label: 'Fatigue Status', type: 'text', sample: '' };
  template.fields.push(source, trackedLimit, trackedMaximum, status);
  const layout = createForgeLayout(template);
  const definition = {
    sourceField: 'fatigueCurrent',
    rules: [{ id: 'at-limit', operator: 'greater-or-equal', value: '{fatigueLimit}', output: 'At or above limit' }],
    fallback: 'Below limit',
  };
  setForgeLookupDefinition(layout, status, definition);
  assert.deepEqual(
    forgeLookupDependencyKeys(definition, new Set(template.fields.map((field) => field.key))).sort(),
    ['fatigueCurrent', 'fatigueLimit'],
  );

  const data = {
    fatigueCurrent: 5,
    fatigueLimit: 10,
    fatigueLimitMaximum: 10,
    [FORGE_RESOURCE_VALUES_KEY]: { fatigueLimit: 3 },
  };
  const getTrackedSample = () => sampleWithTrackedNumberValues(
    data,
    template.fields,
    (field) => Number(data[field.key] ?? 0),
    [],
    undefined,
  );
  const view = createForgeLookupDataView(data, template.fields, layout, getTrackedSample, evaluate);
  assert.equal(view.fatigueStatus, 'At or above limit');

  data[FORGE_RESOURCE_VALUES_KEY].fatigueLimit = 7;
  assert.equal(view.fatigueStatus, 'Below limit');
});

test('Forge Lookup Condition Formula supports arithmetic, comparisons, parentheses, AND, OR, and NOT', () => {
  const fields = [
    { key: 'currentFatigue', label: 'Current Fatigue', type: 'number', sample: 6 },
    { key: 'tier', label: 'Tier', type: 'number', sample: 3 },
    { key: 'power', label: 'Power', type: 'number', sample: 4 },
    { key: 'will', label: 'Will', type: 'number', sample: 5 },
    { key: 'isExhausted', label: 'Exhausted', type: 'checkboxes', options: [{ key: 'active', label: 'Active' }] },
    { key: 'isImmune', label: 'Immune', type: 'number', sample: 0 },
  ];
  const evaluateForgeFormula = (formula, sample) => evaluatePreviewFormula(
    formula, sample, undefined, fields, {}, sample,
  );
  const definition = {
    sourceField: 'currentFatigue',
    rules: [
      { id: 'none', operator: 'equals', value: '0', conditionMode: 'formula', condition: '{currentFatigue} == 0', output: 'No Fatigue' },
      {
        id: 'moderate', operator: 'equals', value: '', conditionMode: 'formula',
        condition: '{currentFatigue} > 0 && {currentFatigue} <= ({tier} + {power} + {will}) * 0.5',
        output: 'Moderate Fatigue',
      },
      {
        id: 'high', operator: 'equals', value: '', conditionMode: 'formula',
        condition: '({currentFatigue} > ({tier} + {power} + {will}) * 0.5) && ({isExhausted} || !{isImmune})',
        output: 'High Fatigue',
      },
    ],
    fallback: 'Stable',
  };

  assert.equal(resolveForgeLookupValue(definition, {
    currentFatigue: 0, tier: 3, power: 4, will: 5,
    isExhausted: { active: false }, isImmune: 0,
  }, evaluateForgeFormula), 'No Fatigue');
  assert.equal(resolveForgeLookupValue(definition, {
    currentFatigue: 6, tier: 3, power: 4, will: 5,
    isExhausted: { active: false }, isImmune: 1,
  }, evaluateForgeFormula), 'Moderate Fatigue');
  assert.equal(resolveForgeLookupValue(definition, {
    currentFatigue: 14, tier: 3, power: 4, will: 5,
    isExhausted: { active: true }, isImmune: 1,
  }, evaluateForgeFormula), 'High Fatigue');
  assert.equal(resolveForgeLookupValue(definition, {
    currentFatigue: 14, tier: 3, power: 4, will: 5,
    isExhausted: { active: false }, isImmune: 0,
  }, evaluateForgeFormula), 'High Fatigue');
  assert.equal(resolveForgeLookupValue(definition, {
    currentFatigue: 14, tier: 3, power: 4, will: 5,
    isExhausted: { active: false }, isImmune: 1,
  }, evaluateForgeFormula), 'Stable');
});

test('Forge Lookup Condition Formula supports nested ternary expressions and fails closed on invalid formulas', () => {
  const fields = [
    { key: 'current', label: 'Current', type: 'number', sample: 7 },
    { key: 'maximum', label: 'Maximum', type: 'number', sample: 10 },
    { key: 'tier', label: 'Tier', type: 'number', sample: 2 },
  ];
  const evaluateForgeFormula = (formula, sample) => evaluatePreviewFormula(
    formula, sample, undefined, fields, {}, sample,
  );
  const definition = {
    sourceField: 'current',
    rules: [{
      id: 'nested', operator: 'equals', value: '', conditionMode: 'formula',
      condition: '{tier} >= 2 ? ({current} >= {maximum} * 0.7 ? 1 : 0) : 0',
      output: 'At least 70%',
    }],
    fallback: 'Below 70%',
  };
  assert.equal(resolveForgeLookupValue(definition, { current: 7, maximum: 10, tier: 2 }, evaluateForgeFormula), 'At least 70%');
  assert.equal(resolveForgeLookupValue(definition, { current: 6, maximum: 10, tier: 2 }, evaluateForgeFormula), 'Below 70%');
  definition.rules[0].condition = '{current} > (';
  assert.equal(resolveForgeLookupValue(definition, { current: 9, maximum: 10, tier: 2 }, evaluateForgeFormula), 'Below 70%');
});

test('Forge Lookup Condition Formula dependencies include explicit and bare Field references', () => {
  const definition = {
    sourceField: 'currentFatigue',
    rules: [{
      id: 'complex', operator: 'equals', value: '', conditionMode: 'formula',
      condition: '{currentFatigue} > 0 && fatigueMaximum >= (tier + power + will)',
      output: 'Danger',
    }],
  };
  assert.deepEqual(
    forgeLookupDependencyKeys(definition, new Set(['currentFatigue', 'fatigueMaximum', 'tier', 'power', 'will', 'notUsed'])).sort(),
    ['currentFatigue', 'fatigueMaximum', 'power', 'tier', 'will'],
  );
});

test('Forge Lookup Condition Formula reacts to the current value of a tracked Number source', () => {
  const template = createBlankTemplate('Tracked formula source');
  const current = {
    key: 'currentFatigue', label: 'Current Fatigue', type: 'number', sample: 20,
    tracks: { max: 'fatigueMaximum', counts: 'down' },
  };
  const maximum = { key: 'fatigueMaximum', label: 'Fatigue Maximum', type: 'number', sample: 20 };
  const status = { key: 'fatigueStatus', label: 'Fatigue Status', type: 'text', sample: '' };
  template.fields.push(current, maximum, status);
  const layout = createForgeLayout(template);
  setForgeLookupDefinition(layout, status, {
    sourceField: 'currentFatigue',
    rules: [
      { id: 'none', operator: 'equals', value: '0', conditionMode: 'formula', condition: '{currentFatigue} == 0', output: 'No Fatigue' },
      { id: 'half', operator: 'equals', value: '', conditionMode: 'formula', condition: '{currentFatigue} < {fatigueMaximum} * 0.5', output: 'Below Half' },
    ],
    fallback: 'At Least Half',
  });
  const data = {
    currentFatigue: 20,
    fatigueMaximum: 20,
    [FORGE_RESOURCE_VALUES_KEY]: { currentFatigue: 8 },
  };
  const tracked = () => sampleWithTrackedNumberValues(
    data,
    template.fields,
    (field) => Number(data[field.key] ?? 0),
    [],
    undefined,
  );
  const evaluateForgeFormula = (formula, sample) => evaluatePreviewFormula(
    formula, sample, undefined, template.fields, {}, data,
  );
  const view = createForgeLookupDataView(data, template.fields, layout, tracked, evaluateForgeFormula);
  assert.equal(view.fatigueStatus, 'Below Half');
  data[FORGE_RESOURCE_VALUES_KEY].currentFatigue = 0;
  assert.equal(view.fatigueStatus, 'No Fatigue');
  data[FORGE_RESOURCE_VALUES_KEY].currentFatigue = 15;
  assert.equal(view.fatigueStatus, 'At Least Half');
});

test('Forge Lookup normalization rejects unsupported operators and bounds rule data', () => {
  const normalized = normalizeForgeLookupDefinition({
    sourceField: 'fatigue',
    rules: [
      { id: 'ok', operator: 'equals', value: '0', output: 'None' },
      { id: 'bad', operator: 'exec', value: 'x', output: 'y' },
    ],
  });
  assert.deepEqual(normalized.rules.map((rule) => rule.id), ['ok']);
});

test('Forge Lookup dependencies refresh transitive calculated Fields', () => {
  const template = createBlankTemplate('Dependencies');
  const source = { key: 'currentFatigue', label: 'Current Fatigue', type: 'number', sample: 5 };
  const maximum = { key: 'fatigueMaximum', label: 'Fatigue Maximum', type: 'number', sample: 20 };
  const status = { key: 'fatigueStatus', label: 'Fatigue Status', type: 'text', sample: '' };
  const title = { key: 'summary', label: 'Summary', type: 'text', sample: '' };
  template.fields.push(source, maximum, status, title);
  const layout = createForgeLayout(template);
  setForgeLookupDefinition(layout, status, lookupDefinition());
  setForgeLookupDefinition(layout, title, {
    sourceField: 'fatigueStatus',
    rules: [{ id: 'critical', operator: 'equals', value: 'Critical Fatigue', output: 'Danger' }],
    fallback: 'Stable',
  });
  assert.deepEqual(forgeLookupDependencyKeys(lookupDefinition(), new Set(template.fields.map((field) => field.key))).sort(), ['currentFatigue', 'fatigueMaximum']);
  const index = buildFieldDependentsIndex(template.fields, layout);
  assert.deepEqual([...affectedFieldKeys(['currentFatigue'], index)].sort(), ['currentFatigue', 'fatigueStatus', 'summary']);
});

test('Forge Lookup source dependencies are protected from accidental Field deletion', () => {
  const template = createBlankTemplate('Delete protection');
  const source = { key: 'fatigue', label: 'Fatigue', type: 'number', sample: 3 };
  const tier = { key: 'tier', label: 'Tier', type: 'number', sample: 1 };
  const status = { key: 'status', label: 'Status', type: 'text', sample: '' };
  template.fields.push(source, tier, status);
  const layout = createForgeLayout(template);
  setForgeLookupDefinition(layout, status, {
    sourceField: 'fatigue',
    rules: [{
      id: 'zero', operator: 'equals', value: '0', conditionMode: 'formula',
      condition: '{fatigue} == 0 && tier >= 1', output: 'None',
    }],
  });
  assert.ok(findFieldReferences(template, 'fatigue', layout).some((reference) => reference.blockType === 'forge-lookup'));
  assert.ok(findFieldReferences(template, 'tier', layout).some((reference) => reference.property === 'rules.condition'));
});

test('Forge Lookup Condition Formula cannot refer to its own computed Text Field', () => {
  const template = createBlankTemplate('Lookup cycle prevention');
  const status = { key: 'status', label: 'Status', type: 'text', sample: '' };
  template.fields.push(status);
  const layout = createForgeLayout(template);
  assert.throws(() => setForgeLookupDefinition(layout, status, {
    sourceField: '',
    rules: [{
      id: 'cycle', operator: 'equals', value: '', conditionMode: 'formula',
      condition: '{status} > 0', output: 'Loop',
    }],
  }));
});

test('renaming Fields updates explicit and bare references in Forge Lookup Condition Formula', () => {
  const template = createBlankTemplate('Lookup rename');
  const status = { key: 'status', label: 'Status', type: 'text', sample: '' };
  template.fields.push(status);
  const layout = createForgeLayout(template);
  setForgeLookupDefinition(layout, status, {
    sourceField: '',
    rules: [{
      id: 'condition', operator: 'equals', value: '', conditionMode: 'formula',
      condition: '{currentFatigue} > fatigueMaximum && tier > 0', output: 'Danger',
    }],
  });
  renameForgeLookupFieldReferences(layout, 'currentFatigue', 'fatigueCurrent');
  renameForgeLookupFieldReferences(layout, 'fatigueMaximum', 'maximumFatigue');
  assert.equal(
    Object.values(layout.forgeLookups)[0].rules[0].condition,
    '{fatigueCurrent} > maximumFatigue && tier > 0',
  );
});

test('Forge Lookup definitions survive Forge layout serialization and parsing', () => {
  const template = createBlankTemplate('Serialization');
  const source = { key: 'fatigue', label: 'Fatigue', type: 'number', sample: 3 };
  const status = { key: 'status', label: 'Status', type: 'text', sample: '' };
  template.fields.push(source, status);
  const layout = createForgeLayout(template);
  setForgeLookupDefinition(layout, status, {
    sourceField: 'fatigue',
    rules: [
      { id: 'empty', operator: 'equals', value: '0', output: 'None' },
      {
        id: 'high', operator: 'greater-or-equal', value: '10',
        conditionMode: 'formula', condition: '{fatigue} >= {limit} && tier > 1', output: 'High',
      },
    ],
    fallback: 'Normal',
  });
  const parsed = parseForgeLayout(serializeForgeLayout(layout), template);
  assert.deepEqual(parsed.forgeLookups, layout.forgeLookups);
});
