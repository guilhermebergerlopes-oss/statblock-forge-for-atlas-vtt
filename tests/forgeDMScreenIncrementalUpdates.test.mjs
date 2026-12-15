import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const bridgeUrl = new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url);

test('DM Screen Resource panels and rows are keyed and updated in place', async () => {
  const bridge = await readFile(bridgeUrl, 'utf8');

  assert.match(bridge, /interface ForgeDMScreenTokenPanel[\s\S]*?rows:\s*Map<string, ForgeDMScreenResourceRow>/);
  assert.match(bridge, /function updateForgeDMScreenResourceRow\(/);
  assert.match(bridge, /let row = panel\.rows\.get\(definition\.key\)/);
  assert.match(bridge, /reconcileChildOrder\(panel\.resources, orderedRows\.map\(\(row\) => row\.element\)\)/);
  assert.doesNotMatch(bridge, /panel\.replaceChildren\(/);
  assert.doesNotMatch(bridge, /tokenPanelSignatures/);
});

test('DM Screen input editing preserves the focused value during Atlas store reconciliation', async () => {
  const bridge = await readFile(bridgeUrl, 'utf8');

  assert.match(bridge, /current\.addEventListener\('focus',[\s\S]*?row\.isEditing = true/);
  assert.match(bridge, /if \(!row\.isEditing && row\.current\.value !== String\(value\.current\)\)/);
  assert.match(bridge, /current\.addEventListener\('blur',[\s\S]*?row\.isEditing = false/);
});

test('DM Screen does not rewrite unchanged Resource rows during store-wide reconciliation', async () => {
  const bridge = await readFile(bridgeUrl, 'utf8');
  const start = bridge.indexOf('function updateForgeDMScreenResourceRow(');
  const end = bridge.indexOf('\nfunction updateTokenResourceSummary(', start);
  const update = bridge.slice(start, end);

  assert.match(update, /const presentationChanged = row\.definition\.name !== definition\.name[\s\S]*?row\.language !== language/);
  assert.match(update, /row\.onChange = onChange;[\s\S]*?if \(presentationChanged\) renderForgeDMScreenResourceRow\(row\)/);
  assert.doesNotMatch(update, /\n\s*renderForgeDMScreenResourceRow\(row\);\s*\n\}/);
});

test('DM Screen feed heading keeps its existing DOM nodes between store updates', async () => {
  const bridge = await readFile(bridgeUrl, 'utf8');
  const start = bridge.indexOf('function ensureFeedRegion(');
  const end = bridge.indexOf('\nfunction hideEmptyFeedRegion(', start);
  const ensureFeed = bridge.slice(start, end);

  assert.doesNotMatch(ensureFeed, /heading\.replaceChildren\(/);
  assert.match(ensureFeed, /heading\.querySelector<HTMLSpanElement>\('\.statblock-forge__dm-screen-heading-label'\)/);
  assert.match(ensureFeed, /heading\.querySelector<HTMLSpanElement>\('\.statblock-forge__dm-screen-brand'\)/);
});

test('DM Screen Resources occupy the space above the linked note pane', async () => {
  const bridge = await readFile(bridgeUrl, 'utf8');
  const styles = await readFile(new URL('../src/styles/dm-screen.scss', import.meta.url), 'utf8');
  const distributedStyles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

  assert.match(bridge, /layoutHost\?\.classList\.toggle\(DM_SCREEN_RESOURCES_LAYOUT_CLASS, hasResources\)/);
  assert.match(bridge, /clearDMScreenLayoutClasses\(feed\.root\.parentElement\)/);
  assert.match(styles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note > \.statblock-forge__dm-screen-feed\s*\{[\s\S]*?grid-area:\s*resources;/);
  assert.match(styles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note > \.atlas-dm-notes-section\s*\{[\s\S]*?grid-area:\s*notes;/);
  assert.match(styles, /@container atlas-dm-screen \(max-width: 900px\)[\s\S]*?\.statblock-forge__dm-screen-feed[\s\S]*?order:\s*1[\s\S]*?\.atlas-dm-notes-section[\s\S]*?order:\s*2;/);
  assert.match(distributedStyles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note\s*\{[\s\S]*?display:\s*grid/);
  assert.match(distributedStyles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note > \.statblock-forge__dm-screen-feed\s*\{[\s\S]*?grid-area:\s*resources/);
});


test('DM Screen uses two Resource columns with Atlas statblocks and three full-width columns without them', async () => {
  const bridge = await readFile(bridgeUrl, 'utf8');
  const styles = await readFile(new URL('../src/styles/dm-screen.scss', import.meta.url), 'utf8');
  const distributedStyles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

  assert.match(bridge, /function hasVisibleAtlasDMScreenStatblocks\(nativeFeeds: HTMLElement \| null\)/);
  assert.match(bridge, /const hasAtlasStatblocks = hasVisibleAtlasDMScreenStatblocks\(nativeFeeds\)/);
  assert.match(bridge, /classList\.toggle\(DM_SCREEN_WITH_ATLAS_STATBLOCKS_CLASS, hasResources && hasAtlasStatblocks\)/);
  assert.match(bridge, /classList\.toggle\(DM_SCREEN_FORGE_ONLY_CLASS, hasResources && !hasAtlasStatblocks\)/);
  assert.match(styles, /--with-atlas-statblocks[\s\S]*?grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /--forge-only[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(styles, /--forge-only > \.atlas-dm-statblocks-section\s*\{\s*display:\s*none/);
  assert.match(styles, /--forge-only > \.statblock-forge__dm-screen-feed[\s\S]*?grid-area:\s*resources/);
  assert.match(styles, /--forge-only > \.statblock-forge__dm-screen-feed[\s\S]*?repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(distributedStyles, /--with-atlas-statblocks[\s\S]*?repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(distributedStyles, /--forge-only[\s\S]*?repeat\(3, minmax\(0, 1fr\)\)/);
});

test('DM Screen scrolls as one page and places Resource columns on per-token panels', async () => {
  const styles = await readFile(new URL('../src/styles/dm-screen.scss', import.meta.url), 'utf8');
  const distributedStyles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

  assert.match(styles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note\s*\{[\s\S]*?overflow-y:\s*auto;[\s\S]*?height:\s*100%/);
  assert.match(styles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--with-atlas-statblocks[\s\S]*?\.statblock-forge__dm-screen-resources\s*\{\s*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--forge-only[\s\S]*?\.statblock-forge__dm-screen-resources\s*\{\s*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(styles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note > \.statblock-forge__dm-screen-feed[\s\S]*?grid-area:\s*resources;[\s\S]*?min-height:\s*max-content;[\s\S]*?max-height:\s*none;[\s\S]*?overflow:\s*visible/);
  assert.match(styles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note > \.atlas-dm-notes-section\s*\{\s*grid-area:\s*notes;/);
  assert.match(distributedStyles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note[\s\S]*?overflow-y:\s*auto/);
  assert.match(distributedStyles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--with-atlas-statblocks[\s\S]*?\.statblock-forge__dm-screen-resources\s*\{\s*grid-template-columns:\s*repeat\(2/);
  assert.match(distributedStyles, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--forge-only[\s\S]*?\.statblock-forge__dm-screen-resources\s*\{\s*grid-template-columns:\s*repeat\(3/);
});


test('DM Screen reserves an intrinsic Resources row before the linked note', async () => {
  const styles = await readFile(new URL('../src/styles/dm-screen.scss', import.meta.url), 'utf8');
  const distributedStyles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

  for (const stylesheet of [styles, distributedStyles]) {
    assert.match(stylesheet, /grid-template-rows:\s*max-content minmax\(20rem, max-content\)/);
    assert.match(stylesheet, /grid-template-areas:[\s\S]*?\"statblocks resources\"[\s\S]*?\"statblocks notes\"/);
    assert.match(stylesheet, /\.statblock-forge__dm-screen-feed\s*\{[\s\S]*?grid-area:\s*resources;[\s\S]*?min-height:\s*max-content/);
    assert.match(stylesheet, /\.atlas-dm-notes-section\s*\{[\s\S]*?grid-area:\s*notes;[\s\S]*?min-height:\s*20rem/);
    assert.match(stylesheet, /--forge-only\s*\{[\s\S]*?grid-template-areas:[\s\S]*?\"resources\"[\s\S]*?\"notes\"/);
  }
});

test('DM Screen reattaches the same Forge feed node synchronously when Atlas reconciles its parent', async () => {
  const bridge = await readFile(bridgeUrl, 'utf8');
  const ensureFeed = bridge.slice(bridge.indexOf('function ensureFeedRegion('), bridge.indexOf('\nfunction hideEmptyFeedRegion('));
  const install = bridge.slice(bridge.indexOf('function installForMap('));

  assert.match(ensureFeed, /existing\?\.root[\s\S]*?root\.parentElement !== host[\s\S]*?host\.append\(root\)/);
  assert.match(install, /if \(feedDetachedOrMoved\)[\s\S]*?ownerWindow\?\.cancelAnimationFrame\?\.\(frame\)[\s\S]*?syncNow\(\)/);
  assert.match(install, /const feedRegionRef: \{ current: ForgeDMScreenFeedRegion \| null \} = \{ current: null \}/);
});

test('DM Screen layout modifier selectors exactly match classes added by the Forge bridge', async () => {
  const bridge = await readFile(bridgeUrl, 'utf8');
  const styles = await readFile(new URL('../src/styles/dm-screen.scss', import.meta.url), 'utf8');
  const distributedStyles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

  for (const modifier of ['resources-above-note', 'with-atlas-statblocks', 'forge-only']) {
    const className = `statblock-forge__dm-screen-content--${modifier}`;
    assert.ok(bridge.includes(`'${className}'`));
    for (const stylesheet of [styles, distributedStyles]) {
      assert.ok(stylesheet.includes(`.atlas-dm-screen-content.${className}`));
      assert.ok(!stylesheet.includes(`.atlas-dm-screen-content--${modifier}`));
    }
  }
});
