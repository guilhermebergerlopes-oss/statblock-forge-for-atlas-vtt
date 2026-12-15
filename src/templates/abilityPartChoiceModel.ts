import { splitAbilityPartListText } from './abilityPartValues.ts';

/** Read Choice values from the comma-separated format used by Atlas Entries. */
export function normalizeAbilityPartChoiceValues(value: unknown): string[] {
  const source = Array.isArray(value)
    ? value.flatMap((item) => typeof item === 'string' ? splitAbilityPartListText(item) : [])
    : typeof value === 'string' ? splitAbilityPartListText(value) : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of source) {
    const normalized = item.trim();
    const key = normalized.toLocaleLowerCase();
    if (!normalized || seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
  }
  return result;
}

/** Add or remove one option without requiring modifier keys or losing other picks. */
export function toggleAbilityPartChoiceValue(
  selectedValues: readonly string[],
  option: string,
  selected: boolean,
): string[] {
  const current = normalizeAbilityPartChoiceValues(selectedValues);
  const target = option.trim();
  if (!target) return current;
  const targetKey = target.toLocaleLowerCase();
  if (selected) {
    return current.some((value) => value.toLocaleLowerCase() === targetKey)
      ? current
      : [...current, target];
  }
  return current.filter((value) => value.toLocaleLowerCase() !== targetKey);
}

/** Serialize multi-choice values using the existing Atlas-compatible text shape. */
export function serializeAbilityPartChoiceValues(values: readonly string[]): string {
  return normalizeAbilityPartChoiceValues(values).join(', ');
}
