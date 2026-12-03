import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Text leaf resolves Lookup status before using it to configure the heading editor', async () => {
  const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');
  const textCaseStart = renderer.indexOf("    case 'text': {");
  const textCaseEnd = renderer.indexOf("    case 'entries':", textCaseStart);
  assert.ok(textCaseStart >= 0 && textCaseEnd > textCaseStart, 'Text leaf render branch exists');
  const textCase = renderer.slice(textCaseStart, textCaseEnd);
  const lookupDeclaration = textCase.indexOf('const computedLookup = isFieldSource && isForgeLookupField(layout, field);');
  const headingRead = textCase.indexOf('isFieldSource && !computedLookup && isInlineTextField(field)');
  assert.ok(lookupDeclaration >= 0, 'computedLookup declaration exists');
  assert.ok(headingRead >= 0, 'heading editor checks computedLookup');
  assert.ok(lookupDeclaration < headingRead, 'computedLookup must be initialized before the heading reads it');
});
