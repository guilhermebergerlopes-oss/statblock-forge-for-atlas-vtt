import type { AtlasCollectionResourceDefinition } from './atlasResourceCatalog.ts';
import { atlasResourceReadsForgeField } from './atlasResourceCatalog.ts';
import { FORGE_RESOURCE_VALUES_KEY, forgeTrackedResourceCurrent, forgeTrackedResourceDefinitions } from '../statblocks/forgeResourceValues.ts';
import { calculateNumericFieldValue } from '../templates/numericFieldModel.ts';
import type { ForgeField, ForgeTemplate, JsonRecord } from '../templates/forgeTemplate.ts';
import { evaluatePreviewFormula } from '../render/previewValueModel.ts';
import { tableCellReferenceIndex } from '../statblocks/tableFormulaModel.ts';

export interface ForgeDMScreenAtlasResourceValue {
  readonly current: number;
  readonly max: number;
}

export interface ForgeDMScreenResourceBinding {
  readonly fieldKey: string;
  /** Forge's stable per-instance storage key, namespaced to avoid Atlas schema normalization. */
  readonly resourceKey: string;
  /** Optional Atlas-native Resource mirror, retained for Atlas bars and other integrations. */
  readonly atlasResourceKey?: string;
  /** Self-tracked Numbers store their projected current value in __forgeResourceValues. */
  readonly storage: 'resource-values' | 'field-value';
}

export interface ForgeDMScreenResourceProjection {
  readonly data: JsonRecord;
  readonly bindings: readonly ForgeDMScreenResourceBinding[];
  readonly values: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>;
}

export interface ForgeDMScreenResourceChanges {
  readonly tokenValues: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>;
  readonly statblockValues: Record<string, unknown>;
}

/** Atlas token.resources also stores Forge-only tracked values that have no Atlas Resource socket. */
export const FORGE_DMSCREEN_PRIVATE_RESOURCE_PREFIX = '__forge__:';

