/** Applies a one-point tap or a larger held-button adjustment to a Gauge value. */
export function steppedGaugeValue(
  current: number,
  maximum: number,
  direction: -1 | 1,
  amount: number,
): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(maximum) || !Number.isFinite(amount) || amount <= 0) return null;
  const safeMaximum = Math.max(0, Math.floor(maximum));
  return Math.max(0, Math.min(safeMaximum, current + direction * amount));
}

/** A short pointer press changes by one; a held press is handled by its repeat loop. */
export function gaugePointerReleaseStep(longPressTriggered: boolean): 1 | null {
  return longPressTriggered ? null : 1;
}

/** Pointer gestures are committed on pointerup, so their following click is always ignored. */
export function gaugeClickStepAfterPointerRelease(pointerReleasePending: boolean): 1 | null {
  return pointerReleasePending ? null : 1;
}
