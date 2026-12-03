import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('Post-Roll Groups and Rules have independent collapse controls', async () => {
  const editor = await readFile(new URL('src/views/templateFieldEditor.ts', root), 'utf8');
  const styles = await readFile(new URL('styles.css', root), 'utf8');
  assert.match(editor, /postRollEditorCollapseState = new WeakMap/);
  assert.match(editor, /collapseState\.groups = !collapseState\.groups/);
  assert.match(editor, /collapseState\.rules = !collapseState\.rules/);
  assert.match(editor, /groupContent\.hidden = collapseState\.groups/);
  assert.match(editor, /rulesContent\.hidden = collapseState\.rules/);
  assert.match(editor, /setAttribute\('aria-expanded', String\(!collapseState\.groups\)\)/);
  assert.match(editor, /setAttribute\('aria-expanded', String\(!collapseState\.rules\)\)/);
  assert.match(styles, /\.statblock-forge__post-roll-section-content\[hidden\]\s*\{\s*display:\s*none !important;/);
});

test('collapse controls have English and Portuguese labels', async () => {
  const localization = await readFile(new URL('src/i18n/localization.ts', root), 'utf8');
  for (const key of ['Collapse groups', 'Expand groups', 'Collapse rules', 'Expand rules']) {
    assert.match(localization, new RegExp(`'${key}': \{ en: '${key}', 'pt-BR':`));
  }
});
