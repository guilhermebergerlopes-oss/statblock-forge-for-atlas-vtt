import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultPostRollRule, evaluatePostRollRules, isPostRollRules } from '../src/statblocks/postRollRules.ts';
import { parseFormula, FORMULA_LIMITS } from '../src/statblocks/atlasDiceEngine/parseFormula.ts';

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
