---
title: Statblock Forge — Post-Roll Rules
aliases:
  - Post-Roll Rules
  - Dice Post-Roll
  - Post-Roll Processing
tags:
  - statblock-forge
  - documentation/rolls
  - documentation/advanced-features
part: 5
forge-version: 0.9.6
---

# Post-Roll Rules

**Post-Roll Rules** are a processing pipeline attached to a **Dice** Field. They run after the Dice Formula has been resolved and rolled. They can count successes, cancel successes with failures, find matching sets and sum combinations, detect sequences, classify individual dice, modify earlier rule results, and build reusable named subsets of a roll.

The system is intentionally **agnostic to any particular RPG**. It does not assume a d20, Storyteller, successes on 6+, criticals on 10, Hunger dice, or any specific terminology. The Template author defines thresholds, weights, labels, colors, and membership logic.

> [!important] What Post-Roll does not do
> Post-Roll does not rewrite the original Dice Formula, roll dice again, or automatically modify ordinary character Field Values. It interprets an already completed roll. Its results belong to that roll; editing and saving Post-Roll configuration changes the Template, not the character's normal Field Values.

## 1. Where to configure it

1. Open a Template in the Statblock Forge editor.
2. Open the definition of the **Dice** Field whose result you want to process.
3. Find **Post-Roll Rules**.
4. Add rules, configure their parameters, and create named groups when needed.
5. Save the Template and test a roll on a statblock created from it.

Rules belong to the **Dice Field**, not to the visual block that displays it. Two Dice Fields in the same Template can have different Post-Roll configurations. A roll originating from another Dice Field does not inherit these rules.

Rules and groups are stored on the Field definition:

```json
{
  "key": "attack_roll",
  "label": "Attack",
  "type": "dice",
  "diceFormula": "2d10",
  "postRollGroups": [],
  "postRollRules": []
}
```

`key` identifies the Field within the Template; `label` is display text. Rule IDs and group IDs are separate stable identifiers used by references and expressions.

## 2. Mental model: an ordered pipeline

Rules are evaluated from top to bottom. Each rule receives the dice still available at that point, calculates its output, and makes that output available to later rules.

```text
Dice Field formula
        ↓
Original roll result
        ↓
Remove ineligible dice
        ↓
Rule 1 ── result, selection, groups, trace
        ↓       └── may consume dice
Rule 2 ── may read Rule 1
        ↓       └── may consume dice
Rule 3 ── may read Rules 1 and 2
        ↓
Modifiers applied to earlier rule results
        ↓
Net result and presentation
```

### 2.1 Eligible dice

Before Rule 1, Forge includes dice that:

- have a finite numeric value;
- are not marked `rerolled`;
- are not marked `dropped`;
- are not negative dice (`negative`).

Ineligible dice do not enter the normal Post-Roll pipeline. Internal indexes still refer to positions in the original complete roll, so indexes can contain gaps when dice were dropped or rerolled.

### 2.2 Rule order and dependencies

The order of the `postRollRules` array matters:

- A rule may reference only rules that appear **before it**.
- It cannot reference a later rule or itself.
- A `result-modifier` may target only an earlier rule that is not another `result-modifier`.
- References use the **rule ID**, never the display name or visual list position.

Use the editor's Copy ID controls to insert the correct reference. Renaming a group's display name does not break expressions that refer to its ID. Changing the ID requires updating every reference to it.

### 2.3 Consume dice

When **Consume dice** is enabled, dice selected by that rule are removed from the available pool before the next rule runs.

- Off: the rule calculates its result, but selected dice remain available.
- On: selected dice are removed from the pipeline and cannot be selected by later rules.

Consumption is global to the pipeline, not local to one group. A consumed die is unavailable to every later rule/group, even if it belonged to several groups.

> [!warning] Consumption changes what later rules can see
> If an early success rule consumes every die above a threshold, a later critical, pair, or sequence rule cannot inspect those dice. For analysis-only or visual rules, leave **Consume dice** off unless the removal is intentional.

### 2.4 Final result

Each rule produces a numeric `successes` value. Counting and grouping rules generally add positive values; cancellation and outcome rules can add penalties. The pipeline accumulates a signed total and clamps final successes to zero:

```text
netSuccesses = sum of signed rule outputs
successes    = max(0, netSuccesses)
```

The signed net total can be negative, but final successes cannot be below zero. A `result-modifier` changes its target rule's result; the difference between the old and new result is recorded on the modifier step.

## 3. Common rule controls

Not every rule type exposes every control, but these controls are shared where applicable.

| Control | Meaning |
|---|---|
| **Rule ID** | Technical identifier, unique within the Dice Field, used by formulas, groups, and modifiers. Not the display name. |
| **Rule type** | Mechanic to execute: count, cancel, group, combine, total, extreme, sequence, outcomes, or modifier. |
| **Consume dice** | Removes selected dice from the pool available to subsequent rules. |
| **Dice group** | Restricts the rule to members of a named group. When omitted, the rule sees the entire available pool. |
| **Die filter** | Adds local filters. When a group is also selected, filters are intersected. |
| **Visual classification** | Assigns a custom label and color to dice selected by the rule. It does not change the numeric result. |

