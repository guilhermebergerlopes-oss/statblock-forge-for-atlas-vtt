import test from 'node:test';
import assert from 'node:assert/strict';
import { commitInlineEditInBackground } from '../src/render/inlineEditCommitTracker.ts';

test('a pending Vault write never blocks switching to another inline Field', async () => {
  let resolveSave;
  let settled = false;
  let resolveSettled;
  const settledPromise = new Promise((resolve) => { resolveSettled = resolve; });
  const session = { fieldKey: 'field-a' };
  commitInlineEditInBackground(
    session,
    () => new Promise((resolve) => { resolveSave = resolve; }),
    (_target, saved) => { settled = saved; resolveSettled(saved); },
  );

  // The caller can continue its transition without awaiting the Vault write.
  await Promise.resolve();
  assert.equal(typeof resolveSave, 'function');
  assert.equal(settled, false);

  resolveSave(true);
  assert.equal(await settledPromise, true);
  assert.equal(settled, true);
});

test('a failed background write reports failure without rejecting navigation', async () => {
  let result = null;
  let resolveSettled;
  const settledPromise = new Promise((resolve) => { resolveSettled = resolve; });
  const session = { fieldKey: 'field-b' };
  commitInlineEditInBackground(
    session,
    async () => { throw new Error('Vault write failed'); },
    (_target, saved) => { result = saved; resolveSettled(saved); },
  );
  assert.equal(await settledPromise, false);
  assert.equal(result, false);
});

test('Tab navigation uses the background save path for both inline Fields and Entries', async () => {
  const source = await (await import('node:fs/promises')).readFile(
    new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8',
  );
  const fieldTabStart = source.indexOf("if (event.key === 'Tab') {", source.indexOf('const attachSessionHandlers = '));
  const fieldTabEnd = source.indexOf("if (event.key === 'Enter'", fieldTabStart);
  assert.ok(fieldTabStart >= 0 && fieldTabEnd > fieldTabStart);
  const fieldTab = source.slice(fieldTabStart, fieldTabEnd);
  assert.doesNotMatch(fieldTab, /await commitSession\(session\)/);
  assert.match(fieldTab, /await closeActive\(true\)/);

  const entryTabStart = source.indexOf('const onEntryBoundaryTab = ');
  const entryTabEnd = source.indexOf("card.addEventListener('keydown', onEntryBoundaryTab", entryTabStart);
  assert.ok(entryTabStart >= 0 && entryTabEnd > entryTabStart);
  const entryTab = source.slice(entryTabStart, entryTabEnd);
  assert.match(entryTab, /commitInlineEditInBackground\(session/);
  assert.doesNotMatch(entryTab, /await commitSession\(session\)/);
});
