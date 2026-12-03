import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Template Field Editor uses Obsidian CSS helpers instead of static style assignments', async () => {
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /temporaryInput\.setCssProps\(\{ position: 'fixed', opacity: '0' \}\)/);
  assert.match(source, /input\.setCssProps\(\{ minWidth: '0' \}\)/);
  assert.doesNotMatch(source, /temporaryInput\.style\.(?:position|opacity)\s*=/);
  assert.doesNotMatch(source, /input\.style\.minWidth\s*=/);
});
