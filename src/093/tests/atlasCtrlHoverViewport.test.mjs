import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Ctrl-hover preview keeps its natural card size inside a two-axis viewport', async () => {
  const source = await read('src/atlas/forgeStatblockPreviewWindow.ts');
  const renderer = await read('src/atlas/atlasForgePreviewRenderer.ts');
  const styles = await read('styles.css');
  const notes = await read('RELEASE-NOTES-0.9.3.md');

  assert.match(source, /maxHeight:\s*`calc\(100vh - \$\{PREVIEW_EDGE_GAP \* 2\}px\)`/);
  assert.match(source, /flexDirection:\s*'column'[\s\S]*?minHeight:\s*'0'[\s\S]*?overflow:\s*'hidden'/);
  assert.match(source, /display:\s*'block'[\s\S]*?flex:\s*'0 0 auto'[\s\S]*?overflowX:\s*'auto'[\s\S]*?overflowY:\s*'auto'/);
  assert.match(source, /const maxHeight = Math\.max\(1, this\.ownerWindow\.innerHeight - PREVIEW_EDGE_GAP \* 2\)/);
  assert.match(source, /const naturalCardHeight = renderedCard[\s\S]*?const contentHeight = Math\.max\(1, Math\.min\(Math\.ceil\(naturalCardHeight\), maxContentHeight\)\)/);
  assert.match(source, /this\.renderHost\.style\.height = `\$\{contentHeight\}px`/);
  assert.match(renderer, /ATLAS_HOVER_PREVIEW_SCALE = 1\.25/);
  assert.match(renderer, /resolved\.sheetWidth \* ATLAS_HOVER_PREVIEW_SCALE/);
  assert.match(renderer, /statblock-forge__atlas-hover-preview-card/);
  assert.match(styles, /\.statblock-forge__atlas-hover-preview-card\s*\{\s*zoom:\s*1\.25;/);
  assert.doesNotMatch(source, /this\.renderHost\.style\.flex = `0 0 \$\{availableContentWidth\}px`/);
  assert.match(source, /ownerWindow\.addEventListener\('resize', this\.onViewportResize/);
  assert.match(source, /visualViewport\?\.addEventListener\('resize', this\.onViewportResize/);
  assert.match(source, /if \(!element \|\| this\.disposed\) return/);
  assert.match(source, /let handledX = event\.deltaX === 0/);
  assert.match(source, /let handledY = event\.deltaY === 0/);
  assert.match(source, /if \(\(handledX && handledY\) \|\| box === this\.element\) return/);

  assert.match(styles, /\.atlas-statblock-preview-window > \.atlas-statblock-preview-window__content[\s\S]*?min-height:\s*0[\s\S]*?overflow:\s*hidden/);
  assert.match(styles, /\.atlas-statblock-preview-window \.atlas-sheet-render-container\.statblock-forge__atlas-preview-mount[\s\S]*?overflow-x:\s*auto[\s\S]*?overflow-y:\s*auto/);
  assert.match(styles, /\.atlas-statblock-preview-window \.statblock-forge__atlas-preview-mount > \.statblock-forge__final-card\.atlas-statblock > \.statblock-forge__preview-body[\s\S]*?overflow:\s*visible/);
  assert.match(notes, /Ctrl-hover scroll viewport correction/);
});
