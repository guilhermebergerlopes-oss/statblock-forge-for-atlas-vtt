## Manual and automatic statblock block height
- Fixed Automatic height for Tags blocks: Auto mode now observes the rendered content instead of relying on character-count estimates, so wrapping, font/width changes, and inline list edits update the block height; removing items can shrink it back to the configured minimum. Manual Tags sizing keeps its existing behavior.

- Added a per-block Height behavior selector with Manual and Automatic modes when Adjustable height in statblock is enabled.
- Automatic mode measures intrinsic rendered content and recalculates the block's Grid rows when content changes, including longer Entries/Ability lists. It expands and contracts while preserving the configured minimum row count and pushing colliding blocks downward without changing their columns.
- Manual mode keeps the per-statblock resize grip and the existing note-local height override behavior. Existing Templates default to Manual for backward compatibility; switching a block to Automatic ignores its saved manual override without deleting it.
- Structural Sections, Rows and Tabs derive their required height from descendant blocks, so automatic child growth propagates through nested containers and tab panels.
- Repositioned nested and Tabs resize grips to the right edge. Tab container and tab-panel grips now use a more visible surface so they are easier to find and do not sit against the left-side text area.
- Added regression tests for content-to-Grid row measurement, minimum/maximum limits, Template Inspector mode selection, auto resizing, and Tab grip placement.
- Kept the plugin version at 0.8.1.

## Checkbox roll-reset visual synchronization

- Live Checkbox Fields now subscribe to the shared numeric Field runtime for updates to their own value.
- Automatic `Uncheck after roll` changes now immediately refresh every rendered instance of the same Checkbox Field, rather than only changing the stored data object while leaving stale checked controls on screen.
- The same subscription keeps duplicated Checkbox blocks synchronized when values change through another control or a formula-driven runtime update.
- Added regression coverage for runtime-driven checkbox updates after a roll.
- Kept the plugin version at 0.8.1.

## Post-Roll logical group presentation

- Preserved each Post-Roll rule's logical `groups` when building the native result presentation, instead of flattening every selected die into one list.
- The result window now renders each matching set, combination, sequence or other logical group independently, with a neutral group container and per-die status/classification styling.
- Kept ungrouped selected dice visible alongside logical groups and carried group membership through the shared result sanitizer.
- Added regression coverage confirming that four matching dice remain two distinct pairs in the presentation data.
- Kept Statblock Forge version at 0.8.1.

## Universal Post-Roll color semantics

- Applied consistent per-die colors in Forge's native roll result and Post-Roll breakdown for normal successes, critical successes, normal failures and critical failures.
- Added independent status markers for matched/grouped dice, consumed dice, protected classifications, modified classifications and filtered-out dice. Final outcome colors remain visually primary; status markers use separate borders/edges.
- Preserved each dice set's original border color by using translucent backgrounds, outlines and edge markers instead of replacing the dice color.
- Added a collapsed color legend to the native result modal.
- Named critical-outcome groups can optionally identify special variants: Messy/Bagunçado, Clean/Limpo and Bestial. These labels refine the generic critical-success/failure colors without hard-coding a game system.
- Kept the plugin version at 0.8.1.

## Matching-set-aware group expressions and colored outcomes

- Added the per-die `ruleGroupCount("matching-set-rule-id", "die-label")` helper. It counts labels inside the exact selected matching set containing the current die, allowing one contaminated pair to be distinguished from other clean pairs in the same roll.
- The helper is restricted to earlier Matching Sets rules and cannot be used in aggregate numeric expressions. It respects the selected matching-set grouping and label matching is case-insensitive for this helper.
- Added regression coverage for a real labeled d10 formula with one clean pair and one Hunger-contaminated pair, plus invalid rule-type references.
- The native Forge result dialog now colors clean critical dice green, messy critical pair dice amber, and bestial failure dice red, with matching colored badges and trace markers. Custom dice-set colors remain visible.
- Kept Statblock Forge version 0.8.1.

## Native Forge Post-Roll result presentation

