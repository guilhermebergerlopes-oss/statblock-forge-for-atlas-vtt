import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  closestComposedEventElement,
  composedEventMatches,
  deepActiveElement,
  exposeShadowEditorHostToKeyboardManager,
  isComposedNodeWithin,
  isEditableKeyboardEvent,
} from '../src/utils/keyboardEventTarget.ts';

function element({ tagName = 'DIV', type = '', attrs = {}, editable = false, root = null } = {}) {
  const attributes = new Map(Object.entries(attrs));
  return {
    nodeType: 1,
    tagName,
    type,
    isContentEditable: editable,
    ownerDocument: null,
    parentNode: null,
    shadowRoot: null,
    getRootNode: () => root ?? documentNode,
    getAttribute(name) { return attributes.has(name) ? attributes.get(name) : null; },
    setAttribute(name, value) { attributes.set(name, String(value)); this.isContentEditable = name === 'contenteditable' && String(value) !== 'false'; },
    removeAttribute(name) { attributes.delete(name); if (name === 'contenteditable') this.isContentEditable = false; },
    matches(selector) {
      return selector.split(',').some((part) => {
        const query = part.trim();
        const tag = query.match(/^[a-z][a-z0-9-]*/i)?.[0];
        if (tag && this.tagName.toLowerCase() !== tag.toLowerCase()) return false;
        const classes = [...query.matchAll(/\.([a-z0-9_-]+)/gi)].map((match) => match[1]);
        if (classes.some((name) => !(attrs.class ?? '').split(/\s+/).includes(name))) return false;
        const attributes = [...query.matchAll(/\[([a-z0-9_-]+)(?:=["']?([^\]"']+)["']?)?\]/gi)];
        if (attributes.some((match) => !this.getAttribute(match[1])
          || (match[2] !== undefined && this.getAttribute(match[1]) !== match[2]))) return false;
        return Boolean(tag || classes.length || attributes.length) || query === '*';
      });
    },
    closest(selector) {
      let current = this;
      const visited = new Set();
      while (current && !visited.has(current)) {
        visited.add(current);
        if (current.matches(selector)) return current;
        current = current.parentElement ?? null;
      }
      return null;
    },
    contains(node) { return node === this; },
  };
}

const documentNode = { nodeType: 9 };

function shadowRoot(host, activeElement = null) {
  return { nodeType: 11, host, activeElement, parentNode: null };
}

test('editable detection uses the real composed-path input instead of a retargeted Atlas host', () => {
  const host = element();
  const input = element({ tagName: 'INPUT', type: 'text' });
  const event = { target: host, composedPath: () => [input, {}, host, documentNode] };
  assert.equal(isEditableKeyboardEvent(event), true);
});


test('field activation resolves its Forge slot through a retargeted nested ShadowRoot event', () => {
  const fieldSlot = element({ attrs: {
    class: 'statblock-forge__inline-edit-slot',
    'data-forge-inline-field': 'description',
  } });
  const shadowHost = element();
  const clickedText = element({ tagName: 'SPAN' });
  const event = {
    target: shadowHost,
    composedPath: () => [clickedText, shadowHost, fieldSlot, documentNode],
  };

  assert.equal(closestComposedEventElement(
    event,
    '.statblock-forge__inline-edit-slot[data-forge-inline-field]',
  ), fieldSlot);
  assert.equal(composedEventMatches(event, 'input, textarea, select, button'), false);
});

test('editable-control detection uses the composed path instead of reopening the parent Field', () => {
  const fieldSlot = element({ attrs: { class: 'statblock-forge__inline-edit-slot' } });
  const editor = element({ attrs: { class: 'atlas-sb-pane-editor' } });
  const input = element({ tagName: 'INPUT', type: 'text' });
  const shadowHost = element();
  const event = {
    target: shadowHost,
    composedPath: () => [input, editor, fieldSlot, documentNode],
  };

  assert.equal(composedEventMatches(event, '.atlas-sb-pane-editor, input, textarea, select, button'), true);
});

