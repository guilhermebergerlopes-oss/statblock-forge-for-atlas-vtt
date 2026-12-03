Statblock Forge for Atlas VTT is a community extension. It is not made, endorsed or supported by Atlas VTT or Atlas Online.
Support: https://github.com/guilhermebergerlopes-oss/statblock-forge-for-atlas-vtt/issues

# Statblock Forge for Atlas VTT 0.9.3

Create reusable tabletop RPG Templates and character, creature, or NPC statblocks.

## Features
- Per-block Text appearance now supports independent line spacing for All text, Labels and Values.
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
The Post-Roll editor separates named Groups and Rules into independently collapsible sections. Group creation, each group editor, and preset catalogs are tucked into focused disclosures; Rule cards separate identification from controls. The Template Editor sidebar can be resized by dragging its divider, and the chosen width is saved between sessions. Every Rule card can also be collapsed independently. Numeric rule parameters and group membership expressions can read Number/Rating Fields with `fieldValue("field-key")`; the GM evaluates the captured field-value snapshot from the time of the roll.

Each Dice Field can contain up to 12 post-roll rules. The GM-approved Template carries these rules to Dice Roll Together; the GM evaluates them after the dice have been rolled, and the summary appears in the shared Roll Log. Supported rule types are:

- **Count successes:** count individual dice matching a configurable comparison.
- **Successes and failures:** add successes and subtract failures, with configurable values for each.
- **Matching sets:** award successes for matching faces; for example, a pair of 10s can award four successes.
- **Dice combinations by sum:** find the maximum number of disjoint groups whose dice add up to a target.
- **Total sum / raises:** award successes at an initial total threshold and for each completed step above it.
- **Highest or lowest die:** evaluate only the selected extreme result.
- **Number sequences:** count ascending or descending runs without reusing dice.
- **Critical outcomes:** classify each die as a critical success, critical failure, success, failure or neutral result, with configurable priority.
- **Result modifiers:** adjust an earlier rule score or convert classifications on an earlier Critical Outcomes rule.

Rules run from top to bottom against active final dice (rerolled, dropped and negative dice are excluded). Each rule has a **Consume selected dice before the next rule** option; it is off by default to preserve independent evaluation. When enabled, success-count rules consume matching dice; cancellation rules consume the union of success and failure dice; matching-set and sum-combination rules consume only completed groups; total-threshold rules consume all dice in the current pool when the threshold is reached; highest/lowest rules consume the selected die only when it qualifies; and sequence rules consume the dice that form complete sequences. Later rules see only the dice left by earlier consuming rules.

Numeric settings can use a fixed value, the signed result of an earlier rule, or a safe arithmetic formula. Formulas can combine earlier rule outputs and live named-group statistics/set operations; for example, `groupSum("high") - ruleResult("first")`, `groupAvg("high") / 2`, or `groupIntersectionSum("a", "b") + 1`. Classification-aware helpers can also inspect a prior Critical Outcomes rule after its modifiers have run: `groupOutcomeCount("high", "classify", "success")` counts currently classified dice in a named group, while `groupOutcomeScore("high", "classify")` sums their current signed scoring values. These helpers require an earlier Critical Outcomes rule, and the named group is evaluated against the currently available pool at that point in the pipeline. This applies to scoring values, thresholds, step sizes, group limits, and comparison thresholds. Formula outputs may be fractional where the destination setting allows it; structural settings such as set size, sequence length and maximum group count must still resolve to whole numbers. Rule results are signed (so cancellation can be negative), while the final combined total is clamped to zero. Only earlier rules and valid named groups can be referenced, preventing forward references and dependency cycles. A dependent rule is safely skipped when the referenced result is outside that setting's valid range. The editor provides Move up/Move down controls and prevents reordering that would invalidate an existing dependency. Sum-combination searches have a safety budget and reject overly complex pools rather than hanging the session. Atlas's native roll display remains the raw roll; the post-roll evaluation is shown in Dice Roll Together's Roll Log.

### Named groups and group expressions