export function forgeDMScreenPrivateResourceKey(fieldKey: string): string {
  return `${FORGE_DMSCREEN_PRIVATE_RESOURCE_PREFIX}${encodeURIComponent(fieldKey)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function resourceValue(value: unknown): ForgeDMScreenAtlasResourceValue | null {
  if (!isRecord(value)) return null;
  const current = finiteNumber(value.current);
  const max = finiteNumber(value.max);
  if (current === null || max === null || max < 0) return null;
  return { current: Math.max(0, Math.min(max, current)), max };
}

function numericFieldValue(template: ForgeTemplate, data: JsonRecord, field: ForgeField): number | null {
  const tableReferences = tableCellReferenceIndex(template.layout.blocks);
  return calculateNumericFieldValue(field, data, (formula, sample, slotValue, selfFieldKey) =>
    evaluatePreviewFormula(
      formula,
      sample,
      slotValue,
      template.fields,
      tableReferences,
      data,
      selfFieldKey,
    ));
}

function initialCurrentValue(
  template: ForgeTemplate,
  data: JsonRecord,
  field: ForgeField,
  max: number,
  counts: 'down' | 'up',
  selfTracked: boolean,
): number {
  const value = selfTracked
    ? forgeTrackedResourceCurrent(data, field.key, max, counts)
    : numericFieldValue(template, data, field);
  const fallback = counts === 'down' ? max : 0;
  return Math.max(0, Math.min(max, value ?? fallback));
}

function findAtlasResource(
  field: ForgeField,
  maxField: ForgeField,
  definitions: readonly AtlasCollectionResourceDefinition[],
  usedKeys: ReadonlySet<string>,
): AtlasCollectionResourceDefinition | undefined {
  const available = definitions.filter((candidate) => !usedKeys.has(candidate.key));
  return available.find((candidate) => candidate.key === maxField.key)
    ?? available.find((candidate) => atlasResourceReadsForgeField(candidate, maxField))
    ?? available.find((candidate) => candidate.key === field.key)
    ?? available.find((candidate) => atlasResourceReadsForgeField(candidate, field));
}

/**
 * Projects every tracked Forge Number onto the selected Atlas token.
 * Atlas-defined Resources keep their native keys; all other Forge Tracks use a
 * namespaced key in the same per-token resources record. This prevents fields
 * outside Atlas' six visible Resource sockets from falling back to shared note data.
 */
export function projectForgeDMScreenTokenResources(
  template: ForgeTemplate,
  sourceData: JsonRecord,
  definitions: readonly AtlasCollectionResourceDefinition[],
  tokenResources: Readonly<Record<string, unknown>>,
): ForgeDMScreenResourceProjection {
  const tracked = forgeTrackedResourceDefinitions(template);
  const usedResourceKeys = new Set<string>();
  const data: JsonRecord = { ...sourceData };
  const currentValues: Record<string, unknown> = isRecord(data[FORGE_RESOURCE_VALUES_KEY])
    ? { ...data[FORGE_RESOURCE_VALUES_KEY] }
    : {};
  const bindings: ForgeDMScreenResourceBinding[] = [];
  const values: Record<string, ForgeDMScreenAtlasResourceValue> = {};

  for (const definition of tracked) {
    const { field, maxField, counts } = definition;
    const selfTracked = maxField.key === field.key;
    const atlasResource = findAtlasResource(field, maxField, definitions, usedResourceKeys);
    if (atlasResource) usedResourceKeys.add(atlasResource.key);

    const resourceKey = forgeDMScreenPrivateResourceKey(field.key);
    const maxValue = numericFieldValue(template, sourceData, maxField);
    if (maxValue === null || maxValue < 0) continue;
    const max = Math.max(0, maxValue);
    // Atlas-native Resources remain the live source when present so changes
    // made through Atlas' own controls are visible immediately. Forge's
    // plugin-owned value is the durable fallback for every tracked Number and
    // protects fields that do not have a matching Atlas Resource definition.
    // Forge's map/token store is authoritative for Forge Tracks. Atlas-native
    // values are only a migration fallback when no Forge instance value exists;
    // otherwise Atlas Resource syncs from shared statblock data can make two
    // instances appear to share a current value.
    const held = resourceValue(tokenResources[resourceKey])
      ?? (atlasResource ? resourceValue(tokenResources[atlasResource.key]) : null);
    const value: ForgeDMScreenAtlasResourceValue = {
      current: held
        ? Math.max(0, Math.min(max, held.current))
        : initialCurrentValue(template, sourceData, field, max, counts, selfTracked),
      // The Template owns the maximum. A selected token may only override its
      // current value; a shared max change clamps each token independently.
      max,
    };

    values[resourceKey] = value;
    bindings.push({
      fieldKey: field.key,
      resourceKey,
      ...(atlasResource ? { atlasResourceKey: atlasResource.key } : {}),
      storage: selfTracked ? 'resource-values' : 'field-value',
    });

    if (selfTracked) currentValues[field.key] = value.current;
    else {
      // Remove legacy shared copies so the selected token's current value is
      // the only value consumed by Patterns, formulas and Lookups in this view.
      delete currentValues[field.key];
      data[field.key] = value.current;
    }
  }

  if (Object.keys(currentValues).length > 0) data[FORGE_RESOURCE_VALUES_KEY] = currentValues;
  else delete data[FORGE_RESOURCE_VALUES_KEY];
  return { data, bindings, values };
}

/**
 * Splits a renderer save into per-token Atlas Resource changes and true shared statblock data.
 * Self-tracked maximums remain shared; only their separate current values are redirected.
 */
export function splitForgeDMScreenResourceChanges(
  changes: Readonly<Record<string, unknown>>,
  bindings: readonly ForgeDMScreenResourceBinding[],
  currentValues: Readonly<Record<string, ForgeDMScreenAtlasResourceValue>>,
): ForgeDMScreenResourceChanges {
  const statblockValues: Record<string, unknown> = { ...changes };
  const tokenValues: Record<string, ForgeDMScreenAtlasResourceValue> = {};
  const selfTracked = bindings.filter((binding) => binding.storage === 'resource-values');
  const rawResourceValues = changes[FORGE_RESOURCE_VALUES_KEY];
  if (isRecord(rawResourceValues)) {
    const remaining = { ...rawResourceValues };
    for (const binding of selfTracked) {
      const current = remaining[binding.fieldKey];
      const previous = currentValues[binding.resourceKey];
      if (typeof current !== 'number' || !Number.isFinite(current) || !previous) continue;
      tokenValues[binding.resourceKey] = {
        current: Math.max(0, Math.min(previous.max, current)),
        max: previous.max,
      };
      if (binding.atlasResourceKey) tokenValues[binding.atlasResourceKey] = tokenValues[binding.resourceKey]!;
      delete remaining[binding.fieldKey];
    }
    if (Object.keys(remaining).length > 0) statblockValues[FORGE_RESOURCE_VALUES_KEY] = remaining;
    else delete statblockValues[FORGE_RESOURCE_VALUES_KEY];
  }

  for (const binding of bindings) {
    if (binding.storage !== 'field-value' || !Object.prototype.hasOwnProperty.call(statblockValues, binding.fieldKey)) continue;
    const current = statblockValues[binding.fieldKey];
    const previous = currentValues[binding.resourceKey];
    if (typeof current !== 'number' || !Number.isFinite(current) || !previous) continue;
    tokenValues[binding.resourceKey] = {
      current: Math.max(0, Math.min(previous.max, current)),
      max: previous.max,
    };
    if (binding.atlasResourceKey) tokenValues[binding.atlasResourceKey] = tokenValues[binding.resourceKey]!;
    delete statblockValues[binding.fieldKey];
  }
  return { tokenValues, statblockValues };
}
