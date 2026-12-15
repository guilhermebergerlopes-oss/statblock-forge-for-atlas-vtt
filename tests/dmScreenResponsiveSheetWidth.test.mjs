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


test('1366px-class DM Screen containers use the narrow Forge Resource column counts', async () => {
  const bridge = await readFile(new URL('src/atlas/forgeDMScreenBridge.ts', root), 'utf8');
  const source = await readFile(new URL('src/styles/dm-screen.scss', root), 'utf8');
  const compiled = await readFile(new URL('styles.css', root), 'utf8');
  const beginMarker = '/* BEGIN GENERATED FORGE DM SCREEN STYLES */';
  const endMarker = '/* END GENERATED FORGE DM SCREEN STYLES */';
  const generated = compiled.slice(compiled.indexOf(beginMarker), compiled.indexOf(endMarker) + endMarker.length);

  assert.match(bridge, /content\.clientWidth <= 1400/);
  for (const css of [source, generated]) {
    assert.match(css, /statblock-forge__dm-screen-feed--with-atlas-statblocks\.statblock-forge__dm-screen-feed--narrow[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/);
    assert.match(css, /statblock-forge__dm-screen-feed--forge-only\.statblock-forge__dm-screen-feed--narrow[\s\S]*?grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  }
});
