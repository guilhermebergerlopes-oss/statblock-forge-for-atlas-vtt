import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyForgeDMScreenTokenResourceStore,
  mergeForgeDMScreenTokenResources,
  readForgeDMScreenTokenResources,
  readForgeDMScreenTokenResourceStore,
  updateForgeDMScreenTokenResources,
} from '../src/atlas/forgeDMScreenTokenResourceStore.ts';
import { forgeDMScreenPrivateResourceKey } from '../src/atlas/forgeDMScreenResourceModel.ts';

const hp = forgeDMScreenPrivateResourceKey('hp');
const stress = forgeDMScreenPrivateResourceKey('stress');

test('Forge-only Resources persist independently for tokens sharing one statblock', () => {
  let store = emptyForgeDMScreenTokenResourceStore();
  store = updateForgeDMScreenTokenResources(store, 'Maps/Encounter.md', 'goblin-a', {
    [hp]: { current: 3, max: 10 },
    [stress]: { current: 1, max: 6 },
  });
  store = updateForgeDMScreenTokenResources(store, 'Maps/Encounter.md', 'goblin-b', {
    [hp]: { current: 8, max: 10 },
    [stress]: { current: 4, max: 6 },
  });

  assert.equal(readForgeDMScreenTokenResources(store, 'Maps/Encounter.md', 'goblin-a')[hp].current, 3);
  assert.equal(readForgeDMScreenTokenResources(store, 'Maps/Encounter.md', 'goblin-b')[hp].current, 8);
  assert.equal(readForgeDMScreenTokenResources(store, 'Maps/Encounter.md', 'goblin-a')[stress].current, 1);
  assert.equal(readForgeDMScreenTokenResources(store, 'Maps/Encounter.md', 'goblin-b')[stress].current, 4);
});

test('Forge-only Resources are separated by map and token ID', () => {
  let store = emptyForgeDMScreenTokenResourceStore();
  store = updateForgeDMScreenTokenResources(store, 'Maps/First.md', 'same-id', { [hp]: { current: 2, max: 10 } });
  store = updateForgeDMScreenTokenResources(store, 'Maps/Second.md', 'same-id', { [hp]: { current: 7, max: 10 } });
  assert.equal(readForgeDMScreenTokenResources(store, 'Maps/First.md', 'same-id')[hp].current, 2);
  assert.equal(readForgeDMScreenTokenResources(store, 'Maps/Second.md', 'same-id')[hp].current, 7);
});

test('the persisted store validates values and drops non-private Atlas resource keys', () => {
  const store = readForgeDMScreenTokenResourceStore({
    version: 1,
    maps: {
      'Maps/Encounter.md': {
        'goblin-a': {
          [hp]: { current: 14, max: 10 },
          hp: { current: 4, max: 10 },
          [stress]: { current: -2, max: 6 },
          broken: { current: 'x', max: 6 },
        },
      },
    },
  });
  const values = readForgeDMScreenTokenResources(store, 'Maps/Encounter.md', 'goblin-a');
  assert.deepEqual(values[hp], { current: 10, max: 10 });
  assert.deepEqual(values[stress], { current: 0, max: 6 });
  assert.equal(values.hp, undefined);
  assert.equal(values.broken, undefined);
});

test('Forge-only values override only their own keys while native Atlas Resources remain intact', () => {
  const merged = mergeForgeDMScreenTokenResources(
    { hp: { current: 4, max: 10 }, mana: { current: 2, max: 4 }, [hp]: { current: 9, max: 10 } },
    { [hp]: { current: 3, max: 10 } },
  );
  assert.deepEqual(merged, {
    hp: { current: 4, max: 10 },
    mana: { current: 2, max: 4 },
    [hp]: { current: 3, max: 10 },
  });
});
