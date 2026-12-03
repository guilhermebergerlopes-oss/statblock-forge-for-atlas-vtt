import { setIcon, type App, type WorkspaceLeaf } from 'obsidian';
import type StatblockForgePlugin from '../../main';
import { renderForgeStatblockPreview, type ForgeAtlasPreviewRenderSession } from './atlasForgePreviewRenderer.ts';
import type { AtlasDiceTokenRollContextLike } from './atlasDiceRuntime.ts';

export interface AtlasForgePreviewAnchorLike {
  readonly id: string;
  readonly notePath: string;
  readonly type?: string;
  readonly name?: string;
  readonly imagePath?: string;
}

interface ForgePreviewToken {
  readonly tokenId: string;
  readonly name: string;
  readonly imagePath: string;
}

export interface AtlasForgePreviewStoreLike {
  getState?(): unknown;
  subscribe?: (
    selector: (state: unknown) => ForgePreviewToken | null,
    listener: (value: ForgePreviewToken | null) => void,
    options?: { equalityFn?: (left: ForgePreviewToken | null, right: ForgePreviewToken | null) => boolean },
  ) => () => void;
}

export interface AtlasForgePreviewManagerLike {
  readonly viewId?: string;
  readonly store?: AtlasForgePreviewStoreLike;
  readonly suspended?: boolean;
  activePreviews?: Map<string, unknown>;
  mapViewElement?(): HTMLElement | null;
  raiseZIndex?(preview: unknown): void;
  handlePreviewClosed?(preview: unknown): void;
}

export interface ForgeStatblockPreviewWindowOptions {
  readonly app: App;
  readonly plugin: StatblockForgePlugin;
  readonly manager: AtlasForgePreviewManagerLike;
  readonly pin: AtlasForgePreviewAnchorLike;
  readonly sourcePath: string;
  readonly screenX: number;
  readonly screenY: number;
  readonly sourceLeaf?: WorkspaceLeaf | null;
  readonly originContext?: AtlasDiceTokenRollContextLike;
}

let nextRenderId = 0;
const PREVIEW_EDGE_GAP = 16;
const PREVIEW_OFFSET = 15;
const PREVIEW_CLOSE_MS = 150;
const TOKEN_CARD_HEADER = '.atlas-sb-header, .atlas-sb-heading-row';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function tokenFromState(store: AtlasForgePreviewStoreLike | undefined, pin: AtlasForgePreviewAnchorLike): ForgePreviewToken | null {
  try {
    const state = store?.getState?.();
    if (!isRecord(state) || !isRecord(state.objects) || !isRecord(state.objects.tokens)) return null;
    const token = state.objects.tokens[pin.id];
    if (!isRecord(token) || token.offMap === true) return null;
    return {
      tokenId: pin.id,
      name: typeof token.name === 'string' && token.name.trim() ? token.name : (pin.name ?? ''),
      imagePath: typeof token.imagePath === 'string' ? token.imagePath : (pin.imagePath ?? ''),
    };
  } catch {
    return null;
  }
}

function sameToken(left: ForgePreviewToken | null, right: ForgePreviewToken | null): boolean {
  return left === right || (!!left && !!right
    && left.tokenId === right.tokenId
    && left.name === right.name
    && left.imagePath === right.imagePath);
}

function setImportantStyles(element: HTMLElement, styles: Readonly<Record<string, string>>): void {
  for (const [property, value] of Object.entries(styles)) {
    element.style.setProperty(property, value, 'important');
  }
}

function stylePreviewActionButton(button: HTMLButtonElement): void {
  setImportantStyles(button, {
    appearance: 'none',
    display: 'inline-flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: '6px',
    height: '30px',
    'min-height': '30px',
    width: 'auto',
    'min-width': 'auto',
    'max-width': 'none',
    'flex': '0 0 auto',
    'box-sizing': 'border-box',
    padding: '4px 9px',
    border: '1px solid var(--background-modifier-border, #777)',
    'border-radius': '5px',
    background: 'var(--background-primary, #242424)',
    color: 'var(--text-normal, #f2f2f2)',
    'font-family': 'inherit',
    'font-size': '12px',
    'font-weight': '600',
    'line-height': '1',
    cursor: 'pointer',
    opacity: '1',
    visibility: 'visible',
    'white-space': 'nowrap',
    'pointer-events': 'auto',
  });
}

