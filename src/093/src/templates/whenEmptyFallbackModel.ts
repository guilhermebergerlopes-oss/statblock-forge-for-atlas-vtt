import type { ForgeBlock, ForgeField, JsonRecord } from './forgeTemplate.ts';
import { checkboxFieldOptions, checkboxOptionIsEnabled } from './checkboxFieldModel.ts';
import { expandStatblockPattern } from './patternValueModel.ts';

const NON_VALUE_BLOCK_TYPES = new Set([
  'section', 'row', 'tabs', 'heading', 'divider', 'vertical-divider', 'script', 'opaque',
]);

/**
 * A lone dash is the renderer's visible placeholder for an unset Field.
 * Treat common dash glyphs as empty for When Empty only; do not change Atlas'
 * general emptiness semantics used by editing/focus behavior elsewhere.
 */
function isWhenEmptySourceValue(value: unknown, depth = 0): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' || /^[-\u2013\u2014\u2212]$/.test(trimmed);
  }
  if (typeof value === 'number') return Number.isNaN(value);
  if (depth >= 32) return false;
  if (Array.isArray(value)) return value.every((item) => isWhenEmptySourceValue(item, depth + 1));
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).every((item) => isWhenEmptySourceValue(item, depth + 1));
  }
  return false;
}

function addKey(target: Set<string>, value: unknown): void {
  if (typeof value === 'string' && value.trim()) target.add(value);
}

function addPatternReferences(target: Set<string>, value: unknown): void {
  if (typeof value !== 'string') return;
  // Forge's shared renderer currently expands simple {fieldKey} references.
  // References in the fallback itself are intentionally not visibility inputs.
  for (const match of value.matchAll(/\{([A-Za-z0-9_-]+)\}/g)) {
    if (match[1]) target.add(match[1]);
  }
}

/**
 * Fields whose values make a leaf block non-empty. This mirrors Atlas' public
 * block binding rules while deliberately excluding fallback-pattern fields.
 */
function addFormulaFieldReferences(target: Set<string>, formula: string, fields: readonly ForgeField[], baseFieldKey?: string): void {
  const knownKeys = new Set(fields.map((field) => field.key));
  const tokenPattern = /@([A-Za-z_][A-Za-z0-9_.-]*)|\{([A-Za-z_][A-Za-z0-9_.-]*)\}|([A-Za-z_][A-Za-z0-9_.]*)/g;
  for (const match of formula.matchAll(tokenPattern)) {
    const explicit = match[1] ?? match[2];
    const bare = match[3];
    const key = explicit ?? bare;
    if (!key) continue;
    if (key === 'value' && baseFieldKey) {
      target.add(baseFieldKey);
      continue;
    }
    if (['true', 'false'].includes(key.toLowerCase())) continue;
    if (bare && !explicit) {
      const next = formula.slice((match.index ?? 0) + bare.length).match(/^\s*(.)/)?.[1];
      if (next === '(') continue;
    }
    if (knownKeys.has(key)) target.add(key);
    else {
      const root = key.split('.')[0];
      if (knownKeys.has(root)) target.add(root);
    }
  }
}

function addFieldValueSources(target: Set<string>, fieldKey: unknown, fields: readonly ForgeField[]): void {
  if (typeof fieldKey !== 'string' || !fieldKey.trim()) return;
  const field = fields.find((candidate) => candidate.key === fieldKey);
  const formula = field && (field.type === 'number' || field.type === 'rating')
    && typeof field.formula === 'string' ? field.formula.trim() : '';
  if (formula) addFormulaFieldReferences(target, formula, fields, fieldKey);
  else target.add(fieldKey);
}

function addMetricFormulaReferences(target: Set<string>, block: ForgeBlock, fields: readonly ForgeField[]): void {
  if (!Array.isArray(block.formulas)) return;
  for (const formula of block.formulas) {
    if (typeof formula === 'string' && formula.trim()) addFormulaFieldReferences(target, formula, fields);
  }
}

export function whenEmptyFallbackSourceFieldKeys(block: ForgeBlock, fields: readonly ForgeField[] = []): string[] {
  if (NON_VALUE_BLOCK_TYPES.has(block.type)) return [];

  const keys = new Set<string>();

  // These blocks display the expanded Pattern instead of their bound Field(s).
  // Only the values that actually feed the Pattern decide whether it is empty;
  // unrelated bindings must not suppress the fallback.
  if ((block.type === 'title' || block.type === 'line' || block.type === 'stat')
    && typeof block.pattern === 'string' && block.pattern.trim()) {
    addPatternReferences(keys, block.pattern);
    return [...keys];
  }

  switch (block.type) {
    case 'line':
      if (Array.isArray(block.fields)) block.fields.forEach((key) => addFieldValueSources(keys, key, fields));
      break;
    case 'metric': {
      const metricFields = Array.isArray(block.fields) ? block.fields : [];
      const formulas = Array.isArray(block.formulas) ? block.formulas : [];
      metricFields.forEach((key, index) => {
        const formula = typeof formulas[index] === 'string' ? formulas[index].trim() : '';
        if (formula) addFormulaFieldReferences(keys, formula, fields);
        else addFieldValueSources(keys, key, fields);
      });
      // Keep references from formula slots even when a legacy block contains
      // fewer bound Field slots than formulas.
      addMetricFormulaReferences(keys, { ...block, formulas: formulas.slice(metricFields.length) }, fields);
      break;
    }
    case 'stat':
      // rollFrom is a dice/action source, not the value rendered by this Stat.
      // Counting it here made an empty Stat look populated whenever its roll
      // source had a value.
      addFieldValueSources(keys, block.field, fields);
      break;
    case 'track': {
      addFieldValueSources(keys, block.field, fields);
      // A tracked gauge/box display can depend on a separate maximum Field.
      // When Empty must consider both the current and maximum source values.
      const trackField = fields.find((candidate) => candidate.key === block.field);
      const tracks = trackField && trackField.tracks && typeof trackField.tracks === 'object' && !Array.isArray(trackField.tracks)
        ? trackField.tracks as Record<string, unknown> : {};
      if (typeof tracks.max === 'string' && tracks.max !== block.field) {
        addFieldValueSources(keys, tracks.max, fields);
      }
      break;
    }
    case 'scores':
      addKey(keys, block.field);
      if (Array.isArray(block.fields)) block.fields.forEach((key) => addFieldValueSources(keys, key, fields));
      break;
    case 'entries':
      addKey(keys, block.field);
      addKey(keys, block.introField);
      break;
    default:
      addFieldValueSources(keys, block.field, fields);
      break;
  }

  return [...keys];
}