Each Dice Field supports up to **12 rules** and **8 named groups**. Rule/group IDs are 1–40 characters using letters, numbers, `_`, and `-`. IDs must be unique within their collection.

### 3.1 Die filters

Filters restrict dice by identity or rolled value:

| Property | Effect |
|---|---|
| **Minimum value** | Includes results greater than or equal to the minimum. |
| **Maximum value** | Includes results less than or equal to the maximum. |
| **Die sides** | Includes dice whose face count (`RolledDie.max`) is in the list, e.g. `6`, `8`, `10`, `20`, `100`. |
| **Die names** | Includes dice whose name or notation matches exactly, case-insensitively, e.g. `d10`. |
| **Die labels** | Includes dice whose label matches exactly, case-insensitively. Labels are useful for pools with different die categories. |

Value bounds are integers from `-100000` to `100000`; minimum cannot exceed maximum. Each sides/name/label list supports up to 16 unique entries. Names and labels are limited to 40 characters per entry.

Group filters and rule filters are cumulative. If a group contains dice labelled `fire` and `ice`, and the rule's **Die labels** filter is `fire`, only `fire` dice from that group are evaluated.

## 4. Rule types

### 4.1 Count successes (`success-count`)

Tests each die against one condition and adds a configured amount for every matching die.

| Property | Description |
|---|---|
| **When** | Condition applied to each die's rolled value. |
| **Successes per die** | Amount added for each matching die. Accepts `1`–`1000` or a dynamic numeric input. |

Example: on a d10 pool, each result of 7 or higher is one success:

```json
{
  "id": "successes",
  "type": "success-count",
  "consumeDice": false,
  "when": { "operator": ">=", "value": 7 },
  "successesPerDie": 1
}
```

If three dice meet the condition, the rule returns `3`. Its `selectedDiceIndices` contains those dice, and `dieTrace` marks each die `matched` or `not-matched`.

### 4.2 Successes and failures (`cancel-successes`)

Counts successes and failures independently, then calculates a net result:

```text
(success dice × successesPerSuccess)
− (failure dice × cancelsPerFailure)
```

| Property | Description |
|---|---|
| **Success when** | Condition for a die to count as a success. |
| **Failure when** | Condition for a die to cancel successes. |
| **Successes per success** | Weight of each success die. |
| **Cancels per failure** | Amount cancelled by each failure die. |

Both conditions are evaluated independently. A die may match both and count on both sides. Its trace becomes `success-and-failure`. The physical die is selected once and, when `consumeDice` is on, consumed once.

Example: each result `>= 6` adds one; each `1` cancels one:

```json
{
  "id": "success-cancel",
  "type": "cancel-successes",
  "consumeDice": false,
  "successWhen": { "operator": ">=", "value": 6 },
  "failureWhen": { "operator": "=", "value": 1 },
  "successesPerSuccess": 1,
  "cancelsPerFailure": 1
}
```

### 4.3 Matching sets (`matching-sets`)

Groups dice that show exactly the same value. This is the rule for pairs, triples, and larger matching sets.

| Property | Description |
|---|---|
| **Dice per set (`matchSize`)** | Number of equal dice required for a set. Integer `2`–`20`. |
| **Matching face (`face`)** | A specific rolled value to match. `null` means any repeated value. |
| **Successes per set** | Amount added for each complete set. |
| **Selection** | Chooses the first or last dice in original roll order when equal values are duplicated. |
| **Maximum groups** | Limits how many complete sets score. Omitted means all sets. |
| **Group order** | Determines which complete sets are preferred when capped. |

Example: pairs of any value:

```json
{
  "id": "pairs",
  "type": "matching-sets",
  "consumeDice": false,
  "matchSize": 2,
  "face": null,
  "successesPerSet": 1,
  "selection": "first-rolled"
}
```

For results `4, 4, 4, 9, 9`, the rule finds one pair of `4` and one pair of `9`; the third `4` remains unpaired. Sets are disjoint: one die cannot belong to two sets produced by this rule.

`face: 10` limits matching to dice showing `10`. `face: null` groups any equal face values, even across dice with different face counts; use **Die sides** if you need to separate d6 from d10.

`selection` chooses which copies of a duplicate value are used: `first-rolled` (default) or `last-rolled`. `groupOrder` orders complete sets: `first-rolled`, `last-rolled`, `highest-value`, or `lowest-value`. If `maxGroups` is lower than the number found, only the first sets in that order are selected and scored.

### 4.4 Dice combinations by sum (`sum-combination`)

Finds **non-overlapping** subsets whose values add up to an exact target. Use this when a group is defined by a sum rather than equal faces or a sequence.

| Property | Description |
|---|---|
| **Target sum** | Exact sum required for each combination. `1`–`100000`. |
| **Successes per group** | Amount granted for each combination found. |
| **Selection** | Optimization objective: `max-groups`, `fewest-dice`, `most-dice`, `highest-values`, or `lowest-values`. |
| **Maximum groups** | Caps the number of scored combinations. |
| **Group order** | Orders found groups before applying the cap. |
| **Search budget** | Maximum search nodes. `100`–`500000`; default `50000`. |

