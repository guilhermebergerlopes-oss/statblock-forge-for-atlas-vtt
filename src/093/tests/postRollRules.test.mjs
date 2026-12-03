import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createDefaultPostRollRule, evaluatePostRollRules, isPostRollDieGroups, isPostRollRules, resolvePostRollVisualClassificationForDie } from '../src/statblocks/postRollRules.ts';
import { parseFormula, FORMULA_LIMITS } from '../src/statblocks/atlasDiceEngine/parseFormula.ts';
import { rollFormula } from '../src/statblocks/atlasDiceEngine/diceFormula.ts';

const die = (value, extra = {}) => ({ die: 'd10', value, max: 10, ...extra });

test('a pair of tens can award four successes through a matching-set rule', () => {
  const rules = [{ id: 'double-tens', type: 'matching-sets', matchSize: 2, face: 10, successesPerSet: 4 }];
  assert.equal(evaluatePostRollRules([die(10), die(10), die(6)], rules).successes, 4);
});

test('sum combinations award successes for non-overlapping groups', () => {
  const rules = [{ id: 'sum-ten', type: 'sum-combination', target: 10, successesPerGroup: 1 }];
  assert.equal(evaluatePostRollRules([1, 2, 3, 4, 5, 5].map((value) => die(value)), rules).successes, 2);
});

test('sum combinations maximize disjoint groups instead of using a greedy first fit', () => {
  const rules = [{ id: 'sum-seven', type: 'sum-combination', target: 7, successesPerGroup: 1 }];
  // A greedy 5+1+1 would leave only one group; the optimal result is 3+3+1 twice.
  assert.equal(evaluatePostRollRules([5, 1, 1, 3, 3, 3, 3].map((value) => die(value)), rules).successes, 2);
});

test('default rules are valid and receive stable caller-provided IDs', () => {
  const rule = createDefaultPostRollRule('success-count', 'success-test');
  assert.equal(rule.id, 'success-test');
  assert.equal(isPostRollRules([rule]), true);
});

test('discarded, rerolled and negative dice are excluded from post-roll evaluation', () => {
  const rules = [{ id: 'pair', type: 'matching-sets', matchSize: 2, face: 10, successesPerSet: 1 }];
  const result = evaluatePostRollRules([
    die(10), die(10, { dropped: true }), die(10, { rerolled: true }), die(10, { negative: true }),
  ], rules);
  assert.equal(result.diceCount, 1);
  assert.equal(result.successes, 0);
});

test('Forge dice parser accepts the shared 5,000-character formula limit', () => {
  assert.equal(FORMULA_LIMITS.characters, 5000);
  assert.equal(parseFormula('1d6' + ' '.repeat(4995) + '+1').ok, true);
  assert.equal(parseFormula('1d6' + ' '.repeat(4996) + '+1').code, 'length');
});


test('Dice Field editor exposes the Post-Roll Rules controls and all supported rule types', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  for (const value of ['success-count', 'cancel-successes', 'matching-sets', 'sum-combination', 'total-threshold', 'highest-lowest', 'sequence']) {
    assert.ok(source.includes(`value: '${value}'`), `missing editor option ${value}`);
  }
  assert.match(source, /renderPostRollRulesEditor/);
  assert.match(source, /field\.postRollRules = next/);
});

test('a consuming rule removes selected dice from the next rule', () => {
  const result = evaluatePostRollRules([die(5), die(5), die(8)], [
    { id: 'pair-fives', type: 'matching-sets', matchSize: 2, face: 5, successesPerSet: 1, consumeDice: true },
    { id: 'remaining-successes', type: 'success-count', when: { operator: '>=', value: 5 }, successesPerDie: 1 },
  ]);
  assert.equal(result.rules[0].consumedDice, 2);
  assert.equal(result.rules[1].inputDice, 1);
  assert.equal(result.successes, 2);
});

test('a later rule can use the previous rule success output', () => {
  const rules = [
    { id: 'first', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'second', type: 'matching-sets', matchSize: 2, face: 6, successesPerSet: { ruleResult: 'first' } },
  ];
  assert.equal(isPostRollRules(rules), true);
  assert.equal(evaluatePostRollRules([die(6), die(6), die(2)], rules).rules[1].successes, 2);
});

test('editor exposes dice consumption and previous-rule input controls plus ordering actions', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /Consume selected dice before the next rule/);
  assert.match(source, /ruleResult: source\.value\.slice\(5\)/);
  assert.match(source, /Move up/);
  assert.match(source, /Move down/);
  assert.match(source, /isPostRollRules\(next, postRollGroupsForField\(field\)\)/);
});

test('Post-Roll results expose selected and consumed original dice with group boundaries', () => {
  const result = evaluatePostRollRules([die(5), die(5), die(8)], [
    { id: 'pair', type: 'matching-sets', matchSize: 2, face: 5, successesPerSet: 2, consumeDice: true },
    { id: 'remaining', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
  ]);
  assert.deepEqual(result.rules[0].selectedDiceIndices, [0, 1]);
  assert.deepEqual(result.rules[0].consumedDiceIndices, [0, 1]);
  assert.deepEqual(result.rules[0].groups, [[0, 1]]);
  assert.deepEqual(result.rules[1].selectedDiceIndices, [2]);
});

test('critical outcomes classify each die once using critical-success, critical-failure, success, failure priority', () => {
  const result = evaluatePostRollRules([10, 8, 2, 1, 5].map((value) => die(value)), [{
    id: 'outcomes', type: 'critical-outcomes',
    criticalSuccessWhen: { operator: '>=', value: 10 },
    successWhen: { operator: '>=', value: 8 },
    failureWhen: { operator: '<=', value: 2 },
    criticalFailureWhen: { operator: '<=', value: 1 },
    criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2,
  }]);
  const rule = result.rules[0];
  assert.equal(rule.criticalSuccessDice, 1);
  assert.equal(rule.normalSuccessDice, 1);
  assert.equal(rule.failureDice, 1);
  assert.equal(rule.criticalFailureDice, 1);
  assert.equal(rule.successes, 0);
  assert.deepEqual(rule.groups, [[0], [1], [2], [3]]);
  assert.deepEqual(rule.selectedDiceIndices, [0, 1, 2, 3]);
});

test('critical outcome priority resolves overlapping success/failure conditions deterministically', () => {
  const result = evaluatePostRollRules([die(10), die(1)], [{
    id: 'overlap', type: 'critical-outcomes',
    criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 1 },
    failureWhen: { operator: '<=', value: 10 }, criticalFailureWhen: { operator: '<=', value: 1 },
    criticalSuccessesPerDie: 3, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2,
  }]);
  assert.equal(result.rules[0].criticalSuccessDice, 1);
  assert.equal(result.rules[0].criticalFailureDice, 1);
  assert.equal(result.rules[0].normalSuccessDice, 0);
  assert.equal(result.rules[0].failureDice, 0);
  assert.equal(result.successes, 1);
});

test('per-rule filters narrow examined dice without changing later rules unless consumption is enabled', () => {
  const result = evaluatePostRollRules([die(9, { label: 'd10' }), die(6, { label: 'd6', max: 6 }), die(4, { label: 'd10' })], [
    { id: 'filtered', type: 'success-count', when: { operator: '>=', value: 5 }, successesPerDie: 1, dieFilter: { minValue: 8, dieSides: [10] }, consumeDice: true },
    { id: 'unfiltered', type: 'success-count', when: { operator: '>=', value: 4 }, successesPerDie: 1 },
  ]);
  assert.equal(result.rules[0].consideredDice, 1);
  assert.deepEqual(result.rules[0].filteredOutDiceIndices, [1, 2]);
  assert.deepEqual(result.rules[0].consumedDiceIndices, [0]);
  assert.equal(result.rules[1].inputDice, 2);
  assert.equal(result.rules[1].successes, 2);
});

test('sum combination strategies use deterministic tie-breakers after maximizing group count', () => {
  const rolls = [10, 5, 5, 3, 2].map((value) => die(value));
  const evaluate = (selection) => evaluatePostRollRules(rolls, [{ id: 'sum', type: 'sum-combination', target: 10, successesPerGroup: 1, selection }]).rules[0];
  assert.equal(evaluate('fewest-dice').selectedDiceIndices.length, 3);
  assert.equal(evaluate('most-dice').selectedDiceIndices.length, 4);
  assert.deepEqual(evaluate('highest-values').selectedDiceIndices, [0, 1, 2]);
  assert.deepEqual(evaluate('lowest-values').selectedDiceIndices, [0, 2, 3, 4]);
  assert.equal(evaluate('max-groups').successes, 2);
});

test('sequence duplicate selection can choose the first or last original dice', () => {
  const rolls = [1, 1, 2, 3].map((value) => die(value));
  const evaluate = (selection) => evaluatePostRollRules(rolls, [{ id: 'seq', type: 'sequence', length: 3, direction: 'ascending', successesPerSequence: 1, selection }]).rules[0];
  assert.deepEqual(evaluate('first-rolled').groups, [[0, 2, 3]]);
  assert.deepEqual(evaluate('last-rolled').groups, [[1, 2, 3]]);
});

test('Post-Roll validation rejects invalid dice filters and selection strategies', () => {
  const base = { id: 'filter', type: 'success-count', when: { operator: '>=', value: 5 }, successesPerDie: 1 };
  assert.equal(isPostRollRules([{ ...base, dieFilter: { minValue: 8, maxValue: 4 } }]), false);
  assert.equal(isPostRollRules([{ ...base, dieFilter: { dieSides: [6, 6] } }]), false);
  assert.equal(isPostRollRules([{ id: 'sum', type: 'sum-combination', target: 10, successesPerGroup: 1, selection: 'random' }]), false);
});

