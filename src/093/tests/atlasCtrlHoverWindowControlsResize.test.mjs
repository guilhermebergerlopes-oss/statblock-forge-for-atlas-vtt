import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const source = await readFile(new URL('src/atlas/forgeStatblockPreviewWindow.ts', root), 'utf8');
const styles = await readFile(new URL('styles.css', root), 'utf8');

test('Ctrl-hover preview exposes visible, self-styled move, pin and close controls', () => {
  assert.match(source, /atlas-statblock-preview-window__controls/);
  assert.match(source, /controls\.className\s*=\s*'atlas-vtt-plugin atlas-statblock-preview-window__controls'/);
  assert.match(source, /setImportantStyles\(controls,\s*\{[\s\S]*?display:\s*'flex'[\s\S]*?height:\s*'42px'/);
  assert.match(source, /stylePreviewActionButton\(button\)/);
  assert.match(source, /const moveText = isPortuguese \? 'Mover' : 'Move'/);
  assert.match(source, /const pinText = isPortuguese \? 'Fixar' : 'Pin'/);
  assert.match(source, /const closeText = isPortuguese \? 'Fechar' : 'Close'/);
  assert.match(source, /setIcon\(icon, iconName\)/);
  assert.match(source, /this\.pinButtonLabel\.textContent = label/);
  assert.match(styles, /\.atlas-statblock-preview-window__controls\s*\{[\s\S]*?display:\s*flex/);
});

test('Ctrl-hover preview supports user-controlled resizing within viewport bounds', () => {
  assert.match(source, /private beginResize\(event: MouseEvent\)/);
  assert.match(source, /private applyUserSize\(\)/);
  assert.match(source, /this\.userSize = \{ width, height \}/);
  assert.match(source, /const maxWidth = Math\.max\(280, this\.ownerWindow\.innerWidth - rect\.left - PREVIEW_EDGE_GAP\)/);
  assert.match(source, /const maxHeight = Math\.max\(180, this\.ownerWindow\.innerHeight - rect\.top - PREVIEW_EDGE_GAP\)/);
  assert.match(source, /atlas-statblock-preview-window__resize/);
  assert.match(source, /resizeHandle\.textContent = '↘'/);
  assert.match(source, /'z-index': '30'/);
  assert.match(styles, /cursor:\s*nwse-resize/);
});
