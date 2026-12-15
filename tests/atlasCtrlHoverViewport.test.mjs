import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Ctrl-hover preserves natural-height content, separate toolbar chrome, and new scroll routing', async () => {
  const source = await read('src/atlas/forgeStatblockPreviewWindow.ts');
  const renderer = await read('src/atlas/atlasForgePreviewRenderer.ts');
  const styles = await read('styles.css');
  const notes = await read('RELEASE-NOTES-0.9.3.md');

  assert.match(source, /const PREVIEW_TOOLBAR_HEIGHT = 36/);
  assert.match(source, /element\.setCssStyles\(\{[\s\S]*?paddingTop: `\$\{PREVIEW_TOOLBAR_HEIGHT\}px`[\s\S]*?overflow: 'hidden'/);
  assert.match(source, /this\.controls\.setCssStyles\(\{[\s\S]*?position: 'fixed'/);
  assert.match(source, /const maxContentHeight = Math\.max\(1, maxHeight - PREVIEW_TOOLBAR_HEIGHT\)/);
  assert.doesNotMatch(source, /this\.contentHost\.setCssStyles\(\{[\s\S]*?flex: '1 1 0px'/);

  assert.match(source, /const sheetWidth = Number\(this\.renderHost\.dataset\.forgeSheetWidth\)/);
  assert.match(source, /const outerWidth = Math\.min\(sheetWidth \+ horizontalPadding, maxWidth\)/);
  assert.match(renderer, /const previewWidthCss = `\$\{resolved\.sheetWidth\}px`/);
  assert.match(renderer, /forgeSheetWidth = String\(resolved\.sheetWidth\)/);
  assert.doesNotMatch(renderer, /ATLAS_HOVER_PREVIEW_SCALE|atlas-hover-preview-card|sheetWidth \* 1\.25/);

  assert.match(source, /let handledX = event\.deltaX === 0/);
  assert.match(source, /let handledY = event\.deltaY === 0/);
  assert.match(source, /if \(scrollableOnAxis\(box, 'x', deltaX\)\)/);
  assert.match(source, /if \(scrollableOnAxis\(box, 'y', deltaY\)\)/);
  assert.match(styles, /\.statblock-forge__atlas-preview-window > \.atlas-statblock-preview-window__content[\s\S]*?overflow-x:\s*auto[\s\S]*?overflow-y:\s*auto/);
  assert.match(notes, /Ctrl-hover preview/);
  assert.match(notes, /viewport/);
});
