import fs from 'node:fs';
import { FORGE_DOCUMENTATION_FILES as ptOriginal } from './src/documentation/documentationPackage.ts';
import { FORGE_DOCUMENTATION_FILES_EN as enOriginal } from './src/documentation/documentationPackage.en.ts';

const sources = [
  { language: 'pt', name: '36 - Compendium.md', content: fs.readFileSync('./docs/COMPENDIUM.pt-BR.md', 'utf8').trimEnd() },
  { language: 'en', name: '36 - Compendium.md', content: fs.readFileSync('./docs/COMPENDIUM.en.md', 'utf8').trimEnd() },
  { language: 'pt', name: '35 - Regras Post-Roll.md', content: fs.readFileSync('./docs/POST-ROLL-RULES.pt-BR.md', 'utf8').trimEnd() },
  { language: 'en', name: '35 - Post-Roll Rules.md', content: fs.readFileSync('./docs/POST-ROLL-RULES.en.md', 'utf8').trimEnd() },
];

function replaceRequired(content, before, after, label) {
  if (content.includes(after)) return content;
  if (!content.includes(before)) throw new Error(`Could not update ${label}: expected index text was not found.`);
  return content.replace(before, after);
}

function updateIndex(content, language) {
  if (language === 'pt') {
    content = content.replace('versao-forge: 0.5.13', 'versao-forge: 0.9.7');
    content = content.replace('A edição acompanha o código do Forge **0.5.13**.', 'A edição acompanha o código do Forge **0.9.7**.');
    content = replaceRequired(
      content,
      'O manual distribuído pelo comando **Download documentation** contém 36 notas no idioma escolhido: este índice e 35 notas de assunto, organizadas em cinco partes. A nota [[35 - Regras Post-Roll]] é a referência detalhada do processamento de resultados de Dice Fields introduzido e expandido nas versões recentes do Forge.',
      'O manual distribuído pelo comando **Download documentation** contém 37 notas no idioma escolhido: este índice e 36 notas de assunto, organizadas em seis partes. [[35 - Regras Post-Roll]] documenta o processamento de resultados de Dice Fields; [[36 - Compendium]] documenta as bibliotecas reutilizáveis dos Fields Collections.',
      'Portuguese note count',
    );
    content = replaceRequired(
      content,
      '35. [[35 - Regras Post-Roll]] — pipeline de regras, grupos, expressões seguras, outcomes, modificadores, classificações visuais, limites e diagnóstico.\n\n## Referência rápida de fórmulas',
      '35. [[35 - Regras Post-Roll]] — pipeline de regras, grupos, expressões seguras, outcomes, modificadores, classificações visuais, limites e diagnóstico.\n\n### Parte 6 — Collections e Compendium\n\n36. [[36 - Compendium]] — bibliotecas por Field, categorias, tipos compatíveis, compartilhamento, inserção de cópias e diagnóstico.\n\n## Referência rápida de fórmulas',
      'Portuguese Compendium index entry',
    );
  } else {
    content = content.replace('forge-version: 0.5.13', 'forge-version: 0.9.7');
    content = content.replace('This edition follows Forge codebase **0.5.13**.', 'This edition follows Forge codebase **0.9.7**.');
    content = replaceRequired(
      content,
      'The package delivered by **Download documentation** contains 36 notes in the selected language: this index and 35 topic notes, grouped into five parts. [[35 - Post-Roll Rules]] is the detailed reference for Dice Field result processing introduced and expanded in recent Forge versions.',
      'The package delivered by **Download documentation** contains 37 notes in the selected language: this index and 36 topic notes, grouped into six parts. [[35 - Post-Roll Rules]] documents Dice Field result processing; [[36 - Compendium]] documents reusable libraries for Collections Fields.',
      'English note count',
    );
    content = replaceRequired(
      content,
      '35. [[35 - Post-Roll Rules]] — ordered rule pipeline, groups, safe expressions, outcomes, modifiers, visual classifications, limits, and diagnostics.\n\n## Formula quick reference',
      '35. [[35 - Post-Roll Rules]] — ordered rule pipeline, groups, safe expressions, outcomes, modifiers, visual classifications, limits, and diagnostics.\n\n### Part 6 — Collections and Compendium\n\n36. [[36 - Compendium]] — per-Field libraries, categories, compatible types, sharing, copy insertion, and troubleshooting.\n\n## Formula quick reference',
      'English Compendium index entry',
    );
  }
  return content;
}

function renderArray(name, entries) {
  const items = entries.map((entry) => `  {\n    "name": ${JSON.stringify(entry.name)},\n    "content": ${JSON.stringify(entry.content)}\n  }`).join(',\n');
  return `export const ${name}: readonly ForgeDocumentationFile[] = [\n${items}\n];`;
}

function replaceArrayInFile(path, exportName, entries) {
  const source = fs.readFileSync(path, 'utf8');
  const startToken = `export const ${exportName}: readonly ForgeDocumentationFile[] = [`;
  const start = source.indexOf(startToken);
  if (start < 0) throw new Error(`Could not find ${exportName} in ${path}`);
  const end = source.indexOf('\n];', start);
  if (end < 0) throw new Error(`Could not find end of ${exportName} in ${path}`);
  fs.writeFileSync(path, source.slice(0, start) + renderArray(exportName, entries) + source.slice(end + 3));
}

function upsert(entries, name, content) {
  const index = entries.findIndex((entry) => entry.name === name);
  if (index >= 0) entries[index] = { name, content };
  else entries.push({ name, content });
}

const pt = ptOriginal.map((file) => ({ ...file }));
const en = enOriginal.map((file) => ({ ...file }));
pt[0].content = updateIndex(pt[0].content, 'pt');
en[0].content = updateIndex(en[0].content, 'en');
for (const source of sources) {
  upsert(source.language === 'pt' ? pt : en, source.name, source.content);
}

replaceArrayInFile('./src/documentation/documentationPackage.ts', 'FORGE_DOCUMENTATION_FILES', pt);
replaceArrayInFile('./src/documentation/documentationPackage.en.ts', 'FORGE_DOCUMENTATION_FILES_EN', en);
console.log(JSON.stringify({ ptFiles: pt.length, enFiles: en.length, notes: [pt.at(-2)?.name, pt.at(-1)?.name] }));