Only positive dice whose values are less than or equal to the target can participate. Zero, negative, or above-target values are ignored by this rule even if eligible for other rule types.

`max-groups` maximizes the number of combinations. The other options break ties when the group count is equal: use fewer dice, use more dice, prefer larger values, or prefer smaller values. Selected groups do not overlap.

The search has a budget to prevent large pools from blocking the interface. If the budget is reached before the solution is proven optimal, Forge returns the best solution found so far and sets `searchStats.optimal` to `false`. The Roll Log can indicate that the search was not optimal. A larger budget may improve the result but increases processing cost.

### 4.5 Total sum / raises (`total-threshold`)

Adds all dice that pass the filters and awards points for an initial threshold and additional steps:

```text
if total < target:
    result = 0
else:
    steps = 1 + floor((total - target) / step)
    result = steps × successesPerStep
```

| Property | Description |
|---|---|
| **Initial threshold (`target`)** | Minimum total required for the first step. `0`–`100000`. |
| **Raise step (`step`)** | Interval for each additional step; must be greater than zero. |
| **Successes per step** | Points awarded for each complete step. |

Example: `target = 10`, `step = 4`, `successesPerStep = 1`:

| Dice total | Result |
|---:|---:|
| 9 | 0 |
| 10 | 1 |
| 13 | 1 |
| 14 | 2 |
| 18 | 3 |

Every considered die contributes to the sum. The rule's logical group contains those dice even if the threshold is not reached; however, `selectedDiceIndices` contains dice only when at least one step is reached. Contributing to a total and being selected as a success are different concepts.

### 4.6 Highest or lowest die (`highest-lowest`)

Picks one die—the highest or lowest among the dice available after filters—and tests its value against a condition.

| Property | Description |
|---|---|
| **Pick** | `highest` or `lowest`. |
| **When** | Condition applied only to the chosen die. |
| **Successes** | Amount awarded if the chosen die matches. |

On a tie, the first die in original roll order wins because the comparison is strict. If the condition fails, no die is selected and the rule returns zero. If it passes, only the selected extreme die is selected.

### 4.7 Number sequences (`sequence`)

Finds disjoint groups of consecutive numeric results, in ascending or descending order.

| Property | Description |
|---|---|
| **Sequence length** | Number of consecutive values required. Integer `2`–`20`. |
| **Direction** | `ascending` or `descending`. |
| **Successes per sequence** | Points awarded for each complete sequence. |
| **Selection** | Chooses the first or last rolled occurrence of a duplicated value. |
| **Maximum groups** | Limits how many sequences score. |
| **Group order** | Orders sequences before applying the cap. |

An ascending sequence of length `3` requires `n`, `n+1`, and `n+2`. A die must exist for each required value; a suitable sum or distance between endpoints is not enough. A sequence uses at most one die for each required value, and selected sequences do not overlap.

`selection` decides which die is used when one value is duplicated. `groupOrder` orders the resulting sequences before `maxGroups` is applied.

### 4.8 Critical successes and failures (`critical-outcomes`)

Classifies each die into one of four outcomes or neutral:

- `critical-success`
- `success`
- `failure`
- `critical-failure`
- `neutral` (when no condition matches)

Each category has a condition and a weight:

| Field | Meaning |
|---|---|
| **Critical success when** | Condition for critical success. |
| **Success when** | Condition for normal success. |
| **Failure when** | Condition for normal failure. |
| **Critical failure when** | Condition for critical failure. |
| **Critical successes per die** | Points added per critical-success die. |
| **Successes per die** | Points added per normal-success die. |
| **Failure penalty per die** | Penalty subtracted per failure die. |
| **Critical failure penalty per die** | Penalty subtracted per critical-failure die. |
| **Outcome priority** | Precedence when multiple conditions match one die. |

Weights accept `0`–`1000`. A zero weight does **not** disable classification: the die still receives an outcome in the trace, can be used by groups, and can receive a visual classification; it simply adds or subtracts no points.

Default outcome order is `critical-success`, `critical-failure`, `success`, `failure`. If more than one condition matches a die, the first category in the priority list wins. Each die receives at most one category from this rule. Priority is an ordered list of categories, not a number.

Example of a simple d10 scale:

```json
{
  "id": "outcomes",
  "type": "critical-outcomes",
  "consumeDice": false,
  "criticalSuccessWhen": { "operator": "=", "value": 10 },
  "successWhen": { "operator": ">=", "value": 7 },
  "failureWhen": { "operator": "<=", "value": 3 },
  "criticalFailureWhen": { "operator": "=", "value": 1 },
  "criticalSuccessesPerDie": 2,
  "successesPerDie": 1,
  "failurePenaltyPerDie": 1,
  "criticalFailurePenaltyPerDie": 2
}
```

Here, a `1` also matches `failureWhen`, but `critical-failure` wins under the default priority. Changing the priority list changes which category wins when conditions overlap.

### 4.9 Result modifier (`result-modifier`)

