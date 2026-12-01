import type { ForgeField } from '../templates/forgeTemplate.ts';
import { diceFieldFormulaReferences } from './diceFieldFormulaModel.ts';
import { fieldFormulaDependencyKeys } from './fieldDependencyModel.ts';

/** Dispatched on the rendered statblock after a roll formula has executed. */
export const FORGE_DICE_ROLL_EXECUTED_EVENT = 'forge:dice-roll-executed';

/**
 * Finds Checkbox Fields configured to clear after a roll, including those
 * referenced indirectly through Number/Rating formula dependencies.
 */
export function checkboxFieldsToUncheckAfterRoll(
  formula: string,
  fields: readonly ForgeField[],
  sourceFieldKey?: string | null,
): string[] {
  const fieldsByKey = new Map(fields.map((field) => [field.key, field]));
  // The rendered roll link can contain an already-resolved formula (for example,
  // `2d6 + 3`) after Number/Checkbox references have been evaluated. Seed the
  // dependency walk with the originating Dice Field as well as any references
  // still present in the link formula, so clearing never depends on display text.
  const pending = [
    ...(sourceFieldKey && fieldsByKey.has(sourceFieldKey) ? [sourceFieldKey] : []),
    ...diceFieldFormulaReferences(formula, fields).map((reference) => reference.split('.')[0] ?? ''),
  ];
  const visited = new Set<string>();
  const result = new Set<string>();

  while (pending.length > 0) {
    const key = pending.shift()!;
    if (!key || visited.has(key)) continue;
    visited.add(key);
    const field = fieldsByKey.get(key);
    if (!field) continue;
    if (field.type === 'checkboxes' && field.uncheckAfterRoll === true) {
      result.add(field.key);
      continue;
    }
    for (const dependency of fieldFormulaDependencyKeys(field, fields)) {
      if (!visited.has(dependency)) pending.push(dependency);
    }
  }

  return [...result];
}
