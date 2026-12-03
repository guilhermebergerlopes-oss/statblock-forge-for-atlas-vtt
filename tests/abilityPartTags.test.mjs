import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  ABILITY_PART_TYPES,
  abilityPartsForField,
} from '../src/templates/abilityPartsModel.ts';
import {
  abilityPartTagValues,
  defaultAbilityPartValue,
  serializeAbilityPartValue,
} from '../src/templates/abilityPartValues.ts';
import {
  inlineEntryDraftValue,
  serializeInlineEntryDraft,
} from '../src/statblocks/inlineEntriesFieldEditorModel.ts';
import { abilityCompendiumPreviewData } from '../src/render/compendiumAbilityPreview.ts';
import { abilityPartTypeLabel } from '../src/views/templateEditorDom.ts';

function tagsField() {
  return {
    key: 'abilities',
    label: 'Abilities',
    type: 'entries',
    entry: {
      nameKey: 'name',
      textKey: 'desc',
      extras: [{ key: 'traits', label: 'Tags', type: 'tags' }],
    },
  };
}

test('Tags is available as an Entries Ability Part type', () => {
  assert.ok(ABILITY_PART_TYPES.includes('tags'));
  assert.equal(abilityPartTypeLabel('tags'), 'Tags');
  assert.deepEqual(abilityPartsForField(tagsField()).map((part) => part.type), ['tags']);
});

test('Tags default to an empty array and parse comma-separated values into individual tags', () => {
  const part = { key: 'traits', label: 'Tags', type: 'tags' };
  assert.deepEqual(defaultAbilityPartValue(part), []);
  assert.deepEqual(serializeAbilityPartValue(part, 'Fire, Ice , Poison'), ['Fire', 'Ice', 'Poison']);
  assert.deepEqual(serializeAbilityPartValue(part, 'Fire, , Ice\nPoison'), ['Fire', 'Ice', 'Poison']);
  assert.equal(serializeAbilityPartValue(part, ' ,  '), undefined);
});

test('Tags read both native arrays and legacy comma-separated strings', () => {
  assert.deepEqual(abilityPartTagValues(['Fire', 'Ice']), ['Fire', 'Ice']);
  assert.deepEqual(abilityPartTagValues('Fire, Ice'), ['Fire', 'Ice']);
});

test('Inline Entries editor round-trips Tags as comma-separated text and saves them as an array', () => {
  const field = tagsField();
  const original = { name: 'Elemental Ward', desc: 'Protective magic.', traits: ['Fire', 'Ice'] };
  const draft = inlineEntryDraftValue(field, original);
  assert.equal(draft.parts.traits, 'Fire, Ice');
  draft.parts.traits = 'Fire, Lightning, Poison';
  const saved = serializeInlineEntryDraft(field, original, draft);
  assert.deepEqual(saved.traits, ['Fire', 'Lightning', 'Poison']);
  assert.equal(saved.name, 'Elemental Ward');
  assert.equal(saved.desc, 'Protective magic.');
});

test('Compendium preview data exposes each tag separately', () => {
  const data = abilityCompendiumPreviewData(tagsField(), {
    name: 'Elemental Ward',
    desc: 'Protective magic.',
    traits: ['Fire', 'Ice', 'Poison'],
  });
  assert.deepEqual(data.parts[0]?.tags, ['Fire', 'Ice', 'Poison']);
  assert.equal(data.parts[0]?.type, 'tags');
});

test('Tags use individual chip elements in statblock and Compendium previews', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const compendium = await readFile(new URL('../src/render/compendiumAbilityPreview.ts', import.meta.url), 'utf8');
  const editor = await readFile(new URL('../src/views/TemplateEditorView.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(renderer, /if \(part\.type === 'tags'\)[\s\S]*?abilityPartTagValues\(record\[part\.key\]\)[\s\S]*?__preview-tag-list[\s\S]*?__preview-tag-item/);
  assert.match(compendium, /if \(part\.type === 'tags'\)[\s\S]*?__preview-tag-list[\s\S]*?__preview-tag-item/);
  assert.match(editor, /Separate each tag with a comma/);
  assert.match(css, /\.statblock-forge__preview-entry-part\.is-tags[\s\S]*?\.statblock-forge__preview-tag-list/);
});
