Statblock Forge for Atlas VTT is a community extension. It is not made, endorsed or supported by Atlas VTT or Atlas Online.
Support: https://github.com/guilhermebergerlopes-oss/statblock-forge-for-atlas-vtt/issues

# Statblock Forge for Atlas VTT 0.8.1

Create reusable tabletop RPG Templates and character, creature, or NPC statblocks.

## Features
- Visual grid editor with nested Sections, Rows and Tabs; configurable layout and themes. Tags blocks automatically expand to fit wrapped lists and push following blocks down.
- Fields for text, numbers, ratings, dice, choices, lists, tables, entries, pairs, images, spells, counters and checkboxes. Dice Fields can display their formula, an Atlas die icon or a custom word while keeping the original roll.
- Formula references, including individual Box positions (`{field.box1}`), multi-stage Number Boxes with independent selection, configurable Counter starting states, independent Counter pips with individual formula references, dice rolls, resources and Rest support. Dice Fields can define post-roll success rules from individual die results.
- Atlas-compatible Template Lookups map exact Field values to reusable text labels. Forge Lookup adds computed Text Fields with ordered conditions and dynamic Number Formula thresholds, including tracked current values.
- Number Gauges can combine multiple Number Fields as separately colored segments and display the current value above, inside, below or hidden.
- Per-block and per-field appearance controls, reusable themes and frames.
- Optional Dice Roll Together integration for shared rolls, campaign sessions, GM-authoritative Set Dice, and embedded character rendering.
- Final statblock viewer with zoom and pan controls; embedded DRT views preserve the exact Template layout on narrow screens.
- Atlas integration for linked statblocks and native dice results when a map is presented.

## Dice Field Post-Roll Rules

Each Dice Field can contain up to 12 post-roll rules. The GM-approved Template carries these rules to Dice Roll Together; the GM evaluates them after the dice have been rolled, and the summary appears in the shared Roll Log. Supported rule types are:

- **Count successes:** count individual dice matching a configurable comparison.
- **Successes and failures:** add successes and subtract failures, with configurable values for each.
- **Matching sets:** award successes for matching faces; for example, a pair of 10s can award four successes.
- **Dice combinations by sum:** find the maximum number of disjoint groups whose dice add up to a target.
- **Total sum / raises:** award successes at an initial total threshold and for each completed step above it.
- **Highest or lowest die:** evaluate only the selected extreme result.
- **Number sequences:** count ascending or descending runs without reusing dice.

Rules are evaluated independently against active final dice (rerolled, dropped and negative dice are excluded); their results are added together, with the final total clamped to zero. Sum-combination searches have a safety budget and reject overly complex pools rather than hanging the session. Atlas's native roll display remains the raw roll; the post-roll evaluation is shown in Dice Roll Together's Roll Log.

### Conditional Dice Formula groups

Dice Fields also support pre-roll conditional expressions that select between complete dice formulas:

```text
condition ? diceFormulaWhenTrue : diceFormulaWhenFalse
```

The condition is evaluated after Field references are resolved and before any dice are rolled. Conditions support arithmetic (`+`, `-`, `*`, `/`, `%`), comparisons, equality, logical operators (`&&`, `||`, `!`), parentheses, and the safe numeric functions `floor`, `ceil`, `round`, `abs`, `min` and `max`. Both dice branches are validated when the Template is edited; only the selected branch is rolled. Nested ternary expressions are supported. In a Dice Roll Together session, the GM re-evaluates the condition using the GM-confirmed character values.

## Template Lookups

Open **Tools → Lookups** in the Template editor to create reusable exact-value tables. Each table maps a Field value to display text and is stored in the Atlas-native top-level `lookups` property, so the mapping is preserved when the Template is imported or exported.

Use a Lookup in a block Pattern:

```text
{fatigue|lookup:fatigueStatus}
```

For example, map `0` to `No Fatigue`, `1` to `Light Fatigue`, and `2` to `Moderate Fatigue`. The first matching exact key is returned; when no key exists, the original Field value is displayed. Patterns refresh when referenced Fields change. When the referenced Number Field is tracked, the Lookup receives its current value rather than its maximum.

Atlas Lookup tables remain exact key/value mappings and are preserved in the native Template `lookups` property. For range-based statuses, use Forge Lookup on a Text Field instead.

## Forge Lookup Fields

Select a **Text Field** in the Template editor and enable **Use as a computed Lookup Field** in its Properties. Choose a Source Field, then add ordered rules. The first matching rule supplies the Text Field's value; use the up/down controls to change rule priority. If no rule matches, the optional Fallback text is shown, or the original source value when Fallback is empty.

Supported conditions are `Equals`, `Does not equal`, `Greater than`, `Greater than or equal`, `Less than`, `Less than or equal`, `Contains`, `Is empty` and `Is not empty`. Numeric comparisons accept Number Formulas and Field references, for example:

```text
{fatigueMaximum} * 0.5
```

A fatigue status can therefore compare the current tracked value against a maximum computed from several other Fields. Forge Lookup reads the tracked Number's **current** value whether it is the source or a Field referenced by a threshold Formula. It refreshes when those current values or their maximum Fields change, and can be used as a source for another Forge Lookup. Computed Lookup Fields are read-only in individual statblocks and are stored in Forge's layout sidecar, separate from Atlas-native Template Lookups.

Each rule can also use **Condition Formula** instead of a single operator. This accepts the same safe expression grammar used by Forge's Number/Rating formulas and conditional Dice Formula conditions:

```text
{currentFatigue} > 0 && {currentFatigue} < ({tier} + {power} + {will}) * 0.5
```

Supported operators include arithmetic (`+`, `-`, `*`, `/`, `%`), comparisons (`>`, `>=`, `<`, `<=`, `==`, `!=`), logical AND/OR/NOT (`&&`, `||`, `!`), parentheses, and nested ternaries (`condition ? valueIfTrue : valueIfFalse`). Safe numeric functions include `floor`, `ceil`, `round`, `abs`, `min` and `max`. A rule matches when the condition resolves to `true` or a non-zero number; invalid or unresolved conditions do not match. Use simple conditions such as `Contains` for direct text matching; Condition Formula is intended for numeric and boolean-compatible Field references.

## Third-party assets
- Dice Field icon choices reuse the pencil-sketch die images from the Atlas VTT dice tray. Their original game-icons.net authors and CC BY 3.0 attribution are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Requirements
- Requires a compatible host application version 1.8.7 or later.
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

## Mobile compatibility

Use the **Create statblock from Forge template…** command or the **Create statblock** ribbon action to create a permanent Markdown character note from any installed `.forgetemplate`. The note is saved in the configured statblock folder, opened with the canonical Forge renderer, and can then be submitted to the GM for approval through Dice Roll Together.


The Forge renderer and DRT embedded character-sheet runtime are available on supported mobile host applications. The Template editor, Atlas token/Role integrations, Atlas preview bridges, and standalone Desktop workflows remain Desktop-only. Mobile players should install the same approved `.forgetemplate` from the DRT session catalog before opening their character sheet.
