# Statblock Forge 0.9.0

## Text appearance: line spacing
- Added an optional **Line spacing** control to the per-block Text appearance settings.
- Supports independent values for **All text**, **Labels**, and **Values**.
- Uses a unitless line-height multiplier from 0.8 to 3.0, with a default customization value of 1.4.
- Each scope has its own enable/disable toggle. When disabled, the text inherits the active theme or parent styling.
- The setting is stored in Forge-owned block appearance metadata and does not modify Field values or Atlas Template data.
- Existing Templates remain unchanged because line spacing is unset by default.

## Collection automatic height
- Fixed automatic height measurement for Entries, Scores/Tables, Spells, Tags, and Pairs so it follows the rendered content instead of oversized scroll measurements.
- Prevented Entries, Scores, and Spells from flex-growing to the previous Grid allocation while Auto height is measuring, allowing the blocks to shrink when content is removed.
- Fixed Groups measurement through its `display: contents` inline-edit slot; Auto now measures the visible Groups content and the editor while it is open.
- Improved Groups editing: multiline values, focus retention when adding/removing groups or categories, an explicit empty state, and the ability to remove the last group.

## Editor styling compatibility
- Replaced direct inline style assignments in the Template Field Editor with Obsidian's `setCssProps` API.

## Release metadata
- Updated Statblock Forge manifest and package version to **0.9.0**.
- Retained existing Template, statblock, layout, Compendium, Post-Roll, and documentation formats.