function wheelPixels(delta: number, mode: number, pageSize: number): number {
  if (mode === 1) return delta * 16;
  if (mode === 2) return delta * pageSize;
  return delta;
}

function scrollableOnAxis(element: HTMLElement, axis: 'x' | 'y', delta: number): boolean {
  if (delta === 0) return false;
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (!style) return false;
  if (axis === 'y') {
    const overflow = style.overflowY;
    return (overflow === 'auto' || overflow === 'scroll')
      && (delta < 0 ? element.scrollTop > 0 : element.scrollTop < element.scrollHeight - element.clientHeight - 0.5);
  }
  const overflow = style.overflowX;
  return (overflow === 'auto' || overflow === 'scroll')
    && (delta < 0 ? element.scrollLeft > 0 : element.scrollLeft < element.scrollWidth - element.clientWidth - 0.5);
}

/**
 * Atlas-owned floating-window contract. The class name and interaction surface mirror
 * Atlas's native StatblockPreviewWindow lifecycle, based on inspected 0.17.0 and 0.18.0 baselines, so the manager can track, hide, pin and close it.
 */
export class ForgeStatblockPreviewWindow {
  readonly notePath: string;
  readonly originatingPin: { readonly id: string; readonly notePath: string };
  element: HTMLElement | null;

  private readonly app: App;
  private readonly plugin: StatblockForgePlugin;
  private readonly manager: AtlasForgePreviewManagerLike;
  private readonly pin: AtlasForgePreviewAnchorLike;
  private readonly sourcePath: string;
  private readonly originContext?: AtlasDiceTokenRollContextLike;
  private readonly renderHost: HTMLElement;
  private readonly contentHost: HTMLElement;
  private readonly controller = new AbortController();
  private readonly resizeObserver: ResizeObserver | null;
  private readonly contentObserver: MutationObserver | null;
  private readonly ownerWindow: Window;
  private readonly onViewportResize = (): void => this.reposition();
  private readonly pinButton: HTMLButtonElement;
  private readonly pinButtonLabel: HTMLSpanElement;
  private readonly controls: HTMLElement;
  private userSize: { width: number; height: number } | null = null;
  private initialPosition: { x: number; y: number } | null;
  private renderSession: ForgeAtlasPreviewRenderSession | null = null;
  private stopTokenUpdates: (() => void) | null = null;
  private stopDrag: (() => void) | null = null;
  private pinned = false;
  private closing = false;
  private disposed = false;

