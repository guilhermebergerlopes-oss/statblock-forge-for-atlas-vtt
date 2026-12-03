import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('block text line spacing applies to each Checkboxes option', async () => {
  const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(
    styles,
    /data-custom-text-line-height="true"\]\s*:is\([\s\S]*?\.statblock-forge__preview-checkbox-option[\s\S]*?\)\s*\{\s*line-height:\s*var\(--forge-block-line-height\)/,
  );
});

test('block value line spacing applies to each Checkboxes option', async () => {
  const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(
    styles,
    /data-custom-value-line-height="true"\]\s*:is\([\s\S]*?\.statblock-forge__preview-checkbox-option[\s\S]*?\)\s*\{\s*line-height:\s*var\(--forge-block-value-line-height\)/,
  );
});
