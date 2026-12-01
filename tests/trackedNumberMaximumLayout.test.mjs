import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const rendererUrl = new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url);
const stylesUrl = new URL('../styles.css', import.meta.url);

test('Tracked Number own-maximum editor uses a dedicated slot class for edit-only width', async () => {
  const renderer = await readFile(rendererUrl, 'utf8');
  assert.match(renderer, /'statblock-forge__tracked-number-maximum',[\s\S]{0,180}\{\s*slotClass:\s*'statblock-forge__tracked-number-maximum-slot'\s*\}/);
});

test('Tracked Number maximum display sizes to its content instead of reserving a fixed width', async () => {
  const styles = await readFile(stylesUrl, 'utf8');
  const start = styles.indexOf('.statblock-forge__tracked-number-maximum {');
  const end = styles.indexOf('\n}', start);
  assert.ok(start >= 0 && end > start, 'tracked maximum display rule must exist');
  const rule = styles.slice(start, end + 2);
  assert.match(rule, /width:\s*auto\s*;/);
  assert.match(rule, /padding-inline:\s*0\s*;/);
  assert.doesNotMatch(rule, /width:\s*3\.2em/);
});

test('Tracked Number maximum reserves input space only while its inline editor is open', async () => {
  const styles = await readFile(stylesUrl, 'utf8');
  assert.match(styles, /\.statblock-forge__inline-edit-slot\.is-editing\.statblock-forge__tracked-number-maximum-slot\s*\{\s*min-width:\s*3\.5rem\s*;/);
});
