import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('Boxes Tracks wrap to the available block width without shrinking individual boxes', async () => {
  const css = await readFile(new URL('styles.css', root), 'utf8');
  const renderer = await readFile(new URL('src/render/statblockPreviewRenderer.ts', root), 'utf8');

  assert.match(css, /\.statblock-forge__preview-track\.is-boxes\s*>\s*\.statblock-forge__track-preview\s*\{[^}]*width:\s*100%;[^}]*min-width:\s*0;/s);
  assert.match(css, /\.statblock-forge__preview-track\.is-boxes\s+\.statblock-forge__track-content\s*\{[^}]*flex:\s*0 1 auto;[^}]*width:\s*max-content;[^}]*max-width:\s*100%;/s);
  assert.match(css, /\.atlas-sb-track-boxes\.statblock-forge__track-boxes\s*\{[^}]*flex-wrap:\s*wrap;[^}]*max-width:\s*min\(188px,\s*100%\);/s);
  assert.match(css, /flex:\s*0 0 12px;[\s\S]*?width:\s*12px;[\s\S]*?height:\s*12px;/);
  assert.match(css, /gap:\s*4px;/);
  assert.doesNotMatch(renderer, /trackContent\.setCssStyles\(\{\s*flex:\s*'0 0 auto',\s*width:\s*'max-content',\s*maxWidth:\s*'none'/);
});
