import type { ForgeField, ForgeLayoutDocument, JsonRecord } from './forgeTemplate.ts';
import { ensureFieldId } from './fieldCompendiumModel.ts';

export const FORGE_LOOKUP_OPERATORS = [
  'equals', 'not-equals', 'greater-than', 'greater-or-equal', 'less-than', 'less-or-equal', 'contains', 'is-empty', 'is-not-empty',
] as const;

export type ForgeLookupOperator = (typeof FORGE_LOOKUP_OPERATORS)[number];
export const FORGE_LOOKUP_CONDITION_MODES = ['simple', 'formula'] as const;
export type ForgeLookupConditionMode = (typeof FORGE_LOOKUP_CONDITION_MODES)[number];

export interface ForgeLookupRule {
  id: string;
  /** Existing single-operator condition, retained for older Templates. */
  operator: ForgeLookupOperator;
  /** Exact text for equals/not-equals, or a Number Formula for numeric comparisons. */
  value: string;
  /** A complete boolean-compatible Forge formula, used when conditionMode is `formula`. */
  conditionMode?: ForgeLookupConditionMode;
  condition?: string;
  output: string;
}

export interface ForgeLookupDefinition {
  sourceField: string;
  rules: ForgeLookupRule[];
  /** Empty means to show the original source value when no rule matches. */
  fallback?: string;
}

export type ForgeLookupCollection = Record<string, ForgeLookupDefinition>;
export type ForgeLookupFormulaEvaluator = (formula: string, sample: Record<string, unknown>) => number | null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, maxLength = 5000): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : '';
}

export function isForgeLookupOperator(value: unknown): value is ForgeLookupOperator {
  return typeof value === 'string' && (FORGE_LOOKUP_OPERATORS as readonly string[]).includes(value);
}

export function isForgeLookupConditionMode(value: unknown): value is ForgeLookupConditionMode {
  return typeof value === 'string' && (FORGE_LOOKUP_CONDITION_MODES as readonly string[]).includes(value);
}

export function normalizeForgeLookupDefinition(value: unknown): ForgeLookupDefinition | null {
  if (!isRecord(value)) return null;
  const sourceField = cleanText(value.sourceField, 40).trim();
  const rules: ForgeLookupRule[] = [];
  const usedIds = new Set<string>();
  for (const [index, raw] of (Array.isArray(value.rules) ? value.rules : []).slice(0, 100).entries()) {
    if (!isRecord(raw) || !isForgeLookupOperator(raw.operator)) continue;
    const baseId = cleanText(raw.id, 64).trim() || `rule_${index + 1}`;
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) id = `${baseId.slice(0, 58)}_${suffix++}`;
    usedIds.add(id);
    rules.push({
      id,
      operator: raw.operator,
      value: cleanText(raw.value),
      ...(raw.conditionMode === 'formula' ? { conditionMode: 'formula' as const } : {}),
      ...(raw.conditionMode === 'formula' && typeof raw.condition === 'string' ? { condition: cleanText(raw.condition) } : {}),
      output: cleanText(raw.output),
    });
  }
  return {
    sourceField,
    rules,
    ...(typeof value.fallback === 'string' ? { fallback: cleanText(value.fallback) } : {}),
  };
}

export function forgeLookupDefinitionForField(
  layout: ForgeLayoutDocument | null | undefined,
  field: ForgeField | undefined,
): ForgeLookupDefinition | null {
  if (!layout || !field || field.type !== 'text') return null;
  const fieldId = layout.fieldIds?.[field.key];
  if (!fieldId || !isRecord(layout.forgeLookups)) return null;
  return normalizeForgeLookupDefinition(layout.forgeLookups[fieldId]);
}

export function isForgeLookupField(
  layout: ForgeLayoutDocument | null | undefined,
  field: ForgeField | undefined,
): boolean {
  return forgeLookupDefinitionForField(layout, field) !== null;
}

