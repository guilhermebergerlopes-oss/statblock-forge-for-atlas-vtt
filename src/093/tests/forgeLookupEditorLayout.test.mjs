import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const editor = readFileSync(new URL('../src/views/templateForgeLookupEditor.ts', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

test('Forge Lookup rules render as separate cards with dedicated header, condition, and output areas', () => {
  assert.match(editor, /el\('article', 'statblock-forge__forge-lookup-rule'\)/);
  assert.match(editor, /statblock-forge__forge-lookup-rule-header/);
  assert.match(editor, /statblock-forge__forge-lookup-rule-body/);
  assert.match(editor, /body\.append\(conditionBlock, outputControl\)/);
  assert.match(editor, /header\.append\(el\('strong'.*actions\)/);
});

test('Forge Lookup condition formulas and outputs use readable multiline controls', () => {
  assert.match(editor, /textareaInput\(rule\.condition/);
  assert.match(editor, /textareaInput\(rule\.output/);
  assert.match(styles, /\.statblock-forge__forge-lookup-condition-formula[\s\S]*?font-family: var\(--font-monospace\)/);
  assert.match(styles, /\.statblock-forge__forge-lookup-rule-condition-inputs\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
});

test('Forge Lookup rule actions stay grouped in the card header and cards remain responsive', () => {
  assert.match(styles, /\.statblock-forge__forge-lookup-rule-actions/);
  assert.match(styles, /\.statblock-forge__forge-lookup-rule-header[\s\S]*?justify-content: space-between/);
  assert.match(styles, /@media \(max-width: 620px\)/);
});
