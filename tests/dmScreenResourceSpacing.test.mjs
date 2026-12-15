import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('simplified GM Screen Resource summaries use compact horizontal spacing', async () => {
  const scss = await read('src/styles/dm-screen.scss');
  const css = await read('styles.css');
  for (const stylesheet of [scss, css]) {
    assert.match(stylesheet, /\.statblock-forge__dm-screen-token-resources\s*\{[^}]*padding:\s*var\(--size-4-2, 8px\)\s+var\(--size-4-1, 4px\);/s);
    assert.match(stylesheet, /\.statblock-forge__dm-screen-resource-list\s*\{[^}]*gap:\s*var\(--size-4-1, 4px\);/s);
    assert.match(stylesheet, /\.statblock-forge__dm-screen-resource\s*\{[^}]*padding:\s*4px 5px;/s);
  }
});