export function setForgeLookupDefinition(
  layout: ForgeLayoutDocument,
  field: ForgeField,
  definition: ForgeLookupDefinition | null,
): void {
  if (field.type !== 'text') throw new Error('Forge Lookup só pode ser aplicado a Text Fields.');
  layout.forgeLookups ??= {};
  const fieldId = ensureFieldId(layout, field);
  if (definition) {
    const normalized = normalizeForgeLookupDefinition(definition);
    if (!normalized) throw new Error('Configuração do Forge Lookup inválida.');
    if (normalized.sourceField && normalized.sourceField === field.key) {
      throw new Error('Um Forge Lookup não pode usar o próprio Field como origem.');
    }
    if (normalized.rules.some((rule) => rule.conditionMode === 'formula'
      && formulaReferencesField(rule.condition ?? '', field.key))) {
      throw new Error('Uma Condition Formula do Forge Lookup não pode referenciar o próprio Text Field.');
    }
    layout.forgeLookups[fieldId] = normalized;
  } else {
    delete layout.forgeLookups[fieldId];
  }
  if (Object.keys(layout.forgeLookups).length === 0) delete layout.forgeLookups;
}

/** Keep Lookup definitions tied to stable Field IDs while updating source references. */
export function renameForgeLookupFieldReferences(
  layout: ForgeLayoutDocument | null | undefined,
  from: string,
  to: string,
): void {
  if (!layout?.forgeLookups) return;
  for (const definition of Object.values(layout.forgeLookups)) {
    if (definition.sourceField === from) definition.sourceField = to;
    for (const rule of definition.rules ?? []) {
      rule.value = replaceExplicitFormulaReference(rule.value, from, to);
      if (typeof rule.condition === 'string') {
        rule.condition = replaceFormulaFieldReference(rule.condition, from, to);
      }
    }
  }
}

export function removeForgeLookupField(
  layout: ForgeLayoutDocument | null | undefined,
  fieldKey: string,
): void {
  if (!layout?.forgeLookups) return;
  const fieldId = layout.fieldIds?.[fieldKey];
  if (fieldId) delete layout.forgeLookups[fieldId];
  if (Object.keys(layout.forgeLookups).length === 0) delete layout.forgeLookups;
}

/** Dependencies include the source and every Field referenced by simple or formula conditions. */
export function forgeLookupDependencyKeys(
  definition: ForgeLookupDefinition,
  knownFieldKeys: ReadonlySet<string>,
): string[] {
  const result = new Set<string>();
  if (definition.sourceField && knownFieldKeys.has(definition.sourceField)) result.add(definition.sourceField);
  for (const rule of definition.rules) {
    const references = rule.conditionMode === 'formula'
      ? formulaReferenceKeys(rule.condition ?? '', knownFieldKeys)
      : ['equals', 'not-equals', 'greater-than', 'greater-or-equal', 'less-than', 'less-or-equal'].includes(rule.operator)
        ? explicitFormulaReferences(rule.value) : [];
    for (const key of references) {
      if (knownFieldKeys.has(key)) result.add(key);
    }
  }
  return [...result];
}

