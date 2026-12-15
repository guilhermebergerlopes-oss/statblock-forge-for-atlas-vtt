import test from 'node:test';
import assert from 'node:assert/strict';
import { groupForgeDMScreenTokens } from '../src/atlas/forgeDMScreenModel.ts';
import { readFile } from 'node:fs/promises';

const resource = (current, max = 10) => ({ current, max });

test('tokens linked to one statblock keep separate Atlas Resource values in the group model', () => {
  const groups = groupForgeDMScreenTokens({
    goblinA: { kind: 'token', name: 'Goblin A', statblockPath: 'Goblin.md', resources: { hp: resource(8), stress: resource(2, 6) } },
    goblinB: { kind: 'token', name: 'Goblin B', statblockPath: 'Goblin.md', resources: { hp: resource(3), stress: resource(5, 6) } },
  }, () => true);

  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].tokens.map((token) => token.id), ['goblinA', 'goblinB']);
  assert.deepEqual(groups[0].tokens[0].resources.hp, resource(8));
  assert.deepEqual(groups[0].tokens[1].resources.hp, resource(3));
  assert.deepEqual(groups[0].tokens[0].resources.stress, resource(2, 6));
  assert.deepEqual(groups[0].tokens[1].resources.stress, resource(5, 6));
});

test('the GM Screen creates a separate editable Resource summary for every token in a shared statblock group', async () => {
  const bridge = await readFile(new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url), 'utf8');
  assert.match(bridge, /tokenPanels:\s*Map<string, ForgeDMScreenTokenPanel>/);
  assert.match(bridge, /element\.dataset\.tokenId = token\.id/);
  assert.match(bridge, /updateTokenResourceSummary\(\s*card,\s*token,\s*tokenValues/);
  assert.match(bridge, /tokenResourceChangeHandler\(card, plugin, context, mapPath, token\)/);
  assert.match(bridge, /persistAtlasTokenResources\(plugin, context, mapPath, token\.id, changes\)/);
});

test('per-token Resource controls support minus, plus and direct numeric editing', async () => {
  const bridge = await readFile(new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url), 'utf8');
  assert.match(bridge, /decrease\.textContent = '−'/);
  assert.match(bridge, /increase\.textContent = '\+'/);
  assert.match(bridge, /current\.type = 'number'/);
  assert.match(bridge, /current\.addEventListener\('change'/);
  assert.match(bridge, /Math\.trunc\(nextValue\)/);
});

test('the Resources summary does not mount a Forge statblock renderer or shared token selector', async () => {
  const bridge = await readFile(new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(bridge, /renderForgeStatblockPreview|dm-screen-token-select|renderHost/);
  assert.match(bridge, /wrapper\.append\(resourceSummary\)/);
});

test('the generated stylesheet contains controls for direct Resource editing', async () => {
  const stylesheet = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const compiler = await readFile(new URL('../scripts/compile-styles.mjs', import.meta.url), 'utf8');
  assert.match(stylesheet, /BEGIN GENERATED FORGE DM SCREEN STYLES/);
  assert.match(stylesheet, /\.statblock-forge__dm-screen-resource-step/);
  assert.match(stylesheet, /\.statblock-forge__dm-screen-resource-current/);
  assert.match(compiler, /sourcePath: 'src\/styles\/dm-screen\.scss'/);
});
