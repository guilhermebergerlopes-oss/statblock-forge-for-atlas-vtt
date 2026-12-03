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

test('a late save cannot tear down a Field that regained focus inside Shadow DOM', () => {
  const focusGuard = sectionBetween('const hasFocusWithinRegion = ', 'const closeActive = ');
  assert.match(focusGuard, /deepActiveElement\(region\.root\.ownerDocument\)/);
  assert.match(focusGuard, /isComposedNodeWithin\(region\.root, focused\)/);
  assert.match(focusGuard, /session\.containsFocusTarget\?\.\(focused\)/);

  const close = sectionBetween('const closeActive = ', 'const focusSession = ');
  assert.match(close, /active !== region && !hasFocusWithinRegion\(region\)/);
  assert.doesNotMatch(close, /region\.root\.contains\(region\.root\.ownerDocument\.activeElement\)/);
});

test('Field re-entry remains guarded even before the queued activation updates the active region', () => {
  const handler = sectionBetween('const hasFocusWithinRegion = ', 'const closeActive = ');
  assert.ok(handler.indexOf('deepActiveElement(') < handler.indexOf('isComposedNodeWithin('));
  assert.match(handler, /for \(const session of region\.sessions\.values\(\)\)/);
  assert.match(handler, /session\.eventRoot[\s\S]*?session\.control\.closest/);
});