- Wired Dice Field Post-Roll evaluation into Forge-native statblock rolls instead of limiting the visible summary to Dice Roll Together's shared-roll flow.
- The native path now loads the statblock's current bound Values, resolves displayed Number/Rating formulas and Table references, and evaluates the selected Dice Field's Groups and Rules against the exact rolled dice.
- For rolls executed by Forge's local engine, the existing Forge result modal now includes the Post-Roll successes, net total, dice consumption, critical classifications, and expandable per-Rule details including matched dice and per-die decisions.
- When Atlas executes the underlying native roll, Forge opens a companion Post-Roll summary without duplicating Atlas's base dice/result display. The summary uses Atlas's returned individual dice; when Atlas does not expose individual dice, Forge leaves the native Atlas result untouched rather than fabricating a Post-Roll evaluation.
- Kept the plugin version at 0.8.1.

## Post-Roll `fieldValue()` group-expression validation fix

- Fixed the Forge expression evaluator to resolve `fieldValue("field-key")` inside per-die Group membership expressions, matching the Dice Roll Together evaluator.
- Validation now supplies a safe numeric placeholder for referenced fields so valid expressions can be checked without requiring a live character snapshot in the editor.
- Runtime group evaluation and numeric rule-parameter evaluation both read the captured field-value snapshot supplied for the roll.
- Added a regression test using the reported V5-style expression with `die.label`, `groupCount`, prior `ruleResult` outputs, and `fieldValue("difficult")`.
- Kept the plugin version at 0.8.1.

## Template Editor layout and resizable sidebar

- Reorganized the Post-Roll editor to reduce simultaneous visual noise: group creation, each existing group editor, reusable presets, and built-in patterns are now separate disclosures.
- Split each Rule card into a compact identity row and a separate configuration/action row, keeping the rule type, ordering controls, and removal action grouped together.
- Added a draggable separator between the Template Editor sidebar and Canvas. The width is clamped to 220–560 px (and available layout space), supports keyboard adjustment with the arrow keys, and is saved in plugin settings for future editor sessions.
- The separator is hidden when the editor is too narrow for a side-by-side layout; the sidebar and Canvas switch to a stacked layout instead.
- Added a Portuguese translation for the group-creation disclosure.
- Kept the plugin version at 0.8.1.

## Post-Roll field references and individual Rule collapse

- Added `fieldValue("field-key")` to Post-Roll group membership expressions, numeric rule parameters, and numeric comparison thresholds.
- Field references are limited to existing Number and Rating Fields. The Forge validates references against the Template and captures their displayed numeric values when a Dice Field roll is prepared.
- The captured values are included in the trusted roll snapshot and evaluated by the GM, so later character-sheet changes do not retroactively alter an existing roll.
- Decimal Number/Rating values are supported for Post-Roll calculations while Dice Formula substitutions retain their existing safe-integer validation.
- Added independent Collapse/Expand controls to every Rule card. Each Rule retains its own collapsed state while the Rules section is expanded or collapsed.
- Kept the plugin version at 0.8.1.

## Post-Roll group expression reference guidance

- The membership-expression editor now lists the actual Rule IDs available in the current Dice Field and provides a Copy ID control for each one, including when an existing group expression is invalid and needs repair.
- Group validation now reports missing Rule IDs explicitly and explains that referenced rules must appear before every rule that uses the group, instead of showing only a generic invalid-group message.
- Preserved the existing expression language and evaluation behavior. Rule IDs such as `base-successes` in examples are placeholders; expressions must use IDs copied from the actual Rule cards.
- Documented that die-label comparisons are exact and case-sensitive.
- Kept the plugin version at 0.8.1.

# Statblock Forge 0.8.1

## Responsive Post-Roll editor layouts

