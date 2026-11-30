import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('statblock adjustable-height grip is visually discreet without shrinking its hit target', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const start = css.indexOf('.statblock-forge__statblock-height-handle {');
  const end = css.indexOf('.statblock-forge__statblock-height-handle::before', start);
  assert.ok(start >= 0 && end > start, 'height handle base style exists');
  const base = css.slice(start, end);
  assert.match(base, /width:\s*2rem/);
  assert.match(base, /height:\s*2rem/);
  assert.match(base, /opacity:\s*0\.1/);
  assert.match(base, /background:\s*transparent/);
  assert.match(base, /touch-action:\s*none/);
  assert.match(css, /statblock-forge__statblock-height-handle:hover[\s\S]*?opacity:\s*0\.88/);
  assert.match(css, /is-statblock-height-resizing[\s\S]*?opacity:\s*0\.95/);
  assert.match(renderer, /element\('button', 'statblock-forge__statblock-height-handle'\)/);
});
