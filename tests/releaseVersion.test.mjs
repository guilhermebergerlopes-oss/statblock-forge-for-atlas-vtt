import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));

test('Forge 0.9.3 release metadata and release notes are consistent', async () => {
  const manifest = await readJson('manifest.json');
  const pkg = await readJson('package.json');
  const lock = await readJson('package-lock.json');
  const readme = await readFile(new URL('README.md', root), 'utf8');
  const notes = await readFile(new URL('RELEASE-NOTES-0.8.0.md', root), 'utf8');
  const patchNotes = await readFile(new URL('RELEASE-NOTES-0.8.1.md', root), 'utf8');
  const releaseNotes = await readFile(new URL('RELEASE-NOTES-0.9.3.md', root), 'utf8');
  assert.equal(manifest.version, '0.9.3');
  assert.equal(pkg.version, '0.9.3');
  assert.equal(lock.version, '0.9.3');
  assert.equal(lock.packages[''].version, '0.9.3');
  assert.match(readme, /^# Statblock Forge for Atlas VTT 0\.9\.3/m);
  assert.match(notes, /Responsive layout/);
  assert.match(notes, /Independent boxes/);
  assert.match(notes, /Counter starting state/);
  assert.match(notes, /Independent Counter pips/);
  assert.match(notes, /\{armor\.box1\}/);
  assert.match(notes, /\{spell_slots\.0\.pip1\}/);
  assert.match(notes, /Number Gauge — Multi-segment bars/);
  assert.match(notes, /Dice Roll Together `0\.2\.5` remains compatible/);
  assert.match(patchNotes, /Name and Maximum/);
  assert.match(patchNotes, /Formula placeholder/);
  assert.match(patchNotes, /5,000 characters/);
  assert.match(releaseNotes, /physical Grid column scaling/);
  assert.match(releaseNotes, /Ctrl-hover preview/);
  assert.match(releaseNotes, /0.9.3/);
  assert.match(releaseNotes, /viewport/);
  assert.match(releaseNotes, /4–24 columns/);
  assert.match(releaseNotes, /Statblock Forge 0\.9\.3/);
});