- Changed Post-Roll layout breakpoints to respond to the width of the Post-Roll editor panel rather than the overall application viewport, so docked sidebars on wide desktops no longer keep cramped multi-column controls.
- Stacked rule toolbars, numeric inputs, preset controls, group creation/edit fields, aggregate inputs, and condition rows when the panel is narrow.
- Aligned checkbox labels and controls horizontally, and made classification checklists use the same responsive auto-fit layout as per-die outcome choices.
- Kept the Template data model, rule evaluation, and plugin version unchanged.

## Collapsible Post-Roll editor sections

- Added independent collapse controls for the named Groups and Rules sections in each Dice Field's Post-Roll editor.
- Each section shows its current item count and can be expanded without affecting the other section.
- Collapse state is kept in editor memory while the same Field is being edited; it is not written into Template data or the GM-approved Template fingerprint.
- Added English and Portuguese labels and accessible expanded/collapsed state on the controls.
- Kept the plugin version at 0.8.1.

## Formula limits

- Dice Formula now accepts up to 5,000 characters, matching the Number/Rating Formula limit. The editor and validation use the same shared limit.

## Counter preset editor

- Reorganized Counter row settings into a two-row responsive grid: Name and Maximum on the first row, Starts with and Recovery on the second.
- Gave the Name and Recovery controls more room, preventing labels and the Formula placeholder from being clipped in the narrow Template editor sidebar.
- Kept Independent pips and row actions below the settings, spanning the available width.

## Compatibility

- No Counter data format or runtime behavior changed. Existing Templates remain compatible.
- Dice Formula and Number Formula retain the shared 5,000-character limit introduced in the preceding source update.

## Dice Field Post-Roll Rules

- Added per-Dice-Field configuration for up to 12 post-roll rules.
- Added success counting, success/failure cancellation, matching sets, sum combinations, total-sum thresholds/raises, highest/lowest checks and ascending/descending sequences.
- Evaluations use final individual dice results, exclude rerolled/dropped/negative dice, and are included in the GM-approved Template identity.
- Dice Roll Together displays the GM-evaluated success summary and per-rule details in the Roll Log. Atlas's native roll display remains unchanged and shows the raw roll.
- Sum-combination evaluation searches for the maximum number of disjoint target-sum groups within a bounded safety budget.
- Kept the plugin version at 0.8.1.

## Pre-roll conditional Dice Formula groups

- Added ternary conditional expressions to Dice Fields: `condition ? diceFormulaWhenTrue : diceFormulaWhenFalse`.
- Evaluate conditions after resolving character Field references and before rolling, allowing a condition to select between complete dice groups with different labels and modifiers.
- Support arithmetic, comparison, equality and logical operators, parentheses, nested ternaries, and the safe numeric functions `floor`, `ceil`, `round`, `abs`, `min` and `max` inside conditions.
- Validate both branches before saving, including the branch not currently selected by the character values.
- Dice Roll Together independently selects the branch using GM-confirmed values from the trusted Template; a player cannot choose or override the branch.
- Preserve Forge 0.8.1 and DRT 0.2.5 version metadata.

## Gauge rendering fix

- Fixed a runtime scope error where the Gauge value display node was declared inside the Gauge setup block but referenced later by the shared Track renderer.
- The Gauge value node is now held in the enclosing Track-render scope, so Gauge statblocks render and update correctly for above, inside, and below value positions; hidden values remain absent.

## Inline Box and Counter performance

- Replaced global Field refreshes in the canonical statblock renderer with dependency-scoped notifications. Only changed Fields and transitive formula dependents are refreshed, and repeated callbacks are coalesced.
- Number Box controls retain their DOM nodes while the maximum is unchanged; clicks update state classes and accessibility attributes instead of recreating every Box and listener.
- Counter rows retain their DOM nodes while row structure is unchanged; ordinary clicks update only value text, button states, and pip states.
- Inline visual changes are optimistic and appear before Vault persistence completes. Writes are serialized, and a failed older write cannot roll back a newer click.
- Number Box and Counter interactions can continue while writes are queued; the latest optimistic value is preserved through persistence and rollback.

## 0.8.1 follow-up

