import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const rendererPath = new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url);

test('statblock renderer imports rowLogicalSpan before using it for Row children', async () => {
  const source = await readFile(rendererPath, 'utf8');
  assert.match(source, /import\s*\{[^}]*\browLogicalSpan\b[^}]*\}\s*from\s*['"]\.\.\/templates\/gridSpan\.ts['"]/);
  assert.match(source, /const lineSpans = line\.map\(\(child\) => rowLogicalSpan\(/);
});
