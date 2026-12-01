import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

test('Pairs editor opens in a body-level modal portal', () => {
  assert.match(renderer, /statblock-forge__pairs-modal-dialog/);
  assert.match(renderer, /modalDialog\.setAttribute\('role', 'dialog'\)/);
  assert.match(renderer, /modalDialog\.setAttribute\('aria-modal', 'true'\)/);
  assert.match(renderer, /document\.body\.append\(modal\)/);
  assert.match(renderer, /modalDialog\.append\(layer\)/);
});

test('Escape closes the Pairs modal through the shared inline editor handler', () => {
  assert.match(renderer, /eventRoot: modal/);
  assert.match(renderer, /eventRoot\.addEventListener\('keydown', onControlKeyDown\)/);
  assert.match(renderer, /if \(event\.key === 'Escape'\)[\s\S]*?closeActive\(false\)/);
});

test('Pairs modal detaches from the slot without losing inline edit state', () => {
  const open = renderer.indexOf('slot.open(layer, display);', renderer.indexOf('statblock-forge__pairs-modal'));
  const portal = renderer.indexOf('modalDialog.append(layer);', open);
  assert.ok(open >= 0, 'slot enters editing mode');
  assert.ok(portal > open, 'editor is moved into the portal after slot state is set');
  assert.match(renderer, /slot\.close\(layer, display\);\s*modal\.remove\(\);/);
});

test('Pairs modal supports explicit close and click-outside save', () => {
  assert.match(renderer, /modalClose\.addEventListener\('click'[\s\S]*?closeAfterSave\(\)/);
  assert.match(renderer, /if \(event\.target !== modal\) return;[\s\S]*?closeAfterSave\(\)/);
  assert.match(renderer, /key: 'Escape', bubbles: true, cancelable: true/);
});

test('portaled Custom action still resolves its original Field slot', () => {
  assert.match(renderer, /appendCustomCollectionValueAction\(actions, field, runtime, language, slot\.slot\)/);
  assert.match(renderer, /detail: sourceSlot \? \{ fieldKey: field\.key, trigger: add, sourceSlot \}/);
  assert.match(renderer, /detail\.sourceSlot instanceof HTMLElement/);
});

test('Compendium picker is layered above an open Pairs modal', () => {
  assert.match(renderer, /document\.querySelector\('\.statblock-forge__pairs-modal'\) \? '100100' : '1000'/);
});

test('Pairs modal is viewport-fixed and above statblock stacking layers', () => {
  const modalCss = styles.match(/\.statblock-forge__pairs-modal \{[\s\S]*?\n\}/)?.[0] ?? '';
  assert.match(modalCss, /position:\s*fixed/);
  assert.match(modalCss, /inset:\s*0/);
  assert.match(modalCss, /z-index:\s*100000/);
  assert.match(styles, /\.statblock-forge__pairs-modal-dialog[\s\S]*?background:\s*var\(--background-primary\)/);
});

test('Pairs modal remains an active editor after focus moves into the portaled dialog', () => {
  assert.match(renderer, /eventRoot: modal/);
  assert.match(renderer, /isFocusWithinRegionEditor = \(node: Node \| null\)[\s\S]*?session\.eventRoot\?\.contains\(node\)/);
  assert.match(renderer, /if \(active !== region \|\| isFocusWithinRegionEditor\(document\.activeElement\)\) return/);
  assert.match(renderer, /eventRoot\.addEventListener\('keydown', onControlKeyDown\)/);
});

test('Pairs Compendium picker is treated as part of the modal focus region', () => {
  assert.match(renderer, /if \(focusOwner\) popover\.dataset\.forgeFocusOwner = field\.key/);
  assert.match(renderer, /containsFocusTarget: \(target\) =>[\s\S]*?relatedPicker\?\.dataset\.forgeFocusOwner === field\.key/);
  assert.match(renderer, /closePopover\(Boolean\(focusOwner\)\)/);
});

test('Pairs Escape handling uses the shared inline editor instead of recursively redispatching keydown', () => {
  assert.doesNotMatch(renderer, /modal\.addEventListener\('keydown'/);
  assert.match(renderer, /handleKeyDown: \(event\) => event\.key === 'Tab'/);
});
