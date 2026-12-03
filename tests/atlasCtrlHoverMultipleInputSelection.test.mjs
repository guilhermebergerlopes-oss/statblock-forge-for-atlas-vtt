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

const selection = sectionBetween('// Selection must be reachable from every Forge-rendered surface.', '// Handle Collection custom-value actions');
const local = sectionBetween("region.root.addEventListener('click', (event) => {", "region.root.addEventListener('keydown', (event) => {");

test('Choice Fields keep their dedicated exact-slot activation route', () => {
  assert.match(selection, /const selectionRegionsBySlot = new Map<HTMLElement, InlineEditRegion>\(\)/);
  assert.match(selection, /fieldsByKey\.get\(slot\.definition\.fieldKey\)\?\.type === 'choice'/);
  assert.match(selection, /selectionRegionsBySlot\.get\(slot\)/);
  assert.match(selection, /openRegion\(region, fieldKey\)/);
});

test('ordinary inline Fields use exact-slot capture without intercepting mounted controls', () => {
  assert.match(local, /region\.slots\.find\(\(entry\) => entry\.node === slotNode/);
  assert.match(local, /composedEventMatches\(event, ownInteractions\)/);
  assert.match(local, /openRegion\(region, ownedSlot\.definition\.fieldKey\)/);
  assert.match(local, /\}, true\);/);
  assert.match(source, /region\.root\.addEventListener\('click', \(event\) => \{/);
  assert.doesNotMatch(local, /closest\('\[data-block-id\]'\)/);
  assert.doesNotMatch(source, /inlineRegionBySlot|refocusExistingInlineControl|card\.addEventListener\('pointerdown'|card\.addEventListener\('click', \(event\) => \{[\s\S]{0,800}openRegion\(owner\.region/);
});

test('a block keeps its per-field editor sessions and focuses the requested field', () => {
  const open = sectionBetween('const openRegion = ', '// Selection must be reachable from every Forge-rendered surface.');
  assert.match(open, /ensureRegionSessions\(region, fieldKey\)/);
  const ensure = sectionBetween('const ensureRegionSessions = ', 'const openRegion = ');
  assert.match(ensure, /region\.sessions\.set\(definition\.fieldKey, session\)/);
  assert.match(open, /focusSession\(region, fieldKey\)/);
});
