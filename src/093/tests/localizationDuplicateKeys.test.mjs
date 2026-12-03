import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/i18n/localization.ts', import.meta.url), 'utf8');

test('localization dictionary has no duplicate one-line keys', () => {
  const keys = new Map();
  const duplicates = [];
  for (const [index, line] of source.split(/\r?\n/).entries()) {
    const match = line.match(/^\s*'((?:\\.|[^'])*)'\s*:\s*\{/);
    if (!match) continue;
    const key = match[1];
    if (keys.has(key)) duplicates.push({ key, first: keys.get(key), duplicate: index + 1 });
    else keys.set(key, index + 1);
  }
  assert.deepEqual(duplicates, []);
});

test('Groups has one consistent Brazilian Portuguese label', () => {
  const matches = [...source.matchAll(/^\s*'Groups': \{[^\n]*'pt-BR': '([^']+)'/gm)];
  assert.equal(matches.length, 1);
  assert.equal(matches[0][1], 'Grupos');
});