A `result-modifier` does not evaluate an independent dice pool. It targets an earlier rule and modifies that rule's numeric result or die classifications. It cannot have **Consume dice**, a group, a local die filter, or its own **Visual classification**.

The target must be an earlier rule that is not another result modifier.

#### Numeric modifiers

| Operation | Effect |
|---|---|
| `add` | Adds the operand to the current result. |
| `subtract` | Subtracts the operand. |
| `multiply` | Multiplies the result by the operand. |
| `divide` | Divides by the operand; division by zero is rejected. |
| `set` | Replaces the result with the operand. |
| `minimum` | Enforces a floor: final result = greater of current value and operand. |
| `maximum` | Enforces a cap: final result = lesser of current value and operand. |
| `cancel-result` | Sets the target result to zero and prevents later modifications to that target. |

The operand can be fixed, read from an earlier rule result, or calculated as a numeric expression. An optional `when` condition tests the target's current result before applying the modification. If it does not match, the modifier is skipped.

Example: enforce at least one success when a `success-count` rule already has a positive result:

```json
{
  "id": "minimum-success",
  "type": "result-modifier",
  "targetRuleId": "successes",
  "operation": "minimum",
  "value": 1,
  "when": { "operator": ">", "value": 0 }
}
```

The result detail records the previous value, new value, and modifying rule. The difference between the old and new values enters the pipeline net total, so the original result is not counted twice. After this modifier, `ruleResult("successes")` returns the updated result. A modified result is bounded to an absolute value of `10,000,000` and rounded to six decimal places.

#### Outcome modifiers

`convert-outcomes`, `replace-outcomes`, and `protect-outcomes` require a `critical-outcomes` target.

**Convert outcomes** converts a configured number of dice from one category to another. It requires different `fromOutcome` and `toOutcome` categories and an integer `count` from `1` to `500`. Optional `when` tests the target's aggregate result; `dieWhen` filters by rolled value; `selection` orders candidates (first/last rolled, highest value, lowest value); `priority` ranges from `-100` to `100`.

**Replace outcomes** works like `convert-outcomes`, but `count` is optional. When omitted, it attempts to replace every eligible die that matches the source category.

**Protect outcomes** marks selected categories as protected against later conversions/replacements. It can filter dice using `dieWhen` and test the target's aggregate result using `when`. It requires one or more of `critical-success`, `success`, `failure`, and `critical-failure`.

Protected classifications cannot be changed by later modifiers. For unprotected conversions, a higher priority can override an earlier classification. On a tie, the earlier conversion is preserved; for the same source category, equal priority is allowed, but changing a die already converted from a different source requires a strictly higher priority.

> [!note] Three different properties named “priority”
> 1. `critical-outcomes.priority`: **category order** when initially classifying a die.
> 2. `result-modifier.priority`: numeric priority for outcome conversion/replacement.
> 3. `visualClassification.priority`: numeric priority for choosing the **visual label/color** when multiple classifications target one die.
>
> They are separate and do not change one another.

## 5. Named groups

A **named group** is a reusable subset of the dice in a roll. A rule can be limited to a group, and expressions can query its count, sum, average, median, minimum, maximum, and intersections with other groups.

Each Dice Field supports up to **8 groups**. A group has:

| Property | Description |
|---|---|
| **ID** | Technical identifier used by expressions. |
| **Name** | Display name, up to 40 characters and unique case-insensitively. |
| **Filter** | Static dice filter. |
| **Result condition** | Dynamic condition evaluated for each rolled value. |
| **Source** | Membership derived from an earlier rule or another group. |
| **Expression** | Boolean expression evaluated individually for each die. |

At least one of `filter`, `resultCondition`, `source`, or `expression` must constrain the group. An empty filter (`{}`) is valid when another dynamic property is configured.

### 5.1 How group criteria combine

When multiple properties are configured, all must pass. The overall logic is **AND**:

```text
currently available dice
  → Filter
  → Source
  → Result condition
  → Expression
  = group members
```

A rule using `groupId` receives only dice that pass every group criterion, plus the rule's own local `dieFilter`. Groups are evaluated against dice available at the moment the rule runs. A die consumed by an earlier rule will not reappear in a group used by a later rule.

### 5.2 Result condition

`resultCondition` is a comparison or a group of comparisons against each die's rolled value. Operators are `=`, `<`, `<=`, `>`, and `>=`. Combine 2–8 comparisons using `all` (every comparison must be true) or `any` (at least one must be true).

Example: include results from 5 through 8:

```json
{
  "join": "all",
  "conditions": [
    { "operator": ">=", "value": 5 },
    { "operator": "<=", "value": 8 }
  ]
}
```

### 5.3 Source: groups derived from rules and groups

`source` can be one clause, a group reference, or a tree of `all`/`any` clauses.

| Clause mode | Include a die when… |
|---|---|
| `selected` | The earlier rule selected that die. |
| `not-selected` | The die was inside the earlier rule's scope but was not selected. |
| `die-outcome` | The earlier rule's trace assigned one of the listed outcomes to that die. |
| `rule-result` | The die was in the rule's scope and the rule's aggregate result satisfies the condition. |

