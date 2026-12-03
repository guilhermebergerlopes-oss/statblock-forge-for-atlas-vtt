import test from 'node:test';
import assert from 'node:assert/strict';
import { physicalGridSpan, rowLogicalSpan, spanBaseColumns } from '../src/templates/gridSpan.ts';
import { createBlankTemplate, createForgeLayout, parseForgeLayout, serializeForgeLayout } from '../src/templates/forgeTemplate.ts';
import { addLayoutBlock, resizeLayoutBlock, validateLayoutDocument } from '../src/templates/layoutEditorModel.ts';
import { gridResizeSpanFromStep } from '../src/views/templateCanvasResize.ts';
import { packPhysicalGrid } from '../src/templates/gridLayout.ts';

function makeGrid(blocks, metadata, columns = 24) {
  return {
    format: 'statblock-forge-layout',
    version: 1,
    templateId: 'grid-span-scale-test',
    columns,
    dense: true,
    blocks: metadata,
    abilityParts: {},
  };
}

test('legacy 12-part widths are proportionally mapped into a 24-column Grid', () => {
  assert.equal(spanBaseColumns({ span: 6 }), 12);
  assert.equal(physicalGridSpan({ span: 6 }, 24), 12);
  assert.equal(physicalGridSpan({ span: 3 }, 24), 6);
  assert.equal(physicalGridSpan({ span: 6 }, 12), 6);
});

test('Grid widths edited on 24 columns can use every physical column', () => {
  const metadata = { span: 13, spanColumns: 24 };
  assert.equal(physicalGridSpan(metadata, 24), 13);
  assert.equal(physicalGridSpan(metadata, 12), 7);
  assert.equal(physicalGridSpan(metadata, 8), 4);
});

test('Row children retain their 12-part proportional width when moved from a Grid', () => {
  assert.equal(rowLogicalSpan({ span: 13, spanColumns: 24 }), 7);
  assert.equal(rowLogicalSpan({ span: 12, spanColumns: 24 }), 6);
  assert.equal(rowLogicalSpan({ span: 6 }), 6);
});

test('physical Grid packing places a 7-column block directly before a 17-column block', () => {
  const blocks = [
    { id: 'first', type: 'stat' },
    { id: 'second', type: 'stat' },
  ];
  const layout = makeGrid(blocks, {
    first: { span: 7, spanColumns: 24, rows: 1, appearance: {} },
    second: { span: 17, spanColumns: 24, rows: 1, appearance: {} },
  });
  const placements = packPhysicalGrid(blocks, layout);
  assert.deepEqual(placements.map(({ id, x, span }) => ({ id, x, span })), [
    { id: 'first', x: 0, span: 7 },
    { id: 'second', x: 7, span: 17 },
  ]);
});

test('changing Grid column count preserves stored width proportions across serialization', () => {
  const template = createBlankTemplate('Grid span persistence');
  template.layout.blocks = [{ id: 'block-a', type: 'stat' }];
  const layout = createForgeLayout(template);
  layout.columns = 24;
  resizeLayoutBlock(layout, template.layout.blocks[0], 13, 1, 24);

  const parsed = parseForgeLayout(serializeForgeLayout(layout), template);
  assert.equal(parsed.blocks['block-a'].span, 13);
  assert.equal(parsed.blocks['block-a'].spanColumns, 24);
  assert.equal(physicalGridSpan(parsed.blocks['block-a'], 24), 13);
  assert.equal(physicalGridSpan(parsed.blocks['block-a'], 12), 7);
});

test('legacy sidecars without spanColumns keep their original 12-part interpretation', () => {
  const template = createBlankTemplate('Legacy grid span');
  template.layout.blocks = [{ id: 'legacy-block', type: 'stat' }];
  const layout = createForgeLayout(template);
  const legacy = {
    ...layout,
    columns: 24,
    blocks: {
      'legacy-block': { span: 6, rows: 1, appearance: {} },
    },
  };
  const parsed = parseForgeLayout(JSON.stringify(legacy), template);
  assert.equal(parsed.blocks['legacy-block'].span, 6);
  assert.equal(parsed.blocks['legacy-block'].spanColumns, 12);
  assert.equal(physicalGridSpan(parsed.blocks['legacy-block'], 24), 12);
});

test('new blocks use the physical scale of their target Grid while Row children keep 12 parts', () => {
  const template = createBlankTemplate('New block grid scale');
  template.layout.blocks = [{ id: 'row-a', type: 'row', blocks: [] }];
  const layout = createForgeLayout(template);
  layout.columns = 24;

  const gridBlock = addLayoutBlock(template, layout, 'heading');
  assert.equal(layout.blocks[gridBlock.id].span, 24);
  assert.equal(layout.blocks[gridBlock.id].spanColumns, 24);

  const rowBlock = addLayoutBlock(template, layout, 'heading', null, 'row-a');
  assert.equal(layout.blocks[rowBlock.id].span, 6);
  assert.equal(layout.blocks[rowBlock.id].spanColumns, 12);
  assert.deepEqual(validateLayoutDocument(template, layout), []);
});


test('Grid resize snapping uses all 24 physical columns instead of the legacy 12-part Row scale', () => {
  assert.equal(gridResizeSpanFromStep(12, 1, 10, 24), 12);
  assert.equal(gridResizeSpanFromStep(12, 10, 10, 24), 13);
  assert.equal(gridResizeSpanFromStep(23, 10, 10, 24), 24);
});

test('resizeLayoutBlock defaults to the current physical Grid scale', () => {
  const template = createBlankTemplate('Resize current grid scale');
  const block = { id: 'wide-block', type: 'heading' };
  template.layout.blocks = [block];
  const layout = createForgeLayout(template);
  layout.columns = 24;
  resizeLayoutBlock(layout, block, 19, 1);
  assert.equal(layout.blocks[block.id].span, 19);
  assert.equal(layout.blocks[block.id].spanColumns, 24);
  assert.equal(physicalGridSpan(layout.blocks[block.id], 24), 19);
});
