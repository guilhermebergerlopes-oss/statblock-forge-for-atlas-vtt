import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { splitAbilityPartListText, serializeAbilityPartValue } from '../src/templates/abilityPartValues.ts';
import { normalizeAbilityPartChoiceValues, serializeAbilityPartChoiceValues, toggleAbilityPartChoiceValue } from '../src/templates/abilityPartChoiceModel.ts';
import { inlineEntryDraftValue, serializeInlineEntryDraft } from '../src/statblocks/inlineEntriesFieldEditorModel.ts';

function choiceField(several = false) {
  return {
    key: 'abilities',
    label: 'Abilities',
    type: 'entries',
    entry: {
      nameKey: 'name',
      textKey: 'desc',
      extras: [{
        key: 'damageType',
        label: 'Damage Type',
        type: 'choice',
        options: ['Fire', 'Cold', 'Lightning'],
        ...(several ? { several: true } : {}),
      }],
    },
  };
}

test('Choice Ability Parts split stored multi-values using the same delimiters as the inline editor', () => {
  assert.deepEqual(splitAbilityPartListText('Fire, Cold\nLightning'), ['Fire', 'Cold', 'Lightning']);
  assert.deepEqual(splitAbilityPartListText('Fire, Cold (magical, enhanced)'), ['Fire', 'Cold (magical, enhanced)']);
});

test('Choice Ability Part Compendium values remain Atlas-compatible strings', () => {
  const part = { key: 'damageType', label: 'Damage Type', type: 'choice', options: ['Fire', 'Cold'], several: true };
  assert.equal(serializeAbilityPartValue(part, 'Fire, Cold'), 'Fire, Cold');
  assert.equal(serializeAbilityPartValue(part, 'Fire, Cold'), 'Fire, Cold');
});

test('Compendium form uses direct checkbox toggles for multi-choice Parts', async () => {
  const source = await readFile(new URL('../src/views/TemplateEditorView.ts', import.meta.url), 'utf8');
  assert.match(source, /part\.type === 'choice' && Array\.isArray\(part\.options\)/);
  assert.match(source, /statblock-forge__compendium-choice-multi/);
  assert.match(source, /checkboxInput\(selectedKeys\.has\(optionKey\)/);
  assert.match(source, /statblock-forge__compendium-choice-search/);
  assert.match(source, /statblock-forge__compendium-choice-chip-remove/);
  assert.match(source, /valueInput\.type = 'hidden'/);
  assert.doesNotMatch(source, /select\.multiple = multiple/);
  assert.doesNotMatch(source, /Use Ctrl\/Cmd to select multiple options/);
});

test('multi-choice selection toggles independently without modifier keys and keeps stable ordering', () => {
  let selected = normalizeAbilityPartChoiceValues('Fire, Cold, Fire');
  assert.deepEqual(selected, ['Fire', 'Cold']);
  selected = toggleAbilityPartChoiceValue(selected, 'Lightning', true);
  assert.deepEqual(selected, ['Fire', 'Cold', 'Lightning']);
  selected = toggleAbilityPartChoiceValue(selected, 'Cold', false);
  assert.deepEqual(selected, ['Fire', 'Lightning']);
  selected = toggleAbilityPartChoiceValue(selected, 'fire', true);
  assert.deepEqual(selected, ['Fire', 'Lightning']);
  assert.equal(serializeAbilityPartChoiceValues(selected), 'Fire, Lightning');
});

test('multi-choice values preserve legacy selections that are no longer configured', () => {
  const selected = normalizeAbilityPartChoiceValues('Old Option, Fire');
  assert.deepEqual(selected, ['Old Option', 'Fire']);
  assert.deepEqual(toggleAbilityPartChoiceValue(selected, 'Old Option', false), ['Fire']);
});

test('Compendium Select values round-trip for single and multiple Choice Parts', () => {
  const singleField = choiceField(false);
  const singleEntry = { name: 'Flame', desc: 'A burst of fire.', damageType: 'Fire' };
  const singleDraft = inlineEntryDraftValue(singleField, singleEntry);
  assert.equal(singleDraft.parts.damageType, 'Fire');
  singleDraft.parts.damageType = 'Lightning';
  assert.equal(serializeInlineEntryDraft(singleField, singleEntry, singleDraft).damageType, 'Lightning');

  const multipleField = choiceField(true);
  const multiEntry = { name: 'Elemental Burst', desc: 'A mixed blast.', damageType: 'Fire, Cold' };
  const multiDraft = inlineEntryDraftValue(multipleField, multiEntry);
  assert.deepEqual(splitAbilityPartListText(multiDraft.parts.damageType), ['Fire', 'Cold']);
  multiDraft.parts.damageType = ['Cold', 'Lightning'].join(', ');
  assert.equal(serializeInlineEntryDraft(multipleField, multiEntry, multiDraft).damageType, 'Cold, Lightning');
});