test('critical-outcomes and filters appear in the Dice Field editor', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /critical-outcomes/);
  assert.match(source, /Dice filter/);
  assert.match(source, /Combination selection strategy/);
  assert.match(source, /Critical failure penalty per die/);
  assert.match(source, /Visual dice classification/);
  assert.match(source, /Highlight dice selected by this rule/);
  assert.match(source, /Classification color/);
  assert.match(source, /Visual classification priority \(-100 to 100\)/);
  assert.match(source, /Higher values win when multiple classifications apply to the same die/);
});

test('composite conditions support AND and OR for success classification', () => {
  const rolls = [7, 8, 9, 10].map((value) => die(value));
  const all = evaluatePostRollRules(rolls, [{
    id: 'all-range', type: 'success-count',
    when: { join: 'all', conditions: [{ operator: '>=', value: 8 }, { operator: '<=', value: 9 }] },
    successesPerDie: 1,
  }]);
  const any = evaluatePostRollRules(rolls, [{
    id: 'either-edge', type: 'success-count',
    when: { join: 'any', conditions: [{ operator: '=', value: 7 }, { operator: '=', value: 10 }] },
    successesPerDie: 1,
  }]);
  assert.equal(all.successes, 2);
  assert.equal(any.successes, 2);
});

test('composite critical conditions can reference results from an earlier rule', () => {
  const rules = [
    { id: 'base', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    {
      id: 'classify', type: 'critical-outcomes',
      criticalSuccessWhen: { join: 'all', conditions: [{ operator: '>=', value: { ruleResult: 'base' } }, { operator: '>=', value: 8 }, { operator: '<=', value: 10 }] },
      successWhen: { operator: '>=', value: 8 },
      failureWhen: { operator: '<=', value: 2 },
      criticalFailureWhen: { operator: '<=', value: 1 },
      criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2,
    },
  ];
  assert.equal(isPostRollRules(rules), true);
  const result = evaluatePostRollRules([die(9), die(7)], rules);
  assert.equal(result.rules[0].successes, 1);
  assert.equal(result.rules[1].criticalSuccessDice, 1);
});

test('composite conditions reject malformed or unsafe groups', () => {
  const base = { id: 'group', type: 'success-count', successesPerDie: 1 };
  assert.equal(isPostRollRules([{ ...base, when: { join: 'all', conditions: [{ operator: '>=', value: 5 }] } }]), false);
  assert.equal(isPostRollRules([{ ...base, when: { join: 'xor', conditions: [{ operator: '>=', value: 5 }, { operator: '<=', value: 8 }] } }]), false);
  assert.equal(isPostRollRules([{ ...base, when: { join: 'any', conditions: Array.from({ length: 9 }, () => ({ operator: '>=', value: 5 })) } }]), false);
  assert.equal(isPostRollRules([{ ...base, when: { join: 'all', conditions: [{ operator: '>=', value: { ruleResult: 'later' } }, { operator: '<=', value: 8 }] } }]), false);
});

test('Dice Field editor exposes composite AND/OR condition controls', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /All conditions \(AND\)/);
  assert.match(source, /Any condition \(OR\)/);
  assert.match(source, /Add condition/);
  assert.match(source, /Remove condition/);
});

test('matching-set scoring can cap and order competing groups', () => {
  const result = evaluatePostRollRules([2, 2, 6, 6].map((value) => ({ die: 'd10', value, max: 10 })), [
    { id: 'one-best-set', type: 'matching-sets', matchSize: 2, face: null, successesPerSet: 3, maxGroups: 1, groupOrder: 'highest-value', consumeDice: true },
  ]);
  assert.equal(result.successes, 3);
  assert.deepEqual(result.rules[0].groups, [[2, 3]]);
  assert.deepEqual(result.rules[0].consumedDiceIndices, [2, 3]);
});

test('critical outcome priority can be reordered and produces per-die trace records', () => {
  const die = (value) => ({ die: 'd10', value, max: 10 });
  const result = evaluatePostRollRules([die(8), die(10), die(5), die(1)], [{
    id: 'priority', type: 'critical-outcomes',
    criticalSuccessWhen: { operator: '>=', value: 8 }, criticalFailureWhen: { operator: '=', value: 8 },
    successWhen: { operator: '>=', value: 6 }, failureWhen: { operator: '<=', value: 2 },
    criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 3,
    priority: ['critical-failure', 'critical-success', 'failure', 'success'],
  }]);
  assert.equal(result.rules[0].criticalFailureDice, 1);
  assert.deepEqual(result.rules[0].dieTrace.map((trace) => trace.outcome), ['critical-failure', 'critical-success', 'neutral', 'failure']);
});

test('Post-Roll editor exposes scoring-group limits, group priority and configurable outcome priority', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  for (const label of ['Limit the number of scoring groups', 'Maximum scoring groups', 'Group priority', 'Outcome priority (highest first)']) assert.ok(source.includes(label));
  assert.match(source, /DEFAULT_POST_ROLL_OUTCOME_PRIORITY/);
  assert.match(source, /priority: nextPriority/);
});

test('sum-combination search budget returns a marked partial result instead of failing the roll', () => {
  const values = Array.from({ length: 30 }, (_, index) => (index * 7) % 9 + 1);
  const result = evaluatePostRollRules(values.map((value) => die(value)), [
    { id: 'bounded-sum', type: 'sum-combination', target: 37, successesPerGroup: 1, searchBudget: 100 },
  ]);
  assert.deepEqual(result.rules[0].searchStats, { nodes: 100, budget: 100, optimal: false });
  assert.ok(result.rules[0].successes >= 0);
});

test('sum-combination uses an upper bound to finish simple large pools exactly', () => {
  const result = evaluatePostRollRules(Array.from({ length: 100 }, () => die(1)), [
    { id: 'regular-pool', type: 'sum-combination', target: 5, successesPerGroup: 1, searchBudget: 1000 },
  ]);
  assert.equal(result.rules[0].successes, 20);
  assert.equal(result.rules[0].searchStats.optimal, true);
  assert.ok(result.rules[0].searchStats.nodes < 1000);
});

test('sum-combination search budgets are validated and exposed by the Field editor', async () => {
  const base = { id: 'budget', type: 'sum-combination', target: 10, successesPerGroup: 1 };
  assert.equal(isPostRollRules([{ ...base, searchBudget: 100 }]), true);
  assert.equal(isPostRollRules([{ ...base, searchBudget: 99 }]), false);
  assert.equal(isPostRollRules([{ ...base, searchBudget: 500001 }]), false);
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /Search budget \(nodes\)/);
  assert.match(source, /MIN_SUM_SEARCH_BUDGET/);
  assert.match(source, /MAX_SUM_SEARCH_BUDGET/);
});

test('rules can be scoped to named groups in one mixed dice pool', () => {
  const groups = [
    { id: 'd6-only', name: 'D6 pool', filter: { dieSides: [6] } },
    { id: 'special', name: 'Special dice', filter: { dieNames: ['Ember'] } },
  ];
  const result = evaluatePostRollRules([
    { die: 'd6', value: 6, max: 6 }, { die: 'd6', value: 3, max: 6 },
    { die: 'd10', value: 10, max: 10, name: 'Ember' },
  ], [
    { id: 'd6-rule', type: 'success-count', groupId: 'd6-only', when: { operator: '>=', value: 5 }, successesPerDie: 1 },
    { id: 'ember-rule', type: 'success-count', groupId: 'special', when: { operator: '>=', value: 10 }, successesPerDie: 2 },
  ], groups);
  assert.deepEqual(result.rules.map((rule) => rule.successes), [1, 2]);
  assert.equal(result.rules[0].groupName, 'D6 pool');
  assert.equal(result.rules[1].groupName, 'Special dice');
  assert.deepEqual(result.rules[0].dieTrace.map((trace) => trace.outcome), ['matched', 'not-matched', 'group-excluded']);
});

test('Dice Field editor exposes named dice groups and a per-rule group scope selector', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /Named dice groups/);
  assert.match(source, /Add dice group/);
  assert.match(source, /Apply rule to/);
  assert.match(source, /postRollGroups/);
  assert.match(source, /groupId/);
  assert.match(source, /Filter by die result/);
  assert.match(source, /Match all conditions \(AND\)/);
  assert.match(source, /Match any condition \(OR\)/);
  assert.match(source, /resultCondition/);
});

test('named group presets retain their group definitions and rule scopes', () => {
  const groups = [{ id: 'd6', name: 'D6 pool', filter: { dieSides: [6] } }];
  const rules = [{ id: 'd6-success', type: 'success-count', groupId: 'd6', when: { operator: '>=', value: 5 }, successesPerDie: 1 }];
  assert.equal(isPostRollRules(rules, groups), true);
  assert.equal(isPostRollRules(rules), false);
});


