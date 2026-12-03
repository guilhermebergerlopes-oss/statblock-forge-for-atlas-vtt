import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');

function between(start, end) {
  const a = source.indexOf(start);
  assert.notEqual(a, -1, `missing ${start}`);
  const b = source.indexOf(end, a + start.length);
  assert.notEqual(b, -1, `missing ${end}`);
  return source.slice(a, b);
}

test('all inline editor constructors can mount while a previous Field write is pending', () => {
  const opening = source.match(/if \(!(?:value|display)\.isConnected \|\| runtime\.isSaving\) return null;/g) ?? [];
  assert.equal(opening.length, 0);
  for (const snippet of [
    'if (!value.isConnected) return null;',
    'if (!display.isConnected) return null;',
  ]) assert.ok(source.includes(snippet));
});

test('focus selection never redirects a click on Field B to Field A', () => {
  const focus = between('const focusSession = ', 'const attachSessionHandlers = ');
  assert.match(focus, /fieldKey\s*\?\s*region\.sessions\.get\(fieldKey\)/);
  assert.match(focus, /if \(!session \|\| !session\.control\.isConnected\)/);
  assert.doesNotMatch(focus, /\?\?\s*region\.sessions\.values\(\)\.next\(\)/);
});

test('a missing session is created again when its block is already active', () => {
  const open = between('const openRegion = ', '// Selection must be reachable from every Forge-rendered surface.');
  assert.match(open, /ensureRegionSessions\(region, fieldKey\)/);
});

test('the owning Forge Block captures clicks and checks exact slot identity, not Atlas frame ancestry', () => {
  const click = between("region.root.addEventListener('click', (event) => {", "region.root.addEventListener('keydown', (event) => {");
  assert.match(click, /region\.slots\.find\(\(entry\) => entry\.node === slotNode/);
  assert.match(click, /\}, true\);/);
  assert.doesNotMatch(click, /closest\('\[data-block-id\]'\)/);
});


test('all render surfaces share the canonical inline editor binding', () => {
  const render = between('export function renderStatblock(options: StatblockRenderOptions)', 'export function renderStatblockPreview(');
  assert.match(render, /if \(numericRuntime\.canEdit\) bindAtlasInlineBlockEditing\(card/);
});

test('the common editor transition does not await async persistence', () => {
  const close = between('const closeActive = ', 'const focusSession = ');
  assert.match(close, /region\.root\.classList\.remove\('atlas-sb-pane-editing'\)/);
  assert.match(close, /active = null/);
  assert.match(close, /commitInlineEditInBackground\(session, commitSession/);
  assert.doesNotMatch(close, /await commitSession/);
});
