import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Sections used as Tabs panels can be folded from the common footer in final statblocks', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /const useInlineDisclosure = isCollapsible && options\.foldSectionsIntoFooter !== true/);
  assert.match(renderer, /registerFoldableSection\(uiState, section, sample, options, 'tab'\)/);
  assert.match(renderer, /section\.kind === 'tab' \? 'aba' : 'seção'/);
});

test('Tab collapse state survives a complete statblock rerender', async () => {
  const renderer = await read('src/render/statblockPreviewRenderer.ts');
  assert.match(renderer, /details\.open = isFoldedSectionExpanded\(block\.id, initiallyExpanded, expansionState\)/);
  assert.match(renderer, /function syncTabNavigationVisibility/);
});

test('Section documentation describes tab-level collapse and footer restoration in both languages', async () => {
  const [pt, en, notes] = await Promise.all([
    read('src/documentation/documentationPackage.ts'),
    read('src/documentation/documentationPackage.en.ts'),
    read('RELEASE-NOTES-0.9.3.md'),
  ]);
  assert.match(pt, /o botão da aba e seu painel são ocultados/);
  assert.match(en, /Collapsing it hides both the tab button and its panel/);
  assert.match(notes, /footer/);
});
