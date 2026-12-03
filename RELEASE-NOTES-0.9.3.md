# Statblock Forge 0.9.3

## Grid layout
- Corrected physical Grid column scaling so block placement, width editing, dragging, and resizing use the configured 4–24 columns instead of a fixed 12-part scale. Legacy Templates retain their proportions; Row children keep their relative 12-part weights.

## Ctrl-hover preview (statblock)
- Constrained the floating statblock preview to the visible viewport, with independent horizontal and vertical scrolling when the sheet exceeds the available screen area. The preview repositions and reapplies its constraints when the viewport changes.

## Ctrl-hover preview scale reset
- Removed automatic magnification from the Ctrl-hover statblock. The card now renders at the exact width configured in its Template (100% scale); scrolling is only used to navigate content that exceeds the available viewport.

## Tabs
- Added footer-based collapse/expand controls for Sections used directly as Tabs panels. Collapsing a tab hides its navigation button and panel; it can be restored from the shared footer.

## Release metadata
- Updated the plugin manifest, package metadata, README, embedded documentation, and release-version checks to **0.9.3**.
## Build fix
- Removed a duplicate `parentId` declaration in the Image Block inspector. The existing parent lookup is now reused for the image preview aspect-ratio fallback, preventing esbuild from failing with a duplicate-symbol error.

## Row rendering fix
- Imported the proportional Row span helper in the statblock renderer. This fixes a runtime `ReferenceError` when rendering Rows after the physical Grid span update; Row children continue to use their 12-part relative widths.

## Ctrl-hover regression correction
- Restored the Atlas preview bridge and floating-window mounting path from the working 0.9.2 implementation. The 0.9.3 experiment that mounted previews in `statblockHost` and converted coordinates relative to `.workspace-leaf` was incompatible with the user's Atlas environment.
- Preserved the 0.9.2 viewport constraints and independent horizontal/vertical scrolling.
- Added a regression test to protect the working `document.body` mount and manager interception contract.


## Ctrl-hover compatibility rollback (0.9.3 retained)
- Restored the known-working 0.8.1 interaction model for Ctrl-hover editing: activation by the owning block's click handler, editor commits on the control's blur/focusout, and edit-state cleanup owned by that block. Removed the later card-wide pointer/focus transition coordinator.
- Restored the original in-window Move/Pin/Close control bar. Removed the detached toolbar, manual resize handle, MutationObserver-based pointer repair, and forced `pointer-events` rewriting introduced by later Ctrl-hover experiments.
- Kept the newer 0.9.2 two-axis viewport scroll, including diagonal trackpad gestures, viewport-bound dimensions, and the Template's exact authored width (100% scale, no zoom). Restored the 0.8.1 content-sized window hierarchy: the content wrapper is not a nested flex container, the render host does not use a zero-pixel flex basis or percentage max-height, and the available preview height is calculated after the toolbar row. This prevents the card's natural height from collapsing to its first row.
- This rollback is scoped to Ctrl-hover window and inline-edit interaction. Other Statblock Forge 0.9.3 editor, layout, formula, rendering, integration, and data features remain on the 0.9.3 code base.

## Ctrl-hover editor and resize follow-up (0.9.3 retained)
- Route inline Field activation from the statblock card in click capture, resolving the exact Forge slot. This avoids relying on bubbling through Atlas-generated nested block frames and does not intercept `pointerdown` or suppress the browser's native focus sequence.
- Mount only the selected inline editor for a block. When switching Fields within the same block, commit and close the previous editor before creating the next one, avoiding stacked hidden controls and stale editor overlays.
- Restored the bottom-right manual window resize handle. The floating preview remains content-sized by default; the constrained flex scrollport is enabled only after the user explicitly resizes the window.


## Ctrl-hover input and toolbar hardening (0.9.3 retained)
- Removed the card-wide click/focus repair route for ordinary inline Fields. Static value activation is now resolved at the exact Field slot, while clicks on mounted inputs, textareas, selects, buttons, and native Choice controls remain native. This also covers Fields inside Atlas-generated nested block wrappers.
- Moved the Ctrl-hover control row (drag grip, Pin, Close) into a separate body-level fixed overlay synchronized with the preview window's position and dimensions. The row is no longer a child of the clipped/resized scroll container, so resizing the statblock cannot cover or compress the controls.
- Reattached the bottom-right resize handle to the preview window and kept drag and resize gesture cleanup independent. The toolbar still contains only the drag grip, Pin, and Close; no Move button was added.


## Ctrl-hover input navigation and toolbar refinement (0.9.3 retained)
- A failed inline Field commit no longer traps navigation or forces focus back to the previous input. The invalid/unsaved editor session remains mounted with its error state so it can be corrected later, while the previous block loses its active highlight and the user can select another Field.
- Reopening a block reuses a preserved failed editor session instead of creating duplicate input layers. Focus entering a preserved editor restores that block's active editing state.
- Restored three explicit right-aligned toolbar buttons: **Move**, **Pin**, and **Close**. Move is the drag handle; the toolbar remains a body-level fixed overlay synchronized with window drag and resize. The separate bottom-right resize handle and two-axis scroll remain available.

## Shared inline editor navigation (0.9.3 retained)
- Applied the input-navigation fix in the canonical `renderStatblock` editor path, so it covers normal sheet renders, Atlas renders, Template previews, and Ctrl-hover previews instead of treating Ctrl-hover as a separate editor implementation.
- Field changes are now persisted in the background when focus moves. A slow or unresolved Vault/Atlas write no longer holds the shared editor-transition queue and prevents the next Field from opening.
- Dirty editor sessions remain attached to their original Field while persistence is pending. Successful saves close the old editor after navigation; failed saves retain the draft and inline error without restoring the old block as the active target.
- Tab navigation for ordinary inline Fields and Entries uses the same non-blocking save behavior. Move, Pin and Close remain aligned on the right, with independent drag, resize, and two-axis scroll handling.

## Atlas keyboard shortcut compatibility (0.9.3 retained)
- Added Shadow DOM-aware editable-target detection using `KeyboardEvent.composedPath()` and recursively resolved `activeElement` values. Forge's own Statblock Mode and Add to Next Roll key handlers now ignore keystrokes originating in inputs, textareas, selects, contenteditable regions, and CodeMirror editors, including when event targets are retargeted to a shadow host.
- While an inline editor inside a ShadowRoot has focus, Forge temporarily exposes that shadow host as a contenteditable editing surface. The attribute is reference-counted across nested/overlapping editor focus and restores the host's exact previous `contenteditable` value when focus leaves or the editor closes. This gives Atlas' documented map-hotkey guard an editable host to recognize without modifying Atlas source.
- Template Canvas Escape handling uses the same editable-target detection, preventing a shadow-hosted text editor from being mistaken for the Canvas background.

## Atlas shortcut input-focus fix (0.9.3 retained)
- Fixed a Shadow DOM focus race that could release Atlas' editable-host keyboard context after focus moved between controls in the same inline editor. A deferred `blur`/`focusout` cleanup now cannot release a newer lease acquired by a subsequent `focusin`.
- Resolve the deeply focused element through nested open ShadowRoots and check containment across ShadowRoot boundaries before releasing composite-editor keyboard context. This keeps Atlas map shortcuts from capturing keystrokes intended for active statblock inputs.
