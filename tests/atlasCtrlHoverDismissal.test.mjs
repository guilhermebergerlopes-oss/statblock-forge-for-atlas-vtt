import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isAtlasPreviewDismissalShortcut } from '../src/atlas/forgePreviewDismissal.ts';

function keyboardEvent({ key, target, ctrlKey = false, metaKey = false, altKey = false, altGraph = false, isComposing = false }) {
  return {
    key,
    target,
    ctrlKey,
    metaKey,
    altKey,
    isComposing,
    composedPath: () => target ? [target] : [],
    getModifierState: (name) => name === 'AltGraph' && altGraph,
  };
}

function element(tagName = 'DIV', type = '') {
  return {
    nodeType: 1,
    tagName,
    type,
    isContentEditable: false,
    ownerDocument: null,
    getAttribute: () => null,
    matches: () => false,
  };
}

const ownerDocument = { activeElement: null };

test('modified and single-key Atlas shortcuts dismiss a Ctrl-hover preview', () => {
  for (const event of [
    keyboardEvent({ key: 'k', target: element(), ctrlKey: true }),
    keyboardEvent({ key: 'v', target: element() }),
    keyboardEvent({ key: 'Tab', target: element() }),
    keyboardEvent({ key: ' ', target: element() }),
    keyboardEvent({ key: '1', target: element(), shiftKey: true }),
    keyboardEvent({ key: 'r', target: element(), altKey: true }),
  ]) {
    assert.equal(isAtlasPreviewDismissalShortcut(event, ownerDocument), true);
  }
});

test('modifier-only keys and AltGraph characters do not dismiss the preview', () => {
  for (const key of ['Control', 'Meta', 'Alt', 'Shift']) {
    assert.equal(isAtlasPreviewDismissalShortcut(
      keyboardEvent({ key, target: element(), ctrlKey: true }), ownerDocument,
    ), false);
  }
  assert.equal(isAtlasPreviewDismissalShortcut(
    keyboardEvent({ key: 'q', target: element(), ctrlKey: true, altKey: true, altGraph: true }), ownerDocument,
  ), false);
  assert.equal(isAtlasPreviewDismissalShortcut(
    keyboardEvent({ key: 'v', target: element(), isComposing: true }), ownerDocument,
  ), false);
});

test('typing and editing shortcuts stay usable inside statblock inputs', () => {
  const input = element('INPUT', 'text');
  for (const event of [
    keyboardEvent({ key: 'a', target: input, ctrlKey: true }),
    keyboardEvent({ key: 'v', target: input, metaKey: true }),
    keyboardEvent({ key: 'k', target: input }),
    keyboardEvent({ key: 'Tab', target: input }),
  ]) {
    assert.equal(isAtlasPreviewDismissalShortcut(event, ownerDocument), false);
  }
});

test('Ctrl-hover closes on keyboard shortcuts and when the active tab changes', async () => {
  const source = await readFile(new URL('../src/atlas/forgeStatblockPreviewWindow.ts', import.meta.url), 'utf8');
  assert.match(source, /ownerWindow\.addEventListener\('keydown', this\.onShortcutKeyDown, \{ capture: true/);
  assert.match(source, /this\.hide\(true\)/);
  assert.match(source, /this\.app\.workspace\.on\('active-leaf-change'/);
  assert.match(source, /if \(activeLeaf !== this\.sourceLeaf\) this\.hide\(true\)/);
  assert.match(source, /this\.stopActiveLeafListener\(\)/);
});
