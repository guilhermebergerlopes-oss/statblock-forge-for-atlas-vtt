import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activeForgeBoxCount,
  advanceForgeBoxStage,
  boxClickStageCount,
  boxStageColors,
  defaultBoxStageColor,
  forgeBoxStageStates,
  independentBoxesEnabled,
  setForgeBoxStageStates,
  FORGE_BOX_STATES_KEY,
} from '../src/statblocks/forgeBoxStageModel.ts';

const track = (overrides = {}) => ({ id: 'hp-track', type: 'track', ...overrides });

test('Number Boxes cycle through configured click stages and clear after the last stage', () => {
  let states = [0, 0, 0];
  states = advanceForgeBoxStage(states, 0, 2, true);
  assert.deepEqual(states, [1, 0, 0]);
  states = advanceForgeBoxStage(states, 0, 2, true);
  assert.deepEqual(states, [2, 0, 0]);
  states = advanceForgeBoxStage(states, 0, 2, true);
  assert.deepEqual(states, [0, 0, 0]);
  assert.equal(activeForgeBoxCount(states), 0);
});

test('progressive Boxes fill earlier boxes and clear later boxes', () => {
  const states = advanceForgeBoxStage([1, 0, 1, 1], 2, 2, false);
  assert.deepEqual(states, [2, 2, 2, 0]);
  assert.equal(activeForgeBoxCount(states), 3);
});

test('independent Boxes change only the clicked box', () => {
  const previous = [0, 2, 1, 0];
  const states = advanceForgeBoxStage(previous, 0, 2, true);
  assert.deepEqual(states, [1, 2, 1, 0]);
  assert.deepEqual(previous, [0, 2, 1, 0]);
});

test('legacy Number values become fully marked boxes until stage metadata exists', () => {
  assert.deepEqual(forgeBoxStageStates({}, 'hp-track', 4, 2, 2), [2, 2, 0, 0]);
});

test('stored stage metadata is reconciled with externally changed numeric counts', () => {
  const data = { [FORGE_BOX_STATES_KEY]: { 'hp-track': [1, 2, 1, 0] } };
  assert.deepEqual(forgeBoxStageStates(data, 'hp-track', 4, 2, 3), [1, 2, 1, 0]);
  assert.deepEqual(forgeBoxStageStates(data, 'hp-track', 4, 2, 2), [1, 2, 0, 0]);
  assert.deepEqual(forgeBoxStageStates(data, 'hp-track', 4, 2, 4), [1, 2, 1, 2]);
});

test('stage configuration is clamped and defaults to one stage for old templates', () => {
  assert.equal(boxClickStageCount(track()), 1);
  assert.equal(boxClickStageCount(track({ boxClickStages: 2.9 })), 2);
  assert.equal(boxClickStageCount(track({ boxClickStages: 99 })), 10);
  assert.equal(independentBoxesEnabled(track()), false);
  assert.equal(independentBoxesEnabled(track({ independentBoxes: true })), true);
});

test('stage palette defaults to yellow then red and accepts per-stage colors', () => {
  assert.equal(defaultBoxStageColor(0), '#eab308');
  assert.equal(defaultBoxStageColor(1), '#ef4444');
  assert.deepEqual(boxStageColors(track({ boxClickStages: 2 })), ['#eab308', '#ef4444']);
  assert.deepEqual(boxStageColors(track({ boxClickStages: 2, boxStageColors: ['#ffff00', 'invalid'] })), ['#ffff00', '#ef4444']);
});

test('stage states are stored under the stable Track ID without replacing other Tracks', () => {
  const data = { [FORGE_BOX_STATES_KEY]: { 'mana-track': [2, 0] } };
  assert.equal(setForgeBoxStageStates(data, 'hp-track', [1, 2, 0]), true);
  assert.deepEqual(data[FORGE_BOX_STATES_KEY], {
    'mana-track': [2, 0],
    'hp-track': [1, 2, 0],
  });
  assert.equal(setForgeBoxStageStates(data, 'hp-track', [11]), false);
});

test('Box stage metadata survives the renderer data binding without becoming a visible Field', async () => {
  const { forgeRestDataWithResources } = await import('../src/statblocks/forgeResourceValues.ts');
  const { bindStatblockData } = await import('../src/render/statblockDataModel.ts');
  const source = {
    hp: 2,
    [FORGE_BOX_STATES_KEY]: { 'hp-track': [1, 2, 0] },
  };
  const template = {
    format: 'atlas-statblock-template', version: 1, id: 'test',
    fields: [{ key: 'hp', label: 'HP', type: 'number' }],
    layout: { maxColumns: 1, blocks: [] },
  };
  const binding = bindStatblockData(template, source);
  const renderData = forgeRestDataWithResources(binding.data, source);
  assert.deepEqual(renderData[FORGE_BOX_STATES_KEY], source[FORGE_BOX_STATES_KEY]);
  assert.equal(binding.ignoredKeys.includes(FORGE_BOX_STATES_KEY), false);
});

test('Atlas token preview keeps shared Box stages in frontmatter and routes mapped Resources to the selected token', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/atlas/atlasForgePreviewRenderer.ts', import.meta.url), 'utf8');
  assert.match(source, /const persistFieldValues = \(values: Record<string, unknown>\)/);
  assert.match(source, /splitForgeDMScreenResourceChanges\(values, projectionAtChange\.bindings, projectionAtChange\.values\)/);
  assert.match(source, /for \(const \[fieldKey, value\] of Object\.entries\(sharedValues\)\)\s*\{[\s\S]*?frontmatter\[fieldKey\] = projected\[fieldKey\]/);
  assert.match(source, /onFieldValuesChange: \(values\) => persistFieldValues\(values\)/);
  const bridge = await readFile(new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url), 'utf8');
  assert.match(bridge, /const tokenChanges: UnknownRecord = \{ resources: nextResources \}/);
  assert.match(bridge, /changes: tokenChanges/);
});


test('multi-stage Track redraw subscribes to stage metadata when active-box count does not change', async () => {
  const previous = [1, 0];
  const next = advanceForgeBoxStage(previous, 0, 2, true);
  assert.deepEqual(next, [2, 0]);
  assert.equal(activeForgeBoxCount(next), activeForgeBoxCount(previous));

  const { readFile } = await import('node:fs/promises');
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  assert.match(
    renderer,
    /if \(usesAdvancedBoxStates\) trackDependencies\.add\(FORGE_BOX_STATES_KEY\);/,
    'the Track must subscribe to stage metadata, not only the numeric active-box count',
  );
});
