import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inlinePairValueText, inlinePairValueIsVisibleBonus } from '../src/statblocks/inlinePairsFieldEditorModel.ts';
import { rollableBonusFormula } from '../src/statblocks/statblockValueRolls.ts';

const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
const model = await readFile(new URL('../src/statblocks/inlinePairsFieldEditorModel.ts', import.meta.url), 'utf8');
const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

test('Pairs editor opens inside its own inline Collection slot', () => {
  const start = renderer.indexOf('function createInlinePairsFieldValue(');
  const end = renderer.indexOf('/** Atlas Pairs is a labelled run-in line;', start);
  const source = renderer.slice(start, end);
  assert.match(source, /createInlineEditSlot\('div', 'statblock-forge__preview-inline-pairs-field'/);
  assert.match(source, /slot\.open\(layer, display\)/);
  assert.match(source, /slot\.close\(layer, display\)/);
  assert.doesNotMatch(source, /document\.body\.append|statblock-forge__pairs-modal|modalDialog/);
});

test('Pairs editor uses the shared inline editing flow and keeps Compendium focus connected', () => {
  const start = renderer.indexOf('function createInlinePairsFieldValue(');
  const end = renderer.indexOf('/** Atlas Pairs is a labelled run-in line;', start);
  const source = renderer.slice(start, end);
  assert.match(source, /eventRoot: layer/);
  assert.match(source, /containsFocusTarget: \(target\)/);
  assert.match(source, /appendFieldCompendiumPicker\(actions, field, layout, sample, runtime, language, layer\)/);
  assert.match(source, /handleKeyDown: \(event\) => event\.key === 'Tab'/);
  assert.match(source, /runtime\.navigate\(field\.key, event\.shiftKey \? -1 : 1\)/);
});

test('Pairs editor keeps add/remove, Custom, Compendium, validation, and save controls inline', () => {
  const start = renderer.indexOf('function createInlinePairsFieldValue(');
  const end = renderer.indexOf('/** Atlas Pairs is a labelled run-in line;', start);
  const source = renderer.slice(start, end);
  assert.match(source, /appendCustomCollectionValueAction\(actions, field, runtime, language\)/);
  assert.match(source, /appendFieldCompendiumPicker\(actions, field, layout, sample, runtime, language, layer\)/);
  assert.match(source, /addPair\.addEventListener\('click'/);
  assert.match(source, /remove\.addEventListener\('click'/);
  assert.match(source, /serializeInlinePairsDraftRows\(drafts, runtime\.language\)/);
  assert.match(source, /runtime\.setBaseValue\(field\.key, nextValue\)/);
});

test('Pairs layout uses the same inline slot expansion behavior as Collections', () => {
  assert.match(styles, /\.statblock-forge__preview-inline-pairs-field\.atlas-sb-pane-slot--editing\s*\{\s*display: contents;/);
  assert.match(styles, /\.statblock-forge__preview-inline-pairs-field\.atlas-sb-pane-slot--editing > \.atlas-sb-pane-slot__rest\s*\{\s*display: none !important;/);
  assert.doesNotMatch(styles, /\.statblock-forge__pairs-modal\s*\{/);
});

test('visible positive numbers such as +3 are detected as clickable bonuses', async () => {
  const { inlinePairValueIsVisibleBonus } = await import('../src/statblocks/inlinePairsFieldEditorModel.ts');
  assert.equal(inlinePairValueIsVisibleBonus(inlinePairValueText(3, true)), true);
  assert.equal(rollableBonusFormula(inlinePairValueText(3, true), inlinePairValueIsVisibleBonus(inlinePairValueText(3, true))), '+3');
  assert.equal(rollableBonusFormula('+3', true), '+3');
  assert.equal(inlinePairValueIsVisibleBonus('+3'), true);
  assert.equal(inlinePairValueIsVisibleBonus('+ 3'), false);
  assert.equal(inlinePairValueIsVisibleBonus('+2.5'), false);
  assert.equal(inlinePairValueIsVisibleBonus('3'), false);
  assert.equal(inlinePairValueIsVisibleBonus('-3'), false);
  assert.equal(inlinePairValueIsVisibleBonus('2d8+3'), false);
});

test('Pairs passes visible positive bonuses to the clickable bonus renderer', () => {
  const start = renderer.indexOf('function createInlinePairsFieldValue(');
  const end = renderer.indexOf('/** Atlas Pairs is a labelled run-in line;', start);
  const source = renderer.slice(start, end);
  assert.match(source, /appendForgeStatblockDiceText\(valueNode, value, rollable \|\| inlinePairValueIsVisibleBonus\(value\)\)/);
  assert.match(source, /tagForgeStatblockDiceFieldLinks\(valueNode, field\.key\)/);
});

test('Pairs editor raises its owning Grid block above overlapping sibling blocks', () => {
  const start = renderer.indexOf('function createInlinePairsFieldValue(');
  const end = renderer.indexOf('/** Atlas Pairs is a labelled run-in line;', start);
  const source = renderer.slice(start, end);
  assert.match(source, /slot\.slot\.closest<HTMLElement>\('\.statblock-forge__preview-block'\)/);
  assert.match(source, /owningBlock\?\.classList\.add\('is-inline-pairs-editing'\)/);
  assert.match(source, /owningBlock\?\.classList\.remove\('is-inline-pairs-editing'\)/);
  assert.match(styles, /\.statblock-forge__preview-block\.is-inline-pairs-editing\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*50;/s);
});


test('Pairs edit highlight stays behind the inline editor content', () => {
  const match = styles.match(/\.statblock-forge__statblock \.statblock-forge__preview-block\.is-inline-pairs-editing\s*\{([^}]*)\}/s);
  assert.ok(match, 'Pairs editing block styles should exist');
  assert.match(match[1], /outline:\s*none\s*!important/);
  assert.match(match[1], /box-shadow:\s*inset\s+0\s+0\s+0\s+2px\s+var\(--interactive-accent\)/);
  assert.match(match[1], /z-index:\s*50/);
});
