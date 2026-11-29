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

test('DRT embedded statblocks use identical fixed typography tokens and Template geometry on Desktop and Mobile', async () => {
  const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const start = styles.lastIndexOf('/* DRT embedded statblocks: one deterministic desktop-size rendering baseline.');
  assert.notEqual(start, -1, 'the shared cross-platform render baseline must be present');
  const parity = styles.slice(start);
  assert.match(parity, /--font-ui-smaller:\s*11px/);
  assert.match(parity, /--font-ui-small:\s*13px/);
  assert.match(parity, /--font-ui-medium:\s*15px/);
  assert.match(parity, /--font-ui-large:\s*20px/);
  assert.match(parity, /--font-ui-larger:\s*24px/);
  assert.match(parity, /--font-text-size:\s*16px/);
  assert.match(parity, /font-size:\s*13px/);
  assert.match(parity, /-webkit-text-size-adjust:\s*none/);
  assert.match(parity, /text-size-adjust:\s*none/);
  assert.match(parity, /width:\s*var\(--statblock-forge-sheet-width,\s*560px\)/);
  assert.match(parity, /min-width:\s*var\(--statblock-forge-sheet-width,\s*560px\)/);
  assert.match(parity, /padding:\s*1rem/);
  assert.match(parity, /width:\s*4\.5rem/);
  assert.match(parity, /flex:\s*0 1 11rem/);
});



test('embedded DRT checkboxes and Boxes indicators keep Desktop dimensions on Mobile', async () => {
  const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const start = styles.lastIndexOf('/* Match compact interactive controls to the Desktop statblock baseline inside DRT.');
  assert.notEqual(start, -1, 'fixed-size controls must be defined after responsive/theme rules');
  const parity = styles.slice(start);
  assert.match(parity, /--checkbox-size:\s*16px/);
  assert.match(parity, /preview-checkboxes-list[\s\S]*?input\[type="checkbox"\][\s\S]*?width:\s*16px !important;[\s\S]*?height:\s*16px !important;/);
  assert.match(parity, /button\.atlas-sb-track-box[\s\S]*?width:\s*12px !important;[\s\S]*?height:\s*12px !important;[\s\S]*?min-height:\s*12px !important;/);
  assert.match(parity, /ability-counter\.is-boxes[\s\S]*?width:\s*9\.28px !important;[\s\S]*?height:\s*9\.28px !important;/);
});