test('dynamic named groups select dice by rolled value and support compound AND/OR conditions', () => {
  const groups = [{
    id: 'mid-band', name: 'Mid-band results', filter: {},
    resultCondition: { join: 'all', conditions: [
      { operator: '>=', value: 4 }, { operator: '<=', value: 7 },
    ] },
  }];
  const result = evaluatePostRollRules([3, 4, 5, 7, 8].map((value) => die(value)), [
    { id: 'mid-band-successes', type: 'success-count', groupId: 'mid-band', when: { operator: '>=', value: 5 }, successesPerDie: 1, consumeDice: true },
    { id: 'high-results-left', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
  ], groups);

  assert.equal(isPostRollRules([{ id: 'scoped', type: 'success-count', groupId: 'mid-band', when: { operator: '>=', value: 5 }, successesPerDie: 1 }], groups), true);
  assert.deepEqual(result.rules[0].scopeDiceIndices, [1, 2, 3]);
  assert.deepEqual(result.rules[0].selectedDiceIndices, [2, 3]);
  assert.deepEqual(result.rules[0].consumedDiceIndices, [2, 3]);
  assert.deepEqual(result.rules[0].dieTrace.map((trace) => trace.outcome), ['group-condition-excluded', 'not-matched', 'matched', 'matched', 'group-condition-excluded']);
  assert.match(result.rules[0].dieTrace[0].reason, /dynamic result condition/);
  assert.equal(result.rules[1].inputDice, 3);
  assert.equal(result.rules[1].successes, 1);
});

test('dynamic group definitions accept condition-only membership and reject unresolved references', () => {
  const rule = { id: 'dynamic', type: 'success-count', groupId: 'high', when: { operator: '>=', value: 8 }, successesPerDie: 1 };
  assert.equal(isPostRollRules([rule], [{ id: 'high', name: 'High', filter: {}, resultCondition: { operator: '>=', value: 8 } }]), true);
  assert.equal(isPostRollRules([rule], [{ id: 'empty', name: 'Empty', filter: {} }]), false);
  assert.equal(isPostRollRules([rule], [{ id: 'high', name: 'High', filter: {}, resultCondition: { operator: '>=', value: { ruleResult: 'earlier' } } }]), false);
});

test('named groups can derive membership from previous per-die outcomes and aggregate results', () => {
  const groups = [{ id: 'successes', name: 'Earlier successes', filter: {}, source: {
    ruleId: 'classify', mode: 'die-outcome', outcomes: ['critical-success', 'success'],
  } }];
  const rules = [
    { id: 'classify', type: 'critical-outcomes', criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 8 }, failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 }, criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 },
    { id: 'count', type: 'success-count', groupId: 'successes', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
  ];
  const result = evaluatePostRollRules([10, 8, 1, 5].map((value) => ({ die: 'd10', value, max: 10 })), rules, groups);
  assert.equal(isPostRollRules(rules, groups), true);
  assert.deepEqual(result.rules[1].scopeDiceIndices, [0, 1]);
  assert.equal(result.rules[1].successes, 2);
});

test('derived groups combine multiple previous-rule sources with AND and OR', () => {
  const orGroups = [{
    id: 'either-outcome', name: 'Either source', filter: {},
    source: { join: 'any', clauses: [
      { ruleId: 'high-values', mode: 'selected' },
      { ruleId: 'low-values', mode: 'selected' },
    ] },
  }];
  const orRules = [
    { id: 'high-values', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { id: 'low-values', type: 'success-count', when: { operator: '<=', value: 2 }, successesPerDie: 1 },
    { id: 'count-either', type: 'success-count', groupId: 'either-outcome', when: { operator: '>=', value: 2 }, successesPerDie: 1 },
  ];
  const orResult = evaluatePostRollRules([9, 8, 2, 5].map((value) => die(value)), orRules, orGroups);
  assert.equal(isPostRollRules(orRules, orGroups), true);
  assert.deepEqual(orResult.rules[2].scopeDiceIndices, [0, 1, 2]);
  assert.equal(orResult.rules[2].successes, 3);

  const andGroups = [{
    id: 'intersection', name: 'Intersection', filter: {},
    source: { join: 'all', clauses: [
      { ruleId: 'high-values', mode: 'selected' },
      { ruleId: 'critical-classification', mode: 'die-outcome', outcomes: ['critical-success'] },
    ] },
  }];
  const andRules = [
    { id: 'high-values', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { id: 'critical-classification', type: 'critical-outcomes', criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 8 }, failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 }, criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 },
    { id: 'count-intersection', type: 'success-count', groupId: 'intersection', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
  ];
  const andResult = evaluatePostRollRules([10, 9, 2].map((value) => die(value)), andRules, andGroups);
  assert.equal(isPostRollRules(andRules, andGroups), true);
  assert.deepEqual(andResult.rules[2].scopeDiceIndices, [0]);
  assert.equal(andResult.rules[2].successes, 1);
});

test('multi-source groups can combine aggregate outputs with per-die outcomes', () => {
  const groups = [{ id: 'qualified', name: 'Qualified', filter: {}, source: {
    join: 'all', clauses: [
      { ruleId: 'critical-classification', mode: 'die-outcome', outcomes: ['critical-success', 'success'] },
      { ruleId: 'success-total', mode: 'rule-result', condition: { operator: '>=', value: 2 } },
    ],
  } }];
  const rules = [
    { id: 'critical-classification', type: 'critical-outcomes', criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 8 }, failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 }, criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 },
    { id: 'success-total', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { id: 'count-qualified', type: 'success-count', groupId: 'qualified', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
  ];
  const result = evaluatePostRollRules([10, 8, 4, 1].map((value) => die(value)), rules, groups);
  assert.equal(isPostRollRules(rules, groups), true);
  assert.deepEqual(result.rules[2].scopeDiceIndices, [0, 1]);
  assert.equal(result.rules[2].successes, 2);
});

test('multi-source groups reject future, duplicate and unresolved source references while legacy sources remain valid', () => {
  const validRule = { id: 'count', type: 'success-count', groupId: 'derived', when: { operator: '>=', value: 5 }, successesPerDie: 1 };
  const legacy = [{ id: 'derived', name: 'Legacy', filter: {}, source: { ruleId: 'first', mode: 'selected' } }];
  assert.equal(isPostRollRules([{ id: 'first', type: 'success-count', when: { operator: '>=', value: 5 }, successesPerDie: 1 }, validRule], legacy), true);
  const future = [{ id: 'derived', name: 'Future', filter: {}, source: { join: 'any', clauses: [
    { ruleId: 'first', mode: 'selected' }, { ruleId: 'later', mode: 'selected' },
  ] } }];
  assert.equal(isPostRollRules([
    { id: 'first', type: 'success-count', when: { operator: '>=', value: 5 }, successesPerDie: 1 },
    validRule,
    { id: 'later', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
  ], future), false);
  const duplicate = [{ id: 'derived', name: 'Duplicate', filter: {}, source: { join: 'all', clauses: [
    { ruleId: 'first', mode: 'selected' }, { ruleId: 'first', mode: 'selected' },
  ] } }];
  assert.equal(isPostRollRules([{ id: 'first', type: 'success-count', when: { operator: '>=', value: 5 }, successesPerDie: 1 }, validRule], duplicate), false);
  const unknownOutput = [{ id: 'derived', name: 'Unknown output', filter: {}, source: { join: 'all', clauses: [
    { ruleId: 'first', mode: 'selected' }, { ruleId: 'first', mode: 'rule-result', condition: { operator: '>=', value: { ruleResult: 'missing' } } },
  ] } }];
  assert.equal(isPostRollRules([{ id: 'first', type: 'success-count', when: { operator: '>=', value: 5 }, successesPerDie: 1 }, validRule], unknownOutput), false);
  const aggregateRange = [{ id: 'derived', name: 'Aggregate range', filter: {}, source: { join: 'all', clauses: [
    { ruleId: 'first', mode: 'rule-result', condition: { operator: '>=', value: 2 } },
    { ruleId: 'first', mode: 'rule-result', condition: { operator: '<=', value: 4 } },
  ] } }];
  assert.equal(isPostRollRules([{ id: 'first', type: 'success-count', when: { operator: '>=', value: 5 }, successesPerDie: 1 }, validRule], aggregateRange), true);
});

test('derived group sources cannot point to the same or a later rule', () => {
  const groups = [{ id: 'derived', name: 'Derived', filter: {}, source: { ruleId: 'later', mode: 'selected' } }];
  assert.equal(isPostRollRules([
    { id: 'first', type: 'success-count', groupId: 'derived', when: { operator: '>=', value: 5 }, successesPerDie: 1 },
    { id: 'later', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
  ], groups), false);
});


test('Dice Field group editor exposes previous-rule outcome and aggregate result sources', async () => {
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /Derive membership from earlier rules/);
  assert.match(source, /Per-die outcome/);
  assert.match(source, /Aggregate rule result/);
  assert.match(source, /Include per-die outcomes/);
  assert.match(source, /source\.ruleId/);
  assert.match(source, /Combine membership sources/);
  assert.match(source, /Add rule source/);
  assert.match(source, /Add nested AND/);
  assert.match(source, /Add nested OR/);
  assert.match(source, /Add group reference/);
  const model = await readFile(new URL('../src/statblocks/postRollRules.ts', import.meta.url), 'utf8');
  assert.match(model, /group-source-excluded/);
});


test('derived groups support nested AND/OR expressions and references to other named groups', () => {
  const groups = [
    { id: 'critical', name: 'Critical', filter: {}, source: { ruleId: 'classify', mode: 'die-outcome', outcomes: ['critical-success'] } },
    {
      id: 'extreme', name: 'Extreme', filter: {}, source: {
        join: 'any', clauses: [
          { groupId: 'critical' },
          { join: 'all', clauses: [
            { ruleId: 'classify', mode: 'die-outcome', outcomes: ['critical-failure'] },
            { ruleId: 'select-high', mode: 'selected' },
          ] },
        ],
      },
    },
  ];
  const rules = [
    {
      id: 'classify', type: 'critical-outcomes',
      criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 7 },
      failureWhen: { operator: '<=', value: 3 }, criticalFailureWhen: { operator: '<=', value: 1 },
      criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2,
    },
    { id: 'select-high', type: 'success-count', when: { operator: '>=', value: 1 }, successesPerDie: 1 },
    { id: 'count-extremes', type: 'success-count', groupId: 'extreme', when: { operator: '>=', value: 1 }, successesPerDie: 1 },
  ];
  assert.equal(isPostRollDieGroups(groups), true);
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([die(10), die(1), die(8), die(4)], rules, groups);
  assert.equal(result.rules[2].successes, 2);
  assert.deepEqual(result.rules[2].selectedDiceIndices, [0, 1]);
});

test('nested named-group references reject missing targets, self references and cycles', () => {
  assert.equal(isPostRollDieGroups([{ id: 'a', name: 'A', filter: {}, source: { groupId: 'missing' } }]), false);
  assert.equal(isPostRollDieGroups([{ id: 'a', name: 'A', filter: {}, source: { groupId: 'a' } }]), false);
  assert.equal(isPostRollDieGroups([
    { id: 'a', name: 'A', filter: {}, source: { groupId: 'b' } },
    { id: 'b', name: 'B', filter: {}, source: { join: 'all', clauses: [
      { groupId: 'a' },
      { join: 'any', clauses: [
        { ruleId: 'prior', mode: 'selected' },
        { ruleId: 'prior', mode: 'die-outcome', outcomes: ['success'] },
      ] },
    ] } },
  ]), false);
});

test('nested group expressions enforce bounded depth and earlier-rule dependencies', () => {
  const groups = [{ id: 'derived', name: 'Derived', filter: {}, source: { join: 'any', clauses: [
    { ruleId: 'later', mode: 'selected' },
    { join: 'all', clauses: [
      { ruleId: 'first', mode: 'selected' },
      { ruleId: 'first', mode: 'not-selected' },
    ] },
  ] } }];
  const rules = [
    { id: 'first', type: 'success-count', groupId: 'derived', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'later', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
  ];
  assert.equal(isPostRollRules(rules, groups), false);
});

test('Dice Field group editor exposes nested AND/OR nodes and named-group references', async () => {
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /Add nested AND/);
  assert.match(source, /Add nested OR/);
  assert.match(source, /Add group reference/);
  assert.match(source, /Combine membership sources/);
  assert.match(source, /postRollDieGroupSourceRuleClauses/);
});

test('named groups support safe arithmetic and boolean membership expressions with prior-rule outputs', () => {
  const groups = [{
    id: 'eligible', name: 'Eligible', filter: {},
    expression: 'die.value >= 8 && (ruleOutcome("classify", "critical-success") || ruleResult("classify") >= 2)',
  }];
  const rules = [
    {
      id: 'classify', type: 'critical-outcomes',
      criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 7 },
      failureWhen: { operator: '<=', value: 3 }, criticalFailureWhen: { operator: '<=', value: 1 },
      criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2,
    },
    { id: 'count-eligible', type: 'success-count', groupId: 'eligible', when: { operator: '>=', value: 1 }, successesPerDie: 1 },
  ];
  assert.equal(isPostRollDieGroups(groups), true);
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([die(10), die(8), die(5), die(2)], rules, groups);
  assert.deepEqual(result.rules[1].scopeDiceIndices, [0, 1]);
  assert.deepEqual(result.rules[1].selectedDiceIndices, [0, 1]);
  assert.equal(result.rules[1].dieTrace[2].outcome, 'group-expression-excluded');
});

