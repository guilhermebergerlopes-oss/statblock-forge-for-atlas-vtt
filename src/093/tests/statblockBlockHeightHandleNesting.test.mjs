import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('nested statblock resize grips stay on the right edge by nesting level', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

  assert.match(renderer, /handlePositions = \['bottom-right', 'top-right', 'center-right'\] as const/);
  assert.match(renderer, /handle\.classList\.add\(`is-height-handle-\$\{handlePosition\}`\)/);
  assert.match(renderer, /handle\.dataset\.forgeHeightHandleDepth = String\(Math\.max\(0, Math\.trunc\(nestingDepth\)\)\)/);
  assert.match(renderer, /handleContext === 'tabs'[\s\S]*?'tabs'/);
  assert.match(renderer, /handleContext === 'tab-panel'[\s\S]*?'tab-panel'/);

  assert.match(renderer, /renderBlockNode\(block, template, layout, sample, options, undefined, insideTab, language, uiState, nestingDepth\)/);
  assert.match(renderer, /renderBlockList\(list\(block\.blocks\), template, layout, sample, options, 'section', inTab, options\.language \?\? 'en', uiState, nestingDepth \+ 1\)/);
  assert.match(renderer, /attachStatblockBlockHeightHandle\(sectionNode, section, layout, options, uiState, nestingDepth \+ 1, 'tab-panel'\)/);

  for (const corner of ['top-right', 'center-right']) {
    assert.match(css, new RegExp(`\\.statblock-forge__statblock-height-handle\\.is-height-handle-${corner}\\s*\\{`));
  }
  assert.match(css, /is-height-handle-center-right[\s\S]*?top:\s*50%[\s\S]*?right:\s*0\.12rem/);
  assert.match(css, /is-height-handle-tabs,[\s\S]*?is-height-handle-tab-panel/);
  assert.doesNotMatch(renderer.slice(renderer.indexOf('function attachStatblockBlockHeightHandle('), renderer.indexOf('/**\n * Keeps the real Forge block mounted')), /top-left|bottom-left/);
});
