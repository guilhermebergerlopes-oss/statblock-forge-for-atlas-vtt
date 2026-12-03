import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('Template Editor renders an accessible, keyboard- and pointer-resizable sidebar separator', async () => {
  const editor = await readFile(new URL('src/views/TemplateEditorView.ts', root), 'utf8');
  const styles = await readFile(new URL('styles.css', root), 'utf8');
  assert.match(editor, /statblock-forge__editor-sidebar-resize/);
  assert.match(editor, /setPointerCapture/);
  assert.match(editor, /pointermove/);
  assert.match(editor, /pointerup/);
  assert.match(editor, /ArrowLeft/);
  assert.match(editor, /ArrowRight/);
  assert.match(editor, /aria-valuemin/);
  assert.match(editor, /aria-valuemax/);
  assert.match(editor, /templateEditorSidebarWidth/);
  assert.match(styles, /grid-template-columns:\s*minmax\(220px,\s*var\(--statblock-forge-editor-sidebar-width\)\)\s*8px\s*minmax\(0,\s*1fr\)/);
  assert.match(styles, /\.statblock-forge__editor-sidebar-resize:hover::after/);
  assert.match(styles, /@container\s+template-editor\s*\(max-width:\s*700px\)/);
  assert.match(styles, /\.statblock-forge__editor-columns > \.statblock-forge__editor-sidebar-resize\s*\{\s*display:\s*none;/);
});

test('Template Editor stores the resized sidebar width in plugin settings', async () => {
  const main = await readFile(new URL('main.ts', root), 'utf8');
  const editor = await readFile(new URL('src/views/TemplateEditorView.ts', root), 'utf8');
  assert.match(main, /templateEditorSidebarWidth:\s*number/);
  assert.match(main, /templateEditorSidebarWidth:\s*300/);
  assert.match(main, /Math\.max\(220, Math\.min\(560/);
  assert.match(editor, /this\.plugin\.settings\.templateEditorSidebarWidth = width/);
  assert.match(editor, /this\.plugin\.saveSettings\(\)/);
});

test('Post-Roll editor groups advanced controls into independent disclosures', async () => {
  const editor = await readFile(new URL('src/views/templateFieldEditor.ts', root), 'utf8');
  const styles = await readFile(new URL('styles.css', root), 'utf8');
  assert.match(editor, /groupCreatorDisclosure = el\('details'/);
  assert.match(editor, /row = el\('details', 'statblock-forge__post-roll-group-row/);
  assert.match(editor, /presetDisclosure = el\('details'/);
  assert.match(editor, /builtInDisclosure = el\('details'/);
  assert.match(editor, /ruleHeading = el\('div', 'statblock-forge__post-roll-rule-heading'/);
  assert.match(editor, /ruleControls = el\('div', 'statblock-forge__post-roll-rule-controls'/);
  assert.match(styles, /\.statblock-forge__post-roll-disclosure > summary/);
  assert.match(styles, /\.statblock-forge__post-roll-rule-heading/);
  const localization = await readFile(new URL('src/i18n/localization.ts', root), 'utf8');
  assert.match(localization, /'Create a group': \{ en: 'Create a group', 'pt-BR': 'Criar grupo' \}/);
});
