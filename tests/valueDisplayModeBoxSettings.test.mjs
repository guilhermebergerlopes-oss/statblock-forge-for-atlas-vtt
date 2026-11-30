import test from 'node:test';
import assert from 'node:assert/strict';
import { setValueDisplayMode } from '../src/templates/valueEditorModel.ts';

test('Number Box interaction settings survive switching display modes', () => {
  const block = {
    id: 'health-boxes', type: 'track', field: 'hp', look: 'boxes', counts: 'down',
    boxClickStages: 2,
    boxStageColors: ['#eab308', '#ef4444'],
    independentBoxes: true,
  };
  const template = {
    format: 'atlas-statblock-template', version: 1, id: 'mode-test',
    fields: [{ key: 'hp', label: 'HP', type: 'number' }],
    layout: { maxColumns: 1, blocks: [block] },
  };

  assert.equal(setValueDisplayMode(template, block.id, 'number'), true);
  assert.equal(template.layout.blocks[0].type, 'stat');
  assert.equal(template.layout.blocks[0].boxClickStages, 2);
  assert.equal(template.layout.blocks[0].independentBoxes, true);
  assert.equal(setValueDisplayMode(template, block.id, 'boxes'), true);
  assert.equal(template.layout.blocks[0].type, 'track');
  assert.equal(template.layout.blocks[0].boxClickStages, 2);
  assert.deepEqual(template.layout.blocks[0].boxStageColors, ['#eab308', '#ef4444']);
  assert.equal(template.layout.blocks[0].independentBoxes, true);
});


test('multi-segment Gauge settings survive switching display modes', () => {
  const gaugeSegments = [{ field: 'temp_hp', maxField: 'temp_hp_max', color: '#2eae68' }];
  const block = {
    id: 'health-gauge', type: 'track', field: 'hp', look: 'gauge', counts: 'down',
    gaugeSegments, gaugeMainColor: '#d9534f', gaugeValuePosition: 'below',
  };
  const template = {
    format: 'atlas-statblock-template', version: 1, id: 'gauge-mode-test',
    fields: [
      { key: 'hp', label: 'HP', type: 'number' },
      { key: 'temp_hp', label: 'Temporary HP', type: 'number' },
      { key: 'temp_hp_max', label: 'Temporary HP maximum', type: 'number' },
    ],
    layout: { maxColumns: 1, blocks: [block] },
  };

  assert.equal(setValueDisplayMode(template, block.id, 'number'), true);
  assert.deepEqual(template.layout.blocks[0].gaugeSegments, gaugeSegments);
  assert.equal(template.layout.blocks[0].gaugeMainColor, '#d9534f');
  assert.equal(template.layout.blocks[0].gaugeValuePosition, 'below');
  assert.equal(setValueDisplayMode(template, block.id, 'gauge'), true);
  assert.deepEqual(template.layout.blocks[0].gaugeSegments, gaugeSegments);
  assert.equal(template.layout.blocks[0].gaugeMainColor, '#d9534f');
  assert.equal(template.layout.blocks[0].gaugeValuePosition, 'below');
});
