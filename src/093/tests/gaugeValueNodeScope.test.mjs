import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('Gauge value node is declared in renderTrack scope and remains available to drawTrack', async () => {
  const renderer = await readFile(new URL('src/render/statblockPreviewRenderer.ts', root), 'utf8');
  const declaration = 'let gaugeValueNode: HTMLElement | null = null;';
  const setup = "gaugeValueNode = gaugeValuePosition === 'hidden' ? null";
  const drawTrack = 'if (gaugeValueNode) gaugeValueNode.textContent = String(safeFilled);';

  const declarationIndex = renderer.indexOf(declaration);
  const gaugeSetupIndex = renderer.indexOf('if (useGauge) {', declarationIndex);
  const assignmentIndex = renderer.indexOf(setup, gaugeSetupIndex);
  const drawTrackIndex = renderer.indexOf(drawTrack, assignmentIndex);

  assert.notEqual(declarationIndex, -1, 'Gauge value node must be declared in renderTrack scope');
  assert.ok(gaugeSetupIndex > declarationIndex, 'Gauge setup must follow the outer declaration');
  assert.ok(assignmentIndex > gaugeSetupIndex, 'Gauge setup must assign the outer variable');
  assert.ok(drawTrackIndex > assignmentIndex, 'drawTrack must update the shared outer variable');
  assert.doesNotMatch(renderer, /const gaugeValueNode\s*=/, 'do not redeclare Gauge value node inside the conditional block');
});
