import { isRecord, type ForgeTemplate, type JsonRecord } from './forgeTemplate.ts';

/** Atlas-native lookup tables: table name -> source value -> display text. */
export type TemplateLookupTable = Record<string, string>;
export type TemplateLookupCollection = Record<string, TemplateLookupTable>;

const LOOKUP_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;

function lookupCollection(template: ForgeTemplate, create = false): JsonRecord {
  if (template.lookups === undefined && create) {
    template.lookups = {};
    return template.lookups as JsonRecord;
  }
  if (!isRecord(template.lookups)) {
    if (template.lookups === undefined) return {};
    throw new Error('The template lookups property is not a valid object. Repair it in Edit JSON before changing lookup tables.');
  }
  return template.lookups;
}

function assertLookupName(name: string): string {
  const normalized = name.trim();
  if (!LOOKUP_NAME_PATTERN.test(normalized)) {
    throw new Error('Lookup names must start with a letter and contain only letters, numbers, _ or - (up to 40 characters).');
  }
  return normalized;
}

function assertLookupTable(value: unknown, name: string): asserts value is JsonRecord {
  if (!isRecord(value)) throw new Error(`Lookup "${name}" is not a valid key/value table.`);
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== 'string') {
      throw new Error(`Lookup "${name}" has a non-text value for key "${key}". Repair it in Edit JSON before editing this table.`);
    }
  }
}

export function lookupTableNames(template: ForgeTemplate): string[] {
  const raw = lookupCollection(template);
  return Object.keys(raw).sort((left, right) => left.localeCompare(right));
}

export function lookupTableEntries(template: ForgeTemplate, name: string): Array<{ key: string; value: string }> {
  const raw = lookupCollection(template);
  const table = raw[name];
  if (table === undefined) return [];
  assertLookupTable(table, name);
  return Object.entries(table).map(([key, value]) => ({ key, value }));
}

export function createLookupTable(template: ForgeTemplate, name: string): string {
  const normalized = assertLookupName(name);
  const tables = lookupCollection(template, true);
  if (Object.keys(tables).some((key) => key.toLowerCase() === normalized.toLowerCase())) {
    throw new Error(`A lookup named "${normalized}" already exists.`);
  }
  tables[normalized] = {};
  return normalized;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replaceLookupNameInBlocks(blocks: unknown[], from: string, to: string): void {
  for (const raw of blocks) {
    if (!isRecord(raw)) continue;
    for (const property of ['pattern', 'fallback'] as const) {
      const value = raw[property];
      if (typeof value !== 'string') continue;
      raw[property] = value.replace(
        new RegExp(`(\\|lookup:)${escapeRegExp(from)}(?=[}|\\s]|$)`, 'g'),
        `$1${to}`,
      );
    }
    if (Array.isArray(raw.blocks)) replaceLookupNameInBlocks(raw.blocks, from, to);
  }
}

/** Rename a table and update every Pattern/Fallback that refers to it. */
export function renameLookupTable(template: ForgeTemplate, from: string, to: string): void {
  const oldName = from.trim();
  const newName = assertLookupName(to);
  const tables = lookupCollection(template);
  if (!Object.prototype.hasOwnProperty.call(tables, oldName)) throw new Error(`Lookup "${oldName}" does not exist.`);
  if (oldName === newName) return;
  if (Object.keys(tables).some((key) => key !== oldName && key.toLowerCase() === newName.toLowerCase())) {
    throw new Error(`A lookup named "${newName}" already exists.`);
  }
  const next: JsonRecord = {};
  for (const [key, value] of Object.entries(tables)) next[key === oldName ? newName : key] = value;
  template.lookups = next as TemplateLookupCollection;
  if (Array.isArray(template.layout.blocks)) replaceLookupNameInBlocks(template.layout.blocks, oldName, newName);
}

/** Remove a table. Existing Patterns are intentionally retained as unresolved references. */
export function removeLookupTable(template: ForgeTemplate, name: string): void {
  const tables = lookupCollection(template);
  if (!Object.prototype.hasOwnProperty.call(tables, name)) return;
  const next: JsonRecord = { ...tables };
  delete next[name];
  if (Object.keys(next).length > 0) template.lookups = next as TemplateLookupCollection;
  else delete template.lookups;
}

export function setLookupEntry(template: ForgeTemplate, tableName: string, key: string, value: string): void {
  const normalizedKey = key.trim();
  if (!normalizedKey) throw new Error('A lookup key cannot be empty.');
  const tables = lookupCollection(template);
  const table = tables[tableName];
  if (table === undefined) throw new Error(`Lookup "${tableName}" does not exist.`);
  assertLookupTable(table, tableName);
  table[normalizedKey] = value;
}

export function renameLookupEntry(template: ForgeTemplate, tableName: string, from: string, to: string): void {
  const nextKey = to.trim();
  if (!nextKey) throw new Error('A lookup key cannot be empty.');
  const tables = lookupCollection(template);
  const table = tables[tableName];
  if (table === undefined) throw new Error(`Lookup "${tableName}" does not exist.`);
  assertLookupTable(table, tableName);
  if (!Object.prototype.hasOwnProperty.call(table, from)) throw new Error(`Lookup key "${from}" does not exist.`);
  if (from === nextKey) return;
  if (Object.prototype.hasOwnProperty.call(table, nextKey)) throw new Error(`Lookup key "${nextKey}" already exists.`);
  const next: JsonRecord = {};
  for (const [key, value] of Object.entries(table)) next[key === from ? nextKey : key] = value;
  tables[tableName] = next;
}

export function removeLookupEntry(template: ForgeTemplate, tableName: string, key: string): void {
  const tables = lookupCollection(template);
  const table = tables[tableName];
  if (!isRecord(table) || !Object.prototype.hasOwnProperty.call(table, key)) return;
  const next: JsonRecord = { ...table };
  delete next[key];
  tables[tableName] = next;
}

export function nextLookupEntryKey(template: ForgeTemplate, tableName: string): string {
  const keys = new Set(lookupTableEntries(template, tableName).map((entry) => entry.key));
  if (!keys.has('0')) return '0';
  let index = 1;
  while (keys.has(String(index))) index += 1;
  return String(index);
}

/** Remove Pattern filters so dependency extraction can see the source Field keys. */
export function patternDependencyExpression(pattern: string): string {
  return pattern.replace(
    /\{([A-Za-z_][A-Za-z0-9_.-]*)(?:\|[^{}]+)?\}/g,
    '{$1}',
  );
}