Example: select dice classified as failure by an earlier outcomes rule:

```json
{
  "ruleId": "outcomes",
  "mode": "die-outcome",
  "outcomes": ["failure", "critical-failure"]
}
```

Example: combine two sources using AND:

```json
{
  "join": "all",
  "clauses": [
    { "ruleId": "successes", "mode": "selected" },
    { "groupId": "red-dice" }
  ]
}
```

This includes dice selected by `successes` **and** belonging to `red-dice`. Use `any` to include dice matching either source. Source trees can nest, subject to limits: maximum depth `4`, up to `32` nodes, and 2–8 clauses in each composite node. Cycles between groups are rejected.

### 5.4 Expression: per-die membership

A group expression is evaluated once for each candidate die. It must return `true` or `false`.

Example: group all results of 10 labelled `hunger`:

```text
die.value == 10 && die.label == "hunger"
```

Example: dice selected by an earlier rule that also belong to another group:

```text
ruleSelected("successes") && groupContains("special-dice")
```

Group membership expressions cannot use `groupOutcomeCount` or `groupOutcomeScore`; those helpers are intended for aggregate numeric inputs. Rule references must point to earlier rules.

### 5.5 Groups can overlap

A die may belong to multiple groups. This is allowed and useful for composite classification. Consumption is not independent per group: consuming a die in one rule removes it from the entire pipeline.

## 6. Post-Roll expression language

Forge uses its own arithmetic/boolean interpreter with an explicit function allowlist. It is not JavaScript and does not execute arbitrary code. There is no `window` access, global object access, assignment, loops, arbitrary calls, or unrestricted property navigation.

There are two important contexts:

1. **Group membership expression:** evaluated for each die, so it has access to `die.*`, `ruleSelected`, `ruleOutcome`, `ruleGroupCount`, and `groupContains`.
2. **Dynamic numeric input:** calculated once as an aggregate number, without a current die. It can query rule results, numeric Fields, and group statistics, but cannot use per-die variables/helpers.

Expressions accept up to **500 characters** and **256 tokens**. Intermediate values must be finite and their absolute value cannot exceed `1,000,000,000`. The final numeric input must also satisfy its parameter's required range.

### 6.1 Literals and operators

| Category | Syntax |
|---|---|
| Numbers | `10`, `2.5`, `.5` |
| Booleans | `true`, `false` |
| Strings | `"hunger"` or `'hunger'` |
| Parentheses | `(a + b) * 2` |
| Unary | `+a`, `-a`, `!a` |
| Arithmetic | `+`, `-`, `*`, `/`, `%` |
| Comparison | `>`, `>=`, `<`, `<=` |
| Strict equality | `==`, `!=` |
| Logic | `&&`, `||` |
| Conditional | `condition ? whenTrue : whenFalse` |

Ordering comparisons require two numbers. `==` and `!=` require matching types and compare strictly; therefore `10 == "10"` is false. For logical tests, `true` and non-zero numbers are truthy; `false` and `0` are false. Strings are not truthy, so use an explicit comparison such as `die.label == "hunger"`. Function names are case-insensitive, but IDs and Field keys passed as arguments are looked up exactly as written. The interpreter evaluates both sides of `&&`/`||` and both branches of a ternary before choosing the result; do not use these operators to hide an invalid reference in an unused branch.

Division or remainder by zero invalidates the expression. Non-finite results, unresolved references, incompatible types, or an out-of-range intermediate make the expression unavailable. The expression is not partially evaluated.

### 6.2 `die.*` variables (per-die only)

These variables exist only in group membership expressions:

| Variable | Value |
|---|---|
| `die.value` | Numeric rolled value. |
| `die.index` | Zero-based index in the original complete roll result. |
| `die.sides` | Number of sides (`die.max`). |
| `die.max` | Die maximum (`RolledDie.max`). |
| `die.min` | Die minimum; defaults to `1` when no explicit minimum exists. |
| `die.label` | Die label; empty string when absent. |
| `die.name` | Die name; falls back to its notation (such as `d10`). |

Examples:

```text
die.value >= 8
```

```text
die.sides == 20 && die.value == die.max
```

```text
die.label == "fire" || die.label == "ice"
```

String equality in expressions is case-sensitive. Die-name/label filters and `ruleGroupCount` compare case-insensitively.

### 6.3 `fieldValue("field-key")`

Reads the displayed numeric value of a Number/Rating Field from the statblock, using the Field's **exact key**:

```text
fieldValue("difficulty")
```

Do not use its display label or aliases. Matching is exact. The value is captured when the roll is requested; it is not a live read that changes while the pipeline runs.

If the Field is empty, non-numeric, or cannot be resolved, `fieldValue` is unavailable (`null`). In this version, an active numeric **WhenEmpty** fallback is also considered when it applies unambiguously to the Number/Rating Field. The fallback is a calculation input only and is not persisted as the Field value. A real populated value always takes precedence.

### 6.4 Helpers for earlier rules

All these functions use the exact rule ID. They can only reference earlier rules.

