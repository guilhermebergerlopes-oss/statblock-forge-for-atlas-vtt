# Statblock Forge 0.9.1

## Collection automatic height
- Fixed automatic height measurement for Groups so the block follows the visible content instead of measuring a zero-sized `display: contents` wrapper.
- Automatic height now measures the Groups editor while it is open and the rendered group content after editing.
- Included the Custom and Compendium action row in Groups height calculations, including when the buttons wrap onto additional lines.
- Improved automatic sizing across Entries, Scores/Tables, Spells, Tags, and Pairs to avoid retaining excess height from scrollable content or flex growth.

## Groups editor
- Improved editing of existing groups and categories, including multiline values and focus retention while adding or removing items.
- Added a clear empty state and allowed removal of the final group without recreating a blank one.
- Fixed the Group Name control growing vertically with the Values editor and aligned Use/Category with Values.

## Editor styling compatibility
- Replaced direct inline style assignments in the Template Field Editor with Obsidian's `setCssProps` API.

## Release metadata
- Updated the Statblock Forge manifest, package metadata, and documentation version to **0.9.1**.
- Preserved existing Template, statblock, layout, Compendium, Post-Roll, and documentation formats.

## Collection action controls
- Extended Auto-height measurement to explicitly observe action rows across Entries, Scores/Tables, Groups, Tags/Lists, and Pairs.
- Included Custom/Compendium controls, Table row actions, and Groups editor actions, including wrapped rows and controls mounted dynamically while editing.
- Added collection-wide DOM observation so opening/closing editors and adding/removing action controls refreshes automatic height.

## Token border artwork
- Fixed Token art disappearing inside customized geometric borders by making the image, socket, and clipping surface use an explicit absolute layout instead of percentage sizing through nested grid tracks.
- Kept the decorative rim behind the image and removed the opaque inner fill that could cover the artwork.
- Preserved the existing Token image source, focal positioning, custom colors, thickness, and all supported border silhouettes.

## Pairs editor modal
- Moved the Pairs editor into a viewport-level modal portal so it appears above statblock blocks and escapes nested overflow and stacking contexts.
- Added a dedicated modal backdrop, responsive dialog sizing, internal scrolling, and explicit close control.
- Preserved inline Field edit state and save behavior; clicking outside saves valid changes, while Escape retains the existing cancel behavior.
- Kept Custom actions connected to the originating Field slot after portaling and raised the Compendium picker above the Pairs modal when opened from it.

## Tracked Number maximum editing
- Removed the fixed-width reservation from the displayed maximum when a Tracked Number uses its own Number Field as the maximum, keeping the increment button next to the actual number width.
- Preserved a minimum editing width for the inline maximum input so the field remains comfortable to edit without reserving that space during normal display.

