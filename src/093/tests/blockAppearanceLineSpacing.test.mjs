import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBlockAppearanceCss, normalizeBlockAppearance } from '../src/templates/blockAppearance.ts';
import { readFile } from 'node:fs/promises';

test('line spacing is normalized independently for All text, Labels and Values', () => {
  assert.deepEqual(normalizeBlockAppearance({ lineHeight: 1.65, labelLineHeight: 1.2, valueLineHeight: 2.1 }), {
    lineHeight: 1.65, labelLineHeight: 1.2, valueLineHeight: 2.1,
  });
});

test('line spacing is clamped to the supported range and invalid values are omitted', () => {
  assert.deepEqual(normalizeBlockAppearance({ lineHeight: 8, labelLineHeight: 0.1, valueLineHeight: '1.4' }), {
    lineHeight: 3, labelLineHeight: 0.8,
  });
});

test('block appearance CSS exports independent line-height variables', () => {
  const css = buildBlockAppearanceCss({ lineHeight: 1.5, labelLineHeight: 1.1, valueLineHeight: 1.8 });
  assert.equal(css['--forge-block-line-height'], '1.5');
  assert.equal(css['--forge-block-label-line-height'], '1.1');
  assert.equal(css['--forge-block-value-line-height'], '1.8');
});

test('Text appearance inspector and renderer expose line spacing for all three scopes', async () => {
  const inspector = await readFile(new URL('../src/views/templateBlockAppearanceInspector.ts', import.meta.url), 'utf8');
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(inspector, /Customize line spacing/);
  assert.match(renderer, /customTextLineHeight/);
  assert.match(renderer, /customLabelLineHeight/);
  assert.match(renderer, /customValueLineHeight/);
  assert.match(styles, /--forge-block-line-height/);
  assert.match(styles, /--forge-block-label-line-height/);
  assert.match(styles, /--forge-block-value-line-height/);
});