test('V5-style group expressions require real earlier Rule IDs and accept matching IDs', () => {
  const groups = [
    { id: 'all-tens', name: 'All tens', filter: {}, resultCondition: { operator: '=', value: 10 } },
    { id: 'messy-critical', name: 'Messy Critical', filter: {}, expression: 'die.label == "Fome" && ruleSelected("pairs-of-tens") && ruleResult("base-successes") + ruleResult("pairs-of-tens") >= 3' },
  ];
  const rules = [
    { id: 'base-successes', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'pairs-of-tens', type: 'matching-sets', groupId: 'all-tens', matchSize: 2, face: 10, successesPerSet: 2 },
    { id: 'messy-marker', type: 'success-count', groupId: 'messy-critical', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
  ];
  assert.equal(isPostRollDieGroups(groups), true);
  assert.equal(isPostRollRules(rules, groups), true);
  const unknownIds = groups.map((group) => group.id === 'messy-critical'
    ? { ...group, expression: group.expression.replace('pairs-of-tens', 'pairs-placeholder') } : group);
  assert.equal(isPostRollRules(rules, unknownIds), false);
  const outOfOrder = [rules[0], rules[2], rules[1]];
  assert.equal(isPostRollRules(outOfOrder, groups), false);
});

test('group expression editor shows actual rule IDs and explains reference ordering', async () => {
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /Available Rule IDs/);
  assert.match(source, /postRollReferenceIdControl\(rule\.id/);
  assert.match(source, /Unknown Rule ID\(s\)/);
  assert.match(source, /Referenced rules must appear before the first rule that uses this group/);
});

test('group expressions expose die properties, numeric functions, strings and ternaries', () => {
  const groups = [{
    id: 'fire', name: 'Fire dice', filter: {},
    expression: 'die.label == "Fire" && die.value >= floor(die.sides / 2) ? true : false',
  }];
  const rules = [{ id: 'use-fire', type: 'success-count', groupId: 'fire', when: { operator: '>=', value: 5 }, successesPerDie: 1 }];
  assert.equal(isPostRollDieGroups(groups), true);
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([
    die(6, { label: 'Fire' }), die(4, { label: 'Fire' }), die(9, { label: 'Ice' }),
  ], rules, groups);
  assert.deepEqual(result.rules[0].scopeDiceIndices, [0]);
});

test('group expression dependencies must refer only to earlier rules and expressions reject unsafe syntax', () => {
  const group = (expression) => [{ id: 'derived', name: 'Derived', filter: {}, expression }];
  const first = { id: 'first', type: 'success-count', when: { operator: '>=', value: 5 }, successesPerDie: 1 };
  const later = { id: 'later', type: 'success-count', groupId: 'derived', when: { operator: '>=', value: 1 }, successesPerDie: 1 };
  assert.equal(isPostRollRules([first, later], group('ruleResult("first") >= 1')), true);
  assert.equal(isPostRollRules([later, first], group('ruleResult("first") >= 1')), false);
  assert.equal(isPostRollDieGroups(group('process.env.SECRET == true')), false);
  assert.equal(isPostRollDieGroups(group('die.value / 0 > 1')), false);
  assert.equal(isPostRollDieGroups(group('die.value > 1; globalThis.x = 1')), false);
  assert.equal(isPostRollDieGroups(group('x'.repeat(501))), false);
});

test('Dice Field group editor exposes the safe membership expression editor', async () => {
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /Use a membership expression/);
  assert.match(source, /Membership expression/);
  assert.match(source, /ruleOutcome/);
  const model = await readFile(new URL('../src/statblocks/postRollRules.ts', import.meta.url), 'utf8');
  assert.match(model, /group-expression-excluded/);
  assert.match(model, /isValidPostRollDieGroupExpression/);
});

test('group expressions can compare aggregate statistics and set operations over named groups', () => {
  const dice = [9, 8, 4, 3].map((value) => die(value));
  const groups = [
    { id: 'h', name: 'High', filter: { minValue: 8 } },
    { id: 'e', name: 'Even', filter: {}, expression: 'die.value%2==0' },
    {
      id: 'c', name: 'High even overlap', filter: {},
      expression: 'die.value>=8&&groupCount("h")==2&&groupSum("h")==17&&groupAvg("h")==8.5&&groupAverage("h")==8.5&&groupMedian("h")==8.5&&groupMin("h")==8&&groupMax("h")==9&&groupContains("e")&&groupIntersectionCount("h","e")==1&&groupUnionCount("h","e")==3&&groupDifferenceCount("h","e")==1&&groupSymmetricDifferenceCount("h","e")==2&&groupIntersectionSum("h","e")==8&&groupUnionSum("h","e")==21&&groupDifferenceSum("h","e")==9',
    },
  ];
  const result = evaluatePostRollRules(dice, [
    { id: 'overlap-result', type: 'success-count', groupId: 'c', when: { operator: '>=', value: 0 }, successesPerDie: 1 },
  ], groups);
  assert.equal(result.rules[0].successes, 1);
  assert.deepEqual(result.rules[0].selectedDiceIndices, [1]);
});

test('group aggregate expressions reject missing group references and dependency cycles', () => {
  assert.equal(isPostRollDieGroups([
    { id: 'a', name: 'A', filter: {}, expression: 'groupCount("missing") > 0' },
  ]), false);
  assert.equal(isPostRollDieGroups([
    { id: 'a', name: 'A', filter: {}, expression: 'groupCount("b") > 0' },
    { id: 'b', name: 'B', filter: {}, expression: 'groupSum("a") > 0' },
  ]), false);
});

test('group expression rule dependencies must resolve before a rule consumes the group', () => {
  const groups = [{ id: 'dependent', name: 'Dependent', filter: { minValue: 0 }, expression: 'ruleResult("later") >= 1' }];
  assert.equal(isPostRollRules([
    { id: 'first', type: 'success-count', groupId: 'dependent', when: { operator: '>=', value: 1 }, successesPerDie: 1 },
    { id: 'later', type: 'success-count', when: { operator: '>=', value: 1 }, successesPerDie: 1 },
  ], groups), false);
});

