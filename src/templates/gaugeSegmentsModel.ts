import { isRecord, type ForgeField } from './forgeTemplate.ts';

export type GaugeValuePosition = 'above' | 'inside' | 'below' | 'hidden';

/** The default is inside the bar so a Gauge exposes its current value immediately. */
export function normalizeGaugeValuePosition(value: unknown): GaugeValuePosition {
  return value === 'above' || value === 'below' || value === 'hidden' || value === 'inside'
    ? value
    : 'inside';
}

export interface GaugeSegmentDefinition {
  /** Number Field that supplies the segment's current value. */
  field: string;
  /** Number Field that supplies the segment's maximum value. */
  maxField: string;
  /** Segment fill color in #RRGGBB format. */
  color: string;
}

export interface GaugeSegmentValue extends GaugeSegmentDefinition {
  current: number;
  maximum: number;
}

export interface GaugeSegmentGeometry extends GaugeSegmentValue {
  /** Fraction of the full gauge reserved for this segment's maximum. */
  trackShare: number;
  /** Fraction of this segment that is currently filled. */
  fillShare: number;
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function isGaugeSegmentColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value);
}

/**
 * Validates optional extra segments without changing the native Track block.
 * The primary Track Field is always rendered by the existing Atlas-compatible
 * path and therefore cannot be added again as an extra segment.
 */
export function normalizeGaugeSegmentDefinitions(
  value: unknown,
  fields: readonly ForgeField[],
  primaryFieldKey: string,
): GaugeSegmentDefinition[] {
  if (!Array.isArray(value)) return [];
  const numberKeys = new Set(fields.filter((field) => field.type === 'number').map((field) => field.key));
  const usedFields = new Set([primaryFieldKey]);
  const result: GaugeSegmentDefinition[] = [];

  for (const candidate of value) {
    if (!isRecord(candidate)) continue;
    const field = typeof candidate.field === 'string' ? candidate.field.trim() : '';
    const maxField = typeof candidate.maxField === 'string' ? candidate.maxField.trim() : '';
    if (!field || !numberKeys.has(field) || usedFields.has(field) || !isGaugeSegmentColor(candidate.color)) continue;
    const source = fields.find((item) => item.key === field);
    const sourceTracks = source && isRecord(source.tracks) ? source.tracks : {};
    const isSelfTracked = sourceTracks.counts === 'up' || sourceTracks.counts === 'down';
    if (maxField) {
      if (field === maxField || !numberKeys.has(maxField)) continue;
    } else if (!isSelfTracked) {
      continue;
    }
    usedFields.add(field);
    result.push({ field, maxField, color: candidate.color.toLowerCase() });
  }
  return result;
}

/**
 * Converts segment values into proportional widths for one stacked gauge.
 * Each segment reserves width according to its maximum, then fills that width
 * according to its own current/maximum ratio. Empty space remains at the end.
 */
export function gaugeSegmentGeometry(values: readonly GaugeSegmentValue[]): GaugeSegmentGeometry[] {
  const valid = values.filter((segment) => Number.isFinite(segment.maximum)
    && Number.isFinite(segment.current) && segment.maximum > 0);
  const totalMaximum = valid.reduce((sum, segment) => sum + segment.maximum, 0);
  if (totalMaximum <= 0) return [];
  return valid.map((segment) => ({
    ...segment,
    current: Math.max(0, Math.min(segment.maximum, segment.current)),
    trackShare: segment.maximum / totalMaximum,
    fillShare: Math.max(0, Math.min(segment.maximum, segment.current)) / segment.maximum,
  }));
}
