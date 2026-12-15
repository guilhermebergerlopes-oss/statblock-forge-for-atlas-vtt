import type { ForgeBlock, ForgeField, JsonRecord } from '../templates/forgeTemplate.ts';
import { FORGE_RESOURCE_VALUES_KEY, forgeTrackedResourceCurrent, forgeTrackedResourceDefinitionsFor } from './forgeResourceValues.ts';

export interface TrackedNumberDisplay {
  current: number;
  maximum: number;
  maxField: ForgeField;
  counts: 'down' | 'up';
}

/**
 * Returns a shallow sample copy where tracked Number Fields expose their
 * current value under the same key used by Atlas Patterns. Self-tracked
 * Numbers read the current from __forgeResourceValues; Tracks with a separate
 * maximum read it from the Field value.
 */
export function sampleWithTrackedNumberValues(
  sample: JsonRecord,
  fields: readonly ForgeField[],
  readNumber: (source: ForgeField) => number | null,
  sourceBlocks: readonly ForgeBlock[] = [],
  sourceHeader?: JsonRecord,
): JsonRecord {
  const result: JsonRecord = { ...sample };
  for (const field of fields) {
    if (field.type !== 'number') continue;
    const tracked = trackedNumberDisplayForField(field, fields, sample, readNumber, sourceBlocks, sourceHeader);
    if (tracked) result[field.key] = tracked.current;
  }
  return result;
}

/**
 * Resolves the native Atlas presentation for a Number Value whose Field is
 * tracked either directly (`field.tracks`) or by an unbound Track block.
 * This is presentation only: it does not change how Atlas owns token Resources
 * or how Forge persists its existing preview values.
 */
export function trackedNumberDisplayForField(
  field: ForgeField,
  fields: readonly ForgeField[],
  sample: JsonRecord,
  readNumber: (source: ForgeField) => number | null,
  sourceBlocks: readonly ForgeBlock[] = [],
  sourceHeader?: JsonRecord,
): TrackedNumberDisplay | null {
  if (field.type !== 'number') return null;
  const definition = forgeTrackedResourceDefinitionsFor(fields, sourceBlocks, sourceHeader)
    .find((candidate) => candidate.field.key === field.key);
  if (!definition) return null;

  const { maxField, counts } = definition;
  const rawMaximum = readNumber(maxField);
  // Match Atlas trackedMax(): a maximum below one does not produce a tracked value.
  if (rawMaximum === null || !Number.isFinite(rawMaximum) || rawMaximum < 1) return null;
  const maximum = Math.floor(rawMaximum);
  if (maximum < 1) return null;

  // Self-tracked Numbers store their current value separately in
  // __forgeResourceValues. Some existing externally-maxed Tracks also have an
  // explicit entry there, while newer ones keep the current on the Field itself.
  // Honor an explicit stored current first, then fall back to the external Field.
  const storedValues = sample[FORGE_RESOURCE_VALUES_KEY];
  const hasStoredCurrent = typeof storedValues === 'object' && storedValues !== null
    && !Array.isArray(storedValues)
    && typeof (storedValues as Record<string, unknown>)[field.key] === 'number'
    && Number.isFinite((storedValues as Record<string, number>)[field.key]);
  const current = maxField.key === field.key || hasStoredCurrent
    ? forgeTrackedResourceCurrent(sample, field.key, maximum, counts)
    : readNumber(field);
  if (current === null) return null;
  return { current, maximum, maxField, counts };
}
