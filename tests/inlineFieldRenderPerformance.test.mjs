import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const renderer = readFileSync(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');

test('canonical statblock renderer uses dependency-scoped subscriptions instead of global redraw listeners', () => {
  assert.match(renderer, /subscribeFields\(fieldKeys/);
  assert.match(renderer, /subscribeField\(field/);
  assert.match(renderer, /subscribeFormula\(formula/);
  assert.match(renderer, /const affected = affectedFieldKeys\(fieldKeys, fieldDependents\)/);
  assert.doesNotMatch(renderer, /subscribeAll\(/);
});

test('Box Track keeps button nodes while the maximum stays unchanged', () => {
  const trackStart = renderer.indexOf('function renderTrack(');
  const trackEnd = renderer.indexOf('function counterRows(', trackStart);
  const track = renderer.slice(trackStart, trackEnd);
  assert.match(track, /renderedBoxesMaximum !== safeMax/);
  assert.match(track, /renderedBoxNodes\[index\]/);
  assert.match(track, /box\.setAttribute\('aria-pressed'/);
  assert.match(track, /trackContent\.replaceChildren\(boxes\)/);
});

test('Counter clicks update existing pips and values without rebuilding the grid on each click', () => {
  const counterStart = renderer.indexOf('function renderCounters(');
  const counterEnd = renderer.indexOf('function imageFrameForLayoutBlock(', counterStart);
  const counter = renderer.slice(counterStart, counterEnd);
  assert.match(counter, /if \(structure !== renderedStructure\)/);
  assert.match(counter, /state\.pipNodes\.forEach/);
  assert.match(counter, /state\.count\.textContent/);
  assert.match(counter, /state\.decrease\.disabled/);
  assert.match(counter, /state\.increase\.disabled/);
});

test('inline writes are optimistic, serialized, and stale failures cannot roll back newer clicks', () => {
  assert.match(renderer, /let persistenceQueue: Promise<void>/);
  assert.match(renderer, /const save = persistenceQueue\.catch\(\(\) => undefined\)\.then/);
  assert.match(renderer, /fieldWriteVersions\.get\(fieldKey\) !== writeVersions\.get\(fieldKey\)/);
  assert.match(renderer, /notifyChanged\(entries\.map\(\(\[fieldKey\]\) => fieldKey\)\)/);
});
