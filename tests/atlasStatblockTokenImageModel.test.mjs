import test from 'node:test';
import assert from 'node:assert/strict';
import { linkedAtlasTokenImagePathForStatblock } from '../src/atlas/atlasStatblockTokenImageModel.ts';

const target = 'Bestiary/Wolf.md';

 test('prefers the selected linked token art for the current statblock', () => {
  assert.equal(linkedAtlasTokenImagePathForStatblock(target,
    [{ resolvedStatblockPath: target, imagePath: 'Tokens/Selected.png' }],
    [{ resolvedStatblockPath: target, imagePath: 'Tokens/Other.png' }]),
  'Tokens/Selected.png');
});

test('falls back to the first linked token when no matching token is selected', () => {
  assert.equal(linkedAtlasTokenImagePathForStatblock(target, [], [
    { resolvedStatblockPath: 'Bestiary/Bear.md', imagePath: 'Tokens/Bear.png' },
    { resolvedStatblockPath: target, imagePath: 'Tokens/Wolf.png' },
  ]), 'Tokens/Wolf.png');
});

test('ignores tokens linked to another statblock and tokens without artwork', () => {
  assert.equal(linkedAtlasTokenImagePathForStatblock(target, [
    { resolvedStatblockPath: target, imagePath: '' },
    { resolvedStatblockPath: 'Bestiary/Bear.md', imagePath: 'Tokens/Bear.png' },
  ], [
    { resolvedStatblockPath: 'Bestiary/Bear.md', imagePath: 'Tokens/Bear.png' },
  ]), null);
});

test('returns null for an empty statblock path', () => {
  assert.equal(linkedAtlasTokenImagePathForStatblock(' ', [], [
    { resolvedStatblockPath: target, imagePath: 'Tokens/Wolf.png' },
  ]), null);
});

test('uses Atlas TokenAsset link metadata to identify the source statblock', async () => {
  const { readAtlasTokenStateFromContext } = await import('../src/atlas/atlasTokenStateReader.ts');
  const snapshot = readAtlasTokenStateFromContext({
    atlasStore: {
      getState: () => ({
        mapPath: 'Maps/Main.md',
        activeTool: 'select',
        selectedIds: ['token-1'],
        objects: {
          tokens: {
            'token-1': { kind: 'token', assetId: 'asset-wolf', imagePath: 'Tokens/Wolf.png' },
          },
        },
      }),
    },
    assetService: {
      loadedTokenAssets: () => [{
        id: 'asset-wolf', type: 'token', imagePath: 'Tokens/Wolf.png', statblockPath: target,
      }],
    },
  });
  assert.equal(snapshot.selectedTokens[0]?.resolvedStatblockPath, target);
  assert.equal(linkedAtlasTokenImagePathForStatblock(target, snapshot.selectedTokens, snapshot.tokens), 'Tokens/Wolf.png');
});
