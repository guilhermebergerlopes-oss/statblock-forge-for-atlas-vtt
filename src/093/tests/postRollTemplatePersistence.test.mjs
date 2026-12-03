import test from 'node:test';
import assert from 'node:assert/strict';
import { createForgeLayout } from '../src/templates/forgeTemplate.ts';
import { parseTemplateFileText, serializeForgeTemplateFile } from '../src/templates/forgeFileFormat.ts';
import { isPostRollDieGroups, isPostRollRules } from '../src/statblocks/postRollRules.ts';

const postRollGroups = [
  { id: 'high-dice', name: 'High Dice', filter: { minValue: 8 } },
];

const postRollRules = [
  {
    id: 'classify', type: 'critical-outcomes',
    criticalSuccessWhen: { operator: '=', value: 10 },
    successWhen: { operator: '>=', value: 7 },
    failureWhen: { operator: '<=', value: 3 },
    criticalFailureWhen: { operator: '=', value: 1 },
    criticalSuccessesPerDie: 2, successesPerDie: 1,
    failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2,
  },
  {
    id: 'convert', type: 'result-modifier', targetRuleId: 'classify',
    operation: 'convert-outcomes', fromOutcome: 'success', toOutcome: 'critical-success',
    count: 1, selection: 'highest-value', priority: 10,
  },
  {
    id: 'group-bonus', type: 'result-modifier', targetRuleId: 'classify',
    operation: 'add', value: { expression: 'groupOutcomeCount("high-dice", "classify", "critical-success")' },
  },
];

function makeTemplate(rules = postRollRules, groups = postRollGroups) {
  return {
    format: 'atlas-statblock-template',
    version: 1,
    id: 'post-roll-template-compat',
    fields: [{
      key: 'attack', label: 'Attack', type: 'dice', diceFormula: '4d10',
      postRollRules: structuredClone(rules), postRollGroups: structuredClone(groups),
    }],
    layout: { maxColumns: 12, blocks: [] },
    recovery: [],
  };
}

test('Forge Template file round-trip preserves advanced Dice Field rules, groups and reusable presets', () => {
  assert.equal(isPostRollDieGroups(postRollGroups), true);
  assert.equal(isPostRollRules(postRollRules, postRollGroups), true);
  const template = makeTemplate();
  const layout = createForgeLayout(template);
  layout.postRollPresets = [{
    id: 'portable-rules', name: 'Portable Rules',
    rules: structuredClone(postRollRules), groups: structuredClone(postRollGroups),
  }];

  const savedText = serializeForgeTemplateFile(template, layout);
  const reopened = parseTemplateFileText(savedText, 'forgetemplate');

  assert.equal(reopened.fileFormat, 'forge');
  assert.equal(reopened.canOverwrite, true);
  assert.deepEqual(reopened.template.fields[0].postRollRules, postRollRules);
  assert.deepEqual(reopened.template.fields[0].postRollGroups, postRollGroups);
  assert.deepEqual(reopened.layout.postRollPresets, layout.postRollPresets);
  assert.equal(isPostRollRules(reopened.template.fields[0].postRollRules, reopened.template.fields[0].postRollGroups), true);
});

test('legacy Atlas Template imports without Post-Roll properties remain valid and untouched', () => {
  const legacy = makeTemplate();
  delete legacy.fields[0].postRollRules;
  delete legacy.fields[0].postRollGroups;
  const imported = parseTemplateFileText(JSON.stringify(legacy), 'atlastemplate');

  assert.equal(imported.fileFormat, 'atlas');
  assert.equal(imported.canOverwrite, false);
  assert.equal('postRollRules' in imported.template.fields[0], false);
  assert.equal('postRollGroups' in imported.template.fields[0], false);
  assert.equal(isPostRollRules(imported.template.fields[0].postRollRules ?? []), true);
});

test('trusted GM contract forwards exact Post-Roll configuration and fingerprints it', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/integration/diceRollTogetherApi.ts', import.meta.url), 'utf8');
  const builder = source.slice(source.indexOf('private async buildTemplateRollContract'), source.indexOf('private async resolveTemplateDiceSet'));
  assert.match(builder, /field\.postRollGroups !== undefined && !isPostRollDieGroups\(field\.postRollGroups\)/);
  assert.match(builder, /field\.postRollRules !== undefined && !isPostRollRules\(field\.postRollRules, field\.postRollGroups \?\? \[\]\)/);
  assert.match(builder, /postRollRules: clone\(field\.postRollRules\)/);
  assert.match(builder, /postRollGroups: clone\(field\.postRollGroups\)/);
  assert.match(builder, /diceFields: contract\.diceFields/);
});

test('invalid Post-Roll configurations are rejected before trusted execution', () => {
  const invalidRules = structuredClone(postRollRules);
  invalidRules[1].targetRuleId = 'missing-rule';
  assert.equal(isPostRollRules(invalidRules, postRollGroups), false);
});
