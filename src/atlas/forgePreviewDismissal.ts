import { isEditableKeyboardEvent } from '../utils/keyboardEventTarget.ts';

const MODIFIER_KEYS = new Set([
  'control', 'ctrl', 'meta', 'os', 'alt', 'shift', 'altgraph',
]);

/**
 * Detect Atlas map shortcuts that should dismiss a Ctrl-hover preview.
 * Atlas uses both modified combinations and single-key commands (for example
 * V, F, Tab, Space, and R). Atlas itself ignores map shortcuts while a text
 * editor has focus, so preserve all typing and editing inside editable fields.
 */
export function isAtlasPreviewDismissalShortcut(event: KeyboardEvent, ownerDocument: Document): boolean {
  if (event.isComposing || event.getModifierState?.('AltGraph')) return false;

  const key = event.key.toLowerCase();
  if (!key || MODIFIER_KEYS.has(key)) return false;
  if (isEditableKeyboardEvent(event, ownerDocument)) return false;

  return true;
}
