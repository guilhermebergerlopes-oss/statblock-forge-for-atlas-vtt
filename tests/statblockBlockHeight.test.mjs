import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { captureGridPlacementAnchors, packPhysicalGrid, requiredRowsForBlock } from '../src/templates/gridLayout.ts';
import { gridRowsFromScaledPointerDelta } from '../src/views/templateGridGeometry.ts';
import { SourceMetadataRefreshGate } from '../src/views/sourceMetadataRefreshGate.ts';
import {
  FORGE_STATBLOCK_BLOCK_HEIGHTS_KEY,
  readStatblockBlockHeights,
  withStatblockBlockHeight,
} from '../src/statblocks/statblockBlockHeights.ts';

function layout(blocks, dense = true) {
  return {
    format: 'statblock-forge-layout',
    version: 1,
    templateId: 'adjustable-height-test',
    columns: 12,
    dense,
    blocks,
    abilityParts: {},
  };
}

const blocks = [
  { id: 'a', type: 'stat', field: 'a', label: 'A' },
  { id: 'b', type: 'stat', field: 'b', label: 'B' },
  { id: 'c', type: 'stat', field: 'c', label: 'C' },
  { id: 'd', type: 'stat', field: 'd', label: 'D' },
];

test('pointer distance maps to the same number of Grid rows at every sheet zoom', () => {
  assert.equal(gridRowsFromScaledPointerDelta(60, 60, 1), 1);
  assert.equal(gridRowsFromScaledPointerDelta(30, 60, 0.5), 1);
  assert.equal(gridRowsFromScaledPointerDelta(120, 60, 2), 1);
  assert.equal(gridRowsFromScaledPointerDelta(-30, 60, 0.5), -1);
  assert.equal(gridRowsFromScaledPointerDelta(Number.NaN, 60, 1), 0);
});

test('Dense arrangement is captured, then height resize pushes only colliding blocks downward', () => {
  const current = layout({
    a: { span: 6, rows: 1, appearance: {}, adjustableHeight: true },
    b: { span: 6, rows: 1, appearance: {} },
    c: { span: 6, rows: 1, appearance: {} },
    d: { span: 6, rows: 1, appearance: {} },
  }, true);
  const original = packPhysicalGrid(blocks, current);
  captureGridPlacementAnchors(blocks, current, { a: 1, b: 1, c: 1, d: 1 });
  current.dense = false;
  const captured = packPhysicalGrid(blocks, current);
  assert.deepEqual(captured.map(({ id, x, y }) => ({ id, x, y })), original.map(({ id, x, y }) => ({ id, x, y })));

  current.blocks.a.rows = 3;
  const resized = packPhysicalGrid(blocks, current);
  const beforeById = new Map(original.map((item) => [item.id, item]));
  const afterById = new Map(resized.map((item) => [item.id, item]));
  assert.equal(afterById.get('a').x, beforeById.get('a').x);
  assert.equal(afterById.get('a').y, beforeById.get('a').y);
  assert.equal(afterById.get('b').x, beforeById.get('b').x);
  assert.equal(afterById.get('b').y, beforeById.get('b').y);
  assert.equal(afterById.get('d').x, beforeById.get('d').x);
  assert.equal(afterById.get('d').y, beforeById.get('d').y);
  assert.equal(afterById.get('c').x, beforeById.get('c').x);
  assert.ok(afterById.get('c').y >= afterById.get('a').y + afterById.get('a').rows);

  // Collision resolution must not turn pushed rows into new source anchors.
  for (const id of ['b', 'c', 'd']) {
    assert.equal(current.blocks[id].anchorRow, beforeById.get(id).y);
  }
  current.blocks.a.rows = 1;
  const restored = packPhysicalGrid(blocks, current);
  assert.deepEqual(
    restored.map(({ id, x, y }) => ({ id, x, y })),
    original.map(({ id, x, y }) => ({ id, x, y })),
    'reducing the resized block must restore every pushed block to its captured position',
  );
});

