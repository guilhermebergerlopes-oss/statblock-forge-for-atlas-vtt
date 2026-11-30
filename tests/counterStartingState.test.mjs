import test from 'node:test';
import assert from 'node:assert/strict';
import {
  counterPresetInitialUsed,
  resolveInlineCounterRows,
  updateInlineCounterUsedValue,
} from '../src/statblocks/inlineCountersFieldEditorModel.ts';
import { resolveCounterFormulaReference } from '../src/statblocks/counterFormulaReferenceModel.ts';

const field = {
  key: 'spellSlots',
  label: 'Spell Slots',
  type: 'counters',
  counterRows: [
    { name: 'Arcane', max: 3 },
    { name: 'Divine', max: 2, startFull: false },
  ],
};

test('Counter preset starting state defaults to Full and supports Empty', () => {
  assert.equal(counterPresetInitialUsed(3, undefined), 0);
  assert.equal(counterPresetInitialUsed(3, true), 0);
  assert.equal(counterPresetInitialUsed(3, false), 3);
});

test('new Counter rows resolve with their configured initial states', () => {
  const rows = resolveInlineCounterRows(undefined, field);
  assert.deepEqual(rows.map((row) => ({ name: row.name, max: row.max, used: row.used })), [
    { name: 'Arcane', max: 3, used: 0 },
    { name: 'Divine', max: 2, used: 2 },
  ]);
});

test('saved per-statblock usage takes precedence over a changed preset starting state', () => {
  const stored = [
    { name: 'Arcane', max: 3, used: 1 },
    { name: 'Divine', max: 2, used: 0 },
  ];
  const rows = resolveInlineCounterRows(stored, field);
  assert.deepEqual(rows.map((row) => row.used), [1, 0]);
});

test('first edit materializes Empty preset state into the statblock value', () => {
  const next = updateInlineCounterUsedValue(undefined, field, 0, 1);
  assert.deepEqual(next.map((row) => row.used), [1, 2]);
});

test('Counter formulas read the configured Empty starting state', () => {
  assert.deepEqual(resolveCounterFormulaReference(field, undefined, ['1', 'remaining']), {
    matched: true,
    value: 0,
  });
  assert.deepEqual(resolveCounterFormulaReference(field, undefined, ['total', 'used']), {
    matched: true,
    value: 2,
  });
});

test('Rest calculations use the same initial state as rendering and formulas', async () => {
  const { effectiveRestCounterRows } = await import('../src/statblocks/restRecoveryModel.ts');
  const rows = effectiveRestCounterRows(undefined, field);
  assert.deepEqual(rows.map((row) => row.used), [0, 2]);
});

test('Counter row editor exposes a per-row Full/Empty starting-state selector', async () => {
  const { readFile } = await import('node:fs/promises');
  const editor = await readFile(new URL('../src/views/templateCounterPresetsEditor.ts', import.meta.url), 'utf8');
  assert.match(editor, /selectInput\(row\.startFull === false \? 'empty' : 'full'/);
  assert.match(editor, /\{ value: 'full', label: 'Full' \}/);
  assert.match(editor, /\{ value: 'empty', label: 'Empty' \}/);
  assert.match(editor, /row\.startFull = false/);
  assert.match(editor, /statblock-forge__counter-preset-name/);
  assert.match(editor, /statblock-forge__counter-preset-maximum/);
  assert.match(editor, /statblock-forge__counter-preset-start/);
  assert.match(editor, /statblock-forge__counter-preset-recovery/);
  const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(styles, /\.statblock-forge__counter-preset-name \{ grid-column: 1 \/ 3; \}/);
  assert.match(styles, /\.statblock-forge__counter-preset-recovery \{ grid-column: 2 \/ 4; \}/);
});