| Function | Context | Return |
|---|---|---|
| `ruleResult("id")` | Both | Aggregate numeric result, including earlier modifiers applied to it. |
| `ruleSelected("id")` | Per die | `true` if the current die is in the earlier rule's selected indexes. |
| `ruleConsumed("id")` | Per die | `true` if the current die was consumed by that rule. |
| `ruleSelectedCount("id")` | Both | Number of dice selected. |
| `ruleConsumedCount("id")` | Both | Number of dice consumed. |
| `ruleRemainingCount("id")` | Both | Dice remaining after the rule. |
| `ruleInputCount("id")` | Both | Dice available before the rule. |
| `ruleOutcome("id", "outcome")` | Per die | `true` if the rule's trace assigned that outcome to the current die. |
| `ruleGroupCount("id", "label")` | Per die | Count of dice with that label in the same `matching-sets` set containing the current die. |

`ruleGroupCount` requires an earlier `matching-sets` rule. If the current die is not in a set from that rule, it returns `0`. The label comparison is case-insensitive.

Allowed `ruleOutcome` values:

`filtered-out`, `neutral`, `matched`, `not-matched`, `success`, `failure`, `success-and-failure`, `grouped`, `not-grouped`, `not-selected`, `selected`, `below-threshold`, `critical-success`, `critical-failure`, `group-excluded`, `group-condition-excluded`, `group-source-excluded`, and `group-expression-excluded`.

Example: the current die was selected by an earlier success rule and was not consumed:

```text
ruleSelected("successes") && !ruleConsumed("successes")
```

Example: the current die belongs to a pair whose set contains at least one die labelled `hunger`:

```text
ruleSelected("matching-pairs") && ruleGroupCount("matching-pairs", "hunger") > 0
```

`ruleGroupCount` checks only the exact set containing the current die; it does not count labels across all pairs in the roll.

### 6.5 Group helpers

These functions query group members by ID. They use dice available at the current pipeline stage.

| Function | Return |
|---|---|
| `groupCount("id")` | Number of dice in the group. |
| `groupSum("id")` | Sum of their values. |
| `groupAvg("id")` / `groupAverage("id")` | Arithmetic average. |
| `groupMedian("id")` | Median; average of the two middle values for an even count. |
| `groupMin("id")` | Lowest value. |
| `groupMax("id")` | Highest value. |
| `groupContains("id")` | Per die: `true` if the current die belongs to the group. |

For an empty group, count and sum return `0`; average, median, minimum, and maximum are unavailable (`null`). `groupContains` is false when the current die is not a member.

Example: the group must contain at least two dice and have a sum of at least 15:

```text
groupCount("special") >= 2 && groupSum("special") >= 15
```

### 6.6 Set operations between groups

These helpers use original die indexes. A die present in both groups is counted once in the union.

| Function | Meaning |
|---|---|
| `groupIntersectionCount("A", "B")` | Number of dice in both A and B. |
| `groupUnionCount("A", "B")` | Number in A or B, without duplicates. |
| `groupDifferenceCount("A", "B")` | Number in A but not B. |
| `groupSymmetricDifferenceCount("A", "B")` | Number in exactly one group. |
| `groupIntersectionSum("A", "B")` | Sum of values in the intersection. |
| `groupUnionSum("A", "B")` | Sum of values in the union without duplicates. |
| `groupDifferenceSum("A", "B")` | Sum of values in A but not B. |

Example: detect at least one die belonging to both `red` and `successes`:

```text
groupIntersectionCount("red", "successes") > 0
```

There is no symmetric-difference sum helper. Use available counts or create intermediate groups for the desired set.

### 6.7 Group outcome aggregates

These helpers are intended for **dynamic numeric inputs** (parameters that accept **Formula**). They query a group and an earlier `critical-outcomes` rule:

| Function | Return |
|---|---|
| `groupOutcomeCount("group-id", "outcome-rule-id", "success")` | Number of group members with the specified outcome. |
| `groupOutcomeScore("group-id", "outcome-rule-id")` | Sum of outcome weights for group members. |

Allowed outcomes: `critical-success`, `critical-failure`, `success`, `failure`. The second ID must refer to an earlier `critical-outcomes` rule with `outcomeValues`.

Example numeric input awarding two per success in a group:

```text
groupOutcomeCount("targets", "outcomes", "success") * 2
```

These helpers are not accepted inside group membership expressions; use them in a dynamic numeric input.

### 6.8 Math functions

`floor(x)`, `ceil(x)`, `round(x)`, `abs(x)`, `min(a, b, ...)`, and `max(a, b, ...)` are supported. `floor`, `ceil`, `round`, and `abs` take exactly one number; `min` and `max` take one or more numbers.

Example:

```text
max(0, groupSum("pool") - fieldValue("penalty"))
```

## 7. Dynamic numeric inputs

Many Post-Roll parameters accept more than a fixed number. A numeric input has one of these forms:

```json
5
```

```json
{ "ruleResult": "successes" }
```

```json
{ "expression": "groupCount(\"special\") + 1" }
```

- Fixed number: literal value within the parameter's required range and type.
- Rule result: reads `successes` from an earlier rule.
- Expression: calculates a number using aggregate rule/group helpers and `fieldValue()`.

