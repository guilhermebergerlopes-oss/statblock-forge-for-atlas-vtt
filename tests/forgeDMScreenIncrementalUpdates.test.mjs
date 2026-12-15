import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const bridgeUrl = new URL('../src/atlas/forgeDMScreenBridge.ts', import.meta.url);
const stylesUrl = new URL('../src/styles/dm-screen.scss', import.meta.url);
const distributedStylesUrl = new URL('../styles.css', import.meta.url);

const readBridge = () => readFile(bridgeUrl, 'utf8');
const readStyles = () => readFile(stylesUrl, 'utf8');
const readDistributedStyles = () => readFile(distributedStylesUrl, 'utf8');

test('DM Screen Resource panels and rows are keyed and updated in place', async () => {
  const bridge = await readBridge();
  assert.match(bridge, /interface ForgeDMScreenTokenPanel[\s\S]*?rows:\s*Map<string, ForgeDMScreenResourceRow>/);
  assert.match(bridge, /function updateForgeDMScreenResourceRow\(/);
  assert.match(bridge, /let row = panel\.rows\.get\(definition\.key\)/);
  assert.match(bridge, /reconcileChildOrder\(panel\.resources, orderedRows\.map\(\(row\) => row\.element\)\)/);
  assert.doesNotMatch(bridge, /panel\.replaceChildren\(/);
  assert.doesNotMatch(bridge, /tokenPanelSignatures/);
});

test('DM Screen input editing preserves the focused value during Atlas store reconciliation', async () => {
  const bridge = await readBridge();
  assert.match(bridge, /current\.addEventListener\('focus',[\s\S]*?row\.isEditing = true/);
  assert.match(bridge, /if \(!row\.isEditing && row\.current\.value !== String\(value\.current\)\)/);
  assert.match(bridge, /current\.addEventListener\('blur',[\s\S]*?row\.isEditing = false/);
});

test('DM Screen does not rewrite unchanged Resource rows during store-wide reconciliation', async () => {
  const bridge = await readBridge();
  const start = bridge.indexOf('function updateForgeDMScreenResourceRow(');
  const end = bridge.indexOf('\nfunction updateTokenResourceSummary(', start);
  const update = bridge.slice(start, end);
  assert.match(update, /const presentationChanged = row\.definition\.name !== definition\.name[\s\S]*?row\.language !== language/);
  assert.match(update, /row\.onChange = onChange;[\s\S]*?if \(presentationChanged\) renderForgeDMScreenResourceRow\(row\)/);
  assert.doesNotMatch(update, /\n\s*renderForgeDMScreenResourceRow\(row\);\s*\n\}/);
});

test('DM Screen feed heading keeps its existing DOM nodes between store updates', async () => {
  const bridge = await readBridge();
  const start = bridge.indexOf('function ensureFeedRegion(');
  const end = bridge.indexOf('\nfunction hideEmptyFeedRegion(', start);
  const ensureFeed = bridge.slice(start, end);
  assert.doesNotMatch(ensureFeed, /heading\.replaceChildren\(/);
  assert.match(ensureFeed, /heading\.querySelector<HTMLSpanElement>\('\.statblock-forge__dm-screen-heading-label'\)/);
  assert.match(ensureFeed, /heading\.querySelector<HTMLSpanElement>\('\.statblock-forge__dm-screen-brand'\)/);
});

test('Forge DM Screen feed is portalled beside the Atlas React root', async () => {
  const bridge = await readBridge();
  const section = bridge.slice(bridge.indexOf('function screenSectionFor('), bridge.indexOf('function setCssPropIfChanged('));
  const ensureFeed = bridge.slice(bridge.indexOf('function ensureFeedRegion('), bridge.indexOf('\nfunction hideEmptyFeedRegion('));
  assert.match(section, /screenWrapper\?\.closest<HTMLElement>\('\.atlas-vtt-plugin\.atlas-react-ui-container'\)/);
  assert.match(section, /portalHost/);
  assert.doesNotMatch(section, /statblocksSection\.parentElement/);
  assert.match(bridge, /ensureFeedRegion\(section\.portalHost/);
  assert.match(ensureFeed, /root\.parentElement !== host[\s\S]*?host\.append\(root\)/);
});

test('DM Screen Resources occupy the reserved area above the linked note', async () => {
  const bridge = await readBridge();
  const styles = await readStyles();
  const distributedStyles = await readDistributedStyles();
  assert.match(bridge, /layoutHost\.classList\.toggle\(DM_SCREEN_RESOURCES_LAYOUT_CLASS, hasFeedSlot\)/);
  assert.match(bridge, /clearDMScreenLayoutClasses\(content\)/);
  for (const css of [styles, distributedStyles]) {
    assert.match(css, /\.atlas-vtt-plugin\.atlas-react-ui-container > \.statblock-forge__dm-screen-feed\s*\{[\s\S]*?position:\s*absolute/);
    assert.match(css, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note::before\s*\{[\s\S]*?grid-area:\s*resources;[\s\S]*?feed-height/);
    assert.match(css, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note > \.atlas-dm-notes-section\s*\{[\s\S]*?grid-area:\s*notes;/);
    assert.match(css, /@container atlas-dm-screen \(max-width: 900px\)[\s\S]*?::before[\s\S]*?order:\s*1[\s\S]*?\.atlas-dm-notes-section[\s\S]*?order:\s*2;/);
  }
});

test('DM Screen uses two Resource columns with Atlas statblocks and three without them on wide layouts', async () => {
  const bridge = await readBridge();
  const styles = await readStyles();
  const distributedStyles = await readDistributedStyles();
  assert.match(bridge, /function hasVisibleAtlasDMScreenStatblocks\(nativeFeeds: HTMLElement \| null\)/);
  assert.match(bridge, /const atlasIsTemporarilyLoading = !section\.grid[\s\S]*?querySelector\('\.atlas-dm-loading'\)/);
  assert.match(bridge, /classList\.toggle\(DM_SCREEN_WITH_ATLAS_STATBLOCKS_CLASS, hasFeedSlot && hasAtlasStatblocks\)/);
  assert.match(bridge, /classList\.toggle\(DM_SCREEN_FORGE_ONLY_CLASS, hasFeedSlot && !hasAtlasStatblocks\)/);
  assert.match(bridge, /root\.classList\.toggle\(DM_SCREEN_FEED_WITH_ATLAS_CLASS[\s\S]*?content\.clientWidth <= 1400/);
  for (const css of [styles, distributedStyles]) {
    assert.match(css, /statblock-forge__dm-screen-feed--with-atlas-statblocks:not\(\.statblock-forge__dm-screen-feed--narrow\)[\s\S]*?repeat\(2, minmax\(0, 1fr\)\)/);
    assert.match(css, /statblock-forge__dm-screen-feed--forge-only:not\(\.statblock-forge__dm-screen-feed--narrow\)[\s\S]*?repeat\(3, minmax\(0, 1fr\)\)/);
  }
});

test('DM Screen uses one narrow Resource column with Atlas and two without Atlas', async () => {
  const styles = await readStyles();
  const distributedStyles = await readDistributedStyles();
  for (const css of [styles, distributedStyles]) {
    assert.match(css, /statblock-forge__dm-screen-feed--with-atlas-statblocks\.statblock-forge__dm-screen-feed--narrow[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/);
    assert.match(css, /statblock-forge__dm-screen-feed--forge-only\.statblock-forge__dm-screen-feed--narrow[\s\S]*?grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  }
});

test('DM Screen content scrolls while the portalled feed reserves its full height in document flow', async () => {
  const bridge = await readBridge();
  const styles = await readStyles();
  const distributedStyles = await readDistributedStyles();
  assert.match(bridge, /const height = root\.scrollHeight;[\s\S]*?setCssPropIfChanged\(content, '--statblock-forge-dm-screen-feed-height', `\$\{height\}px`\)/);
  assert.match(bridge, /scrollContent\.addEventListener\('scroll', schedulePortalLayout/);
  for (const css of [styles, distributedStyles]) {
    assert.match(css, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note\s*\{[\s\S]*?overflow-y:\s*auto;[\s\S]*?height:\s*100%/);
    assert.match(css, /\.atlas-dm-screen-content\.statblock-forge__dm-screen-content--resources-above-note::before[\s\S]*?height:\s*var\(--statblock-forge-dm-screen-feed-height/);
  }
});

test('DM Screen flattens template-group wrappers into one global token grid', async () => {
  const styles = await readStyles();
  const distributedStyles = await readDistributedStyles();
  for (const css of [styles, distributedStyles]) {
    assert.match(css, /\.statblock-forge__dm-screen-card:not\(\[hidden\]\)[\s\S]*?display:\s*contents/);
    assert.match(css, /\.statblock-forge__dm-screen-card:not\(\[hidden\]\)\s*>\s*\.statblock-forge__dm-screen-resources:not\(\[hidden\]\)[\s\S]*?display:\s*contents/);
    assert.match(css, /statblock-forge__dm-screen-feed--with-atlas-statblocks:not\(\.statblock-forge__dm-screen-feed--narrow\)[\s\S]*?\.statblock-forge__dm-screen-cards[\s\S]*?repeat\(2, minmax\(0, 1fr\)\)/);
    assert.match(css, /statblock-forge__dm-screen-feed--forge-only:not\(\.statblock-forge__dm-screen-feed--narrow\)[\s\S]*?\.statblock-forge__dm-screen-cards[\s\S]*?repeat\(3, minmax\(0, 1fr\)\)/);
  }
});

test('DM Screen feed tracks page turns and scroll geometry without mounting inside React', async () => {
  const bridge = await readBridge();
  const install = bridge.slice(bridge.indexOf('function installForMap('));
  const position = bridge.slice(bridge.indexOf('function updatePortalFeedPageState('), bridge.indexOf('function positionPortalFeed('));
  assert.match(position, /root\.classList\.add\('atlas-dm-page'\)/);
  assert.match(position, /content\.getAttribute\('data-page'\)/);
  assert.match(position, /content\.getAttribute\('data-from'\)/);
  assert.match(install, /layoutObserver\?\.observe\(section\.content\)/);
  assert.match(install, /scrollContent\.addEventListener\('scroll', schedulePortalLayout/);
  assert.match(install, /layoutObserver\?\.disconnect\(\)/);
});

test('DM Screen layout modifier selectors exactly match classes added by the Forge bridge', async () => {
  const bridge = await readBridge();
  const styles = await readStyles();
  const distributedStyles = await readDistributedStyles();
  const contentClass = 'statblock-forge__dm-screen-content--resources-above-note';
  assert.ok(bridge.includes(`'${contentClass}'`));
  for (const css of [styles, distributedStyles]) {
    assert.ok(css.includes(`.atlas-dm-screen-content.${contentClass}`));
    assert.ok(!css.includes('.atlas-dm-screen-content--resources-above-note '));
    assert.ok(css.includes('.statblock-forge__dm-screen-feed--with-atlas-statblocks'));
    assert.ok(css.includes('.statblock-forge__dm-screen-feed--forge-only'));
  }
  assert.ok(bridge.includes("'statblock-forge__dm-screen-content--with-atlas-statblocks'"));
  assert.ok(bridge.includes("'statblock-forge__dm-screen-content--forge-only'"));
});

test('DM Screen keeps Forge Resource panels mounted while Atlas temporarily replaces its grid with the loading placeholder', async () => {
  const bridge = await readBridge();
  const sectionLookup = bridge.slice(bridge.indexOf('function screenSectionFor('), bridge.indexOf('function setCssPropIfChanged('));
  const sync = bridge.slice(bridge.indexOf('function syncScreen('), bridge.indexOf('function installForMap('));
  assert.match(bridge, /interface ForgeDMScreenSection \{[\s\S]*?content: HTMLElement;[\s\S]*?statblocksSection: HTMLElement;[\s\S]*?notesSection: HTMLElement;[\s\S]*?grid: HTMLElement \| null;[\s\S]*?portalHost: HTMLElement/);
  assert.match(sectionLookup, /statblocksSection\.querySelector<HTMLElement>\('\.atlas-dm-statblocks-grid'\)/);
  assert.match(sectionLookup, /return \{ content, statblocksSection, notesSection, grid, portalHost \}/);
  assert.match(sync, /section\.grid\?\.querySelector/);
  assert.match(sync, /createCard\(section\.statblocksSection\.ownerDocument\)/);
  assert.match(sync, /const atlasIsTemporarilyLoading = !section\.grid[\s\S]*?querySelector\('\.atlas-dm-loading'\)/);
  assert.match(sync, /atlasIsTemporarilyLoading[\s\S]*?layoutHost\.classList\.contains\(DM_SCREEN_WITH_ATLAS_STATBLOCKS_CLASS\)/);
  assert.doesNotMatch(sectionLookup, /statblocksSection\.parentElement/);
});
