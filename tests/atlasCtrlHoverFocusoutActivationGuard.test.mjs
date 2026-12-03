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

test('focusout cleanup rechecks the active region and deep focus before closing an editor', () => {
  const block = sectionBetween("region.root.addEventListener('focusout', (event) => {", '// A Scores table owns cell clicks itself.');
  assert.match(block, /if \(next && isComposedNodeWithin\(region\.root, next\)\) return/);
  assert.match(block, /if \(active !== region \|\| hasFocusWithinRegion\(region\)\) return;/);
  assert.match(block, /void schedule\(async \(\) => \{[\s\S]*?if \(active !== region \|\| hasFocusWithinRegion\(region\)\) return;[\s\S]*?await closeActive\(true\);/);
  assert.equal((block.match(/hasFocusWithinRegion\(region\)/g) ?? []).length, 2);
  assert.doesNotMatch(block, /region\.root\.contains\(document\.activeElement\)/);
  assert.doesNotMatch(block, /pointerActivationVersion\|regionAtFocusout/);
});

test('editor focusout commits its own session and preserves focus in its portal', () => {
  const open = sectionBetween('const attachSessionHandlers = ', 'const ensureRegionSessions = ');
  assert.match(open, /session\.eventRoot\.addEventListener\('focusout'/);
  assert.match(open, /session\.containsFocusTarget\?\.\(nextTarget\)/);
  assert.match(open, /commitSession\(session\)/);
});

test('there is no card-level pointerup or global focus transition coordinator', () => {
  const core = sectionBetween('let active: InlineEditRegion | null = null;', '// A Scores table owns cell clicks itself.');
  assert.doesNotMatch(core, /card\.addEventListener\('focusin'/);
  assert.doesNotMatch(core, /card\.addEventListener\('focusout'/);
  assert.doesNotMatch(core, /card\.addEventListener\('pointerup'/);
  assert.doesNotMatch(core, /pendingInlineActivation|pointerActivationVersion|suppressNextPointerClick/);
});
