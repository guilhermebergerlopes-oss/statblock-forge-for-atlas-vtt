import test from 'node:test';
import assert from 'node:assert/strict';
import { forgeDMScreenInstanceNumbers, groupForgeDMScreenTokens } from '../src/atlas/forgeDMScreenModel.ts';

const token = (instanceNumber, extra = {}) => ({
  kind: 'token',
  imagePath: 'goblin.webp',
  statblockPath: 'Goblin.md',
  instanceNumber,
  ...extra,
});

test('Forge DM Screen mirrors Atlas instance numbers for repeated token artwork', () => {
  const rawTokens = {
    goblinA: token(1),
    goblinB: token(2),
    orc: { kind: 'token', imagePath: 'orc.webp', instanceNumber: 1 },
  };
  const numbers = forgeDMScreenInstanceNumbers(rawTokens, true, undefined, undefined);

  assert.deepEqual([...numbers], [['goblinA', 1], ['goblinB', 2]]);
  const groups = groupForgeDMScreenTokens(rawTokens, () => true, [], numbers);
  assert.deepEqual(groups[0].tokens.map(({ instanceNumber }) => instanceNumber), [1, 2]);
});

test('instance numbers are omitted when Atlas instance badges are disabled', () => {
  const numbers = forgeDMScreenInstanceNumbers({ a: token(1), b: token(2) }, false, undefined, undefined);
  assert.equal(numbers.size, 0);
});

test('identical artwork on different levels does not create a badge on the viewed level', () => {
  const rawTokens = {
    first: token(1, { level: 'ground' }),
    second: token(2, { level: 'upper' }),
    third: token(3, { level: 'ground' }),
  };
  const numbers = forgeDMScreenInstanceNumbers(
    rawTokens,
    true,
    [{ id: 'ground' }, { id: 'upper' }],
    'upper',
  );

  assert.deepEqual([...numbers], []);
});

test('instance numbers count tokens assigned to the viewed level, including all-level and off-map tokens', () => {
  const rawTokens = {
    first: token(1, { level: 'ground' }),
    allLevels: token(2, { levels: 'all' }),
    offMap: token(3, { level: 'ground', offMap: true }),
    otherLevel: token(4, { level: 'upper' }),
  };
  const numbers = forgeDMScreenInstanceNumbers(
    rawTokens,
    true,
    [{ id: 'ground' }, { id: 'upper' }],
    'ground',
  );

  assert.deepEqual([...numbers], [['first', 1], ['allLevels', 2], ['offMap', 3]]);
});

test('missing instanceNumber uses Atlas default number one for repeated artwork', () => {
  const numbers = forgeDMScreenInstanceNumbers({ a: token(undefined), b: token(2) }, true, undefined, undefined);
  assert.deepEqual([...numbers], [['a', 1], ['b', 2]]);
});
