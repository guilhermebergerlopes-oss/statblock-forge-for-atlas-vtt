import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Collapsible direct Tabs Sections are registered in the shared footer', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /sections\.forEach\(\(section\) => registerFoldableSection\(uiState, section, sample, options, 'tab'\)\)/);
  assert.match(renderer, /kind: 'section' \| 'tab'/);
  assert.match(renderer, /section\.kind === 'tab' \? 'aba' : 'seção'/);
  assert.match(renderer, /\$\{expanded \? 'Collapse' : 'Show'\} \${section\.kind}/);
});

test('Collapsing a tab hides its button and panel and removes its Grid area', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /const tabFoldable = tab\.collapsible === 'open' \|\| tab\.collapsible === 'closed'/);
  assert.match(renderer, /if \(tabFoldable && !isSectionExpanded\(tab\)\)/);
  assert.match(renderer, /if \(options\.foldSectionsIntoFooter === true\) omittedIds\.add\(tab\.id\);\s*else markDescendantsOmitted\(tab\);/);
  assert.match(renderer, /tab\.hidden = collapsed/);
  assert.match(renderer, /panel\.hidden = collapsed \|\| !isInitiallyActive/);
  assert.match(renderer, /tabSections\.every\(\(tab\) => omittedIds\.has\(tab\.id\)\)/);
  assert.match(renderer, /function syncTabNavigationVisibility\([\s\S]*wrapper\.hidden = visibleButtons\.length === 0/);
});

test('All collapsed tabs are restored from the common footer without losing nested content', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /syncTabNavigationVisibility\(card, uiState\.omittedIds\)/);
  assert.match(renderer, /clickedTabItself = section\.kind === 'tab'/);
  assert.match(renderer, /ancestorSection = uiState\.foldableSections\.find\(\(item\) => item\.id === ancestorId\)/);
});

test('Tab Sections use footer controls instead of an inner Section content disclosure', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /const useInlineDisclosure = isCollapsible && options\.foldSectionsIntoFooter !== true/);
  assert.match(renderer, /const useInlineDisclosure = isCollapsible && options\.foldSectionsIntoFooter !== true/);
});

test('Section documentation describes tab hiding and restoration from the footer', async () => {
  const [pt, en, notes] = await Promise.all([
    read('src/documentation/documentationPackage.ts'),
    read('src/documentation/documentationPackage.en.ts'),
    read('RELEASE-NOTES-0.9.3.md'),
  ]);
  assert.match(pt, /Ao recolhê-la, o botão da aba e seu painel são ocultados/);
  assert.match(pt, /restaurá-la pelo botão correspondente no rodapé/);
  assert.match(en, /Collapsing it hides both the tab button and its panel/);
  assert.match(en, /Restore it with the corresponding footer button/);
  assert.match(notes, /Added footer-based collapse\/expand controls for Sections used directly as Tabs panels/);
});