test('editable detection follows nested shadow activeElement when the event path is unavailable', () => {
  const host = element();
  const input = element({ tagName: 'TEXTAREA' });
  host.shadowRoot = shadowRoot(null, input);
  const doc = { activeElement: host };
  assert.equal(isEditableKeyboardEvent({ target: host, composedPath: () => [] }, doc), true);
});

test('editable detection recognizes select, contenteditable and CodeMirror but ignores hidden inputs', () => {
  assert.equal(isEditableKeyboardEvent({ target: element({ tagName: 'SELECT' }), composedPath: () => [] }), true);
  assert.equal(isEditableKeyboardEvent({ target: element({ editable: true }), composedPath: () => [] }), true);
  assert.equal(isEditableKeyboardEvent({ target: element({ attrs: { class: 'cm-editor' } }), composedPath: () => [] }), true);
  assert.equal(isEditableKeyboardEvent({ target: element({ tagName: 'INPUT', type: 'hidden' }), composedPath: () => [] }), false);
});


test('deep focus resolution and composed containment follow nested ShadowRoots', () => {
  const documentHost = element();
  const editorRoot = element();
  const nestedHost = element();
  const input = element({ tagName: 'INPUT', type: 'text' });
  const outerRoot = shadowRoot(documentHost, nestedHost);
  const innerRoot = shadowRoot(nestedHost, input);
  documentHost.shadowRoot = outerRoot;
  nestedHost.shadowRoot = innerRoot;
  editorRoot.parentNode = outerRoot;
  nestedHost.parentNode = editorRoot;
  input.parentNode = innerRoot;

  const doc = { activeElement: documentHost };
  assert.equal(deepActiveElement(doc), input);
  assert.equal(isComposedNodeWithin(editorRoot, input), true);
  assert.equal(isComposedNodeWithin(documentHost, input), true);
  assert.equal(isComposedNodeWithin(input, editorRoot), false);
});

test('shadow editor host is exposed only for the active edit lease and restores its original attribute', () => {
  const host = element({ attrs: { contenteditable: 'false' } });
  const root = shadowRoot(host);
  const input = element({ tagName: 'INPUT', type: 'text', root });
  const releaseA = exposeShadowEditorHostToKeyboardManager(input);
  assert.equal(host.getAttribute('contenteditable'), 'true');
  const releaseB = exposeShadowEditorHostToKeyboardManager(input);
  releaseA();
  assert.equal(host.getAttribute('contenteditable'), 'true');
  releaseB();
  assert.equal(host.getAttribute('contenteditable'), 'false');
});

test('shadow editor host lease removes a newly-added contenteditable attribute on release', () => {
  const host = element();
  const input = element({ tagName: 'TEXTAREA', root: shadowRoot(host) });
  const release = exposeShadowEditorHostToKeyboardManager(input);
  assert.equal(host.getAttribute('contenteditable'), 'true');
  release();
  assert.equal(host.getAttribute('contenteditable'), null);
});

test('Forge global shortcut listeners use Shadow DOM-aware editable detection', async () => {
  const main = await readFile(new URL('../main.ts', import.meta.url), 'utf8');
  const diceLinks = await readFile(new URL('../src/render/statblockDiceLinks.ts', import.meta.url), 'utf8');
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  assert.match(main, /isEditableKeyboardEvent\(event, document\)/);
  assert.match(diceLinks, /isEditableKeyboardEvent\(event, document\)/);
  assert.match(renderer, /exposeShadowEditorHostToKeyboardManager\(pathTarget \?\? session\.control\)/);
  assert.match(renderer, /deepActiveElement\(session\.control\.ownerDocument\)/);
  assert.match(renderer, /isComposedNodeWithin\(eventRoot, focused\)/);
  assert.match(renderer, /focusContextRevision !== scheduledFocusRevision/);
  assert.match(renderer, /focusContextRevision === scheduledFocusRevision/);
  assert.match(renderer, /closestComposedEventElement<HTMLElement>\(\s*event,\s*'\.statblock-forge__inline-edit-slot/);
  assert.match(renderer, /const focused = deepActiveElement\(region\.root\.ownerDocument\)/);
  assert.match(renderer, /isComposedNodeWithin\(region\.root, focused\)/);
});