- **Immediate multi-stage Box updates:** Tracks now subscribe to their stage metadata as well as the numeric active-box count, so changing a Box from one non-empty stage to another updates its color/state on the same click.


## Tags automatic height

- Tags blocks now reserve additional Grid rows when their values wrap beyond the configured height, estimating content for Chips, Bullets, Numbered and Comma presentations against the block width.
- Following blocks are repositioned below the expanded Tags block instead of being overlapped by hidden overflow.
- Editing a List Field used by Tags immediately recalculates sibling Grid placements after the optimistic value update; a failed save/rollback recalculates the layout again.
- The configured block height remains the minimum, so manually taller Tags blocks keep their existing size.
- Kept the plugin version at 0.8.1.

## Per-statblock Adjustable Height

- Added a per-block **Adjustable height in statblock** option in the Template Inspector. Enabled blocks show a vertical resize handle in the final statblock; drag to resize, or use the arrow keys for precise adjustments.
- Resized heights are stored on the individual statblock note, not in the shared Template, so separate statblocks can use different heights.
- Adjustable Height works with Dense Layout both enabled and disabled. The current visible arrangement is captured before applying note-local heights; resizing keeps every block in its current column and moves blocks downward only when a taller block creates a collision.
- Supports pointer, touch and keyboard adjustment, preserves automatically required content height (including Tags), and saves the new height after the interaction ends.


## Adjustable Height interaction fix

- The statblock sheet pan/zoom viewport no longer captures touch gestures that begin on an Adjustable Height handle, so dragging the handle reaches the resize controller instead of moving the sheet.
- Resize pointer tracking now listens in Document capture phase, preventing other bubbling handlers from swallowing drag events.
- Pointer distance is converted using the sheet's current rendered scale, so each visible Grid row remains one resize step at fitted or manual zoom levels.
- Enlarged the resize handle's touch target and raised its stacking order above block content.
- Preserved Dense/non-Dense anchor placement, note-local height persistence, and keyboard adjustments.

## Adjustable Height handle appearance

- Replaced the prominent arrow button with a minimal two-line grip that is barely visible at rest and becomes clearer on hover, keyboard focus, or active resize.
- Preserved the 2rem interactive hit target, touch gesture handling, keyboard controls, and accessible slider label; only the visual affordance changed.

### Adjustable block height — restore pushed blocks

- Fixed Grid collision placement so a block pushed downward by a temporary height increase keeps its original placement anchor. When the resized block becomes shorter, following blocks can reclaim their original rows instead of remaining at the temporary pushed position.
- Added regression coverage for the full expand → push → shrink → restore sequence in both Dense-origin and non-Dense layouts.

## Atlas-compatible Template Lookups

- Added reusable Template-level Lookup tables using Atlas' native top-level `lookups` format: each table maps exact input values to display text.
- Added a **Tools → Lookups** editor to create, rename and delete tables and entries. Renaming a table updates references in nested block Patterns and When Empty Fallbacks.
- Added the `{fieldKey|lookup:tableName}` Pattern filter to Title, Stat, Line and Text blocks. Unmapped values remain readable by falling back to the original Field value.
- Lookup Patterns refresh when their source Fields change. Tracked Number Fields resolve to their current value (not their maximum), and refresh when the current value or maximum changes.
- Preserved Lookup tables when importing Atlas templates and saving Forge templates. The data remains compatible with Atlas' native template shape.
- Kept the plugin version at 0.8.1.


## Forge-native computed Lookup Fields

- Added **Forge Lookup** to Text Field Properties. A Text Field can now derive its displayed value from another Field using ordered conditions; the first matching rule wins.
- Added exact and text conditions (`Equals`, `Does not equal`, `Contains`, `Is empty`, `Is not empty`) and numeric comparisons (`Greater than`, `Greater than or equal`, `Less than`, `Less than or equal`). Numeric thresholds accept Number Formulas and Field references.
- Added editable rule order, per-rule output text, and optional fallback text. A blank fallback displays the original source value.
- Computed Lookup Fields are read-only in statblocks, can be used as the source of another Forge Lookup, and refresh through the Field dependency graph when source or threshold Fields change.
- Tracked Number Fields use their current value (not their maximum) both as the Lookup source and when referenced by threshold Formulas; changes to current values or maximum Fields refresh the result.
- Stored the definitions in Forge layout metadata keyed by stable Field IDs, separate from Atlas-native Template Lookup tables. Renaming source Fields updates dependent references; deleting a depended-on Field is blocked until the dependency is removed.
- Kept the plugin version at 0.8.1.