test('Post-Roll editor documents group statistics and set operations', async () => {
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /groupIntersectionCount/);
  assert.match(source, /groupUnionSum/);
  assert.match(source, /postRollDieGroupExpressionGroupIds/);
});

test('group count and sum return zero for empty groups while average and extrema remain undefined', () => {
  const groups = [
    { id: 'empty', name: 'Empty', filter: { minValue: 100 } },
    { id: 'probe', name: 'Probe', filter: {}, expression: 'groupCount("empty") == 0 && groupSum("empty") == 0 && groupContains("empty") == false' },
  ];
  const result = evaluatePostRollRules([die(4), die(7)], [
    { id: 'probe-rule', type: 'success-count', groupId: 'probe', when: { operator: '>=', value: 0 }, successesPerDie: 1 },
  ], groups);
  assert.equal(result.rules[0].successes, 2);
});

test('numeric rule inputs support group aggregates and chained formulas', () => {
  const groups = [{ id: 'high', name: 'High', filter: { minValue: 8 } }];
  const rules = [
    { id: 'first', type: 'success-count', groupId: 'high', when: { operator: '>=', value: 8 }, successesPerDie: { expression: 'groupAvg("high") / 2' } },
    { id: 'second', type: 'total-threshold', target: { expression: 'groupSum("high") - ruleResult("first")' }, step: { expression: 'groupCount("high")' }, successesPerStep: { expression: 'groupAvg("high") / 4' } },
  ];
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([die(9), die(8), die(2)], rules, groups);
  assert.equal(result.rules[0].successes, 8.5);
  assert.equal(result.rules[1].successes, 12.75);
  assert.equal(result.successes, 21.25);
});

test('numeric formulas are exposed in the Post-Roll editor and reject forward dependencies', async () => {
  const groups = [{ id: 'g', name: 'Group', filter: { minValue: 5 } }];
  assert.equal(isPostRollRules([
    { id: 'first', type: 'success-count', when: { operator: '>=', value: 1 }, successesPerDie: { expression: 'groupSum("g") + ruleResult("later")' } },
    { id: 'later', type: 'success-count', when: { operator: '>=', value: 1 }, successesPerDie: 1 },
  ], groups), false);
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /value: 'expression', label: translateForgeText\('Formula'/);
  assert.match(source, /groupSum\("group-id"\) \+ ruleResult\("rule-id"\)/);
});


test('numeric rule formulas are shown as a multiline field and validated before saving', async () => {
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /const formula = textareaInput\(expressionValue/);
  assert.match(source, /const commitFormula = \(\): void =>/);
  assert.match(source, /isPostRollRules\(nextRules, postRollGroupsForField\(field\)\)/);
  assert.match(source, /groupAvg\("group-id"\)/);
});

test('result modifiers update earlier results once and later rules read the modified score', () => {
  const rules = [
    { id: 'base-score', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'add-bonus', type: 'result-modifier', targetRuleId: 'base-score', operation: 'add', value: 2 },
    { id: 'multiply-score', type: 'result-modifier', targetRuleId: 'base-score', operation: 'multiply', value: 3 },
    { id: 'read-adjusted', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: { ruleResult: 'base-score' } },
  ];
  assert.equal(isPostRollRules(rules), true);
  const result = evaluatePostRollRules([die(8), die(6)], rules);
  assert.equal(result.rules[0].baseSuccesses, 2);
  assert.equal(result.rules[0].successes, 12);
  assert.equal(result.rules[0].modifications.length, 2);
  assert.equal(result.rules[1].successes, 2);
  assert.equal(result.rules[2].successes, 8);
  assert.equal(result.rules[3].successes, 24);
  assert.equal(result.netSuccesses, 36);
  assert.equal(result.successes, 36);
});

test('result modifiers support fractional amounts and safe formulas', () => {
  const groups = [{ id: 'high', name: 'High dice', filter: { minValue: 8 } }];
  const rules = [
    { id: 'base-score', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { id: 'formula-mod', type: 'result-modifier', targetRuleId: 'base-score', operation: 'add', value: { expression: 'groupSum("high") / 10' } },
  ];
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([die(8), die(9), die(2)], rules, groups);
  assert.equal(result.rules[0].baseSuccesses, 2);
  assert.equal(result.rules[0].successes, 3.7);
  assert.equal(result.rules[1].successes, 1.7);
  assert.equal(result.successes, 3.7);
});

test('result modifiers can convert classified dice without changing rolled values or consuming dice', () => {
  const result = evaluatePostRollRules([10, 8, 2, 1, 5].map((value) => die(value)), [
    {
      id: 'classify', type: 'critical-outcomes',
      criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 8 },
      failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 },
      criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2,
    },
    { id: 'convert-success', type: 'result-modifier', targetRuleId: 'classify', operation: 'convert-outcomes', fromOutcome: 'success', toOutcome: 'failure', count: 1 },
    { id: 'convert-critical', type: 'result-modifier', targetRuleId: 'classify', operation: 'convert-outcomes', fromOutcome: 'critical-success', toOutcome: 'success', count: 1 },
  ]);
  const classification = result.rules[0];
  assert.equal(classification.baseSuccesses, 0);
  assert.equal(classification.successes, -3);
  assert.equal(classification.normalSuccessDice, 1);
  assert.equal(classification.failureDice, 2);
  assert.equal(classification.criticalSuccessDice, 0);
  assert.equal(classification.criticalFailureDice, 1);
  assert.equal(classification.dieTrace.find((trace) => trace.dieIndex === 0).outcome, 'success');
  assert.equal(classification.dieTrace.find((trace) => trace.dieIndex === 1).outcome, 'failure');
  assert.equal(result.rules[1].consumedDice, 0);
  assert.equal(result.rules[2].consumedDice, 0);
  assert.equal(result.netSuccesses, -3);
  assert.equal(result.successes, 0);
});

test('result modifier validation rejects forward references, invalid targets and dice consumption', () => {
  const base = { id: 'base', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 };
  assert.equal(isPostRollRules([{ id: 'mod', type: 'result-modifier', targetRuleId: 'base', operation: 'add', value: 1 }, base]), false);
  assert.equal(isPostRollRules([base, { id: 'mod', type: 'result-modifier', targetRuleId: 'missing', operation: 'add', value: 1 }]), false);
  assert.equal(isPostRollRules([base, { id: 'mod', type: 'result-modifier', targetRuleId: 'base', operation: 'add', value: 1, consumeDice: true }]), false);
  assert.equal(isPostRollRules([base, { id: 'mod', type: 'result-modifier', targetRuleId: 'base', operation: 'convert-outcomes', fromOutcome: 'success', toOutcome: 'failure', count: 1 }]), false);
});

test('default modifier rules accept a target rule ID and the editor exposes modifier controls', async () => {
  const rule = createDefaultPostRollRule('result-modifier', 'bonus', 'base');
  assert.equal(rule.type, 'result-modifier');
  assert.equal(rule.targetRuleId, 'base');
  assert.equal(isPostRollRules([
    { id: 'base', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 }, rule,
  ]), true);
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  for (const label of ['Target result', 'Convert die classifications', 'Modifier amount', 'Number of dice to convert']) {
    assert.ok(source.includes(label), `missing modifier editor control ${label}`);
  }
  assert.match(source, /numeric\.step = 'any'/);
  assert.match(source, /record\.ruleResult === ruleId \|\| record\.targetRuleId === ruleId/);
  assert.match(source, /postRollDieGroupExpressionRuleIds\(record\.expression\)/);
  assert.match(source, /This type change would invalidate a later rule reference\./);
  assert.match(source, /Source and destination classifications must be different\./);
});