A dynamic numeric input has no current `die`. Therefore `die.value`, `ruleSelected`, `ruleConsumed`, `ruleOutcome`, `ruleGroupCount`, and `groupContains` are unavailable. These helpers require per-die context. The editor validates dependencies and rejects rule IDs that have not been declared earlier.

Some parameters require integers (for example dice per set, matching face, group limits, and sequence length). Others allow decimals. The range also depends on the parameter; see the relevant rule type.

## 8. Custom visual classification

A rule that selects dice can define a **Visual classification**: a free label and a hexadecimal color. This separates visual presentation from game-specific terminology.

```json
"visualClassification": {
  "label": "Special result",
  "color": "#09DB06",
  "priority": 20
}
```

| Property | Limits and behavior |
|---|---|
| `label` | Non-empty text, 1–40 characters. |
| `color` | Hex color `#RRGGBB`. |
| `priority` | Integer `-100` to `100`; default `0`. |
| `outcomes` | Optional; one or more of `critical-success`, `critical-failure`, `success`, `failure`. |

When `outcomes` is omitted, the color applies to dice selected by the rule (`selectedDiceIndices`). When present, classification uses matching outcomes in that rule's trace. For matching sets or sequences, normally omit `outcomes`, because those rules record `grouped` rather than a universal outcome category.

When multiple rules classify the same die, the highest numeric priority wins. On a tie, the first rule in `postRollRules` wins. The default is `0` when omitted. This priority affects only the visual label/color; it does not change successes, consumption, or numeric outcomes. `result-modifier.priority` is separate.

The legacy `visualOutcome` property (`messy`, `clean`, `bestial`) remains readable for older Templates. Use `visualClassification` for new Templates.

## 9. Reusable presets

The editor includes generic starter presets:

- **Success Pool:** counts dice above a threshold.
- **Successes with Failure Cancellation:** counts successes and subtracts failures.
- **Critical Outcome Bands:** classifies criticals, successes, and failures.
- **Matching Pairs / Matching Triples:** finds repeated results.
- **Sum-to-Target Groups:** finds combinations that add up to a target.
- **Threshold Steps:** calculates a total and steps.
- **Highest Result / Lowest Result:** checks only the highest or lowest die.
- **Ascending Sequence / Descending Sequence:** finds consecutive sequences.
- **Two-stage Success Pool:** consumes dice in one stage, then evaluates the remaining pool in a second stage.

You can save a Field's current setup as a custom preset and reuse it on another Dice Field. A Template can store up to **30 presets**. A saved preset contains its rules and groups.

> [!warning] Applying a preset replaces the current configuration
> Applying a preset replaces `postRollRules` and `postRollGroups` on the selected Dice Field. Save the current setup as a preset first if you need to keep it.

## 10. JSON reference example

A reduced example with success counting, pair grouping, and a dynamic group:

```json
{
  "key": "test_roll",
  "label": "Test Roll",
  "type": "dice",
  "diceFormula": "4d10",
  "postRollRules": [
    {
      "id": "successes",
      "type": "success-count",
      "consumeDice": false,
      "when": { "operator": ">=", "value": 6 },
      "successesPerDie": 1
    },
    {
      "id": "pairs",
      "type": "matching-sets",
      "consumeDice": false,
      "matchSize": 2,
      "face": null,
      "successesPerSet": 2,
      "visualClassification": {
        "label": "Matching pair",
        "color": "#2563EB",
        "priority": 0
      }
    }
  ],
  "postRollGroups": [
    {
      "id": "high-pairs",
      "name": "High pairs",
      "filter": {},
      "expression": "die.value >= 8 && ruleSelected(\"pairs\")"
    }
  ]
}
```

The `pairs` rule uses `face: null` and `matchSize: 2`, so it groups any two dice with the same value. The `high-pairs` group contains dice valued `8` or higher that were also selected by the pair rule. The rule ID is `pairs`, and the group ID is `high-pairs`; expressions must use these exact IDs.

### 10.1 Classifying pairs by composition

Suppose dice have labels `normal` and `hunger`. After defining an earlier `matching-pairs` rule, two expressions can separate dice in a pair depending on whether that same pair contains a `hunger` die:

**Pair containing at least one `hunger` die:**

```text
die.value == 10 &&
ruleSelected("matching-pairs") &&
ruleGroupCount("matching-pairs", "hunger") > 0
```

**Pair containing no `hunger` dice:**

```text
die.value == 10 &&
ruleSelected("matching-pairs") &&
ruleGroupCount("matching-pairs", "hunger") == 0
```

Both expressions classify both dice in the pair, not just the die labelled `hunger`. They do not decide whether the pair is a successful critical; add a comparison with `ruleResult()` and `fieldValue()` when the game rules require a minimum total.

## 11. Roll Log and diagnostics

Each rule produces a trace containing its ID and type, short detail, numeric output (`successes`), input and considered dice counts, selected and consumed dice, remaining dice, logical groups, per-die trace, and (where applicable) outcome counts/weights/modifications or combinatorial search statistics.

The `dieTrace` records one outcome per die for that rule, plus a short reason:

