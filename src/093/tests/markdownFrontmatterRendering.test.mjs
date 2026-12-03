import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const frontmatterPath = new URL('src/statblocks/markdownFrontmatter.ts', root);
const sourcePath = new URL('src/statblocks/statblockDataSources.ts', root);
const apiPath = new URL('src/integration/diceRollTogetherApi.ts', root);
const resolverPath = new URL('src/atlas/forgeTemplateLinkResolver.ts', root);
const panelsPath = new URL('src/views/StatblockNotePanels.ts', root);

test('Markdown frontmatter is read from the current Vault contents, even before MetadataCache has indexed a newly created note', async () => {
  const source = await readFile(frontmatterPath, 'utf8');
  assert.match(source, /app\.vault\.read\(file\)/);
  assert.doesNotMatch(source, /app\.vault\.cachedRead\(file\)/);
  assert.match(source, /parseYaml\(match\[1\]/);
  assert.match(source, /metadata cache has already indexed the file/);
});

test('the canonical statblock loader uses the source-YAML reader rather than requiring cached frontmatter', async () => {
  const source = await readFile(sourcePath, 'utf8');
  assert.match(source, /raw = await readMarkdownFrontmatter\(app, file\)/);
  assert.doesNotMatch(source, /metadataCache\.getFileCache\(file\)\?\.frontmatter/);
});

test('DRT character discovery reads frontmatter directly before resolving its Forge Template', async () => {
  const source = await readFile(apiPath, 'utf8');
  assert.match(source, /const frontmatter = await readMarkdownFrontmatter\(this\.app, candidate\)/);
  assert.match(source, /forgeStatblockTemplateLinkFromFrontmatter\(frontmatter\)/);
  assert.match(source, /resolveForgeTemplateLink\(this\.app, link\)/);
  assert.doesNotMatch(source, /metadataCache\.getFileCache\(candidate\)\?\.frontmatter/);
});

test('note panels resolve Forge links from source YAML and show a diagnostic instead of silently hiding failed statblocks', async () => {
  const source = await readFile(panelsPath, 'utf8');
  const resolver = await readFile(resolverPath, 'utf8');
  assert.match(source, /readForgeTemplateLinkForNote\(this\.app, file\)/);
  assert.match(source, /showResolutionDiagnostic\(view, resolution\)/);
  assert.match(source, /statblock-forge__note-diagnostic/);
  assert.match(resolver, /readForgeTemplateLinkForNote/);
  assert.match(resolver, /await readMarkdownFrontmatter\(app, note\)/);
});

test('canonical note-panel renderer starts before optional Atlas integration', async () => {
  const main = await readFile(new URL('../main.ts', import.meta.url), 'utf8');
  const rendererStart = main.indexOf('this.statblockNotePanels = new StatblockNotePanels');
  const atlasBridgeStart = main.indexOf('startForgeAtlasPreviewBridge(this.app, this)');
  assert.ok(rendererStart >= 0 && atlasBridgeStart >= 0);
  assert.ok(rendererStart < atlasBridgeStart, 'Forge note renderer must start before Atlas hooks');
  assert.match(main, /Atlas preview integration could not start/);
  assert.match(main, /Atlas Role synchronization could not start/);
});

test('Atlas sheet and token preview sources resolve links from note YAML, not synchronous MetadataCache', async () => {
  const provider = await readFile(new URL('../src/atlas/atlasSheetProvider.ts', import.meta.url), 'utf8');
  const preview = await readFile(new URL('../src/atlas/atlasForgePreviewRenderer.ts', import.meta.url), 'utf8');
  const bridge = await readFile(new URL('../src/atlas/forgeAtlasPreviewBridge.ts', import.meta.url), 'utf8');
  assert.match(provider, /await readForgeTemplateLinkForNote\(app, note\)/);
  assert.match(preview, /await readForgeTemplateLinkForNote\(app, note\)/);
  assert.match(preview, /await readMarkdownFrontmatter\(app, file\)/);
  assert.match(bridge, /await isForgeNativeV2StatblockFromSource\(app, sourcePath\)/);
});


test('newly created Forge statblocks are verified from the saved Markdown source before being opened', async () => {
  const creator = await readFile(new URL('../src/statblocks/forgeStatblockNoteCreator.ts', import.meta.url), 'utf8');
  assert.match(creator, /serializeForgeFrontmatter\(/);
  assert.match(creator, /await app\.vault\.create\(notePath, note\)/);
  assert.match(creator, /await readMarkdownFrontmatter\(app, statblockFile\)/);
});

test('ordinary Markdown notes without a Statblock marker are silently ignored when no YAML block exists', async () => {
  const frontmatter = await readFile(frontmatterPath, 'utf8');
  const panels = await readFile(panelsPath, 'utf8');
  assert.match(frontmatter, /frontmatterSourceDeclaresStatblock/);
  assert.match(frontmatter, /statblock-forge/);
  assert.ok(frontmatter.includes('statblock[ \\t]*:'), 'the raw YAML marker detector must check the top-level statblock property');
  assert.match(panels, /malformedSourceDeclaresStatblock/);
  assert.match(panels, /cachedFrontmatter\.statblock === true/);
  assert.match(panels, /frontmatterReadError && \(malformedSourceDeclaresStatblock/);
});