test('fixed fractional modifier values are valid but structural quantities remain integers', () => {
  const rules = [
    { id: 'base', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { id: 'fractional', type: 'result-modifier', targetRuleId: 'base', operation: 'add', value: 0.5 },
  ];
  assert.equal(isPostRollRules(rules), true);
  assert.equal(evaluatePostRollRules([die(8)], rules).rules[0].successes, 1.5);
  assert.equal(isPostRollRules([{ id: 'bad-set', type: 'matching-sets', matchSize: 2.5, face: null, successesPerSet: 1 }]), false);
});

test('result modifiers support conditional application and conditions can reference earlier rule outputs', () => {
  const rules = [
    { id: 'base', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { id: 'gate', type: 'success-count', when: { operator: '>=', value: 10 }, successesPerDie: 1 },
    { id: 'conditional-add', type: 'result-modifier', targetRuleId: 'base', operation: 'add', value: 3,
      when: { operator: '>=', value: { expression: 'ruleResult("gate") + 1' } } },
    { id: 'conditional-skip', type: 'result-modifier', targetRuleId: 'base', operation: 'add', value: 9,
      when: { operator: '>', value: 100 } },
  ];
  assert.equal(isPostRollRules(rules), true);
  const result = evaluatePostRollRules([die(10), die(8)], rules);
  assert.equal(result.rules[0].successes, 5);
  assert.equal(result.rules[1].successes, 1);
  assert.equal(result.rules[2].successes, 3);
  assert.match(result.rules[3].detail, /Condition not met/);
  assert.equal(result.rules[3].successes, 0);
  assert.equal(result.rules[0].modifications.length, 1);
  assert.equal(result.successes, 6);
  assert.equal(isPostRollRules([
    ...rules.slice(0, 2),
    { ...rules[2], when: { operator: '>=', value: { ruleResult: 'future' } } },
    { id: 'future', type: 'success-count', when: { operator: '>=', value: 1 }, successesPerDie: 1 },
  ]), false);
});

test('minimum and maximum modifiers clamp chained results', () => {
  const rules = [
    { id: 'base', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { id: 'minimum', type: 'result-modifier', targetRuleId: 'base', operation: 'minimum', value: 5 },
    { id: 'maximum', type: 'result-modifier', targetRuleId: 'base', operation: 'maximum', value: 3 },
  ];
  assert.equal(isPostRollRules(rules), true);
  const result = evaluatePostRollRules([die(8), die(9)], rules);
  assert.equal(result.rules[0].baseSuccesses, 2);
  assert.equal(result.rules[0].successes, 3);
  assert.deepEqual(result.rules[0].modifications.map((item) => [item.before, item.after]), [[2, 5], [5, 3]]);
  assert.deepEqual(result.rules.map((item) => item.successes), [3, 3, -2]);
  assert.equal(result.successes, 3);
});

test('outcome conversion supports per-die conditions and deterministic candidate ordering', () => {
  const result = evaluatePostRollRules([10, 9, 8].map((value) => die(value)), [
    { id: 'classify', type: 'critical-outcomes',
      criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 8 },
      failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 },
      criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 },
    { id: 'convert', type: 'result-modifier', targetRuleId: 'classify', operation: 'convert-outcomes',
      fromOutcome: 'success', toOutcome: 'failure', count: 1,
      dieWhen: { operator: '>=', value: 8 }, selection: 'highest-value' },
  ]);
  const classification = result.rules[0];
  assert.equal(classification.successes, 2);
  assert.equal(classification.normalSuccessDice, 1);
  assert.equal(classification.failureDice, 1);
  assert.equal(classification.dieTrace.find((trace) => trace.dieIndex === 1).outcome, 'failure');
  assert.equal(classification.dieTrace.find((trace) => trace.dieIndex === 2).outcome, 'success');
  assert.equal(result.rules[1].successes, -2);
  assert.equal(result.successes, 2);
});

test('modifier editor exposes conditional, min/max and per-die conversion controls', async () => {
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  for (const label of ['Set minimum', 'Set maximum', 'Apply only when the target result meets a condition', 'Choose dice by', 'Only change dice whose rolled value meets a condition', 'Cancel result', 'Replace classifications', 'Protect classifications', 'Classification priority (-100 to 100)']) {
    assert.ok(source.includes(label), `missing modifier editor control ${label}`);
  }
});


test('cancel-result zeros a prior result and blocks later modifiers targeting it', () => {
  const result = evaluatePostRollRules([die(8), die(6), die(3)], [
    { id: 'base', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { id: 'cancel', type: 'result-modifier', targetRuleId: 'base', operation: 'cancel-result' },
    { id: 'blocked-bonus', type: 'result-modifier', targetRuleId: 'base', operation: 'add', value: 5 },
    { id: 'independent', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
  ]);
  assert.equal(isPostRollRules([
    { id: 'base', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { id: 'cancel', type: 'result-modifier', targetRuleId: 'base', operation: 'cancel-result' },
  ]), true);
  assert.equal(result.rules[0].successes, 0);
  assert.equal(result.rules[0].cancelled, true);
  assert.equal(result.rules[0].modifications[0].operation, 'cancel-result');
  assert.equal(result.rules[1].successes, -1);
  assert.match(result.rules[2].detail, /already cancelled/);
  assert.equal(result.rules[3].successes, 2);
  assert.equal(result.successes, 2);
});

test('protected classifications cannot be replaced even by a higher-priority rule', () => {
  const result = evaluatePostRollRules([die(10), die(9), die(8), die(2)], [
    { id: 'classify', type: 'critical-outcomes', criticalSuccessWhen: { operator: '>=', value: 10 },
      successWhen: { operator: '>=', value: 8 }, failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 },
      criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 },
    { id: 'protect-nine', type: 'result-modifier', targetRuleId: 'classify', operation: 'protect-outcomes',
      outcomes: ['success'], dieWhen: { operator: '=', value: 9 } },
    { id: 'replace-all', type: 'result-modifier', targetRuleId: 'classify', operation: 'replace-outcomes',
      fromOutcome: 'success', toOutcome: 'failure', priority: 100 },
  ]);
  const classification = result.rules[0];
  assert.equal(classification.dieTrace.find((trace) => trace.dieIndex === 1).classificationProtected, true);
  assert.equal(classification.dieTrace.find((trace) => trace.dieIndex === 1).outcome, 'success');
  assert.equal(classification.dieTrace.find((trace) => trace.dieIndex === 2).outcome, 'failure');
  assert.equal(classification.dieTrace.find((trace) => trace.dieIndex === 2).classificationPriority, 100);
  assert.equal(classification.normalSuccessDice, 1);
  assert.equal(classification.failureDice, 2);
  assert.equal(result.rules[1].successes, 0);
  assert.equal(result.rules[2].successes, -2);
});

test('classification priorities block lower-priority conflicts but allow explicit equal-priority chains', () => {
  const result = evaluatePostRollRules([die(8)], [
    { id: 'classify', type: 'critical-outcomes', criticalSuccessWhen: { operator: '>=', value: 10 },
      successWhen: { operator: '>=', value: 8 }, failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 },
      criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 },
    { id: 'first-change', type: 'result-modifier', targetRuleId: 'classify', operation: 'convert-outcomes',
      fromOutcome: 'success', toOutcome: 'failure', count: 1, priority: 2 },
    { id: 'lower-priority', type: 'result-modifier', targetRuleId: 'classify', operation: 'replace-outcomes',
      fromOutcome: 'failure', toOutcome: 'critical-success', priority: 1 },
    { id: 'equal-priority-chain', type: 'result-modifier', targetRuleId: 'classify', operation: 'replace-outcomes',
      fromOutcome: 'failure', toOutcome: 'critical-success', priority: 2 },
    { id: 'higher-priority-override', type: 'result-modifier', targetRuleId: 'classify', operation: 'replace-outcomes',
      fromOutcome: 'success', toOutcome: 'critical-failure', priority: 3 },
    { id: 'same-priority-conflict', type: 'result-modifier', targetRuleId: 'classify', operation: 'replace-outcomes',
      fromOutcome: 'success', toOutcome: 'critical-success', priority: 3 },
  ]);
  const trace = result.rules[0].dieTrace[0];
  assert.equal(trace.outcome, 'critical-failure');
  assert.equal(trace.baseOutcome, 'success');
  assert.equal(trace.classificationPriority, 3);
  assert.match(result.rules[2].detail, /higher or equal classification priority/);
  assert.equal(result.rules[3].successes, 3);
  assert.equal(result.rules[4].successes, -4);
  assert.match(result.rules[5].detail, /higher or equal classification priority/);
  assert.equal(result.rules[0].successes, -2);
  assert.equal(result.successes, 0);
});

test('modifier validation requires bounded conversion counts, priorities and protected categories', () => {
  const base = { id: 'classify', type: 'critical-outcomes', criticalSuccessWhen: { operator: '>=', value: 10 },
    successWhen: { operator: '>=', value: 8 }, failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 },
    criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 };
  assert.equal(isPostRollRules([base, { id: 'replace', type: 'result-modifier', targetRuleId: 'classify',
    operation: 'replace-outcomes', fromOutcome: 'success', toOutcome: 'failure' }]), true);
  assert.equal(isPostRollRules([base, { id: 'convert', type: 'result-modifier', targetRuleId: 'classify',
    operation: 'convert-outcomes', fromOutcome: 'success', toOutcome: 'failure' }]), false);
  assert.equal(isPostRollRules([base, { id: 'bad-priority', type: 'result-modifier', targetRuleId: 'classify',
    operation: 'replace-outcomes', fromOutcome: 'success', toOutcome: 'failure', priority: 101 }]), false);
  assert.equal(isPostRollRules([base, { id: 'bad-protection', type: 'result-modifier', targetRuleId: 'classify',
    operation: 'protect-outcomes', outcomes: [] }]), false);
  assert.equal(isPostRollRules([base, { id: 'cancel', type: 'result-modifier', targetRuleId: 'classify', operation: 'cancel-result' }]), true);
});

test('named-group outcome aggregates read classifications after ordered conversions and feed later modifiers', () => {
  const groups = [{ id: 'high', name: 'High dice', filter: { minValue: 8 } }];
  const result = evaluatePostRollRules([die(10), die(9), die(8), die(2)], [
    {
      id: 'classify', type: 'critical-outcomes',
      criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 8 },
      failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 },
      criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2,
    },
    { id: 'convert', type: 'result-modifier', targetRuleId: 'classify', operation: 'convert-outcomes', fromOutcome: 'success', toOutcome: 'failure', count: 1, selection: 'highest-value' },
    { id: 'group-bonus', type: 'result-modifier', targetRuleId: 'classify', operation: 'add', value: { expression: 'groupOutcomeCount("high", "classify", "success") + groupOutcomeScore("high", "classify")' } },
  ], groups);
  assert.equal(isPostRollRules([
    { id: 'classify', type: 'critical-outcomes', criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 8 }, failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 }, criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 },
    { id: 'group-bonus', type: 'result-modifier', targetRuleId: 'classify', operation: 'add', value: { expression: 'groupOutcomeCount("high", "classify", "success") + groupOutcomeScore("high", "classify")' } },
  ], groups), true);
  assert.equal(result.rules[0].successes, 4);
  assert.equal(result.rules[2].successes, 3);
  assert.equal(result.rules[0].dieTrace.find((trace) => trace.dieIndex === 1).outcome, 'failure');
  assert.equal(result.successes, 4);
});

