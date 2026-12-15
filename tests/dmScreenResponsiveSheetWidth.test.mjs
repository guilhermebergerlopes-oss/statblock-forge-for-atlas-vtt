import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('GM Screen Resource-only feed remains vertically scrollable and does not constrain sheet width', async () => {
  const source = await readFile(new URL('src/styles/dm-screen.scss', root), 'utf8');
  const compiled = await readFile(new URL('styles.css', root), 'utf8');
  const beginMarker = '/* BEGIN GENERATED FORGE DM SCREEN STYLES */';
  const endMarker = '/* END GENERATED FORGE DM SCREEN STYLES */';
  const generatedFeedStyles = compiled.slice(
    compiled.indexOf(beginMarker),
    compiled.indexOf(endMarker) + endMarker.length,
  );
  assert.ok(generatedFeedStyles.includes(beginMarker));

  for (const css of [source, generatedFeedStyles]) {
    assert.match(css, /\.statblock-forge__dm-screen-feed\s*\{[^}]*overflow-y:\s*auto;[^}]*overscroll-behavior-y:\s*contain;/s);
    assert.match(css, /\.statblock-forge__dm-screen-resource-list\s*\{/);
    assert.doesNotMatch(css, /\.statblock-forge__dm-screen-render/);
    assert.doesNotMatch(css, /--statblock-forge-sheet-width/);
  }
});