test('non-Dense layouts without saved anchors retain their existing positions during a resize', () => {
  const current = layout({
    a: { span: 6, rows: 1, appearance: {}, adjustableHeight: true },
    b: { span: 6, rows: 1, appearance: {} },
    c: { span: 6, rows: 1, appearance: {} },
    d: { span: 6, rows: 1, appearance: {} },
  }, false);
  const original = packPhysicalGrid(blocks, current);
  captureGridPlacementAnchors(blocks, current, { a: 1, b: 1, c: 1, d: 1 }, false);
  const captured = packPhysicalGrid(blocks, current);
  assert.deepEqual(captured.map(({ id, x, y }) => ({ id, x, y })), original.map(({ id, x, y }) => ({ id, x, y })));

  current.blocks.a.rows = 3;
  const resized = packPhysicalGrid(blocks, current);
  const beforeById = new Map(original.map((item) => [item.id, item]));
  const afterById = new Map(resized.map((item) => [item.id, item]));
  for (const id of ['a', 'b', 'd']) {
    assert.equal(afterById.get(id).x, beforeById.get(id).x);
  }
  assert.equal(afterById.get('a').y, beforeById.get('a').y);
  assert.equal(afterById.get('b').y, beforeById.get('b').y);
  assert.equal(afterById.get('d').y, beforeById.get('d').y);
  assert.equal(afterById.get('c').x, beforeById.get('c').x);
  assert.ok(afterById.get('c').y >= afterById.get('a').y + afterById.get('a').rows);

  for (const id of ['b', 'c', 'd']) {
    assert.equal(current.blocks[id].anchorRow, beforeById.get(id).y);
  }
  current.blocks.a.rows = 1;
  const restored = packPhysicalGrid(blocks, current);
  assert.deepEqual(
    restored.map(({ id, x, y }) => ({ id, x, y })),
    original.map(({ id, x, y }) => ({ id, x, y })),
    'sparse statblocks must reclaim rows after a block is reduced',
  );
});

test('sparse Grid placement replaces metadata entries, so resize controls must re-resolve them', () => {
  const current = layout({
    a: { span: 6, rows: 1, appearance: {}, adjustableHeight: true },
    b: { span: 6, rows: 1, appearance: {} },
  }, false);
  const staleReference = current.blocks.a;
  packPhysicalGrid(blocks.slice(0, 2), current);
  assert.notEqual(current.blocks.a, staleReference, 'the placement pass replaces the metadata object');
  current.blocks.a.rows = 3;
  const resized = packPhysicalGrid(blocks.slice(0, 2), current);
  assert.equal(resized.find((placement) => placement.id === 'a')?.rows, 3);
});

test('per-statblock block height metadata is normalized and independent from the template layout', () => {
  const raw = { a: 4, b: '8', invalid: 'x', '': 2, excessive: 999999 };
  assert.deepEqual(readStatblockBlockHeights({ [FORGE_STATBLOCK_BLOCK_HEIGHTS_KEY]: raw }), {
    a: 4, b: 8, excessive: 10000,
  });
  const next = withStatblockBlockHeight(raw, 'a', 6);
  assert.equal(next.a, 6);
  assert.equal(raw.a, 4);
  const removed = withStatblockBlockHeight(next, 'a', null);
  assert.equal(Object.hasOwn(removed, 'a'), false);
});

