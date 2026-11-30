/** Shared zoom and pan controls for the final statblock surface. */

export const MIN_STATBLOCK_SHEET_ZOOM = 0.3;
export const MAX_STATBLOCK_SHEET_ZOOM = 2.5;
export const DEFAULT_STATBLOCK_SHEET_ZOOM = 1;
export const STATBLOCK_SHEET_PAN_START_DISTANCE = 6;

export function clampStatblockSheetZoom(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_STATBLOCK_SHEET_ZOOM;
  return Math.max(MIN_STATBLOCK_SHEET_ZOOM, Math.min(MAX_STATBLOCK_SHEET_ZOOM, value));
}

export function statblockSheetZoomAfterStep(current: number, direction: -1 | 1): number {
  return clampStatblockSheetZoom(current + direction * 0.1);
}

export function statblockSheetZoomAfterPinch(startZoom: number, startDistance: number, currentDistance: number): number {
  if (!Number.isFinite(startDistance) || startDistance <= 0 || !Number.isFinite(currentDistance) || currentDistance <= 0) {
    return clampStatblockSheetZoom(startZoom);
  }
  return clampStatblockSheetZoom(startZoom * currentDistance / startDistance);
}

export function statblockSheetFitZoom(viewportWidth: number, sheetWidth: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0 || !Number.isFinite(sheetWidth) || sheetWidth <= 0) return 1;
  return clampStatblockSheetZoom(Math.min(1, viewportWidth / sheetWidth));
}

/** Avoid stealing ordinary taps; a touch becomes a sheet pan only after this movement. */
export function statblockSheetPanHasStarted(startX: number, startY: number, currentX: number, currentY: number): boolean {
  return Math.hypot(currentX - startX, currentY - startY) >= STATBLOCK_SHEET_PAN_START_DISTANCE;
}