  constructor(options: ForgeStatblockPreviewWindowOptions) {
    this.app = options.app;
    this.plugin = options.plugin;
    this.manager = options.manager;
    this.pin = options.pin;
    this.notePath = options.pin.notePath;
    this.sourcePath = options.sourcePath;
    this.originContext = options.originContext;
    this.originatingPin = { id: options.pin.id, notePath: options.pin.notePath };
    this.initialPosition = { x: options.screenX, y: options.screenY };

    const doc = options.sourceLeaf?.view?.containerEl?.ownerDocument
      ?? options.manager.mapViewElement?.()?.ownerDocument
      ?? document;
    const ownerWindow = doc.defaultView;
    if (!ownerWindow) throw new Error('The Atlas preview document has no active window.');
    this.ownerWindow = ownerWindow;

    const element = doc.createElement('div');
    element.className = 'atlas-statblock-preview-window atlas-statblock-preview-window--movable';
    element.tabIndex = -1;
    element.setCssStyles({
      position: 'fixed',
      display: 'flex',
      flexDirection: 'column',
      width: 'max-content',
      boxSizing: 'border-box',
      minWidth: '0',
      minHeight: '0',
      maxWidth: `calc(100vw - ${PREVIEW_EDGE_GAP * 2}px)`,
      maxHeight: `calc(100vh - ${PREVIEW_EDGE_GAP * 2}px)`,
      overflow: 'hidden',
      zIndex: '100',
    });
    doc.body.append(element);
    this.element = element;

    const isPortuguese = this.plugin.settings.language === 'pt-BR';
    const controls = doc.createElement('div');
    // Preserve Atlas' plugin-scope class from the 0.9.2 working preview.
    // Atlas styles parts of its floating-window chrome through this wrapper;
    // omitting it can leave the preview controls unstyled or hidden even when
    // the controls and buttons are present in the DOM.
    controls.className = 'atlas-vtt-plugin atlas-statblock-preview-window__controls';
    setImportantStyles(controls, {
      display: 'flex',
      'flex': '0 0 42px',
      'align-items': 'center',
      'justify-content': 'flex-end',
      gap: '6px',
      position: 'relative',
      order: '0',
      'box-sizing': 'border-box',
      width: '100%',
      height: '42px',
      'min-height': '42px',
      padding: '5px 8px',
      margin: '0',
      background: 'var(--background-secondary, #303030)',
      'border-bottom': '1px solid var(--background-modifier-border, #777)',
      opacity: '1',
      visibility: 'visible',
      'z-index': '20',
      'pointer-events': 'auto',
    });
    this.controls = controls;
    element.append(controls);

    const makeActionButton = (iconName: string, labelText: string, className: string): { button: HTMLButtonElement; label: HTMLSpanElement } => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = `atlas-statblock-preview-window__button ${className}`.trim();
      button.setAttribute('aria-label', labelText);
      button.setAttribute('title', labelText);
      stylePreviewActionButton(button);
      const icon = doc.createElement('span');
      icon.setAttribute('aria-hidden', 'true');
      setImportantStyles(icon, { display: 'inline-flex', width: '14px', height: '14px', 'flex': '0 0 14px', 'align-items': 'center', 'justify-content': 'center' });
      setIcon(icon, iconName);
      const label = doc.createElement('span');
      label.textContent = labelText;
      setImportantStyles(label, { display: 'inline-block', 'font-size': '12px', 'line-height': '1', visibility: 'visible', opacity: '1' });
      button.append(icon, label);
      return { button, label };
    };

    const moveText = isPortuguese ? 'Mover' : 'Move';
    const moveAction = makeActionButton('move', moveText, 'atlas-statblock-preview-window__move');
    moveAction.button.addEventListener('mousedown', (event) => this.beginDrag(event));
    controls.append(moveAction.button);

