Statblock Forge for Atlas VTT is a community extension. It is not made, endorsed or supported by Atlas VTT or Atlas Online.
Support: https://github.com/guilhermebergerlopes-oss/statblock-forge-for-atlas-vtt/issues

# Statblock Forge for Atlas VTT 0.8.0

Create reusable tabletop RPG Templates and character, creature, or NPC statblocks.

## Features
- Visual grid editor with nested Sections, Rows and Tabs; configurable layout and themes.
- Fields for text, numbers, ratings, dice, choices, lists, tables, entries, pairs, images, spells, counters and checkboxes. Dice Fields can display their formula, an Atlas die icon or a custom word while keeping the original roll.
- Formula references, including individual Box positions (`{field.box1}`), multi-stage Number Boxes with independent selection, configurable Counter starting states, independent Counter pips with individual formula references, dice rolls, resources and Rest support.
- Number Gauges can combine multiple Number Fields as separately colored segments and display the current value above, inside, below or hidden.
- Per-block and per-field appearance controls, reusable themes and frames.
- Optional Dice Roll Together integration for shared rolls, campaign sessions, GM-authoritative Set Dice, and embedded character rendering.
- Final statblock viewer with zoom and pan controls; embedded DRT views preserve the exact Template layout on narrow screens.
- Atlas integration for linked statblocks and native dice results when a map is presented.

## Third-party assets
- Dice Field icon choices reuse the pencil-sketch die images from the Atlas VTT dice tray. Their original game-icons.net authors and CC BY 3.0 attribution are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Requirements
- Obsidian 1.8.7 or later.
- Desktop: Template editor, template management, Atlas integration and GM-side tools.
- Mobile: create statblocks from installed `.forgetemplate` files, view and interact with Forge statblocks (including the DRT embedded character view), and use zoom/pan on the unchanged Template layout. Template editing and Atlas-specific integrations remain Desktop-only.

## Build from source
Requires Node.js 22 or later.

```sh
npm install
npm run build
```

The build creates `main.js`; include it with `manifest.json` and `styles.css` in the plugin folder for installation.


## Dice Roll Together session Template downloads

Statblock Forge exposes an API v3 package exporter and permanent installer for GM-selected session Templates. The package contains the native `.forgetemplate` file (including its Forge layout metadata), not character notes. When a Template ID or destination path conflicts with an installed file, Dice Roll Together must request explicit confirmation; Forge then stores a restorable `.forgetemplate.bak` backup before replacement.

## Obsidian Mobile

Use the **Create statblock from Forge template…** command or the **Create statblock** ribbon action to create a permanent Markdown character note from any installed `.forgetemplate`. The note is saved in the configured statblock folder, opened with the canonical Forge renderer, and can then be submitted to the GM for approval through Dice Roll Together.


The Forge renderer and DRT embedded character-sheet runtime are available on Obsidian Mobile. The Template editor, Atlas token/Role integrations, Atlas preview bridges, and standalone Desktop workflows remain Desktop-only. Mobile players should install the same approved `.forgetemplate` from the DRT session catalog before opening their character sheet.