## Forge Lookup — Condition Formula

- Added a per-rule **Condition Formula** mode alongside the existing simple comparison mode.
- Reused Forge's safe formula evaluator for arithmetic, comparisons, equality, logical `&&` / `||` / `!`, parentheses, modulo, safe numeric functions, and nested ternaries.
- Conditions can combine several Fields, for example `{currentFatigue} > 0 && {currentFatigue} < ({tier} + {power} + {will}) * 0.5`.
- Formula conditions refresh from calculated Number/Rating values and the current value of tracked Numbers. Checkbox, Selection, Counter, Box and Table references use the same formula-reference behavior as other Forge formulas where supported by the evaluator.
- Formula dependencies participate in the Field dependency graph, including explicit `{field}` / `@field` references and supported bare Field identifiers. Renaming or deleting depended-on Fields is handled by the existing reference maintenance protections.
- Invalid or unresolved formulas safely fail that rule instead of executing arbitrary code. Existing simple Lookup rules and saved Templates remain compatible.
- Kept the plugin version at 0.8.1.


## Reusable Post-Roll presets
- Add a Template-scoped library of up to 30 named Post-Roll presets in the Forge layout sidecar.
- Save the current Dice Field rules as a new preset, update a selected preset, apply a preset to another Dice Field, or delete it with confirmation.
- Presets preserve ordered rule IDs, consumption settings, and references to earlier rule outputs.
- Existing Templates without a preset library load with an empty library; no Template or plugin version bump is required.
- Preserve Statblock Forge version 0.8.1.

## Advanced Post-Roll group selection and decision trace
- Added optional maximum scoring-group limits and ordering controls to Matching Sets, Sum Combinations and Sequences. Available strategies: first encountered, last encountered, highest-value first and lowest-value first.
- Added a reorderable Critical Outcomes priority list for Critical Success, Critical Failure, Success and Failure. When no custom priority is saved, the original priority is preserved.
- Post-Roll results now include a per-die decision trace with classification, grouping, filter/selection reason and consumption state; the trace is displayed in the Dice Roll Together Roll Log.
- Rule order, optional consumption and previous-rule result references continue to apply. Group limits can also reference numeric output from an earlier rule.
- Existing Templates and presets without the new optional settings remain compatible; no data migration or version bump is required.
- Preserve Statblock Forge version 0.8.1.

## Dynamic named Post-Roll groups

- Named dice groups can now include result-based membership conditions in addition to die size, name and label filters.
- Result conditions support one or more numeric comparisons combined with AND/OR, up to eight clauses per group.
- A group can be defined by a result condition alone, without a static die identity filter.
- Group membership is evaluated against each die's final rolled value. Rule-level filters are intersected with group membership; consuming a die remains global across overlapping groups.
- The Roll Log distinguishes dice excluded by static group filters from dice excluded by the dynamic result condition.
- Existing static named groups and saved Post-Roll presets remain compatible; no Template migration is required.

## Post-Roll groups derived from earlier rules

- Named Dice Groups can derive membership from a prior rule's selected dice, unselected dice within that rule's scope, or individual trace outcomes such as Critical Success, Success, Failure, Grouped and Neutral.
- Groups can be gated by the aggregate signed result of an earlier rule, using a configurable comparison.
- The group editor exposes the source rule and membership mode, with outcome and aggregate-condition settings where applicable.
- Group sources may reference only rules earlier than every rule using that group. Self/forward references and cycles are rejected; the editor filters unavailable group references and blocks deletion of a referenced source rule.
- Derived membership composes with static die identity filters and result conditions. Rule-level filters apply afterward; consumption remains a separate global operation across overlapping groups.
- Existing Templates and presets without a group source remain compatible; no migration or version bump is required.
- Preserve Statblock Forge version 0.8.1.

