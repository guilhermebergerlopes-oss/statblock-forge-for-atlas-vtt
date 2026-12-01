import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('Post-Roll layout responds to its own editor panel width', async () => {
  const css = await readFile(new URL('styles.css', root), 'utf8');

  assert.match(css, /\.statblock-forge__post-roll-rules\s*\{[^}]*container:\s*post-roll-editor\s*\/\s*inline-size/s);
  assert.match(css, /@container\s+post-roll-editor\s*\(max-width:\s*560px\)/);
  for (const selector of [
    '.statblock-forge__post-roll-rule-toolbar',
    '.statblock-forge__post-roll-number-control',
    '.statblock-forge__post-roll-comparison',
    '.statblock-forge__post-roll-preset-controls',
    '.statblock-forge__post-roll-group-creator',
    '.statblock-forge__post-roll-group-edit',
    '.statblock-forge__post-roll-group-source-aggregate',
    '.statblock-forge__post-roll-group-condition-row',
    '.statblock-forge__post-roll-condition-row',
  ]) {
    assert.ok(css.includes(selector), `missing responsive rule for ${selector}`);
  }
  assert.match(css, /\.statblock-forge__post-roll-group-condition-row,\s*\.statblock-forge__post-roll-condition-row\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s);
});

test('Post-Roll checkbox labels stay aligned as horizontal controls', async () => {
  const css = await readFile(new URL('styles.css', root), 'utf8');
  assert.match(css, /\.statblock-forge__post-roll-rules \.statblock-forge__control:has\(> \.statblock-forge__checkbox\)\s*\{[^}]*display:\s*flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*space-between;/s);
  assert.match(css, /\.statblock-forge__post-roll-rules \.statblock-forge__control:has\(> \.statblock-forge__checkbox\) > \.statblock-forge__checkbox\s*\{[^}]*flex:\s*0 0 auto;/s);
});

test('classification checklists also use a responsive grid with aligned checkbox controls', async () => {
  const css = await readFile(new URL('styles.css', root), 'utf8');
  assert.match(css, /\.statblock-forge__post-roll-outcomes\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\(100%,\s*9rem\),\s*1fr\)\)/s);
  assert.match(css, /\.statblock-forge__post-roll-outcomes > \.statblock-forge__control\s*\{[^}]*display:\s*flex;[^}]*justify-content:\s*space-between;/s);
});
