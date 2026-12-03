/**
 * Keyboard focus helpers shared by Forge's document-level shortcuts.
 *
 * Atlas can render statblocks inside a ShadowRoot. In that case the event's
 * composed path still contains the real input, while `event.target` and
 * `document.activeElement` may expose only the shadow host. Always inspect
 * both representations before treating a key as a global shortcut.
 */

function asElement(value: unknown): HTMLElement | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as { nodeType?: number; tagName?: string };
  return candidate.nodeType === 1 && typeof candidate.tagName === 'string'
    ? value as HTMLElement
    : null;
}

function isTextEntryElement(element: HTMLElement): boolean {
  const tagName = element.tagName.toLowerCase();
  if (tagName === 'input') return (element as HTMLInputElement).type !== 'hidden';
  if (tagName === 'textarea' || tagName === 'select') return true;
  if (element.isContentEditable) return true;

  const contentEditable = element.getAttribute('contenteditable')?.trim().toLowerCase();
  if (contentEditable === '' || contentEditable === 'true' || contentEditable === 'plaintext-only') return true;

  const role = element.getAttribute('role')?.toLowerCase();
  if (role === 'textbox' || role === 'searchbox' || role === 'combobox') return true;
  if (element.getAttribute('aria-multiline') === 'true') return true;

  return element.matches(
    '.cm-editor, .cm-content, .statblock-forge__inline-editor, .statblock-forge__dice-field-editor, .atlas-sb-pane-editor',
  );
}


/** Return the first element on the composed event path, before Shadow DOM retargeting. */
export function composedEventTargetElement(event: Event): HTMLElement | null {
  let path: EventTarget[] = [];
  try {
    path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  } catch {
    // Synthetic/older event implementations may not expose a composed path.
  }
  for (const item of path) {
    const element = asElement(item);
    if (element) return element;
  }
  return asElement(event.target);
}

/**
 * Resolve a matching element from the complete composed path. `target.closest()`
 * alone cannot find a Forge slot outside a nested ShadowRoot because the browser
 * retargets `event.target` to that root's host for listeners above the boundary.
 */
export function closestComposedEventElement<T extends HTMLElement = HTMLElement>(
  event: Event,
  selector: string,
): T | null {
  let path: EventTarget[] = [];
  try {
    path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  } catch {
    // Synthetic/older event implementations may not expose a composed path.
  }

  for (const item of path) {
    const element = asElement(item);
    if (!element) continue;
    if (element.matches(selector)) return element as T;
    const closest = element.closest<T>(selector);
    if (closest) return closest;
  }

  const target = asElement(event.target);
  if (!target) return null;
  if (target.matches(selector)) return target as T;
  return target.closest<T>(selector);
}

/** True when the composed event path belongs to an element matching selector. */
export function composedEventMatches(event: Event, selector: string): boolean {
  return closestComposedEventElement(event, selector) !== null;
}

/** Resolve the deepest focused element exposed by a chain of open ShadowRoots. */
export function deepActiveElement(document: Document): Element | null {
  let active: Element | null = document.activeElement;
  const visited = new Set<Element>();
  while (active && !visited.has(active)) {
    visited.add(active);
    const shadowActive = (active as HTMLElement).shadowRoot?.activeElement ?? null;
    if (!shadowActive) break;
    active = shadowActive;
  }
  return active;
}

/**
 * Test containment across ShadowRoot boundaries. Node.contains() stops at a
 * shadow root, even though focus and composed events cross that boundary.
 */
export function isComposedNodeWithin(root: Node, target: Node | null): boolean {
  let current = target;
  const visited = new Set<Node>();
  while (current && !visited.has(current)) {
    if (current === root) return true;
    visited.add(current);
    if (current.parentNode) {
      current = current.parentNode;
    } else if (current.nodeType === 11 && 'host' in current) {
      current = (current as ShadowRoot).host;
    } else {
      current = null;
    }
  }
  return false;
}

/** True when a key event belongs to an editable control, including Shadow DOM. */
export function isEditableKeyboardEvent(event: KeyboardEvent, document?: Document): boolean {
  let path: EventTarget[] = [];
  try {
    path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  } catch {
    // Synthetic/older event implementations may not expose a composed path.
  }

  for (const item of path) {
    const element = asElement(item);
    if (element && isTextEntryElement(element)) return true;
  }

  const target = asElement(event.target);
  if (target && isTextEntryElement(target)) return true;

  const ownerDocument = document ?? target?.ownerDocument;
  const active = ownerDocument ? deepActiveElement(ownerDocument) : null;
  return active ? isTextEntryElement(active as HTMLElement) : false;
}

interface ShadowHostEditableState {
  originalAttribute: string | null;
  changedByForge: boolean;
  references: number;
}

const shadowHostEditableStates = new WeakMap<HTMLElement, ShadowHostEditableState>();

/**
 * Atlas' map hotkey guard sees the shadow host rather than a focused input in
 * that root. Temporarily expose the host as an editing surface so the host's
 * `isContentEditable`/contenteditable checks keep map shortcuts out of text
 * editors. This is a scoped lease and restores the exact previous attribute.
 */
export function exposeShadowEditorHostToKeyboardManager(target: EventTarget | null): () => void {
  let element = asElement(target);
  if (!element && target && typeof target === 'object') {
    const candidate = target as { parentElement?: HTMLElement | null };
    element = candidate.parentElement ?? null;
  }
  if (!element) return () => undefined;

  const releases: Array<() => void> = [];
  let root: Node = element.getRootNode();
  while (root && root.nodeType === 11 && 'host' in root) {
    const host = (root as ShadowRoot).host as HTMLElement;
    let state = shadowHostEditableStates.get(host);
    if (!state) {
      const originalAttribute = host.getAttribute('contenteditable');
      const changedByForge = !host.isContentEditable;
      state = { originalAttribute, changedByForge, references: 0 };
      shadowHostEditableStates.set(host, state);
      if (changedByForge) host.setAttribute('contenteditable', 'true');
    }
    state.references += 1;
    const leasedState = state;
    releases.push(() => {
      const current = shadowHostEditableStates.get(host);
      if (current !== leasedState) return;
      current.references = Math.max(0, current.references - 1);
      if (current.references !== 0) return;
      if (current.changedByForge && host.getAttribute('contenteditable') === 'true') {
        if (current.originalAttribute === null) host.removeAttribute('contenteditable');
        else host.setAttribute('contenteditable', current.originalAttribute);
      }
      shadowHostEditableStates.delete(host);
    });
    root = host.getRootNode();
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const release of releases.reverse()) release();
  };
}
