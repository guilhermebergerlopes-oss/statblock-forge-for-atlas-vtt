import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('shared Dice Roll Together results preserve Post-Roll evaluations for the Forge result modal', async () => {
  const api = await readFile(new URL('../src/integration/diceRollTogetherApi.ts', import.meta.url), 'utf8');
  const resultType = await readFile(new URL('../src/statblocks/atlasOffMapDiceRoller.ts', import.meta.url), 'utf8');
  assert.match(api, /postRoll\?: ForgePostRollPresentation/);
  assert.match(api, /postRoll: sanitizePostRollPresentation\(request\.result\.postRoll, request\.result\.rolls\.length\)/);
  assert.match(resultType, /readonly postRoll\?: ForgePostRollPresentation/);
});

test('Forge result modal shows successes and a collapsed per-rule breakdown', async () => {
  const modal = await readFile(new URL('../src/views/ForgeDiceRollResultModal.ts', import.meta.url), 'utf8');
  assert.match(modal, /this\.result\.postRoll/);
  assert.match(modal, /Post-Roll successes/);
  assert.match(modal, /node\('section', 'statblock-forge__dice-roll-postroll-rules'\)/);
  assert.match(modal, /node\('details', 'statblock-forge__dice-roll-postroll-rule'\)/);
  assert.match(modal, /rule\.selectedDiceIndices/);
  assert.match(modal, /rule\.modifications/);
});

test('Forge result modal renders template-defined dice classifications with their configured colors', async () => {
  const modal = await readFile(new URL('../src/views/ForgeDiceRollResultModal.ts', import.meta.url), 'utf8');
  const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const api = await readFile(new URL('../src/integration/diceRollTogetherApi.ts', import.meta.url), 'utf8');
  assert.match(modal, /is-postroll-custom-classification/);
  assert.match(modal, /classification\.label/);
  assert.match(modal, /classification\.color/);
  const editor = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(editor, /Visual classification priority \(-100 to 100\)/);
  assert.match(modal, /is-custom/);
  assert.match(styles, /statblock-forge__dice-roll-die\.is-postroll-custom-classification/);
  assert.match(styles, /forge-postroll-classification-color/);
  assert.match(api, /rule\.visualClassification\.label/);
  assert.match(api, /rule\.visualClassification\.color/);
  assert.match(api, /rule\.visualClassification\.priority/);
});

test('Post-Roll presentation preserves logical groups and renders each group independently', async () => {
  const resultType = await readFile(new URL('../src/statblocks/atlasOffMapDiceRoller.ts', import.meta.url), 'utf8');
  const links = await readFile(new URL('../src/render/statblockDiceLinks.ts', import.meta.url), 'utf8');
  const modal = await readFile(new URL('../src/views/ForgeDiceRollResultModal.ts', import.meta.url), 'utf8');
  const api = await readFile(new URL('../src/integration/diceRollTogetherApi.ts', import.meta.url), 'utf8');
  const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

  assert.match(resultType, /readonly groups\?: readonly \(readonly number\[\]\)\[\]\;/);
  assert.match(links, /groups: rule\.groups\.map\(\(group\) => \[\.\.\.group\]\)/);
  assert.match(api, /const groups = rule\.groups\?\.map/);
  assert.match(api, /\.\.\.\(groups\?\.length \? \{ groups \} : \{\}\)/);
  assert.match(modal, /const logicalGroups = \(rule\.groups \?\? \[\]\)/);
  assert.match(modal, /logicalGroups\.forEach\(\(group, groupIndex\)/);
  assert.match(modal, /statblock-forge__dice-roll-postroll-group-dice/);
  assert.match(styles, /statblock-forge__dice-roll-postroll-group \{/);
});

test('matching sets retain one independent group per completed set', async () => {
  const { evaluatePostRollRules } = await import('../src/statblocks/postRollRules.ts');
  const rolls = Array.from({ length: 4 }, () => ({ die: 'd10', value: 10, max: 10 }));
  const evaluation = evaluatePostRollRules(rolls, [{
    id: 'matching-pairs', type: 'matching-sets', consumeDice: false,
    matchSize: 2, face: null, successesPerSet: 2,
  }]);

  assert.deepEqual(evaluation.rules[0].selectedDiceIndices, [0, 1, 2, 3]);
  assert.deepEqual(evaluation.rules[0].groups, [[0, 1], [2, 3]]);
});
