import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createInlineEditCommitTracker } from '../src/render/inlineEditCommitTracker.ts';

const source = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');

function sectionBetween(start, end) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, `missing source marker: ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `missing source marker: ${end}`);
  return source.slice(from, to);
}

test('untouched sibling editors cannot block a transition to another field', async () => {
  const tracker = createInlineEditCommitTracker();
  let untouchedCalls = 0;
  const untouched = { commit: async () => { untouchedCalls += 1; return false; } };

  assert.equal(await tracker.commit(untouched), true);
  assert.equal(untouchedCalls, 0);
  assert.equal(tracker.isDirty(untouched), false);
});

test('changed editor is saved and remains pending after validation failure', async () => {
  const tracker = createInlineEditCommitTracker();
  let valid = false;
  let calls = 0;
  const changed = { commit: async () => { calls += 1; return valid; } };

  tracker.markDirty(changed);
  assert.equal(await tracker.commit(changed), false);
  assert.equal(tracker.isDirty(changed), true);
  valid = true;
  assert.equal(await tracker.commit(changed), true);
  assert.equal(calls, 2);
  assert.equal(tracker.isDirty(changed), false);
});

test('edits made during an asynchronous save are committed before the editor closes', async () => {
  const tracker = createInlineEditCommitTracker();
  let calls = 0;
  let finishFirst;
  const changed = {
    commit: async () => {
      calls += 1;
      if (calls === 1) return new Promise((resolve) => { finishFirst = resolve; });
      return true;
    },
  };

  tracker.markDirty(changed);
  const pending = tracker.commit(changed);
  await Promise.resolve();
  tracker.markDirty(changed);
  finishFirst(true);

  assert.equal(await pending, true);
  assert.equal(calls, 2);
  assert.equal(tracker.isDirty(changed), false);
});

test('renderer marks input/change edits and closes only dirty sessions', () => {
  const activation = sectionBetween('const attachSessionHandlers = ', 'const ensureRegionSessions = ');
  assert.match(activation, /eventRoot\.addEventListener\('input',\s*\(\) => commitTracker\.markDirty\(session\), true\)/);
  assert.match(activation, /eventRoot\.addEventListener\('change',\s*\(\) => commitTracker\.markDirty\(session\), true\)/);
  const close = sectionBetween('const closeActive = ', 'const focusSession = ');
  assert.match(close, /commitInlineEditInBackground\(session, commitSession/);
  const cleanup = sectionBetween('const closeSession = ', 'const closeActive = ');
  assert.match(cleanup, /commitTracker\.forget\(session\)/);
});
