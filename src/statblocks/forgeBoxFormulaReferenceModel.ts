import { isRecord, type ForgeBlock, type ForgeField, type ForgeTemplate, type JsonRecord } from '../templates/forgeTemplate.ts';
import { calculateNumericFieldValue } from '../templates/numericFieldModel.ts';
import { boxClickStageCount, forgeBoxStageStates } from './forgeBoxStageModel.ts';
import { forgeTrackValues } from './forgeTrackValueModel.ts';
import { forgeTrackedResourceCurrent } from './forgeResourceValues.ts';

/** Runtime-only lookup table for positional Number Boxes formula references. */
export const FORGE_BOX_FORMULA_REFERENCES_KEY = '__forgeBoxFormulaReferences';

export type ForgeBoxNumericResolver = (field: ForgeField, data: JsonRecord) => number | null;

function attachRuntimeReferences(data: JsonRecord, references: Record<string, number>): void {
  // Keep formula aliases accessible to the evaluator without ever serializing
  // them into character frontmatter, snapshots, or exported JSON.
  Object.defineProperty(data, FORGE_BOX_FORMULA_REFERENCES_KEY, {
    value: references,
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

function flattenBlocks(blocks: readonly ForgeBlock[]): ForgeBlock[] {
  return blocks.flatMap((block) => [
    block,
    ...(Array.isArray(block.blocks) ? flattenBlocks(block.blocks.filter(isRecord) as ForgeBlock[]) : []),
  ]);
}

function defaultNumericValue(field: ForgeField, data: JsonRecord): number | null {
  return calculateNumericFieldValue(field, data, () => null);
}

/**
 * Builds 1-based boolean references for every Boxes Track bound to a numeric Field.
 * A box is considered active at any click stage above zero. Legacy tracks without
 * stage metadata are reconstructed from their numeric active-box count.
 */
export function buildForgeBoxFormulaReferences(
  template: ForgeTemplate,
  data: JsonRecord,
  resolveNumeric: ForgeBoxNumericResolver = defaultNumericValue,
): Record<string, number> {
  const tracks = flattenBlocks(template.layout.blocks).filter((block) =>
    block.type === 'track' && block.look !== 'gauge' && block.resource === undefined
    && typeof block.field === 'string' && Boolean(block.field));
  const fieldsByKey = new Map(template.fields.map((field) => [field.key, field]));
  let result: Record<string, number> = {};

  // A few passes allow a Track's Number Formula to depend on boxes from another
  // Track even when that other block appears later in the Template's layout.
  for (let pass = 0; pass < Math.min(8, tracks.length + 1); pass += 1) {
    const nextResult: Record<string, number> = { ...result };
    attachRuntimeReferences(data, nextResult);
    const processedFields = new Set<string>();

    for (const block of tracks) {
      const fieldKey = String(block.field);
      if (processedFields.has(fieldKey)) continue;
      processedFields.add(fieldKey);
      const field = fieldsByKey.get(fieldKey);
      if (!field || (field.type !== 'number' && field.type !== 'rating')) continue;

      // Replace this Field's previous positional aliases before rebuilding them;
      // a changed maximum may have removed trailing boxes.
      for (const key of Object.keys(nextResult)) {
        if (key.startsWith(`${field.key}.box`)) delete nextResult[key];
      }

      const fieldTracks = isRecord(field.tracks) ? field.tracks : {};
      const hasFieldTracking = fieldTracks.counts === 'down' || fieldTracks.counts === 'up';
      const counts: 'down' | 'up' = hasFieldTracking
        ? fieldTracks.counts as 'down' | 'up'
        : block.counts === 'up' ? 'up' : 'down';
      const requestedMaximumKey = typeof fieldTracks.max === 'string' ? fieldTracks.max : field.key;
      const requestedMaximumField = template.fields.find((candidate) =>
        candidate.key === requestedMaximumKey && candidate.type === 'number');
      const selfTracked = field.type === 'number'
        && (hasFieldTracking || (block.type === 'track' && block.resource === undefined))
        && (!requestedMaximumField || requestedMaximumField.key === field.key);
      const maximumField = selfTracked ? field : requestedMaximumField ?? field;

      const maximumValue = resolveNumeric(maximumField, data);
      const currentValue = selfTracked
        ? forgeTrackedResourceCurrent(data, field.key, Math.max(0, Math.floor(maximumValue ?? 0)), counts)
        : resolveNumeric(field, data);
      const normalized = forgeTrackValues(maximumValue, currentValue, counts);
      const stages = boxClickStageCount(block);
      const states = forgeBoxStageStates(data, block.id, normalized.maximum, stages, normalized.current);
      for (let index = 0; index < states.length; index += 1) {
        nextResult[`${field.key}.box${index + 1}`] = states[index]! > 0 ? 1 : 0;
      }
    }

    const stable = Object.keys(nextResult).length === Object.keys(result).length
      && Object.entries(nextResult).every(([key, value]) => result[key] === value);
    result = nextResult;
    if (stable) break;
  }

  attachRuntimeReferences(data, result);
  return result;
}

/** Rebuilds the ephemeral formula lookup against the current statblock values. */
export function refreshForgeBoxFormulaReferences(
  template: ForgeTemplate,
  data: JsonRecord,
  resolveNumeric?: ForgeBoxNumericResolver,
): Record<string, number> {
  const references = buildForgeBoxFormulaReferences(template, data, resolveNumeric);
  attachRuntimeReferences(data, references);
  return references;
}

/** A shallow, non-persistent formula sample with the current positional box references attached. */
export function withForgeBoxFormulaReferences(
  template: ForgeTemplate,
  data: JsonRecord,
  resolveNumeric?: ForgeBoxNumericResolver,
): JsonRecord {
  const sample: JsonRecord = { ...data };
  refreshForgeBoxFormulaReferences(template, sample, resolveNumeric);
  return sample;
}