## Post-Roll group-wide statistics and set operations

- Added `groupCount`, `groupSum`, `groupAvg` / `groupAverage`, `groupMedian`, `groupMin`, `groupMax` and `groupContains` to safe group membership expressions.
- Added group intersection, union, difference and symmetric-difference count helpers, plus intersection/union/difference sum helpers.
- Group aggregates are lazily evaluated against the currently available dice at the current rule position. Dice consumed by earlier rules are therefore excluded from later group statistics.
- Named-group expression references now participate in dependency validation and cycle detection, including dependencies introduced through nested group references.
- The editor help now documents group-wide and set-operation functions in English and Brazilian Portuguese. Existing group expressions and Templates remain compatible.
- Kept Statblock Forge version 0.8.1.


## Calculated Post-Roll numeric inputs

- Numeric rule parameters and comparison thresholds can now use fixed values, earlier rule results, or safe arithmetic formulas.
- Formulas can reference earlier signed rule outputs and current named-group statistics/set operations, including `groupCount`, `groupSum`, `groupAvg`, `groupMedian`, `groupMin`, `groupMax`, intersections, unions and differences.
- Formula inputs are available for success scoring, cancellation values, matching-set sizes/faces, combination targets, thresholds, step sizes, group caps, sequence lengths and outcome scoring. Structural quantities such as set size, sequence length and group caps must resolve to whole numbers; score values and thresholds may be fractional.
- The editor provides a multiline formula input and validates the expression before committing it. Missing groups, forward rule references, per-die-only helpers and dependency cycles are rejected.
- Existing numeric values and `{ ruleResult }` inputs remain compatible; no Template migration or version bump is required.

## Post-Roll result modifiers

- Added a Result Modifier rule type to the Dice Field editor with add, subtract, multiply, divide, set, minimum and maximum operations against an earlier rule result.
- Modifier amounts accept fixed values, earlier signed rule results and safe formulas; decimal values are supported.
- Added conversion between critical-success, success, failure and critical-failure classifications on an earlier Critical Outcomes rule, with a configurable number of dice to convert.
- Modifiers can be gated by AND/OR conditions against the target's current score, including thresholds calculated from earlier rule results and named-group expressions. Outcome conversion supports per-die value conditions and deterministic selection by roll order or value. Multiple modifiers execute in Template order. Later rules read the target's adjusted result, while each modifier contributes only its delta to the combined total.
- Modifiers do not consume dice, alter rolled values or rewrite an earlier rule's consumption state. Conversion recalculates the category totals and score while preserving die indexes.
- The Roll Log keeps the target's original score, ordered before/after changes and updated per-die classification trace.
- Invalid targets, forward references, unsupported scopes, division by zero and unavailable conversions are rejected or safely skipped. Existing Templates remain compatible; no data migration or version bump is required.
- Preserved Statblock Forge version 0.8.1.


## Post-Roll result control effects
- Added **Cancel Result**, which sets an earlier result to zero and prevents later modifiers from reviving that target. Unrelated rules continue to run.
- Added **Replace Classifications** for bulk replacement of eligible outcome categories, with optional limits, per-die filters and deterministic candidate ordering.
- Added **Protect Classifications** to lock selected outcome categories against all later conversions and replacements, optionally filtered by rolled value.
- Added explicit classification priority (-100 to 100). Higher-priority changes override lower-priority changes; lower-priority changes are skipped. Equal-priority conflicts for the same source category preserve the earlier change, while an intentional chain can continue from the classification produced by the previous step.
- Exposed cancellation, protection and priority controls in the Dice Field editor; DRT Roll Log includes the resulting per-die audit.
- Preserve Statblock Forge version 0.8.1.