function asElement(target: EventTarget | null): Element | null {
  if (!target || typeof target !== 'object') return null;
  const candidate = target as { nodeType?: number; closest?: (selector: string) => Element | null; parentElement?: Element | null };
  if (candidate.nodeType === 1 && typeof candidate.closest === 'function') return target as Element;
  return candidate.parentElement ?? null;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return Boolean(asElement(target)?.closest(
    'button, input, textarea, select, option, a, [contenteditable="true"], [role="button"], [data-forge-interactive]'
  ));
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Adds toolbar zoom, Ctrl/trackpad zoom and touch pinch/pan to an unchanged
 * rendered sheet. The sheet itself is transformed while a sizing wrapper
 * maintains the scaled scroll extents. This preserves the original Grid
 * coordinates and hit testing without relying on CSS zoom support.
 */
export function attachStatblockSheetViewport(
  viewport: HTMLElement,
  sheet: HTMLElement,
  toolbar: HTMLElement,
  initialZoom: number,
  onZoomChange?: (zoom: number) => void,
): () => void {
  let zoom = clampStatblockSheetZoom(initialZoom);
  const pointers = new Map<number, { startX: number; startY: number; x: number; y: number; interactiveTarget: Element | null; dragging: boolean }>();
  let pinchStartDistance = 0;
  let pinchStartZoom = zoom;
  let panPointer: number | null = null;
  let panLast = { x: 0, y: 0 };
  let suppressedClick: { pointerId: number; target: Element; timeout: number; expiresAt: number } | null = null;
  const ownerDocument = viewport.ownerDocument;
  const ownerWindow = ownerDocument.defaultView;
  const scaleWrapper = ownerDocument.createElement('div');
  scaleWrapper.className = 'statblock-forge__sheet-scale-wrapper';
  viewport.replaceChildren(scaleWrapper);
  scaleWrapper.append(sheet);
  const syncScaledBounds = (): void => {
    const width = sheet.offsetWidth || sheet.getBoundingClientRect().width / Math.max(zoom, MIN_STATBLOCK_SHEET_ZOOM);
    const height = sheet.offsetHeight || sheet.getBoundingClientRect().height / Math.max(zoom, MIN_STATBLOCK_SHEET_ZOOM);
    scaleWrapper.style.width = `${Math.ceil(width * zoom)}px`;
    scaleWrapper.style.height = `${Math.ceil(height * zoom)}px`;
    sheet.style.transform = `scale(${zoom})`;
  };

  const zoomLabel = toolbar.querySelector<HTMLElement>('[data-forge-zoom-label]');
  const updateLabel = (): void => {
    if (zoomLabel) zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    toolbar.querySelectorAll<HTMLButtonElement>('[data-forge-zoom-action="out"]').forEach((button) => {
      button.disabled = zoom <= MIN_STATBLOCK_SHEET_ZOOM + 0.001;
    });
    toolbar.querySelectorAll<HTMLButtonElement>('[data-forge-zoom-action="in"]').forEach((button) => {
      button.disabled = zoom >= MAX_STATBLOCK_SHEET_ZOOM - 0.001;
    });
  };

  const setZoomAt = (nextValue: number, clientX?: number, clientY?: number): void => {
    const next = clampStatblockSheetZoom(nextValue);
    if (Math.abs(next - zoom) < 0.001) return;
    const viewportRect = viewport.getBoundingClientRect();
    const beforeRect = sheet.getBoundingClientRect();
    const previousScrollLeft = viewport.scrollLeft;
    const previousScrollTop = viewport.scrollTop;
    const anchorClientX = clientX ?? viewportRect.left + viewport.clientWidth / 2;
    const anchorClientY = clientY ?? viewportRect.top + viewport.clientHeight / 2;
    const pointerX = anchorClientX - viewportRect.left;
    const pointerY = anchorClientY - viewportRect.top;
    const localX = (anchorClientX - beforeRect.left) / zoom;
    const localY = (anchorClientY - beforeRect.top) / zoom;

    zoom = next;
    syncScaledBounds();
    const afterRect = sheet.getBoundingClientRect();
    const contentX = previousScrollLeft + (afterRect.left - viewportRect.left) + localX * zoom;
    const contentY = previousScrollTop + (afterRect.top - viewportRect.top) + localY * zoom;
    viewport.scrollLeft = Math.max(0, contentX - pointerX);
    viewport.scrollTop = Math.max(0, contentY - pointerY);
    updateLabel();
    onZoomChange?.(zoom);
  };

  const fitToWidth = (): void => {
    const measuredWidth = sheet.offsetWidth || sheet.getBoundingClientRect().width / zoom;
    setZoomAt(statblockSheetFitZoom(viewport.clientWidth, measuredWidth), viewport.getBoundingClientRect().left + 4, viewport.getBoundingClientRect().top + 4);
    viewport.scrollLeft = 0;
  };

  let lastPointerActivation: { control: HTMLButtonElement; expiresAt: number; timeout: number } | null = null;
  const activateToolbarControl = (control: HTMLButtonElement): void => {
    if (control.disabled) return;
    const action = control.dataset.forgeZoomAction;
    if (action === 'in') setZoomAt(zoom + 0.1);
    else if (action === 'out') setZoomAt(zoom - 0.1);
    else if (action === 'reset') setZoomAt(1);
    else if (action === 'fit') fitToWidth();
  };

  // Some mobile WebViews/Obsidian chrome combinations do not consistently
  // synthesize a click for buttons inside a scrolling Markdown view. Handle
  // the pointer activation directly, then swallow its follow-up click to
  // avoid applying the same zoom step twice. Keyboard-generated clicks still
  // use the normal click path below.
  const onToolbarPointerUp = (event: PointerEvent): void => {
    if (!event.isPrimary || event.button !== 0) return;
    const target = asElement(event.target);
    const control = target?.closest<HTMLButtonElement>('[data-forge-zoom-action]');
    if (!control || !toolbar.contains(control)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    if (lastPointerActivation?.timeout) ownerWindow?.clearTimeout(lastPointerActivation.timeout);
    const expiresAt = Date.now() + 700;
    const timeout = ownerWindow?.setTimeout(() => {
      if (lastPointerActivation?.control === control) lastPointerActivation = null;
    }, 700) ?? 0;
    lastPointerActivation = { control, expiresAt, timeout };
    activateToolbarControl(control);
  };

  const onToolbarClick = (event: Event): void => {
    const target = asElement(event.target);
    if (!target) return;
    const control = target.closest<HTMLButtonElement>('[data-forge-zoom-action]');
    if (!control || !toolbar.contains(control)) return;
    if (lastPointerActivation) {
      const sameControl = control === lastPointerActivation.control;
      if (sameControl && Date.now() <= lastPointerActivation.expiresAt) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (lastPointerActivation.timeout) ownerWindow?.clearTimeout(lastPointerActivation.timeout);
        lastPointerActivation = null;
        return;
      }
      if (lastPointerActivation.timeout) ownerWindow?.clearTimeout(lastPointerActivation.timeout);
      lastPointerActivation = null;
    }
    activateToolbarControl(control);
  };

  const onWheel = (event: WheelEvent): void => {
    if (!event.ctrlKey) return;
    if (isInteractiveTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    const factor = Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.016 : 0.001));
    setZoomAt(zoom * factor, event.clientX, event.clientY);
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    // Adjustable block resizing owns its pointer stream. Do not register it as
    // a sheet-pan gesture: the pan handler stops propagation during pointermove
    // and would otherwise prevent the block's resize handler from seeing it.
    if (asElement(event.target)?.closest('[data-forge-block-height-resize-handle]')) return;
    const interactiveTarget = asElement(event.target)?.closest(
      'button, input, textarea, select, option, a, [contenteditable="true"], [role="button"], [data-forge-interactive]'
    ) ?? null;
    pointers.set(event.pointerId, {
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      interactiveTarget,
      dragging: false,
    });
    if (pointers.size === 1) {
      // Do not capture on pointerdown: taps on dice, counters and links must
      // retain their normal click target. Capture is acquired only after a
      // real drag has crossed the movement threshold.
      panPointer = event.pointerId;
      panLast = { x: event.clientX, y: event.clientY };
    } else if (pointers.size === 2) {
      const points = [...pointers.values()];
      pinchStartDistance = distance(points[0]!, points[1]!);
      pinchStartZoom = zoom;
      panPointer = null;
      for (const pointerId of pointers.keys()) {
        try { viewport.setPointerCapture(pointerId); } catch { /* Pointer capture is optional in older mobile WebViews. */ }
      }
      event.preventDefault();
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (!pointers.has(event.pointerId)) return;
    const previous = pointers.get(event.pointerId)!;
    pointers.set(event.pointerId, { ...previous, x: event.clientX, y: event.clientY });
    if (pointers.size >= 2) {
      const points = [...pointers.values()];
      const center = midpoint(points[0]!, points[1]!);
      const currentDistance = distance(points[0]!, points[1]!);
      setZoomAt(statblockSheetZoomAfterPinch(pinchStartZoom, pinchStartDistance, currentDistance), center.x, center.y);
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (panPointer !== event.pointerId) return;
    if (!previous.dragging && !statblockSheetPanHasStarted(previous.startX, previous.startY, event.clientX, event.clientY)) return;
    if (!previous.dragging) {
      pointers.set(event.pointerId, { ...previous, x: event.clientX, y: event.clientY, dragging: true });
      try { viewport.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional in older mobile WebViews. */ }
      viewport.classList.add('statblock-forge__sheet-viewport--panning');
    }
    const deltaX = event.clientX - panLast.x;
    const deltaY = event.clientY - panLast.y;
    viewport.scrollLeft -= deltaX;
    viewport.scrollTop -= deltaY;
    panLast = { x: event.clientX, y: event.clientY };
    event.preventDefault();
    event.stopPropagation();
  };

  const onPointerEnd = (event: PointerEvent): void => {
    const ended = pointers.get(event.pointerId);
    if (event.type === 'pointerup' && ended?.dragging && ended.interactiveTarget) {
      if (suppressedClick?.timeout) ownerWindow?.clearTimeout(suppressedClick.timeout);
    if (lastPointerActivation?.timeout) ownerWindow?.clearTimeout(lastPointerActivation.timeout);
      const pointerId = event.pointerId;
      const target = ended.interactiveTarget;
      const expiresAt = Date.now() + 600;
      const timeout = ownerWindow?.setTimeout(() => {
        if (suppressedClick?.pointerId === pointerId) suppressedClick = null;
      }, 600) ?? 0;
      suppressedClick = { pointerId, target, timeout, expiresAt };
    }
    pointers.delete(event.pointerId);
    try {
      if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    } catch { /* Ignore pointer-capture cleanup errors during navigation. */ }
    if (pointers.size < 2) pinchStartDistance = 0;
    if (panPointer === event.pointerId) panPointer = null;
    if (pointers.size === 1) {
      const [id, point] = [...pointers.entries()][0]!;
      pointers.set(id, { ...point, startX: point.x, startY: point.y, dragging: false });
      panPointer = id;
      panLast = { x: point.x, y: point.y };
    }
    if (pointers.size === 0) viewport.classList.remove('statblock-forge__sheet-viewport--panning');
  };

  const onClickCapture = (event: MouseEvent): void => {
    if (!suppressedClick) return;
    if (Date.now() > suppressedClick.expiresAt) {
      if (suppressedClick.timeout) ownerWindow?.clearTimeout(suppressedClick.timeout);
      suppressedClick = null;
      return;
    }
    const target = asElement(event.target);
    if (!target) return;
    const clickPointerId = (event as MouseEvent & { pointerId?: number }).pointerId;
    const sameTarget = target === suppressedClick.target
      || target.contains(suppressedClick.target)
      || suppressedClick.target.contains(target);
    const matchesPointer = typeof clickPointerId === 'number'
      ? clickPointerId === suppressedClick.pointerId
      : sameTarget;
    if (matchesPointer) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (suppressedClick.timeout) ownerWindow?.clearTimeout(suppressedClick.timeout);
      suppressedClick = null;
    }
  };

  // On narrow views, start fitted to the available width while preserving the
  // exact sheet ratio. The player can zoom back to 100% or beyond at any time.
  const firstZoom = viewport.clientWidth > 0
    ? Math.min(zoom, statblockSheetFitZoom(viewport.clientWidth, sheet.offsetWidth || sheet.getBoundingClientRect().width))
    : zoom;
  zoom = firstZoom;
  syncScaledBounds();
  updateLabel();
  const ResizeObserverCtor = ownerDocument.defaultView?.ResizeObserver
    ?? (typeof ResizeObserver !== 'undefined' ? ResizeObserver : null);
  const resizeObserver = ResizeObserverCtor ? new ResizeObserverCtor(() => syncScaledBounds()) : null;
  resizeObserver?.observe(sheet);
  toolbar.addEventListener('pointerup', onToolbarPointerUp, true);
  toolbar.addEventListener('click', onToolbarClick);
  viewport.addEventListener('wheel', onWheel, { capture: true, passive: false });
  viewport.addEventListener('pointerdown', onPointerDown, true);
  ownerDocument.addEventListener('pointermove', onPointerMove, { capture: true, passive: false });
  ownerDocument.addEventListener('pointerup', onPointerEnd, true);
  ownerDocument.addEventListener('pointercancel', onPointerEnd, true);
  ownerDocument.addEventListener('click', onClickCapture, true);

  return () => {
    toolbar.removeEventListener('pointerup', onToolbarPointerUp, true);
    toolbar.removeEventListener('click', onToolbarClick);
    viewport.removeEventListener('wheel', onWheel, true);
    viewport.removeEventListener('pointerdown', onPointerDown, true);
    ownerDocument.removeEventListener('pointermove', onPointerMove, true);
    ownerDocument.removeEventListener('pointerup', onPointerEnd, true);
    ownerDocument.removeEventListener('pointercancel', onPointerEnd, true);
    ownerDocument.removeEventListener('click', onClickCapture, true);
    if (suppressedClick?.timeout) ownerWindow?.clearTimeout(suppressedClick.timeout);
    if (lastPointerActivation?.timeout) ownerWindow?.clearTimeout(lastPointerActivation.timeout);
    viewport.classList.remove('statblock-forge__sheet-viewport--panning');
    resizeObserver?.disconnect();
    sheet.style.removeProperty('transform');
    scaleWrapper.removeAttribute('style');
    if (sheet.parentElement === scaleWrapper) viewport.replaceChildren(sheet);
    pointers.clear();
  };
}
