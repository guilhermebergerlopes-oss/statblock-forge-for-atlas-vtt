import { isRecord, type ForgeBlock, type JsonRecord } from '../templates/forgeTemplate.ts';

/** Per-track display state. Kept separate from the numeric value so formulas continue to read a count of active boxes. */
export const FORGE_BOX_STATES_KEY = '__forgeBoxStates';
export const MIN_BOX_CLICK_STAGES = 1;
export const MAX_BOX_CLICK_STAGES = 10;

const DEFAULT_STAGE_COLORS = [
  '#eab308', // yellow
  '#ef4444', // red
  '#f97316', // orange
  '#a855f7', // purple
  '#3b82f6', // blue
  '#14b8a6', // teal
  '#84cc16', // lime
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#64748b', // slate
] as const;

export function boxClickStageCount(block: ForgeBlock): number {
  const value = Number(block.boxClickStages);
  if (!Number.isFinite(value)) return 1;
  return Math.max(MIN_BOX_CLICK_STAGES, Math.min(MAX_BOX_CLICK_STAGES, Math.floor(value)));
}

export function independentBoxesEnabled(block: ForgeBlock): boolean {
  return block.independentBoxes === true;
}

export function defaultBoxStageColor(stageIndex: number): string {
  return DEFAULT_STAGE_COLORS[Math.max(0, Math.min(DEFAULT_STAGE_COLORS.length - 1, Math.floor(stageIndex)))]!;
}

export function boxStageColors(block: ForgeBlock): string[] {
  const count = boxClickStageCount(block);
  const configured = Array.isArray(block.boxStageColors) ? block.boxStageColors : [];
  return Array.from({ length: count }, (_, index) => {
    const color = configured[index];
    return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)
      ? color
      : defaultBoxStageColor(index);
  });
}

/**
 * Loads a track's saved stage for every box. Older tracks have no stage array,
 * so their existing numeric current value becomes a row of fully-marked boxes.
 * The active-box count is reconciled with the numeric value after Rest or an
 * external value edit, while preserving partial stages whenever possible.
 */
export function forgeBoxStageStates(
  data: JsonRecord,
  blockId: string,
  boxCount: number,
  stagesPerBox: number,
  fallbackActiveBoxes: number,
): number[] {
  const count = Math.max(0, Math.min(1000, Math.floor(Number(boxCount) || 0)));
  const stages = Math.max(1, Math.min(MAX_BOX_CLICK_STAGES, Math.floor(Number(stagesPerBox) || 1)));
  const fallback = Math.max(0, Math.min(count, Math.floor(Number(fallbackActiveBoxes) || 0)));
  const stored = isRecord(data[FORGE_BOX_STATES_KEY]) ? data[FORGE_BOX_STATES_KEY] : {};
  const rawStates = Array.isArray(stored[blockId]) ? stored[blockId] as unknown[] : null;
  const states = Array.from({ length: count }, (_, index) => {
    const raw = rawStates?.[index];
    return typeof raw === 'number' && Number.isSafeInteger(raw)
      ? Math.max(0, Math.min(stages, raw))
      : 0;
  });

  let active = states.filter((state) => state > 0).length;
  if (!rawStates) {
    for (let index = 0; index < fallback; index += 1) states[index] = stages;
    return states;
  }

  // If a Rest or another editor changed the numeric count, preserve the
  // earliest active boxes and fill/clear from the end to restore that count.
  if (active > fallback) {
    for (let index = states.length - 1; index >= 0 && active > fallback; index -= 1) {
      if (states[index]! > 0) {
        states[index] = 0;
        active -= 1;
      }
    }
  } else if (active < fallback) {
    for (let index = 0; index < states.length && active < fallback; index += 1) {
      if (states[index] === 0) {
        states[index] = stages;
        active += 1;
      }
    }
  }
  return states;
}

/** A click advances one box. Progressive mode fills earlier boxes and clears later ones. */
export function advanceForgeBoxStage(
  currentStates: readonly number[],
  boxIndex: number,
  stagesPerBox: number,
  independent: boolean,
): number[] {
  const stages = Math.max(1, Math.min(MAX_BOX_CLICK_STAGES, Math.floor(Number(stagesPerBox) || 1)));
  const index = Math.floor(Number(boxIndex));
  if (!Number.isSafeInteger(index) || index < 0 || index >= currentStates.length) return [...currentStates];
  const next = currentStates.map((state) => Math.max(0, Math.min(stages, Math.floor(Number(state) || 0))));
  const advanced = next[index]! >= stages ? 0 : next[index]! + 1;

  if (independent) {
    next[index] = advanced;
    return next;
  }

  for (let before = 0; before < index; before += 1) next[before] = stages;
  next[index] = advanced;
  for (let after = index + 1; after < next.length; after += 1) next[after] = 0;
  return next;
}

export function activeForgeBoxCount(states: readonly number[]): number {
  return states.reduce((count, state) => count + (Number(state) > 0 ? 1 : 0), 0);
}

export function setForgeBoxStageStates(data: JsonRecord, blockId: string, states: readonly number[]): boolean {
  if (!blockId.trim() || states.some((state) => !Number.isSafeInteger(state) || state < 0 || state > MAX_BOX_CLICK_STAGES)) return false;
  const previous = isRecord(data[FORGE_BOX_STATES_KEY]) ? data[FORGE_BOX_STATES_KEY] : {};
  data[FORGE_BOX_STATES_KEY] = { ...previous, [blockId]: [...states] };
  return true;
}
