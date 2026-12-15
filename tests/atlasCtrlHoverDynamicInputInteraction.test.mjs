import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const source = await readFile(new URL('src/atlas/forgeStatblockPreviewWindow.ts', root), 'utf8');
const styles = await readFile(new URL('styles.css', root), 'utf8');

test('Ctrl-hover uses an independent body-level toolbar overlay and does not rewrite pointer-events', () => {
  assert.match(source, /controls\.className\s*=\s*'atlas-vtt-plugin atlas-statblock-preview-window__controls statblock-forge__atlas-preview-controls'/);
  assert.match(source, /doc\.body\.append\(controls\)/);
  assert.doesNotMatch(source, /element\.append\(controls\)/);
  assert.doesNotMatch(source, /MutationObserver/);
  assert.doesNotMatch(source, /enablePreviewInputInteraction|forcePreviewPointerEvents|pointer-events.*important/);
  assert.match(source, /statblock-forge__atlas-preview-window/);
});

test('Ctrl-hover relies on normal DOM input interaction rather than pointer repair', () => {
  assert.match(source, /element\.addEventListener\('pointerdown', pinForSheetInteraction/);
  assert.match(source, /element\.addEventListener\('focusin', pinForSheetInteraction/);
  assert.match(source, /element\.addEventListener\('wheel', this\.onWheel/);
  assert.doesNotMatch(source, /PREVIEW_INTERACTIVE_SELECTOR|refocusExistingInlineControl/);
});

 test('dynamic card sizing is handled by the viewport sizing path, not a subtree observer', () => {
  assert.match(source, /private reposition\(\): void/);
  assert.match(source, /const maxContentHeight = Math\.max\(1, maxHeight - PREVIEW_TOOLBAR_HEIGHT\)/);
  assert.match(source, /this\.resizeObserver\?\.observe\(element\)/);
  assert.doesNotMatch(source, /contentObserver|startContentObservation/);
  assert.match(styles, /overflow-x:\s*auto[\s\S]*?overflow-y:\s*auto/);
});
