import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePostRollRules, getBuiltInPostRollRulePresets, isPostRollRules, normalizePostRollRulePresets } from '../src/statblocks/postRollRules.ts';
import { createForgeLayout, parseForgeLayout, serializeForgeLayout } from '../src/templates/forgeTemplate.ts';

const rules = [
  { id: 'success', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1, consumeDice: true },
  { id: 'raises', type: 'total-threshold', target: { ruleResult: 'success' }, step: 2, successesPerStep: 1 },
];

test('Post-Roll presets validate rule order and clone nested rule references', () => {
  const presets = normalizePostRollRulePresets([{ id: 'custom-raises', name: 'Raises', rules }]);
  assert.equal(presets.length, 1);
  assert.deepEqual(presets[0].rules, rules);
  const clone = clonePostRollRules(presets[0].rules);
  clone[0].consumeDice = false;
  assert.equal(presets[0].rules[0].consumeDice, true);
});

test('Post-Roll preset normalization rejects invalid, duplicate and empty presets', () => {
  const normalized = normalizePostRollRulePresets([
    { id: 'one', name: 'Successes', rules },
    { id: 'two', name: 'successes', rules },
    { id: 'bad', name: 'Bad reference', rules: [{ id: 'later', type: 'success-count', when: { operator: '>=', value: { ruleResult: 'missing' } }, successesPerDie: 1 }] },
    { id: 'empty', name: 'Empty', rules: [] },
  ]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].name, 'Successes');
});

test('built-in Post-Roll patterns are generic, editable and valid for the shared execution contract', () => {
  const presets = getBuiltInPostRollRulePresets();
  assert.equal(presets.length, 12);
  assert.equal(new Set(presets.map((preset) => preset.id)).size, presets.length);
  for (const preset of presets) {
    assert.ok(preset.name.length > 0);
    assert.ok(preset.description.length > 0);
    assert.ok(isPostRollRules(preset.rules), `${preset.name} must validate`);
  }
  const first = presets[0];
  first.rules[0].consumeDice = true;
  assert.equal(getBuiltInPostRollRulePresets()[0].rules[0].consumeDice, false, 'each call must return fresh editable rules');
});

test('Forge layout sidecar persists reusable Post-Roll presets', () => {
  const template = {
    format: 'atlas-statblock-template', version: 1, id: 'template-post-roll',
    fields: [{ key: 'attack', label: 'Attack', type: 'dice' }],
    layout: { maxColumns: 12, blocks: [] },
  };
  const layout = createForgeLayout(template);
  layout.postRollPresets = [{ id: 'custom-raises', name: 'Raises', rules }];
  const restored = parseForgeLayout(serializeForgeLayout(layout), template);
  assert.deepEqual(restored.postRollPresets, layout.postRollPresets);
});

test('Dice Field editor exposes reusable preset load, save and delete actions', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  for (const label of ['Reusable rule presets', 'Apply preset', 'Save / update preset', 'Delete preset']) {
    assert.ok(source.includes(label), `missing Post-Roll preset control: ${label}`);
  }
  assert.match(source, /layout\.postRollPresets/);
  assert.match(source, /clonePostRollRules\(preset\.rules, preset\.groups \?\? \[\]\)/);
});

test('Dice Field editor exposes built-in generic rule patterns without system-specific labels', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  for (const label of ['Built-in rule patterns', 'Choose a rule pattern', 'Apply built-in pattern', 'getBuiltInPostRollRulePresets']) {
    assert.ok(source.includes(label), `missing generic pattern control: ${label}`);
  }
  assert.match(source, /clonePostRollRules\(selected\.rules\)/);
});
