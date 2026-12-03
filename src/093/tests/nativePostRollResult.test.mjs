import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('native Forge statblock roll evaluates the Dice Field Post-Roll pipeline from current sheet values', async () => {
  const source = await read('../src/render/statblockDiceLinks.ts');
  assert.match(source, /async function evaluateNativePostRoll\(/);
  assert.match(source, /loadStatblockSource\(app, file, template\)/);
  assert.match(source, /resolveDisplayedNumericFieldValues\(/);
  assert.match(source, /evaluatePostRollRules\(\s*rolls,\s*field\.postRollRules as PostRollRule\[\],\s*groups,\s*fieldValues,/);
  assert.match(source, /evaluateNativePostRoll\(\s*options\.app, options\.template, options\.statblockPath, forgeFieldKey, details\.rolls,/);
});

test('Atlas-native results are normalized into Forge die details so Post-Roll can render beside Atlas output', async () => {
  const source = await read('../src/statblocks/atlasRestDiceTool.ts');
  const links = await read('../src/render/statblockDiceLinks.ts');
  const modal = await read('../src/views/ForgeDiceRollResultModal.ts');
  assert.match(source, /function rolledDiceFromAtlasResult\(/);
  assert.match(source, /detailsFromAtlasResult\(result, formula, effectiveSet, rollSource, effectiveAdvantage\)/);
  assert.match(source, /details\?: ForgeOffMapDiceRollResult/);
  assert.match(links, /const summaryOnly = attempt\.engine === 'atlas'/);
  assert.match(links, /new ForgeDiceRollResultModal\([\s\S]*?summaryOnly/);
  assert.match(modal, /this\.summaryOnly \? label\('Post-Roll result'/);
});

test('Atlas companion summary omits duplicate base dice while retaining the native Forge Post-Roll breakdown', async () => {
  const modal = await read('../src/views/ForgeDiceRollResultModal.ts');
  assert.match(modal, /for \(const die of this\.summaryOnly \? \[\] : this\.result\.rolls\)/);
  assert.match(modal, /if \(!this\.summaryOnly\) \{[\s\S]*?const total = node\(/);
  assert.match(modal, /if \(this\.result\.postRoll\) \{/);
  assert.match(modal, /statblock-forge__dice-roll-postroll-rules/);
  assert.match(modal, /Die decisions/);
  assert.match(modal, /item\.outcome/);
});


test('dice highlight variants use configurable rule labels and colors, not rule or group names', async () => {
  const modal = await read('../src/views/ForgeDiceRollResultModal.ts');
  const links = await read('../src/render/statblockDiceLinks.ts');
  const rules = await read('../src/statblocks/postRollRules.ts');
  assert.match(modal, /rule\.visualClassification/);
  assert.match(modal, /visualClassificationByDie\.set/);
  assert.match(modal, /forge-postroll-classification-color/);
  assert.doesNotMatch(modal, /groupName\.includes\(/);
  assert.match(links, /rule\.visualClassification \? \{ visualClassification: \{ \.\.\.rule\.visualClassification \} \} : \{\}/);
  assert.match(rules, /visualClassification\?: PostRollVisualClassification/);
  assert.match(rules, /isPostRollVisualClassification\(raw\.visualClassification\)/);
});
