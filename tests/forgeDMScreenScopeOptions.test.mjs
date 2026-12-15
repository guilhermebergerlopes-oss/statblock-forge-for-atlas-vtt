import test from 'node:test';
import assert from 'node:assert/strict';
import {
  forgeDMScreenAtlasPathVisible,
  isForgeDMScreenPlayerToken,
  forgeDMScreenAtlasScopePaths,
  forgeDMScreenFallbackOptions,
  filterForgeDMScreenGroups,
} from '../src/atlas/forgeDMScreenModel.ts';

const emptyMembership = { assetIds: new Set(), tokenIds: new Set() };

test('Forge GM Screen exposes only Player and All', () => {
  assert.deepEqual(forgeDMScreenFallbackOptions(), ['players', 'all']);
});

test('Forge matches Atlas player-token precedence for assets and campaign grants', () => {
  const assets = [
    { id: 'npc-asset', imagePath: 'shared.webp', playerCharacter: false },
    { id: 'player-art', imagePath: 'hero.webp', playerCharacter: true },
  ];
  const given = { assetIds: new Set(['given-character']), tokenIds: new Set(['given-token']) };

  assert.equal(isForgeDMScreenPlayerToken({ id: 'npc', assetId: 'npc-asset', imagePath: 'shared.webp' }, {}, assets, given), false);
  assert.equal(isForgeDMScreenPlayerToken({ id: 'hero', assetId: 'player-art', imagePath: 'hero.webp' }, {}, assets, given), true);
  assert.equal(isForgeDMScreenPlayerToken({ id: 'given-hero', assetId: 'given-character', imagePath: '' }, {}, assets, given), true);
  assert.equal(isForgeDMScreenPlayerToken({ id: 'given-token', assetId: null, imagePath: '' }, {}, assets, given), true);
  assert.equal(isForgeDMScreenPlayerToken({ id: 'unknown', assetId: null, imagePath: 'unknown.webp' }, {}, assets, given), false);
  assert.equal(isForgeDMScreenPlayerToken({ id: 'pending', assetId: null, imagePath: '' }, {}, null, given), true);
  assert.equal(isForgeDMScreenPlayerToken({ id: 'pending-campaign', assetId: null, imagePath: '' }, {}, assets, null), true);
});

test('Atlas native statblock paths match Atlas deduplication: one player token includes a shared path', () => {
  const tokens = {
    hero: { kind: 'character', statblockPath: 'Characters/Hero.md', playerCharacter: true },
    guard: { kind: 'character', statblockPath: 'Creatures/Guard.md', playerCharacter: false },
    sharedHero: { kind: 'character', statblockPath: 'Creatures/Shared.md', playerCharacter: true },
    sharedNpc: { kind: 'character', statblockPath: 'Creatures/Shared.md', playerCharacter: false },
    generic: { kind: 'token', statblockPath: 'Creatures/Generic.md', playerCharacter: true },
  };
  const paths = forgeDMScreenAtlasScopePaths(tokens, (_id, token) => token.playerCharacter === true);

  assert.deepEqual([...paths.all].sort(), [
    'Characters/Hero.md', 'Creatures/Guard.md', 'Creatures/Shared.md',
  ]);
  assert.deepEqual([...paths.players].sort(), [
    'Characters/Hero.md', 'Creatures/Shared.md',
  ]);
  assert.equal(forgeDMScreenAtlasPathVisible('Characters/Hero.md', 'players', paths), true);
  assert.equal(forgeDMScreenAtlasPathVisible('Creatures/Guard.md', 'players', paths), false);
  assert.equal(forgeDMScreenAtlasPathVisible('Creatures/Shared.md', 'players', paths), true);
  assert.equal(forgeDMScreenAtlasPathVisible('Creatures/Guard.md', 'all', paths), true);
  assert.equal(forgeDMScreenAtlasPathVisible(null, 'players', paths), true);
});

test('Forge Player / All selection filters Forge token panels and native Atlas cards together', () => {
  const groups = [{
    path: 'Shared/Creature.md',
    tokens: [
      { id: 'player', name: 'Player form', imagePath: 'hero.webp', assetId: 'hero', instanceNumber: null, resources: {} },
      { id: 'npc', name: 'NPC form', imagePath: 'npc.webp', assetId: 'npc', instanceNumber: null, resources: {} },
    ],
  }];
  const isPlayer = (token) => token.id === 'player';
  const playerGroups = filterForgeDMScreenGroups(groups, 'players', isPlayer);
  const allGroups = filterForgeDMScreenGroups(groups, 'all', isPlayer);

  assert.deepEqual(playerGroups[0].tokens.map((token) => token.id), ['player']);
  assert.deepEqual(allGroups[0].tokens.map((token) => token.id), ['player', 'npc']);
  const paths = forgeDMScreenAtlasScopePaths({
    player: { kind: 'character', statblockPath: 'Shared/Creature.md' },
    npc: { kind: 'character', statblockPath: 'Shared/Creature.md' },
  }, (id) => id === 'player');
  assert.equal(forgeDMScreenAtlasPathVisible('Shared/Creature.md', 'players', paths), true);
});

test('Forge always owns one Player / All switch and applies it to native Atlas feed cards', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url), 'utf8');
  assert.match(bridge, /const useFallbackScope = hasAtlasStatblocks \|\| allGroups\.length > 0/);
  assert.match(bridge, /updateFallbackScopeControl\(scopeHost, fallbackOptions, fallbackSelected/);
  assert.match(bridge, /updateNativeAtlasFeedScope\(app, nativeFeeds, scope, atlasScopePaths\)/);
  assert.match(bridge, /setNativeScopeSuppressed\(nativeScope, true\)/);
  assert.match(bridge, /readMember\(current, 'key'\)/);
  assert.match(bridge, /value\.startsWith\('\.\$'\)/);
  assert.match(bridge, /replace\(\/=0\/g, '='\)\.replace\(\/=2\/g, ':'\)/);
  assert.match(bridge, /readReactFiberPath\(child, app\)/);
  assert.doesNotMatch(bridge, /This fight|Esta luta|nativeScopeOffersFight|activeForgeDMScreenInitiativeEntries/);
});

test('Forge fallback remains visible for Atlas-only cards and for Forge-only resources', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url), 'utf8');
  assert.match(bridge, /const showFallbackScope = useFallbackScope && hasAtlasStatblocks/);
  assert.match(bridge, /root\.dataset\.forgeHasScope = String\(useFallbackScope\)/);
  assert.match(bridge, /const hasFeedSlot = hasResources \|\| useFallbackScope/);
});

test('Campaign-given Player tokens include only validated players, their characters, and owned placed tokens', async () => {
  const { readFile } = await import('node:fs/promises');
  const bridge = await readFile(new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url), 'utf8');
  assert.match(bridge, /atlas-vtt:table-campaign/);
  assert.match(bridge, /parsed\.tokenOwners/);
  assert.match(bridge, /entry\.characters/);
  assert.match(bridge, /isForgeDMScreenPlayerToken\(/);
});

test('Forge scope CSS hides only native Atlas items excluded by Player and suppresses the duplicate Atlas switch', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/styles/dm-screen.scss', import.meta.url), 'utf8');
  const generated = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  for (const css of [source, generated]) {
    assert.match(css, /atlas-dm-statblock-scope\[data-forge-scope-suppressed='true'\]/);
    assert.match(css, /atlas-dm-statblock-feed-item\[data-forge-scope-hidden='true'\]/);
  }
});
