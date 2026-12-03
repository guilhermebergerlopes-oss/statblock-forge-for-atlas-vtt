import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

test('Post-Roll group and rule identifiers are visible and have copy controls', async () => {
  const editor = await readFile(new URL('src/views/templateFieldEditor.ts', root), 'utf8');
  assert.match(editor, /postRollReferenceIdDisclosure\(group\.id, 'Group ID'/);
  assert.match(editor, /postRollReferenceIdDisclosure\(rule\.id, 'Rule ID'/);
  assert.match(editor, /function postRollReferenceIdDisclosure\(/);
  assert.match(editor, /Copy ID/);
  assert.match(editor, /setAttribute\('aria-label'/);
  assert.match(editor, /navigator\.clipboard\?\.writeText/);
  assert.match(editor, /document\.execCommand\('copy'\)/);
});

test('formula helper lists the exact IDs of available earlier rules and named groups', async () => {
  const editor = await readFile(new URL('src/views/templateFieldEditor.ts', root), 'utf8');
  assert.match(editor, /const groupHints = postRollGroupsForField\(field\)\.map\(\(group\) => `\$\{group\.name\}: \$\{group\.id\}`\)/);
  assert.match(editor, /const ruleHints = previousRules\.map\(\(previous, previousIndex\) =>/);
  assert.match(editor, /translateForgeText\('Available rules', language\)/);
});

test('reference ID controls have English and Portuguese labels and feedback', async () => {
  const localization = await readFile(new URL('src/i18n/localization.ts', root), 'utf8');
  for (const key of ['Group ID', 'Rule ID', 'Copy ID', 'Copied ID to clipboard.', 'Could not copy ID to clipboard.', 'Available rules']) {
    assert.match(localization, new RegExp(`'${key}': \\{ en:`), `missing localization: ${key}`);
    const line = localization.split('\n').find((entry) => entry.includes(`'${key}':`));
    assert.match(line ?? '', /'pt-BR':/);
  }
});

test('reference ID controls remain readable in a narrow sidebar', async () => {
  const styles = await readFile(new URL('styles.css', root), 'utf8');
  assert.match(styles, /\.statblock-forge__post-roll-id-control\s*\{[^}]*flex-wrap:\s*wrap/);
  assert.match(styles, /\.statblock-forge__post-roll-id-value\s*\{[^}]*overflow-wrap:\s*anywhere/);
  assert.match(styles, /\.statblock-forge__post-roll-reference-disclosure/);
});


test('rule definition filtering imports and uses the shared record guard', async () => {
  const editor = await readFile(new URL('src/views/templateFieldEditor.ts', root), 'utf8');
  assert.match(editor, /import \{ isRecord,[^}]*\} from '\.\.\/templates\/forgeTemplate\.ts'/);
  assert.match(editor, /filter\(\(rule\): rule is PostRollRule => isRecord\(rule\) && typeof rule\.id === 'string'\)/);
});
