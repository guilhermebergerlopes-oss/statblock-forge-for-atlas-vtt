import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const viewPath = new URL('../src/views/DiceTogetherView.ts', import.meta.url);
const contractsPath = new URL('../src/integration/statblock-forge/contracts.ts', import.meta.url);

// This cross-project test is run from the DRT source tree. The Forge API path is
// checked by release validation separately; keep the DRT contract/UI checks local.
test('connected players get an embedded character tab backed by approved local profiles', async () => {
  const source = await readFile(viewPath, 'utf8');
  assert.match(source, /id: 'character' as const, label: t\('My character'/);
  assert.match(source, /getVerifiedCharacterProfiles\(\)/);
  assert.match(source, /getCharacterAlias\(character\.id\)/);
  assert.match(source, /templateFingerprint === profile\.templateFingerprint/);
  assert.match(source, /mountCharacterStatblock\(selected\.id, host\)/);
  assert.match(source, /disposePlayerCharacterMount\(\)/);
});

test('DRT public Forge contract exposes an optional disposable render handle', async () => {
  const source = await readFile(contractsPath, 'utf8');
  assert.match(source, /interface ForgeMountedStatblockViewHandle/);
  assert.match(source, /mountCharacterStatblock\?\(characterId: string, container: HTMLElement\)/);
});
