import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('Boxes Tracks preserve intrinsic width and wrap at the Atlas 188px limit', async () => {
  const css = await readFile(new URL('styles.css', root), 'utf8');
  const renderer = await readFile(new URL('src/render/statblockPreviewRenderer.ts', root), 'utf8');
  assert.match(css, /\.statblock-forge__preview-track\.is-boxes \.statblock-forge__track-content\s*\{[^}]*flex:\s*0 0 auto;[^}]*width:\s*max-content;[^}]*max-width:\s*none;/s);
  assert.match(css, /\.atlas-sb-track-boxes\.statblock-forge__track-boxes\s*\{[^}]*flex:\s*0 0 auto;[^}]*flex-wrap:\s*wrap;[^}]*width:\s*max-content;[^}]*max-width:\s*188px/s);
  assert.match(renderer, /if \(!useGauge\)\s*\{\s*\/\/ Boxes must retain their intrinsic width[\s\S]*?trackContent\.setCssStyles\(\{ flex: '0 0 auto', width: 'max-content', maxWidth: 'none' \}\);/);
  assert.match(css, /flex:\s*0 0 12px;[\s\S]*?width:\s*12px;[\s\S]*?height:\s*12px;/);
  assert.match(css, /gap:\s*4px;/);
});
