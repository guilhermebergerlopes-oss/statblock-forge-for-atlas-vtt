import test from 'node:test';
import assert from 'node:assert/strict';
import {
  projectForgeDMScreenTokenResources,
  splitForgeDMScreenResourceChanges,
  forgeDMScreenPrivateResourceKey,
} from '../src/atlas/forgeDMScreenResourceModel.ts';
import { sampleWithTrackedNumberValues } from '../src/statblocks/trackedNumberDisplayModel.ts';
import { FORGE_RESOURCE_VALUES_KEY } from '../src/statblocks/forgeResourceValues.ts';
import { syncAtlasResourcesForToken } from '../src/atlas/atlasResourceTokenSyncModel.ts';

function template() {
  return {
    format: 'atlas-statblock-template',
    version: 1,
    id: 'shared-goblin',
    fields: [
      { key: 'hp', label: 'HP', type: 'number', tracks: { counts: 'down' } },
      { key: 'stamina', label: 'Stamina', type: 'number', tracks: { counts: 'down', max: 'staminaMax' } },
      { key: 'staminaMax', label: 'Stamina Max', type: 'number' },
      { key: 'focus', label: 'Focus', type: 'number', tracks: { counts: 'up' } },
    ],
    layout: { maxColumns: 2, blocks: [] },
  };
}

const resourceDefinitions = [
  { key: 'hp', name: 'HP', field: 'hp', direction: 'drains', color: '#22c55e', visibleToPlayers: false },
  { key: 'stamina-points', name: 'Stamina', field: 'staminaMax', direction: 'drains', color: '#dc2626', visibleToPlayers: false },
  { key: 'focus-points', name: 'Focus', field: 'focus', direction: 'fills', color: '#a855f7', visibleToPlayers: false },
];

const sharedData = {
  hp: 10,
  stamina: 10,
  staminaMax: 10,
  focus: 6,
  [FORGE_RESOURCE_VALUES_KEY]: { hp: 8, stamina: 9, focus: 2, unrelated: 4 },
};
const privateHp = forgeDMScreenPrivateResourceKey('hp');
const privateStamina = forgeDMScreenPrivateResourceKey('stamina');
const privateFocus = forgeDMScreenPrivateResourceKey('focus');

test('the GM Screen projects each selected token current Resource values onto the shared Forge template', () => {
  const projection = projectForgeDMScreenTokenResources(
    template(),
    sharedData,
    resourceDefinitions,
    {
      hp: { current: 3, max: 10 },
      'stamina-points': { current: 6, max: 10 },
      'focus-points': { current: 4, max: 6 },
    },
  );

  assert.equal(projection.data[FORGE_RESOURCE_VALUES_KEY].hp, 3);
  assert.equal(projection.data.stamina, 6);
  assert.equal(projection.data[FORGE_RESOURCE_VALUES_KEY].focus, 4);
  assert.equal(sharedData[FORGE_RESOURCE_VALUES_KEY].hp, 8, 'the shared source note is not mutated');
  assert.deepEqual(projection.bindings.map(({ fieldKey, resourceKey, storage }) => ({ fieldKey, resourceKey, storage })), [
    { fieldKey: 'hp', resourceKey: privateHp, storage: 'resource-values' },
    { fieldKey: 'stamina', resourceKey: privateStamina, storage: 'field-value' },
    { fieldKey: 'focus', resourceKey: privateFocus, storage: 'resource-values' },
  ]);
  assert.deepEqual(projection.bindings.map((binding) => binding.atlasResourceKey), ['hp', 'stamina-points', 'focus-points']);
});

test('per-token tracked values flow into the shared Pattern and Formula sample pipeline', () => {
  const projection = projectForgeDMScreenTokenResources(
    template(), sharedData, resourceDefinitions,
    { hp: { current: 3, max: 10 }, 'stamina-points': { current: 6, max: 10 }, 'focus-points': { current: 4, max: 6 } },
  );
  const sample = sampleWithTrackedNumberValues(
    projection.data,
    template().fields,
    (field) => typeof projection.data[field.key] === 'number' ? projection.data[field.key] : null,
  );
  assert.equal(sample.hp, 3);
  assert.equal(sample.stamina, 6);
  assert.equal(sample.focus, 4);
  assert.equal(sample.staminaMax, 10);
});

