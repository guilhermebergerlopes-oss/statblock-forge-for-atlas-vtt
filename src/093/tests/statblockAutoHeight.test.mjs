import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { rowsForIntrinsicContentHeight } from '../src/statblocks/statblockAutoHeight.ts';

test('intrinsic content height maps to square Grid rows including the inter-row gap', () => {
  assert.equal(rowsForIntrinsicContentHeight(42, 56, 8), 1);
  assert.equal(rowsForIntrinsicContentHeight(56, 56, 8), 1);
  assert.equal(rowsForIntrinsicContentHeight(57, 56, 8), 2);
  assert.equal(rowsForIntrinsicContentHeight(120, 56, 8), 2);
  assert.equal(rowsForIntrinsicContentHeight(121, 56, 8), 3);
});

test('automatic height respects the configured minimum and global maximum', () => {
  assert.equal(rowsForIntrinsicContentHeight(10, 56, 8, 3), 3);
  assert.equal(rowsForIntrinsicContentHeight(100000, 56, 8, 1, 4), 4);
  assert.equal(rowsForIntrinsicContentHeight(Number.NaN, 56, 8, 2), 2);
});

test('Template Inspector offers Manual and Automatic height behavior when enabled', async () => {
  const view = await readFile(new URL('../src/views/TemplateEditorView.ts', import.meta.url), 'utf8');
  const localization = await readFile(new URL('../src/i18n/localization.ts', import.meta.url), 'utf8');
  assert.match(view, /meta\.heightMode === 'auto' \? 'auto' : 'manual'/);
  assert.match(view, /value: 'manual', label: translateForgeText\('Manual'/);
  assert.match(view, /value: 'auto', label: translateForgeText\('Automatic'/);
  assert.match(view, /Minimum height \(rows\)/);
  assert.match(localization, /'Height behavior': \{ en: 'Height behavior', 'pt-BR': 'Comportamento da altura' \}/);
});

test('renderer measures intrinsic content for Auto mode, including Tags, and ignores note-local manual overrides', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  assert.match(renderer, /heightMetadata\.heightMode === 'auto'[\s\S]*?attachStatblockBlockAutoHeight/);
  assert.match(renderer, /new ResizeObserver\(scheduleMeasure\)/);
  assert.match(renderer, /observeIntrinsicSources\(sources\)/);
  assert.match(renderer, /metadata\.rows = nextRows/);
  assert.match(renderer, /layout\.blocks\[blockId\]\?\.heightMode === 'auto'/);
  assert.match(renderer, /for \(const update of uiState\.gridUpdates\) update\(\)/);
  const helperStart = renderer.indexOf('function attachStatblockBlockAutoHeight(');
  const helperEnd = renderer.indexOf('/** Adds a note-local vertical resize grip.', helperStart);
  const helper = renderer.slice(helperStart, helperEnd);
  assert.doesNotMatch(helper, /block\.type === 'tags'/);
});

test('automatic height expands Entries without retaining their manual scroll viewport', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  assert.match(css, /\.statblock-forge__preview-block\.is-statblock-height-auto:not\(\.is-image\)/);
  assert.match(css, /height: auto !important;[\s\S]*?max-height: none !important;[\s\S]*?overflow: visible !important;/);
  assert.match(css, /\.is-statblock-height-auto\.is-forge-row-count-editable[\s\S]*?flex: 0 0 auto !important;/);
  assert.match(renderer, /measuresRenderedBoxOnly = \['entries', 'scores', 'spells', 'tags', 'pairs'\]/);
  assert.match(renderer, /measuresRenderedBoxOnly \? 0 : sources\.reduce\([\s\S]*?source\.scrollHeight/);
});

test('automatic height measures every Collection block type using its rendered box', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  for (const blockType of ['entries', 'scores', 'spells', 'tags', 'pairs']) {
    assert.match(renderer, new RegExp(`'${blockType}'`));
  }
  assert.match(css, /\.is-statblock-height-auto\.is-forge-row-count-editable[\s\S]*?\.statblock-forge__preview-spells/);
  assert.match(renderer, /map\(\(source\) => source\.getBoundingClientRect\(\)\)/);
});

test('Groups measures its visible content because its inline-edit slot uses display:contents', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  assert.match(renderer, /block\.type === 'spells'[\s\S]*?querySelector<HTMLElement>\('\.statblock-forge__preview-spells'\)/);
  assert.match(renderer, /querySelector<HTMLElement>\('\.statblock-forge__spell-editor'\)/);
  assert.match(renderer, /mutationObserver\?\.disconnect\(\)/);
});

test('Tab resize affordances remain on the right and have a visible surface', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(renderer, /handlePositions = \['bottom-right', 'top-right', 'center-right'\] as const/);
  assert.match(renderer, /handleContext === 'tabs'[\s\S]*?'tabs'/);
  assert.match(renderer, /'tab-panel'/);
  assert.match(css, /is-height-handle-tabs,[\s\S]*?is-height-handle-tab-panel/);
  assert.match(css, /is-height-handle-tabs:hover,[\s\S]*?is-height-handle-tab-panel:focus-visible/);
});


test('automatic height observes action rows across Entries, Scores/Tables, Groups, Tags and Pairs', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const helperStart = renderer.indexOf('function attachStatblockBlockAutoHeight(');
  const helperEnd = renderer.indexOf('/** Adds a note-local vertical resize grip.', helperStart);
  const helper = renderer.slice(helperStart, helperEnd);

  for (const selector of [
    '.statblock-forge__entry-actions',
    '.statblock-forge__table-row-actions',
    '.statblock-forge__preview-table-row-actions-cell',
    '.statblock-forge__spell-editor-actions',
  ]) assert.ok(helper.includes(selector), `missing measured Collection action selector: ${selector}`);

  assert.match(helper, /querySelectorAll<HTMLElement>\(collectionActionSelector\)/);
  assert.match(helper, /return \[\.\.\.new Set\(\[\.\.\.primarySources, \.\.\.actionSources\]\)\]/);
  assert.match(helper, /const renderedVerticalExtent = measuresRenderedBoxOnly/);
  assert.match(helper, /if \(measuresRenderedBoxOnly && typeof MutationObserver !== 'undefined'\)/);
  assert.match(helper, /attributeFilter: \['class', 'hidden'\]/);
});
