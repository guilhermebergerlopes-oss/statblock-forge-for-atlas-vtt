import fs from 'node:fs';
import { FORGE_DOCUMENTATION_FILES as ptOriginal } from './src/documentation/documentationPackage.ts';
import { FORGE_DOCUMENTATION_FILES_EN as enOriginal } from './src/documentation/documentationPackage.en.ts';

const pt = ptOriginal.map((file) => ({ ...file }));
const en = enOriginal.map((file) => ({ ...file }));

function upsert(entries, name, content) {
  const index = entries.findIndex((entry) => entry.name === name);
  if (index >= 0) entries[index] = { name, content };
  else entries.push({ name, content });
}

upsert(pt, '35 - Regras Post-Roll.md', fs.readFileSync('./docs/POST-ROLL-RULES.pt-BR.md', 'utf8').trimEnd());
upsert(en, '35 - Post-Roll Rules.md', fs.readFileSync('./docs/POST-ROLL-RULES.en.md', 'utf8').trimEnd());
upsert(pt, '36 - Compendium.md', fs.readFileSync('./docs/COMPENDIUM.pt-BR.md', 'utf8').trimEnd());
upsert(en, '36 - Compendium.md', fs.readFileSync('./docs/COMPENDIUM.en.md', 'utf8').trimEnd());

function renderArray(name, entries) {
  return `export const ${name}: readonly ForgeDocumentationFile[] = [\n${entries.map((entry) => `  {\n    "name": ${JSON.stringify(entry.name)},\n    "content": ${JSON.stringify(entry.content)}\n  }`).join(',\n')}\n];`;
}
function replaceArray(path, exportName, entries) {
  const source = fs.readFileSync(path, 'utf8');
  const token = `export const ${exportName}: readonly ForgeDocumentationFile[] = [`;
  const start = source.indexOf(token);
  if (start < 0) throw new Error(`No array ${exportName}`);
  const end = source.indexOf('\n];', start);
  if (end < 0) throw new Error(`No close ${exportName}`);
  fs.writeFileSync(path, source.slice(0, start) + renderArray(exportName, entries) + source.slice(end + 3));
}
replaceArray('./src/documentation/documentationPackage.ts', 'FORGE_DOCUMENTATION_FILES', pt);
replaceArray('./src/documentation/documentationPackage.en.ts', 'FORGE_DOCUMENTATION_FILES_EN', en);
console.log(`Refreshed ${pt.length} PT-BR and ${en.length} EN notes.`);
