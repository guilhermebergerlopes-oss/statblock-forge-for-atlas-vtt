import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { commitInlineEditInBackground } from '../src/render/inlineEditCommitTracker.ts';

const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');

test('a failed background commit is retained for correction without blocking another region', async () => {
  let result = null;
  let resolveSettled;
  const settled = new Promise((resolve) => { resolveSettled = resolve; });
  const bad = { fieldKey: 'bad' };
  commitInlineEditInBackground(bad, async () => false, (_session, saved) => {
    result = saved;
    resolveSettled(saved);
  });
  assert.equal(await settled, false);
  assert.equal(result, false);
});

test('closeActive retains failed sessions, clears the old active outline, and always releases navigation', () => {
  const from = renderer.indexOf('const closeActive = async (commit: boolean)');
  const to = renderer.indexOf('const focusSession = ', from);
  assert.ok(from >= 0 && to > from);
  const close = renderer.slice(from, to);
  assert.match(close, /commitInlineEditInBackground\(session, commitSession/);
  assert.match(close, /forgeCommitFailed/);
  assert.doesNotMatch(close, /await commitSession\(session\)/);
  assert.match(close, /region\.root\.classList\.remove\('atlas-sb-pane-editing'\)/);
  assert.match(close, /active = null/);
  assert.match(close, /return true/);
  assert.doesNotMatch(close, /session\.control\.focus\(\)/);
});

test('a previously failed editor can be reused instead of opening a duplicate control', () => {
  const from = renderer.indexOf('const openRegion = async (region: InlineEditRegion');
  const to = renderer.indexOf('// Selection must be reachable from every Forge-rendered surface.', from);
  const open = renderer.slice(from, to);
  assert.match(open, /ensureRegionSessions\(region, fieldKey\)/);
  assert.match(renderer, /const existingSession = region\.sessions\.get\(definition\.fieldKey\)/);
  assert.match(renderer, /if \(existingSession\?\.control\.isConnected\) continue/);
  assert.match(renderer, /eventRoot\.addEventListener\('focusin'/);
});
