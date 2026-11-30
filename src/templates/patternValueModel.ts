import type { TemplateLookupCollection } from './templateLookupModel.ts';
import { parseDiceAverage } from '../statblocks/diceFieldEditorModel.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readPatternPath(sample: Readonly<Record<string, unknown>>, path: string): unknown {
  const segments = path.split('.').filter(Boolean);
  if (segments.length === 0) return undefined;
  let value: unknown = sample;
  for (const segment of segments) {
    if (Array.isArray(value)) {
      if (!/^\d+$/.test(segment)) return undefined;
      value = value[Number(segment)];
    } else if (isRecord(value) && Object.prototype.hasOwnProperty.call(value, segment)) {
      value = value[segment];
    } else {
      return undefined;
    }
  }
  return value;
}

function formatPatternValue(value: unknown, formatValue: (value: unknown) => string): string {
  return value === undefined || value === null ? '' : formatValue(value);
}

function applyPatternFilter(
  value: unknown,
  filter: string,
  lookups: TemplateLookupCollection,
  formatValue: (value: unknown) => string,
): unknown {
  const separator = filter.indexOf(':');
  const name = (separator < 0 ? filter : filter.slice(0, separator)).trim().toLowerCase();
  const argument = separator < 0 ? '' : filter.slice(separator + 1);
  switch (name) {
    case 'lookup': {
      const table = lookups[argument];
      if (!table || value === undefined || value === null) return value;
      const key = formatPatternValue(value, formatValue);
      return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : value;
    }
    case 'upper': return formatPatternValue(value, formatValue).toLocaleUpperCase();
    case 'lower': return formatPatternValue(value, formatValue).toLocaleLowerCase();
    case 'signed': {
      const numeric = typeof value === 'number' ? value : Number(value);
      return Number.isFinite(numeric) && numeric > 0 ? `+${numeric}` : value;
    }
    case 'count': return Array.isArray(value) || typeof value === 'string'
      ? value.length
      : isRecord(value) ? Object.keys(value).length : value;
    case 'avg': {
      if (typeof value === 'string') {
        const diceAverage = parseDiceAverage(value);
        if (diceAverage) return Math.floor(diceAverage.average);
      }
      if (Array.isArray(value) && value.length > 0) {
        const numeric = value.map((item) => typeof item === 'number' ? item : Number(item))
          .filter((item) => Number.isFinite(item));
        if (numeric.length > 0) return Math.floor(numeric.reduce((total, item) => total + item, 0) / numeric.length);
      }
      return value;
    }
    case 'join': return Array.isArray(value) ? value.map((item) => formatPatternValue(item, formatValue)).filter(Boolean).join(argument) : value;
    default: return value;
  }
}

/** Expand Atlas-style `{fieldKey}` and `{fieldKey|lookup:tableName}` Patterns. */
export function expandStatblockPattern(
  pattern: unknown,
  sample: Readonly<Record<string, unknown>>,
  formatValue: (value: unknown) => string,
  rawLookups?: unknown,
): string | null {
  if (typeof pattern !== 'string' || !pattern.trim()) return null;
  const lookups: TemplateLookupCollection = isRecord(rawLookups)
    ? rawLookups as TemplateLookupCollection
    : {};
  return pattern.replace(/\{([^{}]+)\}/g, (_match, expression: string) => {
    const parts = expression.split('|');
    const path = parts.shift()?.trim() ?? '';
    if (!path || path.startsWith('=')) return '';
    let value = readPatternPath(sample, path);
    for (const filter of parts) value = applyPatternFilter(value, filter, lookups, formatValue);
    return formatPatternValue(value, formatValue);
  });
}
