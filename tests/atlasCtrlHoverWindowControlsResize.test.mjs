import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const source = await readFile(new URL('src/atlas/forgeStatblockPreviewWindow.ts', root), 'utf8');
const styles = await readFile(new URL('styles.css', root), 'utf8');

test('Ctrl-hover keeps Move, Pin and Close in a right-aligned fixed toolbar row', () => {
  assert.match(source, /controls\.className\s*=\s*'atlas-vtt-plugin atlas-statblock-preview-window__controls statblock-forge__atlas-preview-controls'/);
  assert.match(source, /doc\.body\.append\(controls\)/);
  assert.match(source, /controls\.append\(moveButton\)/);
  assert.match(source, /controls\.append\(pinButton\)/);
  assert.match(source, /controls\.append\(closeButton\)/);
  assert.match(source, /setIcon\(moveButton, 'move'\)/);
  assert.match(source, /setIcon\(pinButton, 'pin'\)/);
  assert.match(source, /setIcon\(closeButton, 'x'\)/);
  assert.match(source, /justifyContent:\s*'flex-end'/);
});

test('manual resize changes only the content viewport and keeps the toolbar outside it', () => {
  assert.match(source, /resizeHandle\.className\s*=\s*'atlas-statblock-preview-window__resize statblock-forge__atlas-preview-resize'/);
  assert.match(source, /element\.append\(resizeHandle\)/);
  assert.match(source, /private beginResize\(event: MouseEvent\): void/);
  assert.match(source, /private applyUserSize\(\): void/);
  assert.match(source, /this\.userSize = \{ width, height \}/);
  assert.match(source, /this\.controls\.setCssStyles\(\{[\s\S]*?position: 'fixed'/);
  assert.match(source, /this\.contentHost\.setCssStyles\(\{[\s\S]*?overflowX: 'auto'[\s\S]*?overflowY: 'auto'/);
  assert.doesNotMatch(source, /this\.contentHost\.setCssStyles\(\{[\s\S]*?flex: '1 1 0px'/);
  assert.match(styles, /\.statblock-forge__atlas-preview-resize\s*\{[\s\S]*?cursor:\s*nwse-resize/);
  assert.match(styles, /\.statblock-forge__atlas-preview-controls\s*\{[\s\S]*?position: fixed !important/);
});

test('drag and resize gestures have separate cleanup handles', () => {
  assert.match(source, /private stopDrag: \(\(\) => void\) \| null = null/);
  assert.match(source, /private stopResize: \(\(\) => void\) \| null = null/);
  assert.match(source, /this\.stopResize = onUp/);
  assert.match(source, /this\.stopResize\?\.\(\)/);
  assert.match(source, /this\.controls\.remove\(\)/);
  assert.match(source, /doc\.addEventListener\('mouseup', onUp, \{ once: true \}\)/);
});
