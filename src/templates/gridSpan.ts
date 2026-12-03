import { GRID_COLUMN_COUNT, MAX_GRID_COLUMN_COUNT } from './layoutLimits.ts';

export interface GridSpanMetadata {
  span?: number;
  /** Column scale in which `span` was last saved. Missing values are legacy 12-part spans. */
  spanColumns?: number;
}

function clampInteger(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/** Returns the scale used by a stored span, preserving older 12-part Templates. */
export function spanBaseColumns(metadata: GridSpanMetadata | null | undefined): number {
  const value = metadata?.spanColumns;
  return Number.isSafeInteger(value) && (value as number) >= 4 && (value as number) <= MAX_GRID_COLUMN_COUNT
    ? value as number
    : GRID_COLUMN_COUNT;
}

/** Resolve a stored Grid width to the exact number of physical tracks in the current Grid. */
export function physicalGridSpan(metadata: GridSpanMetadata | null | undefined, columns: number): number {
  const safeColumns = clampInteger(columns, 4, MAX_GRID_COLUMN_COUNT, GRID_COLUMN_COUNT);
  const baseColumns = spanBaseColumns(metadata);
  const storedSpan = clampInteger(metadata?.span ?? baseColumns, 1, baseColumns, baseColumns);
  return clampInteger(storedSpan * safeColumns / baseColumns, 1, safeColumns, safeColumns);
}

/** Resolve a Grid block width to the 12-part flexible scale used by direct Row children. */
export function rowLogicalSpan(metadata: GridSpanMetadata | null | undefined): number {
  const baseColumns = spanBaseColumns(metadata);
  const storedSpan = clampInteger(metadata?.span ?? baseColumns, 1, baseColumns, baseColumns);
  return clampInteger(storedSpan * GRID_COLUMN_COUNT / baseColumns, 1, GRID_COLUMN_COUNT, GRID_COLUMN_COUNT);
}

/** Persist a width in the exact physical scale currently displayed by a Grid control. */
export function setStoredSpan(metadata: GridSpanMetadata, span: number, columns: number): void {
  const safeColumns = clampInteger(columns, 4, MAX_GRID_COLUMN_COUNT, GRID_COLUMN_COUNT);
  metadata.spanColumns = safeColumns;
  metadata.span = clampInteger(span, 1, safeColumns, safeColumns);
}