| Trace | General meaning |
|---|---|
| `filtered-out` | Excluded by the rule's local filter. |
| `neutral` | Did not receive a success/failure outcome in the rule. |
| `matched` / `not-matched` | Did or did not meet a `success-count` condition. |
| `success` / `failure` | Met the success or failure condition. |
| `success-and-failure` | Met both conditions in `cancel-successes`. |
| `grouped` / `not-grouped` | Was or was not placed in a selected set, combination, or sequence. |
| `not-selected` | Was in scope but was not selected. |
| `selected` | Was selected by an aggregate/extreme rule. |
| `below-threshold` | Contributed to a total that did not reach its threshold. |
| `critical-success` / `critical-failure` | Outcome assigned by `critical-outcomes`. |
| `group-excluded` | Did not pass the group's filter. |
| `group-source-excluded` | Did not pass the group's membership source. |
| `group-condition-excluded` | Did not pass the group's `resultCondition`. |
| `group-expression-excluded` | Did not pass the group's expression. |

Trace is relative to one rule; the same die may be `grouped` in one rule and `critical-success` in another.

### Common problems

| Symptom | Checks |
|---|---|
| A rule returns zero | Check its condition, filter, selected group, and whether earlier rules consumed candidates. |
| An expression cannot read a rule | Confirm the referenced rule appears earlier and use its ID, not its name. |
| `fieldValue()` does not work | Use the exact key of a numeric Number/Rating Field; an empty Field without a resolvable numeric WhenEmpty fallback does not become zero. |
| `ruleSelected()` is false | It checks whether the current die was selected by that earlier rule; it does not merely mean the rule had a positive result. |
| `ruleGroupCount()` returns zero | The current die must belong to a set from the `matching-sets` rule; only that exact set is checked. |
| Pairs appear but the color does not | Check that the pair rule selects those dice and has a visual classification, or that a later rule also selects them. Check priority and `outcomes`. |
| A die disappears from later rules | Check `consumeDice` on earlier rules. |
| A group is empty | Review Filter, Source, Result condition, and Expression; all are ANDed. |
| A rule is skipped | Check numeric inputs, integer requirements, division by zero, references to later rules, and unmet `when` conditions. |
| Sum search misses the best combination | Check `searchStats.optimal`; `false` means the search budget was reached before optimality was proven. |
| An outcome modifier does not change a die | Confirm the target is `critical-outcomes`, the die matches the source outcome, it is not protected, and priority allows the change. |

## 12. Limits and validation

| Feature | Limit |
|---|---:|
| Rules per Dice Field | 12 |
| Named groups per Dice Field | 8 |
| Presets per Template | 30 |
| Rule/group ID | 1–40 characters; letters, numbers, `_`, `-` |
| Group name | 1–40 characters; unique case-insensitively |
| Conditions in an `all`/`any` group | 2–8 |
| Clauses in a composite `source` node | 2–8 |
| Maximum `source` depth | 4 |
| Maximum `source` nodes | 32 |
| Post-Roll expression | 500 characters |
| Tokens per expression | 256 |
| Intermediate expression absolute value | Up to 1,000,000,000 |
| Matching-set size | 2–20 dice |
| Sequence length | 2–20 values |
| Maximum scored groups per rule | 1–500 |
| Sum search budget | 100–500,000 nodes; default 50,000 |
| Visual priority | Integer -100 to 100; default 0 |
| Success/penalty weight | 0–1000 |

Forge validates configuration before execution. Invalid configurations include duplicate IDs, missing groups, circular group references, a rule referencing a future rule, an outcome helper referencing a non-`critical-outcomes` rule, an operation incompatible with its target, malformed filters, or numeric inputs outside the supported range.

Older Templates without `postRollRules` or `postRollGroups` continue to work without those features; both properties are optional. Legacy `visualOutcome` remains readable for compatibility, but new Templates should use `visualClassification`.

## 13. Design recommendations

- Start with one rule per responsibility: counting, grouping, outcomes, and modifiers.
- Use short semantic IDs: `successes`, `matching-pairs`, `outcomes`, `difficulty-adjustment`.
- Do not use a group's display name in expressions; use its ID from the editor.
- Keep `consumeDice` off until you are certain later rules do not need those dice.
- Use named groups to centralize shared criteria instead of copying long expressions into many rules.
- Use group expressions for per-die logic; use dynamic numeric inputs for aggregate calculations.
- Separate mechanical classification (`critical-outcomes`) from presentation (`visualClassification`) whenever possible.
- Use different visual priorities only when classifications can genuinely target the same die.
- Save reusable setups as presets before applying them to multiple Dice Fields.
- Test with small predictable rolls before testing large pools and complex formulas.

## Related references

- [[25 - Formulas in Number and Rating]] — Field formulas and numeric references.
- [[26 - Checkboxes and Boolean References]] — Checkboxes as formula inputs.
- [[27 - Dice Fields and Set Dice]] — Dice Formula construction and dice sources.
- [[28 - Counters]] — dynamic resource and usage values.
- [[34 - Table Formulas]] — calculations in Table cells and aggregates.
