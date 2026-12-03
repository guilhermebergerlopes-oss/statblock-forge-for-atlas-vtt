import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Statblock Mode keeps the shared footer collapse and expand buttons', async () => {
  const editor = await read('src/views/TemplateEditorView.ts');
  assert.match(editor, /foldSectionsIntoFooter: true/);
  assert.match(editor, /same footer-based collapse controls used by published/);
});

test('Native Section disclosures persist their open state for every Section', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /details\.open = isFoldedSectionExpanded\(block\.id, initiallyExpanded, expansionState\)/);
  assert.match(renderer, /details\.addEventListener\('toggle', \(\) => \{[\s\S]*?setFoldedSectionExpanded\(block\.id, details\.open, initiallyExpanded, expansionState\);[\s\S]*?collectOmittedBlockIds\(/);
  assert.match(renderer, /const useInlineDisclosure = isCollapsible && options\.foldSectionsIntoFooter !== true/);
});

test('Native disclosure toggles reflow every nested Grid and release the parent Tabs height', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /const markDescendantsOmitted = \(block: ForgeBlock\): void =>/);
  assert.match(renderer, /if \(options\.foldSectionsIntoFooter === true\) omittedIds\.add\(block\.id\);\s*else markDescendantsOmitted\(block\);/);
  assert.match(renderer, /details\.addEventListener\('toggle', \(\) => \{[\s\S]*?collectOmittedBlockIds\([\s\S]*?uiState\.omittedIds = nextOmissions\.omittedIds;[\s\S]*?for \(const update of uiState\.gridUpdates\) update\(\);/);
});


test('Tab panel Section placement updates its row span when nested collapsible blocks change visibility', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /const updateTabSectionPlacement = \(\): void => \{[\s\S]*?requiredRowsForBlock\(section, layout, true, omittedIds, sample\)[\s\S]*?applyGridPlacement\(sectionNode, \{ \.\.\.tabSectionPlacement, rows \}\);[\s\S]*?uiState\.gridUpdates\.push\(updateTabSectionPlacement\)/);
});