## Classification-aware named-group formulas
- Added `groupOutcomeCount(groupId, ruleId, outcome)` to count the dice in a named group currently carrying a selected classification from an earlier Critical Outcomes rule.
- Added `groupOutcomeScore(groupId, ruleId)` to total the signed per-die scoring contribution for that group's current classifications, including prior conversions and replacements.
- Group-derived membership and classification-aware aggregates observe the updated per-die trace after each modifier in pipeline order. These formula helpers use the active available pool at their evaluation point and require a valid earlier Critical Outcomes reference.
- The trusted Template validator rejects unknown groups, forward references and references to rules that do not produce per-die classifications. Existing Templates and presets remain compatible; no migration is required.
- Preserve Statblock Forge version 0.8.1.

## Post-Roll Template persistence and compatibility verification

- Added end-to-end `.forgetemplate` save/reopen coverage for Dice Field rules, named groups and Template-scoped reusable presets, including classification conversions and calculated modifier inputs.
- Verified that the trusted GM execution contract forwards the exact rule and group definitions and includes them in its execution fingerprint.
- Invalid Post-Roll configurations are rejected before they can enter the trusted execution contract.
- Legacy `.atlastemplate` imports without Post-Roll fields remain untouched and valid; older Templates and presets without optional Post-Roll properties remain compatible.
- No Template format, API version or plugin version bump is required.
- Preserve Statblock Forge version 0.8.1.


## Template renderer initialization fix

- Fixed a temporal-dead-zone runtime error when opening Templates containing a Text block linked to a Forge Lookup Field. The renderer now resolves whether the Field is computed before configuring the block heading's inline-edit behavior.
- Added a regression test to ensure the Lookup state is initialized before the heading renderer reads it.
- Preserved Statblock Forge version 0.8.1 and existing Template data formats.


## Responsive Post-Roll outcome selector layout

- Reworked the per-die outcome selector so its options use an auto-fitting grid based on the available panel width rather than the overall viewport width.
- Narrow sidebars now stack options in a readable single column; wider panels add columns only when each option has enough room.
- Labels and checkboxes now share a compact, aligned row, preventing long outcome names from wrapping into narrow vertical text columns.
- Preserved Statblock Forge version 0.8.1 and all existing Template data.

## Post-Roll reference ID visibility

- Displayed each named Group ID and Rule ID in the Post-Roll editor, with a dedicated Copy ID action.
- Added clipboard support with a fallback for environments where the Clipboard API is unavailable, plus success/failure feedback and accessible labels.
- Formula helpers now list the exact IDs of available groups and earlier rules, making `groupSum("group-id")` and `ruleResult("rule-id")` references configurable without inspecting Template JSON.
- Kept ID controls readable in narrow editor sidebars and preserved existing Template IDs and data formats.
- Preserved Statblock Forge version 0.8.1.

### Bug fix — Post-Roll field editor initialization
- Imported the shared `isRecord` guard used when listing Post-Roll rule definitions for the field editor. This prevents a runtime `ReferenceError` when opening numeric/rating formula settings or the Post-Roll group expression editor.


## Post-Roll multiline expression support

- Updated the safe-expression validators to accept normal whitespace formatting, including LF/CRLF line breaks and tabs, in group membership and numeric expressions.
- Kept rejection of non-whitespace control characters, unsafe syntax, missing references and forward rule dependencies.
- Added regression coverage for multiline membership expressions combining per-die values, named-group aggregates, earlier Rule results and `fieldValue()` snapshots.
- Preserved Statblock Forge version 0.8.1 and existing Template data.


## Post-Roll editor clarity

- Reference IDs for Groups, Rules, and numeric Fields are collapsed by default and can be expanded when needed.
- Group cards show an explicit saved-in-editor state and switch to an unsaved-edits indicator as soon as a group is changed.
- Saving a group applies it to the current Template draft; the main Template Save action remains required to write the file.


### Post-Roll result presentation