test('final renderer captures Dense positions before applying note overrides and exposes the grip only for enabled blocks', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  assert.match(renderer, /captureGridPlacementAnchors\([\s\S]*?sourceModel\.data,[\s\S]*?visualDenseLayout,[\s\S]*?\);/);
  assert.match(renderer, /layout\.dense = false/);
  assert.match(renderer, /commit && didResize/);
  assert.match(renderer, /role', 'slider'/);
  assert.match(renderer, /aria-valuenow/);
  assert.match(renderer, /const boundedRows = Math\.max\(1, Math\.min\(MAX_BLOCK_ROWS, Math\.round\(rows\)\)\);/);
  assert.match(renderer, /visualDenseLayout/);
  assert.match(renderer, /heightMetadata\?\.adjustableHeight === true && uiState/);
  assert.match(renderer, /heightMetadata\.heightMode === 'auto'[\s\S]*?attachStatblockBlockAutoHeight/);
  assert.match(renderer, /attachStatblockBlockHeightHandle\([\s\S]*?node, block, layout, options, uiState, nestingDepth,[\s\S]*?'default'/);
  assert.match(renderer, /dataset\.forgeBlockHeightResizeHandle = 'true'/);
  assert.match(renderer, /querySelector<HTMLElement>\('\.statblock-forge__preview-grid\.is-root'\)/, 'nested blocks must measure the root statblock grid tracks');
  const handleStart = renderer.indexOf('function attachStatblockBlockHeightHandle(');
  const handleEnd = renderer.indexOf('/**\n * Keeps the real Forge block mounted', handleStart);
  const heightHandle = renderer.slice(handleStart, handleEnd);
  assert.match(heightHandle, /const metadataForBlock = \(\) => layout\.blocks\[block\.id\]/, 'resize handlers must resolve the current metadata entry after layout normalization replaces it');
  assert.match(heightHandle, /metadataForBlock\(\)\.rows = nextRows/);
  assert.match(heightHandle, /metadataForBlock\(\)\.rows = rows/);
  assert.doesNotMatch(heightHandle, /const metadata = layout\.blocks\[block\.id\]/, 'resize handlers must not retain a stale metadata object');
  assert.match(heightHandle, /ownerDocument\.addEventListener\('pointermove', onMove, \{ capture: true, passive: false \}\)/);
  assert.match(renderer, /gridRowsFromScaledPointerDelta\(moveEvent\.clientY - startY, rowStep, verticalScale\)/);
  assert.doesNotMatch(renderer, /window\.addEventListener\('pointermove', onMove/);
});

test('Template Inspector exposes Adjustable height in statblock as a per-block option', async () => {
  const view = await readFile(new URL('../src/views/TemplateEditorView.ts', import.meta.url), 'utf8');
  const localization = await readFile(new URL('../src/i18n/localization.ts', import.meta.url), 'utf8');
  assert.match(view, /Adjustable height in statblock/);
  assert.match(view, /meta\.adjustableHeight = true/);
  assert.match(localization, /'Adjustable height in statblock': \{ en: 'Adjustable height in statblock', 'pt-BR': 'Altura Ajustável no statblock' \}/);
});

test('Statblock surface loads and saves note-local heights without mutating the Template', async () => {
  const surface = await readFile(new URL('../src/views/StatblockRenderSurface.ts', import.meta.url), 'utf8');
  assert.match(surface, /readStatblockBlockHeights\(source\.raw\[FORGE_STATBLOCK_BLOCK_HEIGHTS_KEY\]\)/);
  assert.match(surface, /blockHeightOverrides: this\.blockHeights/);
  assert.match(surface, /onBlockHeightChange: \(blockId, rows\) => this\.saveStatblockBlockHeight\(source, blockId, rows\)/);
  assert.match(surface, /frontmatter\[FORGE_STATBLOCK_BLOCK_HEIGHTS_KEY\] = heights/);
});

test('height writes suppress their own metadata refresh so resize and scroll position are not reset', async () => {
  const source = await readFile(new URL('../src/views/StatblockRenderSurface.ts', import.meta.url), 'utf8');
  const start = source.indexOf('private saveStatblockBlockHeight(');
  const end = source.indexOf('/** Shows the Template', start);
  assert.ok(start >= 0 && end > start, 'height persistence method is present');
  const method = source.slice(start, end);
  assert.match(method, /source\.format === 'markdown-frontmatter'[\s\S]*?sourceMetadataRefreshGate\.expect\(source\.path\)/);
  assert.match(method, /catch \(error\)[\s\S]*?sourceMetadataRefreshGate\.cancel\(source\.path\)/);

  const gate = new SourceMetadataRefreshGate(2_000);
  gate.expect('Characters/Test.md', 100);
  assert.equal(gate.consume('Characters/Test.md', 101), true);
  assert.equal(gate.consume('Characters/Test.md', 102), false);
});

test('collapsing content inside a Tabs panel shrinks the Tabs container rows', () => {
  const content = { id: 'tab-content', type: 'stat', field: 'value', label: 'Value' };
  const nestedSection = { id: 'nested-section', type: 'section', collapsible: 'open', blocks: [content] };
  const tabSection = { id: 'tab-section', type: 'section', blocks: [nestedSection] };
  const tabs = { id: 'tabs', type: 'tabs', blocks: [tabSection] };
  const current = layout({
    tabs: { span: 12, rows: 8, appearance: {} },
    'tab-section': { span: 12, rows: 7, appearance: {} },
    'nested-section': { span: 12, rows: 6, appearance: {} },
    'tab-content': { span: 12, rows: 5, appearance: {} },
  });

  const expandedRows = requiredRowsForBlock(tabs, current);
  const collapsedDescendants = new Set(['tab-content']);
  const collapsedRows = requiredRowsForBlock(tabs, current, false, collapsedDescendants);

  assert.equal(expandedRows, 8);
  assert.equal(collapsedRows, 2, 'Tabs keeps only its navigation row and the visible Section summary row');
});
