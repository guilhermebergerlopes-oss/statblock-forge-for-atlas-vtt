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

test('a stale focusout cannot close an editor after focus returns before queued cleanup', () => {
  const handler = sectionBetween("region.root.addEventListener('focusout', (event) => {", '// A Scores table owns cell clicks itself.');
  assert.match(handler, /queueMicrotask\(\(\) =>/);
  assert.match(handler, /if \(active !== region \|\| hasFocusWithinRegion\(region\)\) return;/);
  assert.match(handler, /void schedule\(async \(\) => \{[\s\S]*?if \(active !== region \|\| hasFocusWithinRegion\(region\)\) return;[\s\S]*?await closeActive\(true\);/);
  assert.equal((handler.match(/hasFocusWithinRegion\(region\)/g) ?? []).length, 2);
});
