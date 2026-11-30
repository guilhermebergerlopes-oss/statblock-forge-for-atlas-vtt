import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const rendererPath = new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url);

test('Gauge value node is declared in renderTrack scope for drawTrack updates', async () => {
  const source = await readFile(rendererPath, 'utf8');
  const renderTrackStart = source.indexOf('function renderTrack(');
  const renderTrackEnd = source.indexOf('\nfunction ', renderTrackStart + 1);
  const renderTrack = source.slice(renderTrackStart, renderTrackEnd === -1 ? undefined : renderTrackEnd);
  const outerDeclaration = renderTrack.indexOf('let gaugeValueNode: HTMLElement | null = null;');
  const gaugeBranch = renderTrack.indexOf('if (useGauge) {');
  const assignment = renderTrack.indexOf('gaugeValueNode = gaugeValuePosition === \'hidden\' ? null', gaugeBranch);
  const drawTrack = renderTrack.indexOf('const drawTrack =');
  const update = renderTrack.indexOf('if (gaugeValueNode) gaugeValueNode.textContent = String(safeFilled);', drawTrack);

  assert.ok(outerDeclaration >= 0, 'value node must be declared in renderTrack scope');
  assert.ok(gaugeBranch > outerDeclaration, 'Gauge branch must follow the outer declaration');
  assert.ok(assignment > gaugeBranch, 'Gauge branch must assign the value node');
  assert.ok(drawTrack > assignment, 'drawTrack must be declared after the Gauge setup');
  assert.ok(update > drawTrack, 'drawTrack must update the outer value node');
});
