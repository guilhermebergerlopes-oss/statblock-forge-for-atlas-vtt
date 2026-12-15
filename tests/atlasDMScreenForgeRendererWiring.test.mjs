import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('the plugin starts and disposes the Forge Resource summary bridge for Atlas GM Screen feeds', async () => {
  const main = await read('main.ts');
  assert.match(main, /import\s*\{\s*startForgeAtlasDMScreenBridge\s*\}\s*from\s*['"]\.\/src\/atlas\/forgeDMScreenBridge\.ts['"]/);
  assert.match(main, /const stopAtlasDMScreenBridge\s*=\s*startForgeAtlasDMScreenBridge\(this\.app, this\);\s*this\.register\(stopAtlasDMScreenBridge\);/);
});

test('the GM Screen bridge no longer renders Forge statblocks and mounts Resource summaries only', async () => {
  const bridge = await read('src/atlas/forgeDMScreenBridge.ts');
  assert.doesNotMatch(bridge, /renderForgeStatblockPreview|ForgeAtlasPreviewRenderSession|renderHost/);
  assert.match(bridge, /wrapper\.append\(resourceSummary\)/);
  assert.match(bridge, /setTextIfChanged\(label, language === 'pt-BR' \? 'Resources dos Tokens' : 'Token Resources'\)/);
  assert.doesNotMatch(bridge, /heading\.replaceChildren\(/);
  assert.match(bridge, /only compact, editable per-token Resource summaries/);
});

test('each linked token gets its own summary panel instead of a shared instance selector', async () => {
  const bridge = await read('src/atlas/forgeDMScreenBridge.ts');
  assert.match(bridge, /readonly tokenPanels:\s*Map<string, ForgeDMScreenTokenPanel>/);
  assert.match(bridge, /const visibleTokens = visibleGroup\?\.tokens \?\? \[\]/);
  assert.match(bridge, /for \(const token of visibleTokens\)/);
  assert.match(bridge, /updateTokenResourceSummary\(\s*card,\s*token,\s*tokenValues/);
  assert.match(bridge, /element\.dataset\.tokenId = token\.id/);
  assert.doesNotMatch(bridge, /dm-screen-token-select/);
});

test('Resource summaries have decrement, increment and direct numeric editing controls', async () => {
  const bridge = await read('src/atlas/forgeDMScreenBridge.ts');
  assert.match(bridge, /decrease\.textContent = '−'/);
  assert.match(bridge, /increase\.textContent = '\+'/);
  assert.match(bridge, /current\.type = 'number'/);
  assert.match(bridge, /current\.addEventListener\('change'/);
  assert.match(bridge, /current\.addEventListener\('keydown'/);
  assert.match(bridge, /Math\.max\(0, Math\.min\(row\.value\.max, Math\.trunc\(nextValue\)\)\)/);
  assert.match(bridge, /const decreaseDisabled = value\.current <= 0/);
  assert.match(bridge, /const increaseDisabled = value\.current >= value\.max/);
});

test('Resource edits persist against the token id and retain Forge-private plus Atlas-native values', async () => {
  const bridge = await read('src/atlas/forgeDMScreenBridge.ts');
  assert.match(bridge, /tokenResourceChangeHandler\([\s\S]*?token\.id/);
  assert.match(bridge, /await persistAtlasTokenResources\(plugin, context, mapPath, token\.id, changes\)/);
  assert.match(bridge, /\[privateKey\]: next,[\s\S]*?\[row\.definition\.key\]: next/);
  assert.match(bridge, /await plugin\.updateForgeDMScreenTokenResources\(mapPath, tokenId, forgeOnlyChanges\)/);
  assert.match(bridge, /\{ id: tokenId, changes: tokenChanges \}/);
});

test('all Forge-linked native statblock cards stay hidden even when the selected GM Screen scope filters their tokens', async () => {
  const bridge = await read('src/atlas/forgeDMScreenBridge.ts');
  assert.match(bridge, /const visibleGroupsByPath = new Map\(groups\.map\(\(group\) => \[group\.path, group\]\)\)/);
  assert.match(bridge, /for \(const group of allGroups\)/);
  assert.match(bridge, /attachCard\(card, cards, nativeMount\?\.item \?\? card\.hiddenNativeFeedItem\)/);
  assert.match(bridge, /const visibleGroup = visibleGroupsByPath\.get\(group\.path\)/);
});

test('Forge Resource feed is mounted beside, not inside, Atlas React root', async () => {
  const bridge = await read('src/atlas/forgeDMScreenBridge.ts');
  const section = bridge.slice(bridge.indexOf('function screenSectionFor('), bridge.indexOf('function setCssPropIfChanged('));
  assert.match(section, /screenWrapper\?\.closest<HTMLElement>\('\.atlas-vtt-plugin\.atlas-react-ui-container'\)/);
  assert.match(section, /portalHost/);
  assert.doesNotMatch(section, /statblocksSection\.parentElement/);
  assert.match(bridge, /ensureFeedRegion\(section\.portalHost, language, feedRegionRef\.current\)/);
  assert.match(bridge, /attachCard\(card, cards/);
  assert.match(bridge, /hiddenNativeFeedItem/);
});

test('Forge Resource values remain isolated by map and token id', async () => {
  const store = await read('src/atlas/forgeDMScreenTokenResourceStore.ts');
  const bridge = await read('src/atlas/forgeDMScreenBridge.ts');
  assert.match(store, /maps\[mapPath\]\?\.\[tokenId\]/);
  assert.match(store, /tokens\[tokenId\] = resources/);
  assert.match(bridge, /plugin\.getForgeDMScreenTokenResources\(mapPath, token\.id\)/);
  assert.match(bridge, /plugin\.updateForgeDMScreenTokenResources\(mapPath, tokenId, forgeOnlyChanges\)/);
});

test('the Forge Resource summary CSS is compact and includes editable controls in the distributed stylesheet', async () => {
  const styles = await read('src/styles/dm-screen.scss');
  const generated = await read('styles.css');
  for (const css of [styles, generated]) {
    assert.match(css, /\.statblock-forge__dm-screen-token-resources\s*\{/);
    assert.match(css, /\.statblock-forge__dm-screen-resource-step\s*\{/);
    assert.match(css, /\.statblock-forge__dm-screen-resource-current\s*\{/);
    assert.match(css, /\.statblock-forge__dm-screen-resource-controls\s*\{/);
    assert.match(css, /\.statblock-forge__dm-screen-resource-step:disabled/);
  }
});

test('the GM Screen feed keeps vertical scrolling while token summaries do not impose sheet width', async () => {
  const styles = await read('src/styles/dm-screen.scss');
  const generated = await read('styles.css');
  const beginMarker = '/* BEGIN GENERATED FORGE DM SCREEN STYLES */';
  const endMarker = '/* END GENERATED FORGE DM SCREEN STYLES */';
  const generatedFeedStyles = generated.slice(
    generated.indexOf(beginMarker),
    generated.indexOf(endMarker) + endMarker.length,
  );
  assert.ok(generatedFeedStyles.includes(beginMarker));
  for (const css of [styles, generatedFeedStyles]) {
    assert.match(css, /\.statblock-forge__dm-screen-feed\s*\{[^}]*overflow-y:\s*auto;[^}]*overscroll-behavior-y:\s*contain;/s);
    assert.doesNotMatch(css, /\.statblock-forge__dm-screen-render/);
    assert.doesNotMatch(css, /--statblock-forge-sheet-width/);
  }
});

test('Forge Resource summaries show Atlas instance numbers beside tokens with repeated artwork', async () => {
  const bridge = await read('src/atlas/forgeDMScreenBridge.ts');
  const model = await read('src/atlas/forgeDMScreenModel.ts');
  const styles = await read('styles.css');
  assert.match(bridge, /forgeDMScreenInstanceNumbers\(/);
  assert.match(bridge, /instanceBadge\.className = 'statblock-forge__dm-screen-instance-number'/);
  assert.match(bridge, /setTextIfChanged\(panel\.instanceBadge, String\(token\.instanceNumber\)\)/);
  assert.match(model, /instanceNumbers\.get\(id\) \?\? null/);
  assert.match(styles, /\.statblock-forge__dm-screen-instance-number\s*\{/);
});
