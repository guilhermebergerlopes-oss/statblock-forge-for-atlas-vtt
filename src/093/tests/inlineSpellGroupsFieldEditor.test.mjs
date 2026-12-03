import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inlineSpellGroupsDraftValue, serializeInlineSpellGroups } from '../src/statblocks/inlineSpellsFieldEditorModel.ts';
import { groupPreviewGroups } from '../src/render/previewValueModel.ts';

test('Groups data round-trips multiple existing groups and category rows', () => {
  const source = [
    'Combat abilities:',
    { Passive: 'Darkvision, Keen Senses' },
    { '3/day': 'Fireball, Fly' },
    'Exploration:',
    { AtWill: 'Detect Magic, Feather Fall' },
  ];
  const draft = inlineSpellGroupsDraftValue(source);

  assert.deepEqual(draft, [
    { heading: 'Combat abilities', lines: [
      { level: 'Passive', spells: 'Darkvision, Keen Senses' },
      { level: '3/day', spells: 'Fireball, Fly' },
    ] },
    { heading: 'Exploration', lines: [
      { level: 'AtWill', spells: 'Detect Magic, Feather Fall' },
    ] },
  ]);

  const serialized = serializeInlineSpellGroups(draft, 'General');
  assert.deepEqual(groupPreviewGroups(serialized, 'Creature'), [
    { header: 'Combat abilities:', values: [
      { level: 'Passive', text: 'Darkvision, Keen Senses' },
      { level: '3/day', text: 'Fireball, Fly' },
    ] },
    { header: 'Exploration:', values: [
      { level: 'AtWill', text: 'Detect Magic, Feather Fall' },
    ] },
  ]);
});

test('Groups editor model keeps headerless category rows together', () => {
  const source = [{ Passive: 'Immune to poison' }, { Reaction: 'Parry, Counterattack' }];
  assert.deepEqual(inlineSpellGroupsDraftValue(source), [{
    heading: '',
    lines: [
      { level: 'Passive', spells: 'Immune to poison' },
      { level: 'Reaction', spells: 'Parry, Counterattack' },
    ],
  }]);
});

test('Groups editor supports empty state, removal of the last group, multiline values, and keyboard focus restoration', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const templateEditor = await readFile(new URL('../src/views/TemplateEditorView.ts', import.meta.url), 'utf8');
  assert.match(renderer, /if \(groups\.length === 0\)\s*\{\s*const empty = pt \?/);
  assert.doesNotMatch(renderer, /groups\.splice\(groupIndex, 1\);\s*if \(groups\.length === 0\) groups\.push/);
  assert.match(renderer, /element\('textarea', 'atlas-sb-pane-input atlas-sb-pane-textarea statblock-forge__spell-editor-values'\)/);
  assert.match(renderer, /if \(groups\.length === 0\) \{\s*const serialized = JSON\.stringify\(nextValue\)/);
  assert.match(templateEditor, /dataset\.spellControl = 'heading'/);
  assert.match(templateEditor, /querySelector<HTMLElement>\(selector\)\?\.focus\(\)/);
});

test('Groups Auto height measures rendered content or the open editor instead of the display:contents slot', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(renderer, /const currentIntrinsicSources = \(\): HTMLElement\[\] => \{[\s\S]*?\.statblock-forge__spell-editor[\s\S]*?\.statblock-forge__preview-spells/);
  assert.match(renderer, /contentNode\.querySelector<HTMLElement>\('\.statblock-forge__spell-editor'\)\s*\?\?\s*contentNode\.querySelector<HTMLElement>\('\.statblock-forge__preview-spells'\)/);
  assert.match(renderer, /mutationObserver\.observe\(contentNode, \{[\s\S]*?childList: true,[\s\S]*?subtree: true,[\s\S]*?attributes: true/);
  assert.match(css, /\.statblock-forge__preview-block\.is-statblock-height-auto\.is-forge-row-count-editable\s*\.statblock-forge__preview-spells\s*\{[\s\S]*?height: auto !important;[\s\S]*?overflow: visible !important;/);
});
test('Groups editor keeps group names single-line and aligns category controls with values', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

  assert.match(renderer, /element\('input', 'atlas-sb-pane-input statblock-forge__spell-editor-heading-input'\)/);
  assert.match(renderer, /element\('input', 'atlas-sb-pane-input statblock-forge__spell-editor-level-input'\)/);
  assert.match(css, /\.statblock-forge__statblock \.statblock-forge__spell-editor :is\(\.statblock-forge__spell-editor-heading-input, \.statblock-forge__spell-editor-level-input\)\s*\{[^}]*height: 2rem;[^}]*min-height: 2rem;[^}]*max-height: 2rem;/);
  assert.match(css, /\.statblock-forge__statblock \.statblock-forge__spell-editor \.statblock-forge__spell-editor-line\s*\{\s*align-items: start;/);
  assert.match(css, /\.statblock-forge__statblock \.statblock-forge__spell-editor \.statblock-forge__spell-editor-group\s*\{[^}]*align-content: start;[^}]*grid-auto-rows: max-content;/);
});


test('Groups Auto height includes the sibling Custom and Compendium action row', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const helperStart = renderer.indexOf('function attachStatblockBlockAutoHeight(');
  const helperEnd = renderer.indexOf('/** Adds a note-local vertical resize grip.', helperStart);
  const helper = renderer.slice(helperStart, helperEnd);

  assert.match(helper, /'\.statblock-forge__entry-actions'/);
  assert.match(helper, /'\.statblock-forge__spell-editor-actions'/);
  assert.match(helper, /querySelectorAll<HTMLElement>\(collectionActionSelector\)/);
  assert.match(helper, /new Set\(\[\.\.\.primarySources, \.\.\.actionSources\]\)/);
  assert.match(helper, /const renderedVerticalExtent = measuresRenderedBoxOnly/);
  assert.match(helper, /Math\.max\(\.\.\.visibleRects\.map\(\(rect\) => rect\.bottom\)\) - Math\.min\(\.\.\.visibleRects\.map\(\(rect\) => rect\.top\)\)/);
});
