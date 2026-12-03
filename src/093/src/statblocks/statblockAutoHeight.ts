import { MAX_BLOCK_ROWS } from '../templates/layoutLimits.ts';

/** Converts an intrinsic content height into the number of square Grid tracks it needs. */
export function rowsForIntrinsicContentHeight(
  contentHeight: number,
  rowHeight: number,
  rowGap: number,
  minimumRows = 1,
  maximumRows = MAX_BLOCK_ROWS,
): number {
  const min = Math.max(1, Math.min(MAX_BLOCK_ROWS, Math.trunc(Number.isFinite(minimumRows) ? minimumRows : 1)));
  const max = Math.max(min, Math.min(MAX_BLOCK_ROWS, Math.trunc(Number.isFinite(maximumRows) ? maximumRows : MAX_BLOCK_ROWS)));
  const height = Number.isFinite(contentHeight) ? Math.max(0, contentHeight) : 0;
  const track = Number.isFinite(rowHeight) ? Math.max(1, rowHeight) : 56;
  const gap = Number.isFinite(rowGap) ? Math.max(0, rowGap) : 8;
  const pitch = track + gap;
  const rows = Math.ceil(Math.max(0, height + gap - 0.5) / pitch);
  return Math.max(min, Math.min(max, rows || 1));
}
