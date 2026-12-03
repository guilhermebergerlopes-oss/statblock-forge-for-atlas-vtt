# Statblock Forge 0.9.3

## Grid layout
- Corrected physical Grid column scaling so block placement, width editing, dragging, and resizing use the configured 4–24 columns instead of a fixed 12-part scale. Legacy Templates retain their proportions; Row children keep their relative 12-part weights.

## Ctrl-hover preview (statblock)
- Constrained the floating statblock preview to the visible viewport, with independent horizontal and vertical scrolling when the sheet exceeds the available screen area. The preview repositions and reapplies its constraints when the viewport changes.

## Ctrl-hover preview readability
- Enlarged the complete hover statblock proportionally by 1.25× so text, controls, and the overall sheet are easier to see. The preview window and scroll host use the matching scaled width; horizontal and vertical scrolling remain available when the enlarged card exceeds the viewport.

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


## Ctrl-hover scroll viewport correction
- Replaced the nested percentage-height/flex scrolling chain with one explicitly sized two-axis scroll viewport. The rendered statblock retains its natural width and height (including the 1.25× readability scale), while only the outer content viewport is constrained to the available screen area.
- The preview now computes its content viewport from the rendered card dimensions, control-bar height, and viewport bounds; it also remeasures when the rendered card is replaced or resized.

### Ctrl-hover window controls and resizing
- Restored a visible move control alongside the pin and close buttons in the preview toolbar.
- Added a bottom-right resize handle so users can resize the Ctrl-hover statblock window manually.
- Manual dimensions remain in effect during viewport recalculation and remain bounded by the available screen area; the statblock itself keeps its natural size and scrolls inside the resized viewport.


## Ctrl-hover controls compatibility correction
- Restored the `atlas-vtt-plugin` scope class on the toolbar container, matching the known-working 0.9.2 preview markup. The previous visibility attempt had removed this host-compatibility marker.
- Kept the Move, Pin, and Close actions as clearly labeled buttons with icons, and retained their drag, pin/unpin, and close behavior.
- Kept the bottom-right resize handle and its direct styling; Pin changes its label to Unpin/Desafixar when active.