- Shared Dice Roll Together results now preserve the host-evaluated Post-Roll summary when they are presented in the originating Forge window.
- The result dialog displays Post-Roll successes, net result, critical-outcome indicators, and an expandable Rule breakdown. Individual Rule details include their output, matched dice, classification counts, and applied modifications.
- Post-Roll presentation payloads are bounded and validated before they are passed to the result dialog.

## When Empty and Checkbox roll behavior

- Fixed When Empty fallback overlays so empty editable Fields can still be opened for editing instead of being permanently obscured by the fallback.
- Track blocks using Boxes or Gauges keep their interactive controls mounted while the fallback is shown as a compact hint. When Empty evaluates both the current tracked value and a separately referenced maximum Field; numeric zero remains a valid value.
- Checkbox Fields can treat an entirely unchecked option set as empty for When Empty visibility. Selecting any option hides the fallback.
- Added the Checkbox Field option **Uncheck after roll**. When enabled, selected options are cleared after a successful roll whose formula references that Checkbox Field, directly or through a Number/Rating formula dependency. Unrelated Checkbox Fields are untouched.
- Roll-triggered clearing uses the statblock's normal persisted value-update path and is skipped in Template previews.
- Preserved Statblock Forge version 0.8.1 and existing Template compatibility; the new Checkbox behavior is opt-in.


### Checkbox roll-reset dependency detection fix

- Fixed automatic Checkbox clearing when the rendered dice link contains a formula whose Field references have already been resolved into numeric values.
- Roll-reset dependency discovery now starts from the originating Dice Field key and follows that Field's saved formula dependencies, including indirect Number/Rating dependencies, instead of relying only on the rendered link text.
- Static/generated roll links without an originating Dice Field continue to use formula-reference discovery.
- Added regression tests for resolved link formulas and direct Checkbox references.
- Preserved Statblock Forge version 0.8.1 and existing Template data.

### Post-Roll numeric values from When Empty fallbacks

- Fixed native Post-Roll expressions ignoring numeric values currently shown by an active When Empty fallback. `fieldValue("...")` now receives that visible numeric fallback when the block unambiguously represents one Number/Rating Field.
- Supports direct Stat/Field bindings, formula-backed Number/Rating Fields, tracked Gauge/Boxes blocks, nested sections and tab contents, and simple fallback Patterns that expand to a numeric value.
- Text-only fallbacks and ambiguous multi-Field fallbacks remain presentation-only and are not coerced into numeric values.
- The fallback is used only in the read-only Post-Roll value snapshot; no statblock data is mutated or persisted.
- Added regression coverage proving that a group condition and its visual classification can use a numeric When Empty fallback.
- Preserved Statblock Forge version 0.8.1 and existing Template data.

### Detailed Post-Roll Rules documentation

- Added a full Post-Roll Rules reference in Portuguese (Brazil) and English to the downloadable documentation bundle.
- Documented all supported rule types, ordered evaluation, dice consumption, filters, named groups, source clauses, safe expressions, numeric inputs, group aggregates, visual classifications and priority, result modifiers, outcome conversions/protection, reusable presets, result traces, limits, examples, and troubleshooting.
- Added the new reference to both documentation indexes and increased the downloadable note count from 35 to 36.
- Added regression tests to validate both language bundles, note links, and the documented rule/expression API.


### Detailed Compendium documentation

- Added a comprehensive Compendium reference in Portuguese (Brazil) and English to the downloadable documentation bundle.
- Documented supported collection Field types (Entries, List, Pairs, and Spells), per-Field storage and stable Field identity, categories and search, item data shapes, Ability Parts, compatible-library sharing, insertion as independent statblock copies, Entries usage tracking, editing/deletion behavior, type changes, troubleshooting, and examples.
- Added the new reference as Part 6 in both documentation indexes; the downloadable documentation bundle now contains 37 notes.
- Added regression tests for both language guides, index links, supported types, sharing rules, insertion-copy semantics, storage and troubleshooting topics.
- Preserved Statblock Forge version 0.8.1 and existing Template formats.