Named Dice Groups create reusable subsets by die size, name/notation, label, result conditions, or classifications and selections from earlier rules. Groups can overlap; consuming a die in one rule removes it from every group for later rules. Group membership can also use nested AND/OR expressions and references to other named groups.

A safe membership expression is evaluated once for each currently available die. It can use `die.value`, `die.index`, `die.sides`, `die.min`, `die.label` and `die.name`, plus the arithmetic, comparison, boolean and ternary operators described below. Rule helpers such as `ruleResult("rule-id")`, `ruleOutcome("rule-id", "critical-success")`, `ruleSelected("rule-id")` and `ruleConsumed("rule-id")` can inspect earlier rules. `ruleGroupCount("matching-set-rule-id", "hunger")` counts how many dice with the specified label belong to the exact matching set that contains the current die; it is available only in per-die group expressions and only for an earlier Matching Sets rule. Combine it with `ruleSelected("matching-set-rule-id")` to test only dice that actually belong to a selected set. Replace `rule-id` with the exact ID displayed on the corresponding Rule card; the strings in examples are placeholders, not built-in rule names. The group editor lists the available Rule IDs and provides Copy ID buttons. A group expression may reference only rules that appear before every rule that uses that group. Die labels are exact and case-sensitive, so `die.label == "hunger"` matches only a dice label exactly equal to `hunger`. To identify a contaminated pair without accidentally marking separate clean pairs, use `ruleSelected("matching-pairs") && ruleGroupCount("matching-pairs", "hunger") > 0` rather than checking only `groupCount("all-tens") >= 2`; the latter counts all 10s across the entire roll, not the current pair.

Group helpers inspect other named groups at the point the current rule executes:

| Helper | Meaning |
|---|---|
| `groupCount("group-id")` | Number of currently available dice in the group |
| `groupSum("group-id")` | Sum of their values |
| `groupAvg("group-id")` / `groupAverage("group-id")` | Arithmetic mean |
| `groupMedian("group-id")` | Median value |
| `groupMin("group-id")` / `groupMax("group-id")` | Smallest/largest value |
| `groupContains("group-id")` | Whether the current die belongs to the group |

Set operations compare the original die indexes in two groups:

- `groupIntersectionCount("a", "b")` / `groupIntersectionSum("a", "b")`: dice present in both.
- `groupUnionCount("a", "b")` / `groupUnionSum("a", "b")`: dice present in either, without duplicates.
- `groupDifferenceCount("a", "b")` / `groupDifferenceSum("a", "b")`: dice in A but not B.
- `groupSymmetricDifferenceCount("a", "b")`: dice present in exactly one of the groups.

Group statistics use the active pool at that position in the ordered pipeline, so dice consumed by earlier rules are no longer included. Empty groups have a count and sum of zero; average, median, minimum and maximum are undefined and do not satisfy a membership expression. References to missing groups, future rules and dependency cycles are rejected. These group expressions are validated and evaluated by the GM host, not by player-supplied roll data.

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

### Result modifiers

A Result Modifier can target only an earlier non-modifier rule. Numeric operations include add, subtract, multiply, divide, set, minimum, maximum and cancel result. Cancellation is terminal for that target; unrelated rules continue. Numeric amounts support decimals and safe formulas, and conditions can reference earlier rule results and named-group aggregates. On Critical Outcomes rules, modifiers can convert a limited number of classifications, replace all eligible occurrences of one classification, or protect selected classifications from later changes. Conversion/replacement priorities range from -100 to 100: higher priority overrides lower priority, lower priority is blocked, and ties preserve earlier changes for the same source category while permitting deliberate chains to the newly produced category. Protection is absolute. Later rules read adjusted scores, and the target's original score, per-die changes, protection and priority remain visible in the Roll Log.

A modifier may also convert a configurable number of dice from one outcome category to another, but only on an earlier Critical Outcomes rule. Conversion recalculates category totals and the signed score without changing the rolled values, original die indexes or consumption state. It can optionally filter candidate dice by their rolled values and deterministically choose the first, last, highest-valued or lowest-valued matching dice. Modifiers do not consume dice. Forward references, modifier-to-modifier targets, division by zero and unavailable conversions are rejected or safely skipped.