test('renderer changes are split so token Resources never overwrite shared statblock values', () => {
  const projection = projectForgeDMScreenTokenResources(
    template(), sharedData, resourceDefinitions,
    { hp: { current: 3, max: 10 }, 'stamina-points': { current: 6, max: 10 }, 'focus-points': { current: 4, max: 6 } },
  );
  const split = splitForgeDMScreenResourceChanges({
    [FORGE_RESOURCE_VALUES_KEY]: { hp: 2, focus: 5, unrelated: 1 },
    stamina: 4,
  }, projection.bindings, projection.values);

  assert.deepEqual(split.tokenValues, {
    [privateHp]: { current: 2, max: 10 },
    [privateFocus]: { current: 5, max: 6 },
    [privateStamina]: { current: 4, max: 10 },
    hp: { current: 2, max: 10 },
    'focus-points': { current: 5, max: 6 },
    'stamina-points': { current: 4, max: 10 },
  });
  assert.deepEqual(split.statblockValues, {
    [FORGE_RESOURCE_VALUES_KEY]: { unrelated: 1 },
  });
});

test('changes to a shared maximum remain on the statblock instead of a token Resource', () => {
  const projection = projectForgeDMScreenTokenResources(
    template(), sharedData, resourceDefinitions,
    { hp: { current: 3, max: 10 }, 'stamina-points': { current: 6, max: 10 }, 'focus-points': { current: 4, max: 6 } },
  );
  const split = splitForgeDMScreenResourceChanges({ hp: 12, staminaMax: 12 }, projection.bindings, projection.values);
  assert.deepEqual(split.tokenValues, {});
  assert.deepEqual(split.statblockValues, { hp: 12, staminaMax: 12 });
});

test('every Forge Track gets per-token storage even when Atlas has no matching Resource definition', () => {
  const projectedA = projectForgeDMScreenTokenResources(template(), sharedData, [], {});
  const projectedB = projectForgeDMScreenTokenResources(template(), sharedData, [], {
    [forgeDMScreenPrivateResourceKey('hp')]: { current: 5, max: 10 },
    [forgeDMScreenPrivateResourceKey('stamina')]: { current: 2, max: 10 },
    [forgeDMScreenPrivateResourceKey('focus')]: { current: 4, max: 6 },
  });

  assert.equal(projectedA.bindings.length, 3);
  assert.equal(projectedA.values[forgeDMScreenPrivateResourceKey('hp')].current, 8, 'legacy shared current is used only as the initial token value');
  assert.equal(projectedB.data[FORGE_RESOURCE_VALUES_KEY].hp, 5);
  assert.equal(projectedB.data.stamina, 2);
  assert.equal(projectedB.data[FORGE_RESOURCE_VALUES_KEY].focus, 4);
  assert.equal(projectedA.data[FORGE_RESOURCE_VALUES_KEY].hp, 8);
  assert.equal(projectedA.data.stamina, 10);
});

test('Forge per-token values take precedence over shared or stale Atlas Resource mirrors', () => {
  const privateKey = forgeDMScreenPrivateResourceKey('hp');
  const fromAtlas = projectForgeDMScreenTokenResources(template(), sharedData, resourceDefinitions, {
    hp: { current: 4, max: 10 },
    [privateKey]: { current: 7, max: 10 },
  });
  assert.equal(fromAtlas.data[FORGE_RESOURCE_VALUES_KEY].hp, 7, 'the Forge per-token store is authoritative when it exists');
  const split = splitForgeDMScreenResourceChanges(
    { [FORGE_RESOURCE_VALUES_KEY]: { hp: 2 } },
    fromAtlas.bindings,
    fromAtlas.values,
  );
  assert.deepEqual(split.tokenValues[privateKey], { current: 2, max: 10 });
  assert.deepEqual(split.tokenValues.hp, { current: 2, max: 10 }, 'the matching Atlas Resource receives a per-token mirror');
});

test('unmapped Forge Tracks save only to their selected token and leave shared data untouched', async () => {
  const projection = projectForgeDMScreenTokenResources(template(), sharedData, [], {});
  const split = splitForgeDMScreenResourceChanges({
    [FORGE_RESOURCE_VALUES_KEY]: { hp: 3, focus: 1, unrelated: 2 },
    stamina: 6,
  }, projection.bindings, projection.values);

  assert.deepEqual(split.tokenValues, {
    [privateHp]: { current: 3, max: 10 },
    [privateStamina]: { current: 6, max: 10 },
    [privateFocus]: { current: 1, max: 6 },
  });
  assert.deepEqual(split.statblockValues, {
    [FORGE_RESOURCE_VALUES_KEY]: { unrelated: 2 },
  });
});


test('Atlas Resource synchronization preserves Forge-only per-token resource keys', () => {
  const privateHp = forgeDMScreenPrivateResourceKey('hp');
  const privateFocus = forgeDMScreenPrivateResourceKey('focus');
  const result = syncAtlasResourcesForToken({
    resources: {
      [privateHp]: { current: 4, max: 10 },
      [privateFocus]: { current: 2, max: 6 },
    },
  }, new Map());

  assert.equal(result.resources[privateHp].current, 4);
  assert.equal(result.resources[privateFocus].current, 2);
  assert.equal(result.changed, false);
});
