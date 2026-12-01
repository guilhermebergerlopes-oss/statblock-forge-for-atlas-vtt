import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('Forge result modal maps all per-die Post-Roll classifications and status states', async () => {
  const modal = await read('../src/views/ForgeDiceRollResultModal.ts');
  for (const outcome of ['success', 'critical-success', 'failure', 'critical-failure']) {
    assert.match(modal, new RegExp(`kind === '${outcome}'`));
  }
  for (const status of ['matched', 'consumed', 'protected', 'modified', 'filtered']) {
    assert.match(modal, new RegExp(`is-postroll-${status}`));
  }
  assert.match(modal, /classificationClassName\(visualOutcomeByDie\.get\(dieIndex\)\)/);
  assert.match(modal, /visualClassificationByDie/);
  assert.match(modal, /resolvePostRollVisualClassificationForDie/);
  assert.match(modal, /is-postroll-custom-classification/);
  assert.match(modal, /Color legend/);
});

test('Forge outcome colors preserve the original dice-set border color and keep status overlays separate', async () => {
  const styles = await read('../styles.css');
  assert.match(styles, /is-postroll-success[\s\S]*?background-color: color-mix/);
  assert.match(styles, /is-postroll-critical-success[\s\S]*?outline: 2px solid var\(--text-success\)/);
  assert.match(styles, /is-postroll-failure[\s\S]*?background-color: color-mix/);
  assert.match(styles, /is-postroll-critical-failure[\s\S]*?outline: 2px solid var\(--text-error\)/);
  assert.match(styles, /--forge-die-colour/);
  assert.match(styles, /is-postroll-protected[\s\S]*?border-inline-start/);
  assert.match(styles, /is-postroll-custom-classification[\s\S]*?forge-postroll-classification-color/);
  assert.match(styles, /statblock-forge__dice-roll-postroll-group-dice > span\.is-postroll-custom-classification/);
});
