import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');

function sectionBetween(start, end) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, `missing source marker: ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `missing source marker: ${end}`);
  return source.slice(from, to);
}

test('repeated input focus uses the same block-local route as Forge 0.8.1', () => {
  const blockClick = sectionBetween("region.root.addEventListener('click', (event) => {", "region.root.addEventListener('keydown', (event) => {");
  assert.match(blockClick, /region\.root\.addEventListener\('click'/);
  assert.match(blockClick, /composedEventMatches\(event, ownInteractions\)/);
  assert.match(blockClick, /entry\.node === slotNode/);
  assert.match(blockClick, /openRegion\(region, ownedSlot\.definition\.fieldKey\)/);
  assert.match(blockClick, /\}, true\);/);
  assert.doesNotMatch(blockClick, /closest\('\[data-block-id\]'\)/);
  assert.doesNotMatch(source, /refocusExistingInlineControl|inlineRegionBySlot/);
  assert.doesNotMatch(source, /card\.addEventListener\('pointerdown',/);
});

test('mounted editor layers remain attached to their original slot', () => {
  const slot = sectionBetween('function createInlineEditSlot(', 'interface InlineEditRegion');
  assert.match(slot, /slot\.append\(layer\)/);
  assert.match(slot, /rest\.inert = true/);
  assert.match(slot, /rest\.inert = false/);
});
