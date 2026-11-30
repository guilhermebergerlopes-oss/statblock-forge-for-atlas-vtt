import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('nested statblock resize grips use different corners by nesting level', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

  assert.match(renderer, /const handlePositions = \['bottom-right', 'top-right', 'top-left', 'bottom-left'\] as const/);
  assert.match(renderer, /handle\.classList\.add\(`is-height-handle-\$\{handlePosition\}`\)/);
  assert.match(renderer, /handle\.dataset\.forgeHeightHandleDepth = String\(Math\.max\(0, Math\.trunc\(nestingDepth\)\)\)/);

  assert.match(renderer, /renderBlockNode\(block, template, layout, sample, options, undefined, insideTab, language, uiState, nestingDepth\)/);
  assert.match(renderer, /renderBlockList\(list\(block\.blocks\), template, layout, sample, options, 'section', inTab, options\.language \?\? 'en', uiState, nestingDepth \+ 1\)/);
  assert.match(renderer, /renderBlockNode\(child, template, layout, sample, options, undefined, false, options\.language \?\? 'en', uiState, nestingDepth \+ 1\)/);
  assert.match(renderer, /attachStatblockBlockHeightHandle\(sectionNode, section, layout, options, uiState, nestingDepth \+ 1\)/);

  for (const corner of ['top-right', 'top-left', 'bottom-left']) {
    assert.match(css, new RegExp(`\\.statblock-forge__statblock-height-handle\\.is-height-handle-${corner}\\s*\\{`));
  }
  assert.match(css, /is-height-handle-top-right[\s\S]*?top:\s*0\.12rem[\s\S]*?bottom:\s*auto/);
  assert.match(css, /is-height-handle-top-left[\s\S]*?left:\s*0\.12rem/);
  assert.match(css, /is-height-handle-bottom-left[\s\S]*?bottom:\s*0\.12rem[\s\S]*?left:\s*0\.12rem/);
});
