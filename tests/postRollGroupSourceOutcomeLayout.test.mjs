import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('per-die outcome choices adapt to narrow editor panels and keep checkboxes aligned', async () => {
  const css = await readFile(new URL('styles.css', root), 'utf8');

  assert.match(css, /\.statblock-forge__post-roll-group-source-outcomes\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\(100%,\s*9rem\),\s*1fr\)\)/s);
  assert.match(css, /\.statblock-forge__post-roll-group-source-outcomes \.statblock-forge__control\s*\{[^}]*display:\s*flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*space-between;/s);
  assert.match(css, /\.statblock-forge__post-roll-group-source-outcomes \.statblock-forge__control-label\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-width:\s*0;[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(css, /\.statblock-forge__post-roll-group-source-outcomes \.statblock-forge__checkbox\s*\{\s*flex:\s*0 0 auto;/);
  assert.doesNotMatch(css, /\.statblock-forge__post-roll-group-source-outcomes\s*\{[^}]*grid-template-columns:\s*repeat\(3,/s);
});
