import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  checkboxOptionIsEnabled,
  normalizeCheckboxFieldValue,
  withCheckboxOptionValue,
} from '../src/templates/checkboxFieldModel.ts';

const field = {
  key: 'training',
  label: 'Training',
  type: 'checkboxes',
  allowMultiple: true,
  options: [
    { key: 'athletics', label: 'Athletics' },
    { key: 'stealth', label: 'Stealth' },
  ],
};

test('Checkbox values remain stable when statblock data is rebound after reload', () => {
  const initial = normalizeCheckboxFieldValue(field, { athletics: false, stealth: false });
  const changed = withCheckboxOptionValue({ training: initial }, field, 'athletics', true);
  const serialized = JSON.parse(JSON.stringify(changed));
  const reloaded = normalizeCheckboxFieldValue(field, serialized);

  assert.equal(checkboxOptionIsEnabled({ training: reloaded }, field, 'athletics'), true);
  assert.equal(checkboxOptionIsEnabled({ training: reloaded }, field, 'stealth'), false);
});

test('final Checkbox renderer falls back to the batched persistence runtime', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const start = renderer.indexOf('function renderCheckboxes(');
  const end = renderer.indexOf('\nfunction renderLeafBlock(', start);
  assert.ok(start >= 0 && end > start, 'renderCheckboxes implementation must exist');
  const implementation = renderer.slice(start, end);

  assert.match(implementation, /const persistViaRuntime = !onFieldValueChange && numericRuntime\?\.canEdit === true/);
  assert.match(implementation, /if \(!persistViaRuntime\) data\[field\.key\] = next/);
  assert.match(implementation, /if \(!persistViaRuntime\) \{[\s\S]*?delete data\[field\.key\]/);
  assert.match(implementation, /const persistViaRuntime = !onFieldValueChange && numericRuntime\?\.canEdit === true/);
  assert.match(implementation, /if \(!persistViaRuntime\) data\[field\.key\] = next/);
  assert.match(implementation, /if \(!persistViaRuntime\) \{[\s\S]*?delete data\[field\.key\]/);
  assert.match(implementation, /persistFieldValue\?\.\(field\.key, next\)/);
  assert.doesNotMatch(implementation, /onFieldValueChange\?\.\(field\.key, next\)/);

  const surface = await readFile(new URL('../src/views/StatblockRenderSurface.ts', import.meta.url), 'utf8');
  assert.match(surface, /onFieldValuesChange: \(values\) => this\.saveInlineFieldValues\(source, values\)/);
});

test('Checkbox Fields configured to uncheck after a roll clear their options and preserve unrelated data', async () => {
  const { checkboxFieldValueAfterRoll } = await import('../src/templates/checkboxFieldModel.ts');
  const value = checkboxFieldValueAfterRoll(field, { athletics: true, stealth: true, note: 'keep' });
  assert.deepEqual(value, { athletics: false, stealth: false, note: 'keep' });
});

test('live Checkbox controls subscribe to runtime changes so roll resets clear the visible checkmarks', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const start = renderer.indexOf('function renderCheckboxes(');
  const end = renderer.indexOf('\nfunction renderLeafBlock(', start);
  assert.ok(start >= 0 && end > start, 'renderCheckboxes implementation must exist');
  const implementation = renderer.slice(start, end);
  assert.match(implementation, /numericRuntime\?\.subscribe\(field\.key, syncCheckboxInputs\)/);
  assert.match(implementation, /const syncCheckboxInputs = \(\): void =>/);
});
