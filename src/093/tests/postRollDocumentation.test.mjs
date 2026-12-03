import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FORGE_DOCUMENTATION_FILES,
  validateForgeDocumentationBundle,
} from '../src/documentation/documentationPackage.ts';
import { FORGE_DOCUMENTATION_FILES_EN } from '../src/documentation/documentationPackage.en.ts';

const ptNote = FORGE_DOCUMENTATION_FILES.find((file) => file.name === '35 - Regras Post-Roll.md');
const enNote = FORGE_DOCUMENTATION_FILES_EN.find((file) => file.name === '35 - Post-Roll Rules.md');

test('Post-Roll documentation bundles are valid and contain 37 unique notes', () => {
  validateForgeDocumentationBundle(FORGE_DOCUMENTATION_FILES);
  validateForgeDocumentationBundle(FORGE_DOCUMENTATION_FILES_EN);
  assert.equal(FORGE_DOCUMENTATION_FILES.length, 37);
  assert.equal(FORGE_DOCUMENTATION_FILES_EN.length, 37);
  assert.equal(new Set(FORGE_DOCUMENTATION_FILES.map((file) => file.name)).size, 37);
  assert.equal(new Set(FORGE_DOCUMENTATION_FILES_EN.map((file) => file.name)).size, 37);
});

test('Post-Roll reference is included in both language bundles and linked from their indexes', () => {
  assert.ok(ptNote);
  assert.ok(enNote);
  assert.match(FORGE_DOCUMENTATION_FILES[0].content, /\[\[35 - Regras Post-Roll\]\]/);
  assert.match(FORGE_DOCUMENTATION_FILES_EN[0].content, /\[\[35 - Post-Roll Rules\]\]/);
  assert.match(FORGE_DOCUMENTATION_FILES[0].content, /37 notas/);
  assert.match(FORGE_DOCUMENTATION_FILES_EN[0].content, /37 notes/);
});

test('Portuguese guide documents the implemented rule types, group system, expressions, modifiers, and visual classification', () => {
  assert.ok(ptNote);
  for (const token of [
    'success-count', 'cancel-successes', 'matching-sets', 'sum-combination',
    'total-threshold', 'highest-lowest', 'sequence', 'critical-outcomes', 'result-modifier',
    'postRollGroups', 'postRollRules', 'ruleResult(', 'ruleSelected(', 'ruleGroupCount(',
    'fieldValue(', 'groupOutcomeCount(', 'groupIntersectionCount(',
    'visualClassification', 'WhenEmpty', 'searchStats.optimal', 'dieTrace',
  ]) assert.ok(ptNote.content.includes(token), `Missing documentation topic: ${token}`);
});

test('English guide mirrors the technical reference and includes key expression and diagnostic topics', () => {
  assert.ok(enNote);
  for (const token of [
    'success-count', 'cancel-successes', 'matching-sets', 'sum-combination',
    'total-threshold', 'highest-lowest', 'sequence', 'critical-outcomes', 'result-modifier',
    'postRollGroups', 'postRollRules', 'ruleResult(', 'ruleSelected(', 'ruleGroupCount(',
    'fieldValue(', 'groupOutcomeCount(', 'groupIntersectionCount(',
    'visualClassification', 'WhenEmpty', 'searchStats.optimal', 'dieTrace',
  ]) assert.ok(enNote.content.includes(token), `Missing English documentation topic: ${token}`);
});
