import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('Forge manifest permits Obsidian Mobile while editor and Atlas startup are gated to Desktop', async () => {
  const manifest = JSON.parse(await read('../manifest.json'));
  const main = await read('../main.ts');
  assert.equal(manifest.isDesktopOnly, false);
  assert.match(main, /if \(!Platform\.isMobile\) \{[\s\S]*?startForgeAtlasPreviewBridge\(this\.app, this\)/);
  assert.match(main, /this\.statblockNotePanels = new StatblockNotePanels\(this\.app, this, \{ syncAtlasPicker: !Platform\.isMobile \}\)/);
  assert.doesNotMatch(main, /if \(!Platform\.isMobile\) \{\s*this\.statblockNotePanels = new StatblockNotePanels/);
  assert.match(main, /this\.addSettingTab\(new ForgeSettingTab\(this\.app, this\)\)/);
});

test('Forge Markdown statblock panels start on Mobile while Atlas picker synchronization stays disabled', async () => {
  const main = await read('../main.ts');
  const panels = await read('../src/views/StatblockNotePanels.ts');
  assert.match(main, /this\.statblockNotePanels = new StatblockNotePanels\(this\.app, this, \{ syncAtlasPicker: !Platform\.isMobile \}\)/);
  assert.match(panels, /private get shouldSyncAtlasPicker\(\): boolean/);
  assert.match(panels, /if \(this\.shouldSyncAtlasPicker\) void registerExistingForgeStatblocksInAtlasPicker/);
  assert.match(panels, /if \(this\.shouldSyncAtlasPicker\) this\.registerStatblockForAtlasPicker\(file\)/);
  assert.match(panels, /showAtlasActions: !Platform\.isMobile/);
  assert.match(panels, /showSheetWidthControl: !Platform\.isMobile/);
  assert.match(panels, /if \(link\?\.version === 1 && this\.shouldSyncAtlasPicker\)/);
  assert.match(panels, /const renderForgeNativeOnMobile = link\?\.version === 1 && !this\.shouldSyncAtlasPicker/);
});

test('Embedded mobile renderer remains available while note panels run on all platforms', async () => {
  const main = await read('../main.ts');
  const api = await read('../src/integration/diceRollTogetherApi.ts');
  assert.match(main, /createRenderSurface: \(container\) => new StatblockRenderSurface\(this\.app, this, container, \{ showAtlasActions: false, showSheetWidthControl: false \}\)/);
  assert.match(api, /async mountCharacterStatblock\(characterId: string, container: HTMLElement\)/);
  assert.match(api, /surface\.loadPaths\(context\.note\.path, context\.templateFile\.path\)/);
});

test('Remote character refresh refreshes mounted embedded sheets and disposal releases the mount', async () => {
  const api = await read('../src/integration/diceRollTogetherApi.ts');
  assert.match(api, /private readonly embeddedSurfaces = new Map<string, Set<DiceTogetherRenderSurfaceAdapter>>\(\)/);
  assert.match(api, /const surfaces = \[\.\.\.\(this\.embeddedSurfaces\.get\(characterId\) \?\? \[\]\)\]/);
  assert.match(api, /await Promise\.all\(surfaces\.map\(async \(surface\) => \{\s*try \{ await surface\.refresh\(\); \}\s*catch \(error\) \{/);
  assert.match(api, /current\?\.delete\(surface\)/);
  assert.match(api, /if \(current\?\.size === 0\) this\.embeddedSurfaces\.delete\(characterId\)/);
});

test('Forge Mobile runtime import graph has no static Node or Electron dependencies', async () => {
  const manifest = JSON.parse(await read('../manifest.json'));
  assert.equal(manifest.isDesktopOnly, false);
  const visited = new Set();
  const queue = ['main.ts'];
  while (queue.length) {
    const relativePath = queue.shift();
    if (!relativePath || visited.has(relativePath)) continue;
    visited.add(relativePath);
    const source = await read(`../${relativePath}`);
    const imports = [...source.matchAll(/^\s*import\s+(?!type\b)[\s\S]*?\sfrom\s*['"]([^'"]+)['"];?/gm)];
    for (const match of imports) {
      const specifier = match[1];
      assert.doesNotMatch(specifier, /^(?:node:|electron$)/, `${relativePath} must not statically import ${specifier}`);
      if (!specifier.startsWith('.')) continue;
      const base = new URL(specifier, new URL(`../${relativePath}`, import.meta.url));
      const candidates = [base, new URL(`${base.href}.ts`), new URL(`${base.href}.tsx`), new URL(`${base.href}/index.ts`)];
      for (const candidate of candidates) {
        try {
          await readFile(candidate, 'utf8');
          const root = new URL('../', import.meta.url);
          queue.push(candidate.href.slice(root.href.length));
          break;
        } catch { /* try the next TypeScript extension */ }
      }
    }
  }
});
