import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FORGE_DOCUMENTATION_FILES,
  validateForgeDocumentationBundle,
} from '../src/documentation/documentationPackage.ts';
import { FORGE_DOCUMENTATION_FILES_EN } from '../src/documentation/documentationPackage.en.ts';

const pt = FORGE_DOCUMENTATION_FILES.find((file) => file.name === '36 - Compendium.md');
const en = FORGE_DOCUMENTATION_FILES_EN.find((file) => file.name === '36 - Compendium.md');

test('Compendium documentation bundles are valid and contain 37 unique notes', () => {
  validateForgeDocumentationBundle(FORGE_DOCUMENTATION_FILES);
  validateForgeDocumentationBundle(FORGE_DOCUMENTATION_FILES_EN);
  assert.equal(FORGE_DOCUMENTATION_FILES.length, 37);
  assert.equal(FORGE_DOCUMENTATION_FILES_EN.length, 37);
  assert.equal(new Set(FORGE_DOCUMENTATION_FILES.map((file) => file.name)).size, 37);
  assert.equal(new Set(FORGE_DOCUMENTATION_FILES_EN.map((file) => file.name)).size, 37);
});

test('Compendium guide is linked from both indexes and the sixth documentation part', () => {
  assert.ok(pt);
  assert.ok(en);
  assert.match(FORGE_DOCUMENTATION_FILES[0].content, /\[\[36 - Compendium\]\]/);
  assert.match(FORGE_DOCUMENTATION_FILES_EN[0].content, /\[\[36 - Compendium\]\]/);
  assert.match(FORGE_DOCUMENTATION_FILES[0].content, /37 notas/);
  assert.match(FORGE_DOCUMENTATION_FILES_EN[0].content, /37 notes/);
  assert.match(FORGE_DOCUMENTATION_FILES[0].content, /Parte 6 — Collections e Compendium/);
  assert.match(FORGE_DOCUMENTATION_FILES_EN[0].content, /Part 6 — Collections and Compendium/);
});

test('Portuguese Compendium guide documents all supported Field types and data ownership', () => {
  assert.ok(pt);
  for (const token of [
    '`entries`', '`list`', '`pairs`', '`spells`', 'fieldIds', 'compendiumByFieldId',
    'compendiumSourceByFieldId', 'fieldType', 'Ability Parts', 'Compendium próprio', 'cópia', 'Groups compatível com Atlas', 'Pairs',
  ]) assert.ok(pt.content.includes(token), `Missing Portuguese Compendium topic: ${token}`);
});

test('English Compendium guide documents sharing, insertion-copy behavior, storage, and troubleshooting', () => {
  assert.ok(en);
  for (const token of [
    '`entries`', '`list`', '`pairs`', '`spells`', 'fieldIds', 'compendiumByFieldId',
    'compendiumSourceByFieldId', 'fieldType', 'Ability Parts', 'Own Compendium',
    'deep-clones', 'Atlas-compatible Groups', 'Custom', 'Troubleshooting',
  ]) assert.ok(en.content.includes(token), `Missing English Compendium topic: ${token}`);
});