test('named groups derived from outcomes see post-modifier classifications', () => {
  const groups = [{ id: 'final-failures', name: 'Final failures', filter: {}, source: { ruleId: 'classify', mode: 'die-outcome', outcomes: ['failure'] } }];
  const rules = [
    { id: 'classify', type: 'critical-outcomes', criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 8 }, failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 }, criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 },
    { id: 'convert', type: 'result-modifier', targetRuleId: 'classify', operation: 'convert-outcomes', fromOutcome: 'success', toOutcome: 'failure', count: 1, selection: 'highest-value' },
    { id: 'count-final-failures', type: 'success-count', groupId: 'final-failures', when: { operator: '>=', value: 1 }, successesPerDie: 1 },
  ];
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([die(10), die(9), die(8), die(2)], rules, groups);
  assert.deepEqual(result.rules[2].scopeDiceIndices, [1, 3]);
  assert.equal(result.rules[2].successes, 2);
});

test('group outcome formula helpers reject missing groups and non-classification rule targets', () => {
  const classify = { id: 'classify', type: 'critical-outcomes', criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 8 }, failureWhen: { operator: '<=', value: 2 }, criticalFailureWhen: { operator: '<=', value: 1 }, criticalSuccessesPerDie: 2, successesPerDie: 1, failurePenaltyPerDie: 1, criticalFailurePenaltyPerDie: 2 };
  const modifier = { id: 'bonus', type: 'result-modifier', targetRuleId: 'classify', operation: 'add', value: { expression: 'groupOutcomeCount("high", "classify", "success")' } };
  const groups = [{ id: 'high', name: 'High', filter: { minValue: 8 } }];
  assert.equal(isPostRollRules([classify, modifier], groups), true);
  assert.equal(isPostRollRules([classify, { ...modifier, value: { expression: 'groupOutcomeCount("missing", "classify", "success")' } }], groups), false);
  assert.equal(isPostRollRules([
    { id: 'classify', type: 'success-count', when: { operator: '>=', value: 8 }, successesPerDie: 1 },
    { ...modifier, targetRuleId: 'classify', value: { expression: 'groupOutcomeScore("high", "classify")' } },
  ], groups), false);
});


