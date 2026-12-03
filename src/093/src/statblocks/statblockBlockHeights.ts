import { isRecord, type JsonRecord } from '../templates/forgeTemplate.ts';
import { MAX_BLOCK_ROWS } from '../templates/layoutLimits.ts';

/** Forge-owned note metadata for per-statblock adjustable block heights. */
export const FORGE_STATBLOCK_BLOCK_HEIGHTS_KEY = 'statblock-forge-block-heights';

export type StatblockBlockHeights = Record<string, number>;

function boundedRows(value: unknown): number | null {
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim() ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) return null;
  return Math.max(1, Math.min(MAX_BLOCK_ROWS, Math.round(parsed)));
}

export function readStatblockBlockHeights(source: unknown): StatblockBlockHeights {
  if (!isRecord(source) || !isRecord(source[FORGE_STATBLOCK_BLOCK_HEIGHTS_KEY])) return {};
  const result: StatblockBlockHeights = {};
  for (const [blockId, rawRows] of Object.entries(source[FORGE_STATBLOCK_BLOCK_HEIGHTS_KEY] as JsonRecord)) {
    const rows = boundedRows(rawRows);
    if (!blockId.trim() || blockId.length > 160 || rows === null) continue;
    result[blockId] = rows;
  }
  return result;
}

export function withStatblockBlockHeight(
  current: unknown,
  blockId: string,
  rows: number | null,
): StatblockBlockHeights {
  const result = readStatblockBlockHeights({ [FORGE_STATBLOCK_BLOCK_HEIGHTS_KEY]: current });
  if (!blockId.trim() || blockId.length > 160) return result;
  if (rows === null) delete result[blockId];
  else {
    const normalized = boundedRows(rows);
    if (normalized !== null) result[blockId] = normalized;
  }
  return result;
}
