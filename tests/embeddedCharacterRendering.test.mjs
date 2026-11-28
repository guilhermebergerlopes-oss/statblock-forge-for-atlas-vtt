import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const apiPath = new URL('../src/integration/diceRollTogetherApi.ts', import.meta.url);
const mainPath = new URL('../main.ts', import.meta.url);
const surfacePath = new URL('../src/views/StatblockRenderSurface.ts', import.meta.url);

 test('Forge API mounts the canonical statblock renderer from the local Vault source and Template', async () => {
  const source = await readFile(apiPath, 'utf8');
  assert.match(source, /async mountCharacterStatblock\(characterId: string, container: HTMLElement\)/);
  assert.match(source, /const context = await this\.loadContext\(characterId\)/);
  assert.match(source, /surface\.loadPaths\(context\.note\.path, context\.templateFile\.path\)/);
  assert.match(source, /dispose: async \(\) =>/);
});

test('Forge exposes the mounted renderer through API v3 and hides Atlas-only controls in an embedded DRT surface', async () => {
  const api = await readFile(apiPath, 'utf8');
  const main = await readFile(mainPath, 'utf8');
  const surface = await readFile(surfacePath, 'utf8');
  assert.match(api, /mountCharacterStatblock\?\(characterId: string, container: HTMLElement\)/);
  assert.match(main, /createRenderSurface: \(container\) => new StatblockRenderSurface\(this\.app, this, container, \{ showAtlasActions: false, showSheetWidthControl: false \}\)/);
  assert.match(surface, /this\.presentation\.showAtlasActions === false/);
  assert.match(surface, /this\.presentation\.showSheetWidthControl === false/);
});


test('embedded DRT sheet opts out of mobile statblock reflow and uses zoom/pan instead', async () => {
  const surface = await readFile(surfacePath, 'utf8');
  const viewport = await readFile(new URL('../src/views/statblockSheetViewport.ts', import.meta.url), 'utf8');
  const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(surface, /statblock-forge__render-view--fixed-layout/);
  assert.match(viewport, /scale\(\$\{zoom\}\)/);
  assert.match(viewport, /pointerdown/);
  assert.match(viewport, /statblockSheetZoomAfterPinch/);
  assert.match(styles, /render-view--fixed-layout \.atlas-statblock-body\.statblock-forge__preview-body\s*\{\s*padding: 1rem;/);
  assert.match(styles, /render-view--fixed-layout \.atlas-sb-header > \.atlas-sb-item\[data-block=\"image\"\]\s*\{\s*width: 4\.5rem;/);
});


test('embedded sheet values editor is inserted outside the transformed viewport without invalid DOM insertion', async () => {
  const source = await readFile(surfacePath, 'utf8');
  assert.match(source, /const placementTarget = card\?\.closest<HTMLElement>\('\.statblock-forge__sheet-viewport'\) \?\? card/);
  assert.match(source, /placementTarget\?\.parentElement === root\) root\.insertBefore\(editPanel, placementTarget\)/);
});
