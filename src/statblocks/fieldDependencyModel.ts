import type { ForgeField } from '../templates/forgeTemplate.ts';
import { diceFieldFormulaReferences, hasDiceFieldFormula, diceFieldFormula } from './diceFieldFormulaModel.ts';
import { tableFormulaReferencedFieldKeys } from './tableRowFormulaResolver.ts';
import { forgeLookupDefinitionForField, forgeLookupDependencyKeys } from '../templates/forgeLookupFieldModel.ts';
import type { ForgeLayoutDocument } from '../templates/forgeTemplate.ts';

/**
 * Returns the Fields whose values are read when this Field is displayed.
 * The Field's own key is intentionally omitted; callers add it separately.
 */
export function fieldFormulaDependencyKeys(
  field: ForgeField,
  fields: readonly ForgeField[],
  layout?: ForgeLayoutDocument | null,
): string[] {
  const dependencies = new Set<string>();
  if ((field.type === 'number' || field.type === 'rating')
    && typeof field.formula === 'string' && field.formula.trim()) {
    for (const key of tableFormulaReferencedFieldKeys(field.formula, fields)) dependencies.add(key);
  }
  const forgeLookup = forgeLookupDefinitionForField(layout, field);
  if (forgeLookup) {
    for (const key of forgeLookupDependencyKeys(forgeLookup, new Set(fields.map((candidate) => candidate.key)))) dependencies.add(key);
  }
  if (field.type === 'dice' && hasDiceFieldFormula(field)) {
    for (const key of diceFieldFormulaReferences(diceFieldFormula(field), fields)) {
      const root = key.split('.')[0];
      if (fields.some((candidate) => candidate.key === root)) dependencies.add(root);
    }
  }
  return [...dependencies];
}

/**
 * Builds a reverse dependency index: changing a source key can invalidate the
 * listed calculated Field keys. Only declared Fields are included.
 */
export function buildFieldDependentsIndex(
  fields: readonly ForgeField[],
  layout?: ForgeLayoutDocument | null,
): Map<string, Set<string>> {
  const index = new Map<string, Set<string>>();
  for (const field of fields) {
    for (const dependency of fieldFormulaDependencyKeys(field, fields, layout)) {
      if (dependency === field.key) continue;
      const dependents = index.get(dependency) ?? new Set<string>();
      dependents.add(field.key);
      index.set(dependency, dependents);
    }
  }
  return index;
}

/** Expands source changes to all transitive calculated Field keys. */
export function affectedFieldKeys(
  changedKeys: readonly string[],
  dependentsIndex: ReadonlyMap<string, ReadonlySet<string>>,
): Set<string> {
  const affected = new Set(changedKeys);
  const pending = [...affected];
  while (pending.length > 0) {
    const source = pending.pop()!;
    for (const dependent of dependentsIndex.get(source) ?? []) {
      if (affected.has(dependent)) continue;
      affected.add(dependent);
      pending.push(dependent);
    }
  }
  return affected;
}
