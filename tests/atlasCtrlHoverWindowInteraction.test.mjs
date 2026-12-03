import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/atlas/forgeStatblockPreviewWindow.ts', import.meta.url), 'utf8');

test('Ctrl-hover preview keeps window resizing but does not rewrite descendant pointer-events', () => {
  assert.match(source, /ResizeObserverConstructor/);
  assert.match(source, /this\.resizeObserver\?\.observe\(renderedCard\)/);
  assert.doesNotMatch(source, /MutationObserver/);
  assert.doesNotMatch(source, /PREVIEW_INTERACTIVE_SELECTOR/);
  assert.doesNotMatch(source, /enablePreviewInputInteraction/);
  assert.doesNotMatch(source, /forcePreviewPointerEvents/);
});

test('Ctrl-hover keeps explicit pointer targeting only on its own preview surfaces', () => {
  assert.match(source, /content\.style\.setProperty\('pointer-events', 'auto', 'important'\)/);
  assert.match(source, /renderHost\.style\.setProperty\('pointer-events', 'auto', 'important'\)/);
});

test('Ctrl-hover token updates cannot replace the card while inline editing is active', () => {
  assert.match(source, /renderedCard\?\.querySelector\('\.atlas-sb-pane-editing'\)/);
  assert.match(source, /renderedCard\.contains\(activeElement\)/);
  assert.match(source, /if \(editing && !this\.pinned\) this\.setPinned\(true\)/);
  assert.match(source, /if \(this\.pinned\) return;\s*void this\.renderSession\?\.updateToken\(token\)/);
});
