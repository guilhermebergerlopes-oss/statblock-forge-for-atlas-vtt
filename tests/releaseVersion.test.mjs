import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));

test('Forge 0.9.7 release metadata and historical release notes are consistent', async () => {
  const manifest = await readJson('manifest.json');
  const pkg = await readJson('package.json');
  const lock = await readJson('package-lock.json');
  const readme = await readFile(new URL('README.md', root), 'utf8');
  const documentation = await readFile(new URL('src/documentation/documentationPackage.ts', root), 'utf8');
  const documentationEn = await readFile(new URL('src/documentation/documentationPackage.en.ts', root), 'utf8');
  const releaseNotes = await readFile(new URL('RELEASE-NOTES-0.9.3.md', root), 'utf8');
  assert.equal(manifest.version, '0.9.7');
  assert.equal(pkg.version, '0.9.7');
  assert.equal(lock.version, '0.9.7');
  assert.equal(lock.packages[''].version, '0.9.7');
  assert.match(readme, /^# Statblock Forge for Atlas VTT 0\.9\.7/m);
  assert.match(documentation, /forge-version: 0\.9\.7/);
  assert.match(documentationEn, /forge-version: 0\.9\.7/);
  assert.match(documentationEn, /This edition follows Forge codebase \*\*0\.9\.7\*\*/);
  assert.match(releaseNotes, /physical Grid column scaling/);
  assert.match(releaseNotes, /Ctrl-hover preview/);
  assert.match(releaseNotes, /0.9.3/);
  assert.match(releaseNotes, /viewport/);
  assert.match(releaseNotes, /4–24 columns/);
  assert.match(releaseNotes, /Statblock Forge 0\.9\.3/);
});
