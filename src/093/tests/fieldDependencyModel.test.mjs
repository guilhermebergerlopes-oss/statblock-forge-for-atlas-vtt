import test from 'node:test';
import assert from 'node:assert/strict';
import {
  affectedFieldKeys,
  buildFieldDependentsIndex,
  fieldFormulaDependencyKeys,
} from '../src/statblocks/fieldDependencyModel.ts';

test('numeric formula dependencies include declared source Fields', () => {
  const fields = [
    { key: 'strength', type: 'number' },
    { key: 'proficiency', type: 'number' },
    { key: 'attack', type: 'number', formula: '{strength} + proficiency' },
  ];
  assert.deepEqual(fieldFormulaDependencyKeys(fields[2], fields).sort(), ['proficiency', 'strength']);
});

test('dice formula dependencies ignore labels and preserve referenced Field roots', () => {
  const fields = [
    { key: 'hunger', type: 'number' },
    { key: 'physical', type: 'counters' },
    { key: 'pool', type: 'dice', diceFormula: '({physical.0.remaining}+{hunger})d10[hunger]' },
  ];
  assert.deepEqual(fieldFormulaDependencyKeys(fields[2], fields).sort(), ['hunger', 'physical']);
});

test('dependency expansion is transitive and terminates safely on cycles', () => {
  const fields = [
    { key: 'source', type: 'number' },
    { key: 'derivedA', type: 'number', formula: '{source} + 1' },
    { key: 'derivedB', type: 'number', formula: '{derivedA} * 2' },
    { key: 'derivedC', type: 'number', formula: '{derivedB} + {source}' },
  ];
  const index = buildFieldDependentsIndex(fields);
  assert.deepEqual([...affectedFieldKeys(['source'], index)].sort(), ['derivedA', 'derivedB', 'derivedC', 'source']);
});
