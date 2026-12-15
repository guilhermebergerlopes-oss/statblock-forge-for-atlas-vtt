import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Ctrl-hover scrolls the content wrapper while the toolbar remains outside the scrollport', async () => {
  const source = await read('src/atlas/forgeStatblockPreviewWindow.ts');
  const styles = await read('styles.css');

  assert.match(source, /overflowX:\s*'auto'/);
  assert.match(source, /overflowY:\s*'auto'/);
  assert.match(source, /overscrollBehavior:\s*'contain'/);
  assert.match(source, /scrollbarWidth:\s*'thin'/);
  assert.match(source, /private readonly onViewportResize = \(\): void => this\.reposition\(\)/);
  assert.match(source, /ownerWindow\.addEventListener\('resize', this\.onViewportResize/);
  assert.match(source, /visualViewport\?\.addEventListener\('resize', this\.onViewportResize/);
  assert.match(source, /let handledX = event\.deltaX === 0/);
  assert.match(source, /let handledY = event\.deltaY === 0/);
  assert.match(source, /if \(\(handledX && handledY\) \|\| box === this\.element\) return/);
  assert.match(styles, /overflow-x:\s*auto[\s\S]*?overflow-y:\s*auto/);

  const defaultWindowSetup = source.slice(source.indexOf('constructor(options:'), source.indexOf('async render(): Promise<void>'));
  assert.match(defaultWindowSetup, /paddingTop:\s*`\$\{PREVIEW_TOOLBAR_HEIGHT\}px`/);
  assert.match(defaultWindowSetup, /doc\.body\.append\(controls\)/);
  assert.doesNotMatch(defaultWindowSetup, /flexDirection:\s*'column'/);
  assert.doesNotMatch(source, /contentObserver/);
  assert.match(source, /statblock-forge__atlas-preview-window/);
  assert.match(source, /statblock-forge__atlas-preview-controls/);
  assert.match(styles, /\.statblock-forge__atlas-preview-window > \.atlas-statblock-preview-window__content[\s\S]*?overflow-y:\s*auto/);
});