/** Resolve the first matching rule. Numeric limits are Number Formulas, not literal-only thresholds. */
export function resolveForgeLookupValue(
  definition: ForgeLookupDefinition,
  sample: Record<string, unknown>,
  evaluateFormula: ForgeLookupFormulaEvaluator,
): string {
  const source = definition.sourceField ? sample[definition.sourceField] : undefined;
  const asText = (value: unknown): string => value === undefined || value === null ? '' : String(value);
  const numericSource = toNumber(source);

  for (const rule of definition.rules) {
    const output = rule.output;
    const expected = rule.value;
    let matches = false;
    if (rule.conditionMode === 'formula') {
      const condition = rule.condition?.trim() ?? '';
      // The shared Forge formula evaluator returns 1/0 for boolean expressions.
      // Invalid formulas, missing references, and division by zero safely fail the rule.
      const result = condition ? evaluateFormula(condition, sample) : null;
      matches = result !== null && Number.isFinite(result) && result !== 0;
      if (matches) return output;
      continue;
    }
    switch (rule.operator) {
      case 'is-empty':
        matches = source === undefined || source === null || source === '';
        break;
      case 'is-not-empty':
        matches = !(source === undefined || source === null || source === '');
        break;
      case 'equals':
      case 'not-equals': {
        const numericExpected = numericSource === null
          ? null
          : toNumber(expected) ?? (expected.trim() ? evaluateFormula(expected, sample) : null);
        if (numericSource !== null && numericExpected !== null && Number.isFinite(numericExpected)) {
          matches = rule.operator === 'equals' ? numericSource === numericExpected : numericSource !== numericExpected;
        } else {
          matches = rule.operator === 'equals' ? asText(source) === expected : asText(source) !== expected;
        }
        break;
      }
      case 'contains':
        matches = asText(source).toLocaleLowerCase().includes(expected.toLocaleLowerCase());
        break;
      case 'greater-than':
      case 'greater-or-equal':
      case 'less-than':
      case 'less-or-equal': {
        if (numericSource === null || !expected.trim()) break;
        const limit = toNumber(expected) ?? evaluateFormula(expected, sample);
        if (limit === null || !Number.isFinite(limit)) break;
        if (rule.operator === 'greater-than') matches = numericSource > limit;
        else if (rule.operator === 'greater-or-equal') matches = numericSource >= limit;
        else if (rule.operator === 'less-than') matches = numericSource < limit;
        else matches = numericSource <= limit;
        break;
      }
    }
    if (matches) return output;
  }

  if (typeof definition.fallback === 'string' && definition.fallback.length > 0) return definition.fallback;
  return asText(source);
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return null;
  const number = Number(value.trim());
  return Number.isFinite(number) ? number : null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replaceExplicitFormulaReference(formula: string, from: string, to: string): string {
  const escaped = escapeRegExp(from);
  return formula
    .replace(new RegExp(`\\{${escaped}\\}`, 'g'), `{${to}}`)
    .replace(new RegExp(`@${escaped}(?![A-Za-z0-9_.-])`, 'g'), `@${to}`);
}

function replaceFormulaFieldReference(formula: string, from: string, to: string): string {
  const escaped = escapeRegExp(from);
  let result = replaceExplicitFormulaReference(formula, from, to);
  // A Table cell reference depends on its storage Field and its child column Field.
  result = result.replace(
    new RegExp(`(\\{[A-Za-z_][A-Za-z0-9_-]*\\.row[1-9][0-9]*\\.)${escaped}(\\})`, 'g'),
    `$1${to}$2`,
  );
  // Bare Field keys are supported by Forge formulas when they are valid identifiers.
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(from)) {
    result = result.replace(
      new RegExp(`(?<![A-Za-z0-9_.])${escaped}(?![A-Za-z0-9_.])`, 'g'),
      to,
    );
  }
  return result;
}

function explicitFormulaReferences(formula: string): string[] {
  const refs = new Set<string>();
  for (const match of formula.matchAll(/\{([A-Za-z_][A-Za-z0-9_.-]*)\}|@([A-Za-z_][A-Za-z0-9_.-]*)/g)) {
    const path = match[1] ?? match[2];
    if (path) refs.add(path.split('.')[0] ?? path);
  }
  return [...refs];
}

