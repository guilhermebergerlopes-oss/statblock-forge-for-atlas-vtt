import { parseYaml, type App, type TFile } from 'obsidian';
import { isRecord, type JsonRecord } from '../templates/forgeTemplate.ts';

/**
 * Read Markdown frontmatter from the source text instead of assuming the
 * metadata cache has already indexed the file. This matters when the DRT scans
 * many character notes or mounts a sheet that the user has not opened yet.
 */
export async function readMarkdownFrontmatter(app: App, file: TFile): Promise<JsonRecord> {
  const content = await app.vault.cachedRead(file);
  const match = content.match(/^(?:\uFEFF)?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!match) throw new Error('A nota não possui um bloco YAML de propriedades no início do arquivo.');

  let parsed: unknown;
  try {
    parsed = parseYaml(match[1] ?? '');
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Não foi possível interpretar as propriedades YAML da nota: ${detail}`);
  }
  if (!isRecord(parsed)) throw new Error('As propriedades YAML da nota não formam um objeto válido.');
  return parsed as JsonRecord;
}
