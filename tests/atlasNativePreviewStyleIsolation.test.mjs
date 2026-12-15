import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Forge Ctrl-hover uses unique markers for its Atlas-compatible preview elements', async () => {
  const windowSource = await read('src/atlas/forgeStatblockPreviewWindow.ts');
  const renderer = await read('src/atlas/atlasForgePreviewRenderer.ts');

  assert.match(windowSource, /element\.className\s*=\s*'atlas-statblock-preview-window atlas-statblock-preview-window--movable statblock-forge__atlas-preview-window'/);
  assert.match(windowSource, /controls\.className\s*=\s*'atlas-vtt-plugin atlas-statblock-preview-window__controls statblock-forge__atlas-preview-controls'/);
  assert.match(windowSource, /resizeHandle\.className\s*=\s*'atlas-statblock-preview-window__resize statblock-forge__atlas-preview-resize'/);
  assert.match(renderer, /closest<HTMLElement>\('\.statblock-forge__atlas-preview-window'\)/);
});

test('Forge-only Ctrl-hover layout rules cannot override native Atlas preview windows', async () => {
  const styles = await read('styles.css');
  const forgeToolbarStyles = styles.slice(styles.indexOf('/* Manual resize handle for the floating Ctrl-hover preview.'),);

  assert.match(forgeToolbarStyles, /^\.statblock-forge__atlas-preview-resize\s*\{/m);
  assert.match(forgeToolbarStyles, /^\.statblock-forge__atlas-preview-controls\s*\{/m);
  assert.match(forgeToolbarStyles, /^\.statblock-forge__atlas-preview-window > \.atlas-statblock-preview-window__content\s*\{/m);

  assert.doesNotMatch(forgeToolbarStyles, /^\.atlas-statblock-preview-window__resize\s*\{/m);
  assert.doesNotMatch(forgeToolbarStyles, /^\.atlas-statblock-preview-window__controls\s*\{/m);
  assert.doesNotMatch(forgeToolbarStyles, /^\.atlas-statblock-preview-window > \.atlas-statblock-preview-window__content\s*\{/m);
  assert.match(styles, /^\.atlas-statblock-preview-window \.atlas-sheet-render-container\.statblock-forge__atlas-preview-mount\s*\{/m);
});

test('the preview bridge delegates every non-Forge-native statblock to Atlas unchanged', async () => {
  const bridge = await read('src/atlas/forgeAtlasPreviewBridge.ts');
  assert.match(bridge, /if \(!await isForgeNativeV2StatblockFromSource\(app, sourcePath\)\)\s*\{\s*return originalShowOrCreatePreview\.call\(manager, pin, screenX, screenY, sourceLeaf, originContext\);\s*\}/);
});
