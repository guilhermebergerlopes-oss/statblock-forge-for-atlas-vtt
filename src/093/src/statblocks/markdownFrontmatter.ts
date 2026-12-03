import { parseYaml, type App, type TFile } from 'obsidian';
import { isRecord, type JsonRecord } from '../templates/forgeTemplate.ts';

/**
 * Read Markdown frontmatter from the source text instead of assuming the
 * metadata cache has already indexed the file. This matters when the DRT scans
 * many character notes or mounts a sheet that the user has not opened yet.
 */
export class MarkdownFrontmatterReadError extends Error {
  constructor(message: string, readonly sourceText: string) {
    super(message);
    this.name = 'MarkdownFrontmatterReadError';
  }
}

/** True only when a malformed YAML block still identifies this note as a statblock. */
export function frontmatterSourceDeclaresStatblock(sourceText: string): boolean {
  const match = sourceText.match(/^(?:\uFEFF)?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!match) return false;
  const yaml = match[1] ?? '';
  return /^[ \t]*statblock-forge[ \t]*:/m.test(yaml)
    || /^[ \t]*statblock[ \t]*:[ \t]*(?:true|yes|on)(?:[ \t]*(?:#.*)?)?$/im.test(yaml);
}

export async function readMarkdownFrontmatter(app: App, file: TFile): Promise<JsonRecord> {
  // Read the file from the Vault rather than the metadata-backed cache. Newly
  // created notes (especially on Mobile) can be opened before cachedRead and
  // MetadataCache have caught up, which makes a valid frontmatter block appear
  // to be missing during the first render.
  const content = await app.vault.read(file);
  const match = content.match(/^(?:\uFEFF)?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!match) throw new MarkdownFrontmatterReadError('A nota não possui um bloco YAML de propriedades no início do arquivo.', content);

  let parsed: unknown;
  try {
    parsed = parseYaml(match[1] ?? '');
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new MarkdownFrontmatterReadError(`Não foi possível interpretar as propriedades YAML da nota: ${detail}`, content);
  }
  if (!isRecord(parsed)) throw new MarkdownFrontmatterReadError('As propriedades YAML da nota não formam um objeto válido.', content);
  return parsed as JsonRecord;
}
