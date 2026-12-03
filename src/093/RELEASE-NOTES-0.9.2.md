# Statblock Forge 0.9.2

## Collection editing and layout
- Improved automatic height measurement across Collections, including action controls that wrap onto additional lines.
- Improved the Groups editor and reworked the Pairs editor to open inline inside its Collection Field, matching the editing behavior of the other Collections.
- Pairs values displayed with an explicit positive sign (for example `+3`) are clickable bonus rolls; the existing **Roll as a bonus** option also enables plain numeric values.

## Layout
- Added footer-based collapse/expand controls for Sections used directly as Tabs panels. Collapsing a tab hides its navigation button and panel, freeing space for the remaining tabs; it can be restored from the shared footer.

## Appearance and value controls
- Fixed custom Token borders covering or hiding the Token artwork.
- Fixed excess spacing between a Tracked Number's displayed maximum and its increment button when the maximum is linked to a Number Field.

## Compatibility
- Preserved existing Template, statblock, layout, Compendium, Post-Roll, and documentation formats.
- Updated manifest, package metadata, README, and embedded documentation version to **0.9.2**.

## Final fixes
- Removed duplicate localization entries that caused build warnings; retained one consistent translation for each key.
- Reworked Pairs editing to use the shared inline Collection editor flow, including focus handling, Custom values, Compendium insertion, validation, and save behavior.

## Fixes

- Fixed the inline Pairs editor being covered by following Grid blocks while expanded.

### Fixed
- Kept the active-block highlight behind the inline Pairs editor, so the accent outline no longer crosses the editor controls or text while the Pairs block remains above neighboring blocks.

## Configurable Grid columns
- Grid block width now uses the Template's actual physical column count (4–24) in the inspector, resize handle, drag/drop placement, and saved metadata. A 24-column Grid can use all 24 width steps.
- Existing Templates keep their previous proportions through legacy 12-part span metadata; new or resized Grid blocks store the physical scale used.
- Direct Row children intentionally retain their separate 12-part relative width weights.

## Ctrl-hover statblock preview
- Constrained the floating statblock preview to the visible viewport and enabled independent horizontal and vertical scrolling when the configured sheet is wider or taller than the available screen area. The preview repositions and reapplies its viewport constraints when the window or visual viewport is resized.
