import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const surfaceUrl = new URL('../src/views/StatblockRenderSurface.ts', import.meta.url);
const cssUrl = new URL('../styles.css', import.meta.url);

test('statblock action menu and zoom controls are mounted in the same compact row', async () => {
  const source = await readFile(surfaceUrl, 'utf8');
  assert.match(source, /const sheetControls = el\('div', 'statblock-forge__sheet-controls'\)/);
  assert.match(source, /sheetControls\.append\(cardMenu, zoomToolbar\)/);
  assert.match(source, /root\.append\(sheetControls, sheetViewport\)/);
  assert.doesNotMatch(source, /root\.append\(cardMenu, zoomToolbar, sheetViewport\)/);
});

test('mobile sheet controls remain on one row and compact the zoom controls', async () => {
  const css = await readFile(cssUrl, 'utf8');
  assert.match(css, /\.statblock-forge__sheet-controls\s*\{[\s\S]*?display:\s*flex;[\s\S]*?align-items:\s*center/);
  assert.match(css, /\.statblock-forge__sheet-controls\s*>\s*\.statblock-forge__sheet-zoom-toolbar\s*\{[\s\S]*?flex-wrap:\s*nowrap/);
  assert.match(css, /\.statblock-forge__sheet-controls\s+\.statblock-forge__sheet-zoom-caption\s*\{\s*display:\s*none;/);
});

test('stacked statblock viewport uses more vertical space while preserving template dimensions', async () => {
  const css = await readFile(cssUrl, 'utf8');
  assert.match(css, /\.statblock-forge__note-layout--stacked \.statblock-forge__note-panel > \.statblock-forge__render-view > \.statblock-forge__sheet-controls \+ \.statblock-forge__sheet-viewport\s*\{[\s\S]*?height:\s*min\(94vh,\s*88rem\);[\s\S]*?height:\s*min\(94dvh,\s*88rem\);[\s\S]*?max-height:\s*94vh;[\s\S]*?max-height:\s*94dvh;/);
  assert.match(css, /\.statblock-forge__sheet-scale-wrapper\s*>\s*\.statblock-forge__final-card\s*\{[\s\S]*?transform-origin:\s*top left;/);
});
