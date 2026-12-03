import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const editorUrl = new URL('../src/views/templateFieldEditor.ts', import.meta.url);
const cssUrl = new URL('../styles.css', import.meta.url);
const localeUrl = new URL('../src/i18n/localization.ts', import.meta.url);

test('Group and Rule IDs are collapsed by default behind reference disclosures', async () => {
  const source = await readFile(editorUrl, 'utf8');
  assert.match(source, /function postRollReferenceIdDisclosure\(/);
  assert.match(source, /postRollReferenceIdDisclosure\(group\.id, 'Group ID'/);
  assert.match(source, /postRollReferenceIdDisclosure\(rule\.id, 'Rule ID'/);
  assert.match(source, /ruleReferencesDisclosure = el\('details'/);
  assert.match(source, /fieldReferencesDisclosure = el\('details'/);
  assert.match(source, /const references = el\('details'/);
});

test('Group edit state changes to unsaved on edit and back to saved only after validation', async () => {
  const source = await readFile(editorUrl, 'utf8');
  assert.match(source, /const postRollGroupSaveState = new WeakMap/);
  assert.match(source, /groupSaveStates\.set\(group\.id, 'dirty'\)/);
  assert.match(source, /groupSaveStates\.set\(group\.id, 'saved'\)/);
  assert.match(source, /editFields\.addEventListener\('input', markGroupDirty\)/);
  assert.match(source, /editFields\.addEventListener\('click', \(event\) =>/);
  assert.match(source, /clickedButton\.textContent\?\.trim\(\) === translateForgeText\('Copy ID'/);
  assert.match(source, /Group saved in the current Template draft/);
  assert.match(source, /Use Save in the editor toolbar to persist the Template file/);
});

test('Group saved and unsaved statuses have distinct visual treatments and translations', async () => {
  const css = await readFile(cssUrl, 'utf8');
  const locales = await readFile(localeUrl, 'utf8');
  assert.match(css, /\.statblock-forge__post-roll-group-status\.is-saved/);
  assert.match(css, /\.statblock-forge__post-roll-group-status\.is-dirty/);
  assert.match(locales, /'Group saved in editor'.*pt-BR/);
  assert.match(locales, /'Unsaved group edits'.*pt-BR/);
});
