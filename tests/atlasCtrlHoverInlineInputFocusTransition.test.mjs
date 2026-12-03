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

test('a requested Field never falls back to focusing the first editor', () => {
  const focus = sectionBetween('const focusSession = ', 'const attachSessionHandlers = ');
  assert.match(focus, /const session = fieldKey\s*\?\s*region\.sessions\.get\(fieldKey\)/);
  assert.match(focus, /if \(!session \|\| !session\.control\.isConnected\)/);
  assert.doesNotMatch(focus, /region\.sessions\.values\(\)\.next\(\)\.value[^;]*\?\?/);
});

test('inline editor sessions can mount while another Field save is pending', () => {
  const mount = sectionBetween('const ensureRegionSessions = ', 'const openRegion = ');
  assert.match(mount, /const session = definition\.open\(\)/);
  assert.match(mount, /Mount editors during an unrelated serialized save/);
  for (const marker of [
    'if (!value.isConnected) return null;',
    'if (!display.isConnected) return null;',
  ]) assert.match(source, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(source, /if \(!(?:value|display)\.isConnected \|\| runtime\.isSaving\) return null;/);
});

test('same-block activation retries missing sessions instead of leaving the region unusable', () => {
  const open = sectionBetween('const openRegion = ', '// Selection must be reachable from every Forge-rendered surface.');
  assert.match(open, /ensureRegionSessions\(region, fieldKey\)/);
  assert.match(open, /ensureRegionSessions\(region, fieldKey\)/);
});

test('ordinary Field activation uses block capture and exact slot ownership', () => {
  const click = sectionBetween("region.root.addEventListener('click', (event) => {", "region.root.addEventListener('keydown', (event) => {");
  assert.match(click, /region\.slots\.find\(\(entry\) => entry\.node === slotNode/);
  assert.match(click, /openRegion\(region, ownedSlot\.definition\.fieldKey\)/);
  assert.doesNotMatch(click, /closest\('\[data-block-id\]'\)/);
  const listener = source.slice(source.indexOf("region.root.addEventListener('click', (event) => {"), source.indexOf("region.root.addEventListener('keydown', (event) => {"));
  assert.match(listener, /\}, true\);/);
});

test('nested parent Blocks cannot claim a child Block Field', () => {
  const click = sectionBetween("region.root.addEventListener('click', (event) => {", "region.root.addEventListener('keydown', (event) => {");
  assert.match(click, /entry\.node === slotNode/);
  assert.match(click, /if \(!ownedSlot\) return/);
});

test('Choice popovers keep their dedicated exact-slot activation and portal focus support', () => {
  const selection = sectionBetween('// Selection must be reachable from every Forge-rendered surface.', '// Handle Collection custom-value actions');
  const focus = sectionBetween('const hasFocusWithinRegion = ', 'const closeActive = ');
  assert.match(selection, /selectionRegionsBySlot/);
  assert.match(selection, /openRegion\(region, fieldKey\)/);
  assert.match(focus, /session\.containsFocusTarget\?\.\(focused\)/);
});