/** Whether a block should show its fallback instead of its empty bound values. */
function isWhenEmptyFieldValue(field: ForgeField | undefined, sample: JsonRecord): boolean {
  if (field?.type === 'checkboxes') {
    const options = checkboxFieldOptions(field);
    if (options.length > 0) {
      // An initialized Checkbox Field contains explicit false values. Treat an
      // entirely unchecked set as empty, while any selected option is content.
      return options.every((option) => !checkboxOptionIsEnabled(sample, field, option.key));
    }
  }
  return isWhenEmptySourceValue(field ? sample[field.key] : undefined);
}

export function shouldShowWhenEmptyFallback(block: ForgeBlock, sample: JsonRecord, fields: readonly ForgeField[] = []): boolean {
  if (block.whenEmpty !== 'fallback' || typeof block.fallback !== 'string' || !block.fallback.trim()) return false;
  const sourceKeys = whenEmptyFallbackSourceFieldKeys(block, fields);
  return sourceKeys.length > 0 && sourceKeys.every((key) =>
    isWhenEmptyFieldValue(fields.find((field) => field.key === key), sample));
}


function readableWhenEmptyValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(readableWhenEmptyValue).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .filter(([key]) => key !== '_atlasCounterMaxes')
      .map(([key, item]) => `${key}: ${readableWhenEmptyValue(item)}`)
      .filter((item) => !item.endsWith(': '))
      .join(' · ');
  }
  return String(value);
}

function numericWhenEmptyFallback(block: ForgeBlock, sample: JsonRecord, lookups?: unknown): number | null {
  const expanded = expandStatblockPattern(block.fallback, sample, readableWhenEmptyValue, lookups);
  if (expanded === null || !expanded.trim()) return null;
  const value = Number(expanded.trim());
  return Number.isFinite(value) ? value : null;
}

/**
 * Returns numeric values that the statblock visibly displays through an active
 * When Empty fallback. Only an unambiguous Number/Rating source is overridden:
 * a direct `field` binding (including tracked Gauges), or a block with exactly
 * one numeric source Field. Multi-Field fallbacks remain presentation-only.
 *
 * The returned values are intended for read-only consumers such as Post-Roll
 * `fieldValue()`; they do not mutate or persist the statblock's underlying data.
 */
export function resolveWhenEmptyNumericFieldValues(
  blocks: readonly ForgeBlock[],
  fields: readonly ForgeField[],
  sample: JsonRecord,
  lookups?: unknown,
): Record<string, number> {
  const result: Record<string, number> = {};
  const numericKeys = new Set(fields
    .filter((field) => field.type === 'number' || field.type === 'rating')
    .map((field) => field.key));

  const visit = (block: ForgeBlock): void => {
    if (block.whenEmpty === 'fallback'
      && typeof block.fallback === 'string'
      && shouldShowWhenEmptyFallback(block, sample, fields)) {
      const sourceKeys = whenEmptyFallbackSourceFieldKeys(block, fields);
      const patternDrivenBlock = ['title', 'line', 'stat'].includes(block.type)
        && typeof block.pattern === 'string' && block.pattern.trim().length > 0;
      const directKey = !patternDrivenBlock && typeof block.field === 'string' && numericKeys.has(block.field)
        ? block.field
        : null;
      const numericSources = sourceKeys.filter((key) => numericKeys.has(key));
      const targetKey = directKey ?? (numericSources.length === 1 && sourceKeys.length === 1 ? numericSources[0] : null);
      if (targetKey && !Object.prototype.hasOwnProperty.call(result, targetKey)) {
        const value = numericWhenEmptyFallback(block, sample, lookups);
        if (value !== null) result[targetKey] = value;
      }
    }

    if (Array.isArray(block.blocks)) {
      for (const child of block.blocks) {
        if (child && typeof child === 'object' && !Array.isArray(child)) visit(child as ForgeBlock);
      }
    }
    if (Array.isArray(block.tabs)) {
      for (const tab of block.tabs) {
        if (!tab || typeof tab !== 'object' || Array.isArray(tab)) continue;
        const tabBlocks = (tab as Record<string, unknown>).blocks;
        if (!Array.isArray(tabBlocks)) continue;
        for (const child of tabBlocks) {
          if (child && typeof child === 'object' && !Array.isArray(child)) visit(child as ForgeBlock);
        }
      }
    }
  };

  for (const block of blocks) visit(block);
  return result;
}