test('numeric formula editor documents classification-aware group aggregates', async () => {
  const source = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  assert.match(source, /groupOutcomeCount\(\"group-id\", \"classification-rule\", \"success\"\)/);
  assert.match(source, /groupOutcomeScore\(\"group-id\", \"classification-rule\"\)/);
});

test('Labeled d10 pools count 6+ successes and add two per pair of tens', () => {
  const groups = [{ id: 'all-tens', name: 'All tens', filter: {}, resultCondition: { operator: '=', value: 10 } }];
  const result = evaluatePostRollRules([
    die(10, { label: 'Normal' }), die(10, { label: 'Hunger' }),
    die(8, { label: 'Normal' }), die(6, { label: 'Hunger' }),
    die(4, { label: 'Normal' }), die(2, { label: 'Hunger' }),
  ], [
    { id: 'base-successes', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'critical-pair-bonus', type: 'matching-sets', groupId: 'all-tens', matchSize: 2, face: 10, successesPerSet: 2 },
  ], groups);
  assert.deepEqual(result.rules.map((rule) => rule.successes), [4, 2]);
  assert.equal(result.successes, 6);
});

test('visual dice classifications are configurable on any dice-selecting rule and independent of group names', () => {
  const groups = [
    { id: 'group-a', name: 'Any label', filter: {}, resultCondition: { operator: '=', value: 10 } },
  ];
  const rules = [{
    id: 'classify', type: 'success-count', groupId: 'group-a',
    when: { operator: '>=', value: 6 }, successesPerDie: 1,
    visualClassification: { label: 'Momentum', color: '#8B5CF6' },
  }];
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([die(10)], rules, groups);
  assert.equal(result.rules[0].groupName, 'Any label');
  assert.deepEqual(result.rules[0].visualClassification, { label: 'Momentum', color: '#8B5CF6' });
  assert.equal(isPostRollRules([{ ...rules[0], visualClassification: { label: '', color: '#8B5CF6' } }], groups), false);
  assert.equal(isPostRollRules([{ ...rules[0], visualClassification: { label: 'Momentum', color: 'red' } }], groups), false);
});


test('visual classification priority resolves overlaps; ties keep the first Template rule', () => {
  const rules = [
    { id: 'first', visualClassification: { label: 'First', color: '#111111', priority: 10 }, selectedDiceIndices: [0, 1] },
    { id: 'higher', visualClassification: { label: 'Higher', color: '#222222', priority: 20 }, selectedDiceIndices: [0] },
    { id: 'tie-later', visualClassification: { label: 'Tie later', color: '#333333', priority: 20 }, selectedDiceIndices: [0] },
    { id: 'other-die', visualClassification: { label: 'Other', color: '#444444', priority: 100 }, selectedDiceIndices: [1] },
  ];
  assert.deepEqual(resolvePostRollVisualClassificationForDie(rules, 0), rules[1].visualClassification);
  assert.deepEqual(resolvePostRollVisualClassificationForDie(rules, 1), rules[3].visualClassification);
  assert.equal(resolvePostRollVisualClassificationForDie(rules, 2), undefined);
});

test('visual classification priority validates as an optional integer from -100 to 100', () => {
  const base = {
    id: 'priority-classification', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1,
    visualClassification: { label: 'Priority', color: '#8B5CF6', priority: 75 },
  };
  assert.equal(isPostRollRules([base]), true);
  assert.equal(isPostRollRules([{ ...base, visualClassification: { ...base.visualClassification, priority: 101 } }]), false);
  assert.equal(isPostRollRules([{ ...base, visualClassification: { ...base.visualClassification, priority: 1.5 } }]), false);
});

test('legacy visual-outcome presets are translated into generic visual classifications', () => {
  const legacyRule = {
    id: 'legacy', type: 'critical-outcomes', visualOutcome: 'bestial',
    criticalSuccessWhen: { operator: '>=', value: 10 },
    successWhen: { operator: '>=', value: 6 },
    failureWhen: { operator: '<=', value: 5 },
    criticalFailureWhen: { operator: '<=', value: 1 },
    criticalSuccessesPerDie: 0, successesPerDie: 0,
    failurePenaltyPerDie: 0, criticalFailurePenaltyPerDie: 0,
  };
  const result = evaluatePostRollRules([die(1)], [legacyRule]);
  assert.deepEqual(result.rules[0].visualClassification, {
    label: 'Bestial failure', color: '#DC2626', outcomes: ['critical-failure'],
  });
});

test('Labeled pools identify separate critical markers without changing the success total', () => {
  const groups = [
    { id: 'all-tens', name: 'All tens', filter: {}, resultCondition: { operator: '=', value: 10 } },
    { id: 'messy-critical', name: 'Messy Critical', filter: {}, expression: 'die.label == "Fome" && ruleSelected("pairs-of-tens") && ruleResult("base-successes") + ruleResult("pairs-of-tens") >= 3' },
    { id: 'bestial-failure', name: 'Bestial Failure', filter: {}, expression: 'die.label == "Fome" && die.value == 1 && ruleResult("base-successes") + ruleResult("pairs-of-tens") < 3' },
  ];
  const marker = (id, groupId, priority) => ({
    id, type: 'critical-outcomes', groupId,
    criticalSuccessWhen: { operator: '>=', value: 10 },
    successWhen: { operator: '>=', value: 6 },
    failureWhen: { operator: '<=', value: 5 },
    criticalFailureWhen: { operator: '<=', value: 1 },
    criticalSuccessesPerDie: 0, successesPerDie: 0,
    failurePenaltyPerDie: 0, criticalFailurePenaltyPerDie: 0,
    priority,
  });
  const rules = [
    { id: 'base-successes', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'pairs-of-tens', type: 'matching-sets', groupId: 'all-tens', matchSize: 2, face: 10, successesPerSet: 2 },
    marker('messy-marker', 'messy-critical', ['critical-success', 'critical-failure', 'success', 'failure']),
    marker('bestial-marker', 'bestial-failure', ['critical-failure', 'critical-success', 'success', 'failure']),
  ];
  assert.equal(parseFormula('4d10[Normal] + 2d10[Fome]').ok, true);
  assert.equal(isPostRollDieGroups(groups), true);
  assert.equal(isPostRollRules(rules, groups), true);

  const messy = evaluatePostRollRules([
    die(10, { label: 'Normal' }), die(10, { label: 'Fome' }),
    die(6, { label: 'Normal' }), die(1, { label: 'Fome' }),
  ], rules, groups);
  assert.equal(messy.successes, 5);
  assert.deepEqual(messy.rules[2].scopeDiceIndices, [1]);
  assert.equal(messy.rules[2].dieTrace.find((trace) => trace.dieIndex === 1).outcome, 'critical-success');
  assert.equal(messy.rules[3].scopeDiceIndices.length, 0);

  const bestial = evaluatePostRollRules([
    die(10, { label: 'Normal' }), die(2, { label: 'Fome' }),
    die(4, { label: 'Normal' }), die(1, { label: 'Fome' }),
  ], rules, groups);
  assert.equal(bestial.successes, 1);
  assert.deepEqual(bestial.rules[2].scopeDiceIndices, []);
  assert.deepEqual(bestial.rules[3].scopeDiceIndices, [3]);
  assert.equal(bestial.rules[3].dieTrace.find((trace) => trace.dieIndex === 3).outcome, 'critical-failure');
});

test('Post-Roll editor supports per-rule collapse and numeric field snapshots', async () => {
  const editor = await readFile(new URL('../src/views/templateFieldEditor.ts', import.meta.url), 'utf8');
  const api = await readFile(new URL('../src/integration/diceRollTogetherApi.ts', import.meta.url), 'utf8');
  assert.match(editor, /postRollRuleCollapseState/);
  assert.match(editor, /Collapse rule/);
  assert.match(editor, /Expand rule/);
  assert.match(editor, /fieldValue\("numeric-field-key"\)/);
  assert.match(api, /postRollNumericFieldReferences/);
  assert.match(api, /Number or Rating Field/);
  assert.match(api, /postRollReferences/);
});

test('fieldValue references are accepted in per-die group expressions with prior rule and group helpers', () => {
  const groups = [
    { id: 'prgroup-mx4a8zjj-s9w1', name: 'All Tens', filter: {}, resultCondition: { operator: '=', value: 10 } },
    {
      id: 'paired-hunger-tens', name: 'Paired Hunger Tens', filter: {},
      expression: 'die.label == "hunger" && die.value == 10 && groupCount("prgroup-mx4a8zjj-s9w1") >= 2 && ruleResult("postroll-mx46iuvh-r7qvk3") + ruleResult("matching-pairs") >= fieldValue("difficult")',
    },
  ];
  const rules = [
    { id: 'postroll-mx46iuvh-r7qvk3', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'matching-pairs', type: 'matching-sets', groupId: 'prgroup-mx4a8zjj-s9w1', matchSize: 2, face: 10, successesPerSet: 2 },
    { id: 'messy-marker', type: 'critical-outcomes', groupId: 'paired-hunger-tens', criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 6 }, failureWhen: { operator: '<=', value: 5 }, criticalFailureWhen: { operator: '<=', value: 1 }, criticalSuccessesPerDie: 0, successesPerDie: 0, failurePenaltyPerDie: 0, criticalFailurePenaltyPerDie: 0 },
  ];
  assert.equal(isPostRollDieGroups(groups), true);
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([
    die(10, { label: 'normal' }), die(10, { label: 'hunger' }), die(6, { label: 'normal' }),
  ], rules, groups, { difficult: 3 });
  assert.deepEqual(result.rules[2].scopeDiceIndices, [1]);
});

test('fieldValue references are extracted from both rule and group expressions', async () => {
  const source = await readFile(new URL('../src/statblocks/postRollRules.ts', import.meta.url), 'utf8');
  assert.match(source, /export function postRollRulesFieldIds/);
  assert.match(source, /name === 'fieldvalue'/);
  const api = await readFile(new URL('../src/integration/diceRollTogetherApi.ts', import.meta.url), 'utf8');
  assert.match(api, /postRollNumericFieldReferences/);
  assert.match(api, /referenceValues/);
});

test('Post-Roll group membership expressions accept multiline whitespace, field snapshots and rule/group references', () => {
  const expression = [
    'die.label == "hunger" &&',
    '\tdie.value == 10 &&',
    'groupCount("all-tens") >= 2 &&',
    'ruleResult("base-successes") +',
    'ruleResult("pairs-of-tens") >= fieldValue("difficult")',
  ].join('\r\n');
  const groups = [
    { id: 'all-tens', name: 'All Tens', filter: {}, resultCondition: { operator: '=', value: 10 } },
    { id: 'paired-hunger-tens', name: 'Paired Hunger Tens', filter: {}, expression },
  ];
  const rules = [
    { id: 'base-successes', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'pairs-of-tens', type: 'matching-sets', groupId: 'all-tens', matchSize: 2, face: 10, successesPerSet: 2 },
    { id: 'mark-hunger-ten', type: 'success-count', groupId: 'paired-hunger-tens', when: { operator: '>=', value: 1 }, successesPerDie: 1 },
  ];
  assert.equal(isPostRollDieGroups(groups), true);
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([
    die(10, { label: 'normal' }), die(10, { label: 'hunger' }), die(6, { label: 'normal' }),
  ], rules, groups, { difficult: 3 });
  assert.deepEqual(result.rules[2].selectedDiceIndices, [1]);
  assert.equal(result.rules[2].successes, 1);
  assert.equal(isPostRollDieGroups([{ id: 'unsafe', name: 'Unsafe', filter: {}, expression: 'die.value > 1\u000b' }]), false);
});

test('Post-Roll numeric expressions accept line breaks and tabs but reject other control characters', () => {
  const rules = [{ id: 'line-target', type: 'success-count', when: { operator: '>=', value: { expression: 'fieldValue("difficulty") +\n\t1' } }, successesPerDie: 1 }];
  assert.equal(isPostRollRules(rules), true);
  assert.equal(isPostRollRules([{ ...rules[0], when: { operator: '>=', value: { expression: 'fieldValue("difficulty") +\u000b1' } } }]), false);
});
test('matching-set group membership marks both dice only in contaminated pairs', () => {
  const groups = [
    { id: 'all-tens', name: 'All Tens', filter: {}, resultCondition: { operator: '=', value: 10 } },
    { id: 'messy-pairs', name: 'Messy pairs', filter: {}, expression: 'die.value == 10 && ruleSelected("pairs") && ruleGroupCount("pairs", "hunger") > 0 && ruleResult("base") + ruleResult("pairs") >= fieldValue("difficult")' },
    { id: 'clean-pairs', name: 'Clean pairs', filter: {}, expression: 'die.value == 10 && ruleSelected("pairs") && ruleGroupCount("pairs", "hunger") == 0 && ruleResult("base") + ruleResult("pairs") >= fieldValue("difficult")' },
  ];
  const marker = (id, groupId) => ({ id, type: 'critical-outcomes', groupId,
    criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 6 },
    failureWhen: { operator: '<=', value: 5 }, criticalFailureWhen: { operator: '<=', value: 1 },
    criticalSuccessesPerDie: 0, successesPerDie: 0, failurePenaltyPerDie: 0, criticalFailurePenaltyPerDie: 0 });
  const rules = [
    { id: 'base', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'pairs', type: 'matching-sets', groupId: 'all-tens', matchSize: 2, face: 10, successesPerSet: 2 },
    marker('messy-marker', 'messy-pairs'), marker('clean-marker', 'clean-pairs'),
  ];
  assert.equal(isPostRollDieGroups(groups), true);
  assert.equal(isPostRollRules(rules, groups), true);
  const result = evaluatePostRollRules([
    die(10, { label: 'normal' }), die(10, { label: 'hunger' }),
    die(10, { label: 'normal' }), die(10, { label: 'normal' }), die(6, { label: 'normal' }),
  ], rules, groups, { difficult: 3 });
  assert.deepEqual(result.rules[2].selectedDiceIndices, [0, 1]);
  assert.deepEqual(result.rules[3].selectedDiceIndices, [2, 3]);
});

test('ruleGroupCount rejects references to non-matching-set rules', () => {
  const groups = [{ id: 'invalid', name: 'Invalid', filter: {}, expression: 'die.value == 10 && ruleGroupCount("base", "hunger") > 0' }];
  const rules = [{ id: 'base', type: 'success-count', when: { operator: '>=', value: 6 }, successesPerDie: 1 },
    { id: 'marker', type: 'success-count', groupId: 'invalid', when: { operator: '>=', value: 1 }, successesPerDie: 1 }];
  assert.equal(isPostRollDieGroups(groups), true);
  assert.equal(isPostRollRules(rules, groups), false);
});


test('real labeled V5-style d10 formula distinguishes a clean pair from a contaminated pair', () => {
  const parsed = parseFormula('3d10cs>5 + 1d10cs>5[hunger]');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const rolled = rollFormula(parsed, () => 0.999);
  assert.deepEqual(rolled.rolls.map((item) => item.label ?? 'normal'), ['normal', 'normal', 'normal', 'hunger']);
  const groups = [
    { id: 'all-tens', name: 'All Tens', filter: {}, resultCondition: { operator: '=', value: 10 } },
    { id: 'messy-pairs', name: 'Messy pairs', filter: {}, expression: 'die.value == 10 && ruleSelected("pairs") && ruleGroupCount("pairs", "hunger") > 0' },
    { id: 'clean-pairs', name: 'Clean pairs', filter: {}, expression: 'die.value == 10 && ruleSelected("pairs") && ruleGroupCount("pairs", "hunger") == 0' },
  ];
  const marker = (id, groupId) => ({ id, type: 'critical-outcomes', groupId,
    criticalSuccessWhen: { operator: '>=', value: 10 }, successWhen: { operator: '>=', value: 6 },
    failureWhen: { operator: '<=', value: 5 }, criticalFailureWhen: { operator: '<=', value: 1 },
    criticalSuccessesPerDie: 0, successesPerDie: 0, failurePenaltyPerDie: 0, criticalFailurePenaltyPerDie: 0 });
  const rules = [
    { id: 'pairs', type: 'matching-sets', groupId: 'all-tens', matchSize: 2, face: 10, successesPerSet: 2 },
    marker('messy-marker', 'messy-pairs'), marker('clean-marker', 'clean-pairs'),
  ];
  const result = evaluatePostRollRules(rolled.rolls, rules, groups);
  assert.deepEqual(result.rules[1].selectedDiceIndices, [2, 3]);
  assert.deepEqual(result.rules[2].selectedDiceIndices, [0, 1]);
});
