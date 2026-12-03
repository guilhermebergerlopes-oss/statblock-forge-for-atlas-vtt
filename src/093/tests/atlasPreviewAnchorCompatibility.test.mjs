import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Ctrl-hover keeps the proven 0.9.2 Atlas preview interception path', async () => {
  const bridge = await read('src/atlas/forgeAtlasPreviewBridge.ts');
  const windowSource = await read('src/atlas/forgeStatblockPreviewWindow.ts');

  assert.match(bridge, /getAtlasMapViewContexts, inspectAtlasRuntime/);
  assert.match(bridge, /if \(!runtime\.runtimeSupported\)/);
  assert.match(bridge, /manager\.activePreviews instanceof Map/);
  assert.match(bridge, /manager\.showOrCreatePreview = wrappedShowOrCreatePreview/);
  assert.match(bridge, /isForgeNativeV2StatblockFromSource\(app, sourcePath\)/);
  assert.match(bridge, /manager\.hideAllUnpinnedPreviews\(\)/);

  // 0.9.2 mounted the preview on document.body. The 0.9.3 statblockHost and
  // workspace-leaf coordinate experiment broke the working Atlas hover path.
  assert.match(windowSource, /doc\.body\.append\(element\)/);
  assert.doesNotMatch(windowSource, /statblockHost/);
  assert.match(windowSource, /position:\s*'fixed'/);
});

test('Forge Row rendering helper is statically imported by the shared renderer', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /import \{ rowLogicalSpan \} from '\.\.\/templates\/gridSpan\.ts';/);
  assert.match(renderer, /rowLogicalSpan\(layout\.blocks\[child\.id\] \?\? \{ span: 6 \}\)/);
});
