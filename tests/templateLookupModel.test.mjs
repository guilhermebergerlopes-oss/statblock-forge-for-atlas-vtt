import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLookupTable,
  lookupTableEntries,
  lookupTableNames,
  nextLookupEntryKey,
  removeLookupEntry,
  removeLookupTable,
  renameLookupEntry,
  renameLookupTable,
  setLookupEntry,
} from '../src/templates/templateLookupModel.ts';

function template() {
  return {
    lookups: {},
    layout: { blocks: [
      { id: 'root0001', type: 'stat', pattern: '{cr|lookup:xp}' },
      { id: 'section1', type: 'section', blocks: [
        { id: 'child001', type: 'text', fallback: '{fatigue|lookup:fatigueStatus}' },
      ] },
    ] },
  };
}

test('lookup tables support create, add, rename and remove rows', () => {
  const value = template();
  assert.equal(createLookupTable(value, 'xp'), 'xp');
  setLookupEntry(value, 'xp', '1', '200');
  setLookupEntry(value, 'xp', '2', '450');
  assert.deepEqual(lookupTableEntries(value, 'xp'), [
    { key: '1', value: '200' },
    { key: '2', value: '450' },
  ]);
  renameLookupEntry(value, 'xp', '2', '3');
  assert.deepEqual(lookupTableEntries(value, 'xp'), [
    { key: '1', value: '200' },
    { key: '3', value: '450' },
  ]);
  removeLookupEntry(value, 'xp', '1');
  assert.deepEqual(lookupTableEntries(value, 'xp'), [{ key: '3', value: '450' }]);
  assert.equal(nextLookupEntryKey(value, 'xp'), '0');
});

test('lookup names are unique without case sensitivity and follow Atlas-safe identifiers', () => {
  const value = template();
  createLookupTable(value, 'xp');
  assert.throws(() => createLookupTable(value, 'XP'), /already exists/i);
  assert.throws(() => createLookupTable(value, 'fatigue status'), /must start with a letter/i);
});

test('renaming a lookup updates references in nested block Patterns and Fallbacks', () => {
  const value = template();
  createLookupTable(value, 'xp');
  renameLookupTable(value, 'xp', 'experience');
  assert.deepEqual(lookupTableNames(value), ['experience']);
  assert.equal(value.layout.blocks[0].pattern, '{cr|lookup:experience}');
  assert.equal(value.layout.blocks[1].blocks[0].fallback, '{fatigue|lookup:fatigueStatus}');
});

test('renaming a lookup preserves chained Pattern filters', () => {
  const value = template();
  createLookupTable(value, 'oldName');
  value.layout.blocks[0].pattern = '{fatigue|lookup:oldName|upper}';
  renameLookupTable(value, 'oldName', 'newName');
  assert.equal(value.layout.blocks[0].pattern, '{fatigue|lookup:newName|upper}');
});

test('deleting a lookup leaves its references intact for the editor to repair', () => {
  const value = template();
  createLookupTable(value, 'xp');
  removeLookupTable(value, 'xp');
  assert.deepEqual(lookupTableNames(value), []);
  assert.equal(value.layout.blocks[0].pattern, '{cr|lookup:xp}');
  assert.equal(value.lookups, undefined);
});
