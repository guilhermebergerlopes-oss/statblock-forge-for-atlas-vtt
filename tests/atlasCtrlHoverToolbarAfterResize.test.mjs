import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const source = await readFile(new URL('src/atlas/forgeStatblockPreviewWindow.ts', root), 'utf8');
const styles = await readFile(new URL('styles.css', root), 'utf8');

test('Move, Pin and Close toolbar is a body-level fixed overlay synchronized to the resized window', () => {
  assert.match(source, /doc\.body\.append\(controls\)/);
  assert.match(source, /private syncToolbarPosition\(\): void/);
  const toolbarSync = source.slice(source.indexOf('private syncToolbarPosition(): void'), source.indexOf('private setPinned('));
  assert.match(toolbarSync, /this\.controls\.setCssStyles\(\{[\s\S]*?left: `\$\{rect\.left\}px`[\s\S]*?top: `\$\{rect\.top\}px`/);
  const resize = source.slice(source.indexOf('private applyUserSize(): void'), source.indexOf('private syncToolbarPosition(): void'));
  assert.match(resize, /this\.contentHost\.setCssStyles\(\{[\s\S]*?height: `\$\{contentHeight\}px`[\s\S]*?overflowY: 'auto'/);
  assert.match(styles, /\.atlas-statblock-preview-window__controls\s*\{[\s\S]*?position: fixed !important[\s\S]*?visibility: visible !important/);
  assert.match(styles, /\.atlas-statblock-preview-window__controls > \.atlas-statblock-preview-window__button[\s\S]*?display: inline-flex !important/);
});

test('toolbar keeps Move, Pin and Close together on the right after resize', () => {
  assert.match(source, /controls\.append\(moveButton\)/);
  assert.match(source, /controls\.append\(pinButton\)/);
  assert.match(source, /controls\.append\(closeButton\)/);
  assert.match(source, /justifyContent:\s*'flex-end'/);
  assert.match(styles, /justify-content:\s*flex-end !important/);
  assert.match(source, /closest\('.atlas-statblock-preview-window__move'\)/);
});

test('Ctrl-hover preview uses Obsidian CSS helpers instead of direct style assignments', () => {
  assert.doesNotMatch(source, /\.style\.[\w$]+\s*=(?!=)/);
  assert.match(source, /resizeHandle\.setCssStyles\(\{ zIndex: '1002' \}\)/);
});
