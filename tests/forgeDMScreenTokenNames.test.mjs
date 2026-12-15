import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  changedForgeDMScreenTokenNameUpdates,
  snapshotForgeDMScreenTokenNames,
} from '../src/atlas/forgeDMScreenTokenNames.ts';

const tokens = {
  goblinA: { name: 'Goblin One', statblockName: 'Goblin', resources: { hp: { current: 8, max: 10 } } },
  goblinB: { name: 'Goblin Two', statblockName: 'Goblin', resources: { hp: { current: 4, max: 10 } } },
  goblinC: { name: '', statblockName: 'Goblin Scout' },
  goblinD: { name: '', statblockName: 'Goblin Veteran' },
};

test('snapshots only explicit per-instance Atlas token names with their linked statblock names', () => {
  assert.deepEqual(snapshotForgeDMScreenTokenNames(tokens, ['goblinA', 'goblinB', 'goblinC', 'goblinD']), [
    { tokenId: 'goblinA', name: 'Goblin One', statblockName: 'Goblin' },
    { tokenId: 'goblinB', name: 'Goblin Two', statblockName: 'Goblin' },
  ]);
});

test('restores custom names when Atlas copies the new statblock name onto token instances', () => {
  const snapshots = snapshotForgeDMScreenTokenNames(tokens, ['goblinA', 'goblinB', 'goblinC', 'goblinD']);
  const refreshed = {
    goblinA: { name: 'Goblin Boss', statblockName: 'Goblin Boss', resources: { hp: { current: 7, max: 10 } } },
    goblinB: { name: 'Goblin', statblockName: 'Goblin', resources: { hp: { current: 4, max: 10 } } },
    goblinC: { name: 'Goblin Boss', statblockName: 'Goblin Boss', resources: {} },
    goblinD: { statblockName: 'Goblin Boss', resources: {} },
  };
  assert.deepEqual(changedForgeDMScreenTokenNameUpdates(refreshed, snapshots), [
    { id: 'goblinA', changes: { name: 'Goblin One' } },
    { id: 'goblinB', changes: { name: 'Goblin Two' } },
  ]);
});

test('does not overwrite a fresh manual token rename made after the snapshot', () => {
  const snapshots = snapshotForgeDMScreenTokenNames(tokens, ['goblinA', 'goblinB']);
  const manuallyRenamed = {
    goblinA: { name: 'Goblin Chief', statblockName: 'Goblin' },
    goblinB: { name: 'Goblin Two', statblockName: 'Goblin' },
  };
  assert.deepEqual(changedForgeDMScreenTokenNameUpdates(manuallyRenamed, snapshots), []);
});

test('does not write names when unchanged, missing, or not explicitly customized', () => {
  const snapshots = snapshotForgeDMScreenTokenNames(tokens, ['goblinA', 'goblinB', 'goblinC']);
  assert.deepEqual(changedForgeDMScreenTokenNameUpdates(tokens, snapshots), []);
  assert.deepEqual(changedForgeDMScreenTokenNameUpdates({ goblinA: tokens.goblinA }, snapshots), []);
  assert.deepEqual(snapshotForgeDMScreenTokenNames({ goblin: { name: 'Goblin', statblockName: 'Goblin' } }, ['goblin']), []);
});

test('GM Screen Resource-only summaries never rewrite the linked statblock or token identity fields', async () => {
  const bridge = await readFile(new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(bridge, /renderForgeStatblockPreview|withAtlasTokenNamesPreserved|withPreservedTokenNames/);
  assert.match(bridge, /const tokenChanges: UnknownRecord = \{ resources: nextResources \}/);
  assert.doesNotMatch(bridge, /tokenChanges\.(name|statblockName)\s*=/);
  assert.match(bridge, /changes: tokenChanges/);
});

test('Atlas Resource updates patch only resources and never resend token names', async () => {
  const bridge = await readFile(new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url), 'utf8');
  assert.match(bridge, /const tokenChanges: UnknownRecord = \{ resources: nextResources \}/);
  assert.doesNotMatch(bridge, /tokenChanges\.name\s*=/);
  assert.doesNotMatch(bridge, /tokenChanges\.statblockName\s*=/);
  assert.match(bridge, /changes: tokenChanges/);
});