function formulaReferenceKeys(formula: string, knownFieldKeys: ReadonlySet<string>): string[] {
  const refs = new Set(explicitFormulaReferences(formula));
  // A Table cell path depends on both the Table storage Field and its column Field.
  for (const match of formula.matchAll(/\{([A-Za-z_][A-Za-z0-9_.-]*)\}|@([A-Za-z_][A-Za-z0-9_.-]*)/g)) {
    const path = match[1] ?? match[2] ?? '';
    const column = path.match(/^[A-Za-z_][A-Za-z0-9_-]*\.row[1-9][0-9]*\.([A-Za-z_][A-Za-z0-9_-]*)$/i)?.[1];
    if (column) refs.add(column);
  }
  // Bare identifiers are valid in Forge formulas too. Match only known Field
  // keys so function names and boolean literals never become dependencies.
  for (const match of formula.matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\b/g)) {
    const key = match[1];
    if (key && knownFieldKeys.has(key)) refs.add(key);
  }
  return [...refs];
}

function formulaReferencesField(formula: string, fieldKey: string): boolean {
  if (!formula.trim()) return false;
  if (explicitFormulaReferences(formula).includes(fieldKey)) return true;
  for (const match of formula.matchAll(/\{([A-Za-z_][A-Za-z0-9_.-]*)\}|@([A-Za-z_][A-Za-z0-9_.-]*)/g)) {
    const path = match[1] ?? match[2] ?? '';
    const column = path.match(/^[A-Za-z_][A-Za-z0-9_-]*\.row[1-9][0-9]*\.([A-Za-z_][A-Za-z0-9_-]*)$/i)?.[1];
    if (column === fieldKey) return true;
  }
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(fieldKey)) return false;
  return new RegExp(`\\b${escapeRegExp(fieldKey)}\\b`).test(formula);
}

/** Safe runtime wrapper: the Proxy forwards edits but computes Forge Lookup outputs on read. */
export function createForgeLookupDataView(
  sourceData: JsonRecord,
  fields: readonly ForgeField[],
  layout: ForgeLayoutDocument,
  getTrackedSample: () => JsonRecord,
  evaluateFormula: (formula: string, sample: Record<string, unknown>, selfFieldKey?: string) => number | null,
): JsonRecord {
  const fieldByKey = new Map(fields.map((field) => [field.key, field]));
  const resolving = new Set<string>();
  const definitions = new Map<string, ForgeLookupDefinition>();
  for (const field of fields) {
    const definition = forgeLookupDefinitionForField(layout, field);
    if (definition) definitions.set(field.key, definition);
  }

  const resolve = (fieldKey: string, sample: Record<string, unknown>): unknown => {
    const field = fieldByKey.get(fieldKey);
    const definition = definitions.get(fieldKey);
    if (!field || !definition) return sample[fieldKey];
    if (resolving.has(fieldKey)) return sourceData[fieldKey] ?? '';
    resolving.add(fieldKey);
    try {
      return resolveForgeLookupValue(definition, sample, (formula, formulaSample) =>
        evaluateFormula(formula, formulaSample, fieldKey));
    } finally {
      resolving.delete(fieldKey);
    }
  };

  let view: JsonRecord;
  view = new Proxy(sourceData, {
    get(target, property, receiver) {
      if (typeof property !== 'string' || !definitions.has(property)) return Reflect.get(target, property, receiver);
      // This projection replaces tracked Number values with their current value,
      // then resolves any computed Lookup Fields lazily through the Proxy.
      const tracked = getTrackedSample();
      const sample = new Proxy(tracked, {
        get(sampleTarget, sampleProperty, sampleReceiver) {
          if (typeof sampleProperty === 'string' && definitions.has(sampleProperty)) {
            return resolve(sampleProperty, sample);
          }
          return Reflect.get(sampleTarget, sampleProperty, sampleReceiver);
        },
      });
      return resolve(property, sample);
    },
    set(target, property, value, receiver) {
      if (typeof property === 'string' && definitions.has(property)) return true;
      return Reflect.set(target, property, value, receiver);
    },
    deleteProperty(target, property) {
      if (typeof property === 'string' && definitions.has(property)) return true;
      return Reflect.deleteProperty(target, property);
    },
  });
  return view;
}