    const pinText = isPortuguese ? 'Fixar' : 'Pin';
    const pinAction = makeActionButton('pin', pinText, 'atlas-statblock-preview-window__pin');
    const pinButton = pinAction.button;
    pinButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.setPinned(!this.pinned);
    });
    this.pinButton = pinButton;
    this.pinButtonLabel = pinAction.label;
    controls.append(pinButton);

    const closeText = isPortuguese ? 'Fechar' : 'Close';
    const closeAction = makeActionButton('x', closeText, 'atlas-statblock-preview-window__close');
    closeAction.button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.hide(true);
    });
    controls.append(closeAction.button);

    const content = doc.createElement('div');
    content.className = 'atlas-statblock-preview-window__content';
    content.setCssStyles({
      display: 'flex',
      flex: '0 0 auto',
      flexDirection: 'column',
      minWidth: '0',
      minHeight: '0',
      maxWidth: '100%',
      overflow: 'hidden',
    });
    element.append(content);
    this.contentHost = content;
    const renderHost = doc.createElement('div');
    renderHost.className = 'atlas-sheet-render-container';
    renderHost.setCssStyles({
      display: 'block',
      flex: '0 0 auto',
      boxSizing: 'border-box',
      minWidth: '0',
      minHeight: '0',
      maxWidth: '100%',
      overflowX: 'auto',
      overflowY: 'auto',
      overscrollBehavior: 'contain',
      scrollbarWidth: 'thin',
    });
    content.append(renderHost);
    this.renderHost = renderHost;

    const resizeHandle = doc.createElement('button');
    resizeHandle.type = 'button';
    resizeHandle.className = 'atlas-statblock-preview-window__resize';
    resizeHandle.setAttribute('aria-label', isPortuguese ? 'Redimensionar prévia' : 'Resize preview');
    resizeHandle.setAttribute('title', isPortuguese ? 'Redimensionar prévia' : 'Resize preview');
    resizeHandle.textContent = '↘';
    setImportantStyles(resizeHandle, {
      appearance: 'none',
      display: 'flex',
      position: 'absolute',
      right: '3px',
      bottom: '3px',
      'align-items': 'center',
      'justify-content': 'center',
      width: '30px',
      height: '30px',
      padding: '0',
      border: '1px solid var(--background-modifier-border, #777)',
      'border-radius': '5px',
      background: 'var(--background-secondary, #303030)',
      color: 'var(--text-normal, #f2f2f2)',
      'font-size': '19px',
      'line-height': '1',
      cursor: 'nwse-resize',
      opacity: '1',
      visibility: 'visible',
      'z-index': '30',
      'pointer-events': 'auto',
    });
    element.append(resizeHandle);
    resizeHandle.addEventListener('mousedown', (event) => this.beginResize(event));

    controls.addEventListener('mousedown', (event) => {
      const target = event.target;
      if (target && (target as Node).nodeType === 1 && (target as Element).closest('button')) return;
      this.beginDrag(event);
    });
    element.addEventListener('mousedown', (event) => {
      const target = event.target;
      if (event.button !== 0 || !target || (target as Node).nodeType !== 1 || !(target as Element).closest(TOKEN_CARD_HEADER)) return;
      if (target.closest('button, a, input, textarea, select, [contenteditable="true"]')) return;
      this.beginDrag(event);
    });
    // The Ctrl-hover preview normally closes when the Ctrl key is released.
    // Once the user interacts with the rendered sheet, pin it automatically so
    // inline text editors and keyboard-driven controls remain usable after the
    // modifier key is released. The pin button can still unpin it explicitly.
    const pinForSheetInteraction = (event: Event): void => {
      const target = event.target;
      if (!target || (target as Node).nodeType !== 1) return;
      if ((target as Element).closest('.statblock-forge__final-card')) this.setPinned(true);
    };
    element.addEventListener('pointerdown', pinForSheetInteraction, { capture: true });
    element.addEventListener('focusin', pinForSheetInteraction, { capture: true });
    element.addEventListener('wheel', this.onWheel, { capture: true, passive: false });
    element.addEventListener('mousedown', () => this.raiseToFront());

    this.setPosition(options.screenX, options.screenY);
    ownerWindow.addEventListener('resize', this.onViewportResize, { signal: this.controller.signal });
    ownerWindow.visualViewport?.addEventListener('resize', this.onViewportResize, { signal: this.controller.signal });

    const ResizeObserverConstructor = (ownerWindow as Window & { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
    this.resizeObserver = ResizeObserverConstructor
      ? new ResizeObserverConstructor(() => this.reposition())
      : null;
    this.resizeObserver?.observe(element);
    const MutationObserverConstructor = (ownerWindow as Window & { MutationObserver?: typeof MutationObserver }).MutationObserver;
    this.contentObserver = MutationObserverConstructor
      ? new MutationObserverConstructor(() => {
        const renderedContent = this.renderHost.firstElementChild;
        if (renderedContent) this.resizeObserver?.observe(renderedContent);
        this.reposition();
      })
      : null;
    this.contentObserver?.observe(renderHost, { childList: true });
  }

  async render(): Promise<void> {
    if (this.disposed || !this.element) return;
    try {
      const initialToken = tokenFromState(this.manager.store, this.pin) ?? {
        tokenId: this.pin.id,
        name: this.pin.name ?? '',
        imagePath: this.pin.imagePath ?? '',
      };
      const session = await renderForgeStatblockPreview(this.app, this.plugin, {
        sourcePath: this.sourcePath,
        container: this.renderHost,
        instanceId: this.pin.id,
        sceneId: this.manager.viewId ?? 'atlas-map',
        ...(this.manager.viewId ? { viewId: this.manager.viewId } : {}),
        ...(this.originContext ? { originContext: this.originContext } : {}),
        renderId: `forge-preview-${++nextRenderId}`,
        token: initialToken,
        signal: this.controller.signal,
      });
      if (this.disposed || this.controller.signal.aborted) {
        session?.dispose();
        return;
      }
      this.renderSession = session;
      if (!session) {
        this.renderHost.textContent = this.plugin.settings.language === 'pt-BR'
          ? 'Não foi possível carregar esta ficha do Forge. Verifique o vínculo com o Template.'
          : 'This Forge statblock could not be loaded. Check its Template link.';
      } else {
        this.subscribeToTokenUpdates();
      }
      this.reposition();
    } catch (error) {
      if (!this.disposed && !this.controller.signal.aborted) {
        console.error('[Statblock Forge] Direct Atlas preview failed:', error);
        this.renderHost.textContent = this.plugin.settings.language === 'pt-BR'
          ? 'Não foi possível renderizar esta ficha do Forge.'
          : 'This Forge statblock could not be rendered.';
      }
    }
  }

  private subscribeToTokenUpdates(): void {
    const store = this.manager.store;
    if (!store?.subscribe) return;
    const select = (state: unknown): ForgePreviewToken | null => {
      if (!isObjectWithTokens(state)) return null;
      const token = state.objects.tokens[this.pin.id];
      if (!token || typeof token !== 'object') return null;
      const values = token as Record<string, unknown>;
      if (values.offMap === true) return null;
      return {
        tokenId: this.pin.id,
        name: typeof values.name === 'string' && values.name.trim() ? values.name : (this.pin.name ?? ''),
        imagePath: typeof values.imagePath === 'string' ? values.imagePath : (this.pin.imagePath ?? ''),
      };
    };
    this.stopTokenUpdates = store.subscribe(select, (token) => {
      if (!token) {
        this.hide(true);
        return;
      }
      // A pinned preview is now an editing surface. Keep its current DOM/editor
      // state intact instead of rebuilding it for incidental token name/art changes.
      if (this.pinned) return;
      void this.renderSession?.updateToken(token);
    }, { equalityFn: sameToken });
  }

  private readonly onWheel = (event: WheelEvent): void => {
    if (!event.ctrlKey || !this.element) return;
    event.preventDefault();
    event.stopPropagation();
    const target = event.target;
    if (!target || (target as Node).nodeType !== 1) return;
    // Horizontal overflow is usually handled by the outer render host while
    // vertical overflow is handled by the statblock body. A diagonal trackpad
    // gesture must be allowed to move both ancestors independently.
    let handledX = event.deltaX === 0;
    let handledY = event.deltaY === 0;
    for (let box: Element | null = target as Element; box; box = box.parentElement) {
      if ((box as Node).nodeType !== 1) continue;
      if (!handledX) {
        const deltaX = wheelPixels(event.deltaX, event.deltaMode, box.clientWidth);
        if (scrollableOnAxis(box, 'x', deltaX)) {
          box.scrollLeft += deltaX;
          handledX = true;
        }
      }
      if (!handledY) {
        const deltaY = wheelPixels(event.deltaY, event.deltaMode, box.clientHeight);
        if (scrollableOnAxis(box, 'y', deltaY)) {
          box.scrollTop += deltaY;
          handledY = true;
        }
      }
      if ((handledX && handledY) || box === this.element) return;
    }
  };

  private beginDrag(event: MouseEvent): void {
    if (!this.element || event.button !== 0) return;
    event.preventDefault();
    this.initialPosition = null;
    this.element.classList.add('is-dragging');
    const startX = event.clientX;
    const startY = event.clientY;
    const rect = this.element.getBoundingClientRect();
    const left = rect.left;
    const top = rect.top;
    const doc = this.element.ownerDocument;
    const onMove = (move: MouseEvent): void => {
      if (!this.element) return;
      const maxLeft = Math.max(PREVIEW_EDGE_GAP, this.ownerWindow.innerWidth - this.element.offsetWidth - PREVIEW_EDGE_GAP);
      const maxTop = Math.max(PREVIEW_EDGE_GAP, this.ownerWindow.innerHeight - this.element.offsetHeight - PREVIEW_EDGE_GAP);
      this.element.style.left = `${Math.min(maxLeft, Math.max(PREVIEW_EDGE_GAP, left + move.clientX - startX))}px`;
      this.element.style.top = `${Math.min(maxTop, Math.max(PREVIEW_EDGE_GAP, top + move.clientY - startY))}px`;
    };
    const onUp = (): void => {
      doc.removeEventListener('mousemove', onMove);
      doc.removeEventListener('mouseup', onUp);
      this.element?.classList.remove('is-dragging');
      this.stopDrag = null;
    };
    doc.addEventListener('mousemove', onMove);
    doc.addEventListener('mouseup', onUp, { once: true });
    this.stopDrag = onUp;
  }

  private beginResize(event: MouseEvent): void {
    if (!this.element || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = this.element.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const startWidth = rect.width;
    const startHeight = rect.height;
    const doc = this.element.ownerDocument;
    const onMove = (move: MouseEvent): void => {
      if (!this.element) return;
      const maxWidth = Math.max(280, this.ownerWindow.innerWidth - rect.left - PREVIEW_EDGE_GAP);
      const maxHeight = Math.max(180, this.ownerWindow.innerHeight - rect.top - PREVIEW_EDGE_GAP);
      const width = Math.min(maxWidth, Math.max(280, startWidth + move.clientX - startX));
      const height = Math.min(maxHeight, Math.max(180, startHeight + move.clientY - startY));
      this.userSize = { width, height };
      this.applyUserSize();
    };
    const onUp = (): void => {
      doc.removeEventListener('mousemove', onMove);
      doc.removeEventListener('mouseup', onUp);
      this.element?.classList.remove('is-resizing');
      this.stopDrag = null;
      this.reposition();
    };
    this.element.classList.add('is-resizing');
    doc.addEventListener('mousemove', onMove);
    doc.addEventListener('mouseup', onUp, { once: true });
    this.stopDrag = onUp;
  }

  private applyUserSize(): void {
    if (!this.element || !this.userSize) return;
    const maxWidth = Math.max(1, this.ownerWindow.innerWidth - PREVIEW_EDGE_GAP * 2);
    const maxHeight = Math.max(1, this.ownerWindow.innerHeight - PREVIEW_EDGE_GAP * 2);
    const width = Math.min(this.userSize.width, maxWidth);
    const height = Math.min(this.userSize.height, maxHeight);
    this.element.style.width = `${width}px`;
    this.element.style.height = `${height}px`;
    this.element.style.maxWidth = `${maxWidth}px`;
    this.element.style.maxHeight = `${maxHeight}px`;
    this.contentHost.style.width = '100%';
    this.contentHost.style.height = 'auto';
    this.contentHost.style.maxHeight = 'none';
    this.contentHost.style.flex = '1 1 auto';
    this.renderHost.style.width = '100%';
    this.renderHost.style.height = '100%';
    this.renderHost.style.maxHeight = '100%';
    this.renderHost.style.flex = '1 1 auto';
  }

  private setPinned(pinned: boolean): void {
    this.pinned = pinned;
    if (pinned) this.initialPosition = null;
    if (!this.element) return;
    this.element.classList.toggle('is-pinned', pinned);
    this.pinButton.classList.toggle('is-pinned', pinned);
    const isPortuguese = this.plugin.settings.language === 'pt-BR';
    const label = pinned
      ? (isPortuguese ? 'Desafixar' : 'Unpin')
      : (isPortuguese ? 'Fixar' : 'Pin');
    this.pinButtonLabel.textContent = label;
    this.pinButton.style.setProperty('border-color', pinned ? 'var(--interactive-accent, #4f9be8)' : 'var(--background-modifier-border, #777)', 'important');
    this.pinButton.style.setProperty('color', pinned ? 'var(--interactive-accent, #4f9be8)' : 'var(--text-normal, #f2f2f2)', 'important');
    this.pinButton.setAttribute('aria-label', label);
    this.pinButton.setAttribute('title', label);
  }

  private raiseToFront(): void {
    this.manager.raiseZIndex?.(this);
  }

  setPosition(x: number, y: number): void {
    this.initialPosition = { x, y };
    this.reposition();
  }

  private reposition(): void {
    const element = this.element;
    if (!element || this.disposed) return;

    const maxWidth = Math.max(1, this.ownerWindow.innerWidth - PREVIEW_EDGE_GAP * 2);
    const maxHeight = Math.max(1, this.ownerWindow.innerHeight - PREVIEW_EDGE_GAP * 2);
    element.style.maxWidth = `${maxWidth}px`;
    element.style.maxHeight = `${maxHeight}px`;
    element.style.boxSizing = 'border-box';
    this.controls.setCssStyles({ flex: '0 0 auto' });

    const surfaceStyle = this.ownerWindow.getComputedStyle(element);
    const horizontalChrome = (Number.parseFloat(surfaceStyle.paddingLeft) || 0)
      + (Number.parseFloat(surfaceStyle.paddingRight) || 0)
      + (Number.parseFloat(surfaceStyle.borderLeftWidth) || 0)
      + (Number.parseFloat(surfaceStyle.borderRightWidth) || 0);
    const verticalChrome = (Number.parseFloat(surfaceStyle.paddingTop) || 0)
      + (Number.parseFloat(surfaceStyle.paddingBottom) || 0)
      + (Number.parseFloat(surfaceStyle.borderTopWidth) || 0)
      + (Number.parseFloat(surfaceStyle.borderBottomWidth) || 0);

    if (this.userSize) {
      this.applyUserSize();
      const rect = element.getBoundingClientRect();
      const left = Math.max(PREVIEW_EDGE_GAP, Math.min(rect.left, this.ownerWindow.innerWidth - rect.width - PREVIEW_EDGE_GAP));
      const top = Math.max(PREVIEW_EDGE_GAP, Math.min(rect.top, this.ownerWindow.innerHeight - rect.height - PREVIEW_EDGE_GAP));
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
      return;
    }

    // Keep the card at its authored Template width (plus the preview's 1.25x
    // readability scale). The scrollport is sized separately; the card itself
    // must never be flex-shrunk to the viewport width.
    const sheetWidth = Number(this.renderHost.dataset.forgeSheetWidth);
    if (Number.isFinite(sheetWidth) && sheetWidth > 0) {
      const outerWidth = Math.min(sheetWidth + horizontalChrome, maxWidth);
      const availableContentWidth = Math.max(1, outerWidth - horizontalChrome);
      element.style.width = `${outerWidth}px`;
      element.style.maxWidth = `${outerWidth}px`;
      this.contentHost.style.width = `${availableContentWidth}px`;
      this.contentHost.style.maxWidth = `${availableContentWidth}px`;
      this.renderHost.style.width = `${availableContentWidth}px`;
      this.renderHost.style.maxWidth = `${availableContentWidth}px`;
    } else {
      element.style.width = `min(max-content, ${maxWidth}px)`;
      this.contentHost.style.width = '100%';
      this.renderHost.style.width = '100%';
    }

    // There is exactly one scrollport: renderHost. The card and its body retain
    // their natural full height/width. Give the scrollport a definite viewport
    // size; percentage max-heights in an auto-height flex chain are indefinite
    // in Chromium and previously let the content either collapse or clip.
    const renderedCard = this.renderHost.firstElementChild as HTMLElement | null;
    const cardRect = renderedCard?.getBoundingClientRect();
    const naturalCardHeight = renderedCard
      ? Math.max(cardRect?.height ?? 0, renderedCard.offsetHeight, renderedCard.scrollHeight)
      : 260;
    const controlsHeight = Math.max(this.controls.getBoundingClientRect().height, this.controls.offsetHeight, 0);
    const maxContentHeight = Math.max(1, maxHeight - controlsHeight - verticalChrome);
    const contentHeight = Math.max(1, Math.min(Math.ceil(naturalCardHeight), maxContentHeight));
    const outerHeight = Math.min(maxHeight, controlsHeight + contentHeight + verticalChrome);

    element.style.height = `${outerHeight}px`;
    this.contentHost.style.height = `${contentHeight}px`;
    this.contentHost.style.maxHeight = `${contentHeight}px`;
    this.contentHost.style.flex = '0 0 auto';
    this.renderHost.style.height = `${contentHeight}px`;
    this.renderHost.style.maxHeight = `${contentHeight}px`;
    this.renderHost.style.flex = '0 0 auto';
    this.renderHost.style.overflowX = 'auto';
    this.renderHost.style.overflowY = 'auto';

    const width = Math.max(element.getBoundingClientRect().width, element.offsetWidth, 1);
    const height = Math.max(element.getBoundingClientRect().height, element.offsetHeight, 1);
    const availableWidth = Math.min(width, maxWidth);
    const availableHeight = Math.min(height, maxHeight);
    const currentRect = element.getBoundingClientRect();
    let left = currentRect.left;
    let top = currentRect.top;
    if (this.initialPosition) {
      left = this.initialPosition.x + PREVIEW_OFFSET;
      top = this.initialPosition.y + PREVIEW_OFFSET;
      if (left + availableWidth > this.ownerWindow.innerWidth - PREVIEW_EDGE_GAP) {
        left = this.initialPosition.x - availableWidth - PREVIEW_OFFSET;
      }
      if (top + availableHeight > this.ownerWindow.innerHeight - PREVIEW_EDGE_GAP) {
        top = this.initialPosition.y - availableHeight - PREVIEW_OFFSET;
      }
    }
    left = Math.max(PREVIEW_EDGE_GAP, Math.min(left, this.ownerWindow.innerWidth - availableWidth - PREVIEW_EDGE_GAP));
    top = Math.max(PREVIEW_EDGE_GAP, Math.min(top, this.ownerWindow.innerHeight - availableHeight - PREVIEW_EDGE_GAP));
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
  }

  setVisible(visible: boolean): void {
    if (!this.element) return;
    this.element.style.display = visible ? 'flex' : 'none';
    if (visible) this.reposition();
  }

  getIsPinned(): boolean {
    return this.pinned;
  }

  hide(force = false): void {
    if (this.closing || (this.pinned && !force)) return;
    this.closing = true;
    const element = this.element;
    if (!element) {
      this.destroy();
      return;
    }
    element.classList.add('atlas-statblock-preview-window--closing');
    this.ownerWindow.setTimeout(() => this.destroy(), PREVIEW_CLOSE_MS);
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.controller.abort();
    this.resizeObserver?.disconnect();
    this.contentObserver?.disconnect();
    this.stopTokenUpdates?.();
    this.stopTokenUpdates = null;
    this.stopDrag?.();
    this.stopDrag = null;
    this.renderSession?.dispose();
    this.renderSession = null;
    this.element?.removeEventListener('wheel', this.onWheel, { capture: true });
    this.element?.remove();
    this.element = null;
    this.manager.handlePreviewClosed?.(this);
  }
}

function isObjectWithTokens(value: unknown): value is { objects: { tokens: Record<string, unknown> } } {
  if (!value || typeof value !== 'object') return false;
  const objects = (value as { objects?: unknown }).objects;
  return !!objects && typeof objects === 'object'
    && !!(objects as { tokens?: unknown }).tokens
    && typeof (objects as { tokens: unknown }).tokens === 'object';
}
