import test from 'node:test';
import assert from 'node:assert/strict';
import { packPhysicalGrid, requiredRowsForBlock } from '../src/templates/gridLayout.ts';
import { readFile } from 'node:fs/promises';

function makeLayout(blocks) {
  return {
    format: 'statblock-forge-layout',
    version: 1,
    templateId: 'tags-auto-height-test',
    columns: 12,
    dense: false,
    blocks,
    abilityParts: {},
  };
}

test('Tags automatically reserve additional rows when wrapped chips exceed one row', () => {
  const tags = { id: 'traits', type: 'tags', field: 'traits', label: 'Traits', look: 'chips' };
  const layout = makeLayout({ traits: { span: 6, rows: 1 }, next: { span: 6, rows: 1 } });
  const sample = { traits: Array.from({ length: 24 }, (_value, index) => `Trait ${index + 1}`) };

  const rows = requiredRowsForBlock(tags, layout, false, new Set(), sample);
  assert.ok(rows > 1, `expected more than one row, received ${rows}`);
});


test('Automatic Tags use the measured row count instead of the character-width estimate', () => {
  const tags = { id: 'traits', type: 'tags', field: 'traits', label: 'Traits', look: 'chips' };
  const sample = { traits: Array.from({ length: 24 }, (_value, index) => `Trait ${index + 1}`) };
  const layout = makeLayout({ traits: { span: 6, rows: 2, adjustableHeight: true, heightMode: 'auto' } });

  // The runtime's DOM observer owns auto sizing. The Grid packer must use its
  // current measured rows verbatim, rather than reintroducing a heuristic that
  // can overestimate content and make a shrunken block stay too tall.
  assert.equal(requiredRowsForBlock(tags, layout, false, new Set(), sample), 2);
  layout.blocks.traits.rows = 4;
  assert.equal(requiredRowsForBlock(tags, layout, false, new Set(), sample), 4);
});

test('Automatic Tags can shrink again after their rendered content becomes shorter', async () => {
  const { rowsForIntrinsicContentHeight } = await import('../src/statblocks/statblockAutoHeight.ts');
  const tags = { id: 'traits', type: 'tags', field: 'traits', label: 'Traits', look: 'bullets' };
  const layout = makeLayout({ traits: { span: 12, rows: 4, adjustableHeight: true, heightMode: 'auto' } });

  const measuredRows = rowsForIntrinsicContentHeight(48, 56, 8, 1);
  layout.blocks.traits.rows = measuredRows;
  assert.equal(requiredRowsForBlock(tags, layout, false, new Set(), { traits: ['Only one item'] }), 1);
});

test('Automatic Tags are measured through their rendered content observer', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const helperStart = renderer.indexOf('function attachStatblockBlockAutoHeight(');
  const helperEnd = renderer.indexOf('/** Adds a note-local vertical resize grip.', helperStart);
  const helper = renderer.slice(helperStart, helperEnd);
  assert.ok(helperStart >= 0 && helperEnd > helperStart);
  assert.match(helper, /for \(const source of sources\)/);
  assert.match(helper, /observeIntrinsicSources\(sources\)/);
  assert.doesNotMatch(helper, /block\.type === 'tags'/);
});

test('Tags block pushes the following block down instead of allowing tags to overlap it', () => {
  const tags = { id: 'traits', type: 'tags', field: 'traits', label: 'Traits', look: 'bullets' };
  const next = { id: 'next', type: 'stat', field: 'armor', label: 'Armor' };
  const layout = makeLayout({ traits: { span: 12, rows: 1 }, next: { span: 12, rows: 1 } });
  layout.blocks.traits.anchorColumn = 0;
  layout.blocks.traits.anchorRow = 0;
  layout.blocks.traits.anchorColumns = 12;
  layout.blocks.next.anchorColumn = 0;
  layout.blocks.next.anchorRow = 0;
  layout.blocks.next.anchorColumns = 12;
  const sample = { traits: ['A', 'B', 'C', 'D', 'E', 'F'], armor: 2 };

  const placements = packPhysicalGrid([tags, next], layout, false, sample);
  const tagsPlacement = placements.find((item) => item.id === 'traits');
  const nextPlacement = placements.find((item) => item.id === 'next');
  assert.ok(tagsPlacement);
  assert.ok(nextPlacement);
  assert.ok(nextPlacement.y >= tagsPlacement.y + tagsPlacement.rows);
});

test('Tags keep the larger manually configured height and support every presentation style', () => {
  const sample = { traits: ['A', 'B', 'C', 'D'] };
  for (const look of ['chips', 'bullets', 'numbered', 'comma']) {
    const block = { id: 'traits', type: 'tags', field: 'traits', label: 'Traits', look };
    const layout = makeLayout({ traits: { span: 12, rows: 5 } });
    assert.equal(requiredRowsForBlock(block, layout, false, new Set(), sample), 5);
  }
});

test('inline Tags list edits immediately refresh sibling Grid placement', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  assert.match(renderer, /registerLayoutRefresh\(\(\) => \{\s*for \(const update of uiState\.gridUpdates\) update\(\);\s*\}\)/);
  assert.match(renderer, /const write = runtime\.setBaseValue\(field\.key, snapshot\);[\s\S]*?runtime\.refreshLayout\(\);[\s\S]*?await write;/);
  assert.match(renderer, /requiredRowsForBlock/);
});
