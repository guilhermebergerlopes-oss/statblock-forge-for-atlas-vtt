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

test('inline editor close callbacks do not reference an undeclared modal', () => {
  assert.doesNotMatch(source, /\bmodal\.remove\(\)/);
});

test('closing a session always releases its registry entry before editor cleanup', () => {
  const close = between('const closeSession = ', 'const hasFocusWithinRegion = ');
  assert.match(close, /region\.sessions\.delete\(fieldKey\)/);
  assert.match(close, /try\s*\{\s*session\.close\(\)/);
  assert.match(close, /catch\s*\(error\)/);
});

test('a disconnected stale editor is disposed through the shared safe cleanup path', () => {
  const ensure = between('const ensureRegionSessions = ', 'const openRegion = ');
  assert.match(ensure, /if \(existingSession\) closeSession\(region, definition\.fieldKey, existingSession\)/);
  assert.match(ensure, /const session = definition\.open\(\)/);
});
