import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));

test('Forge release metadata and lockfile consistently identify version 0.7.4', async () => {
  const manifest = await readJson('manifest.json');
  const pkg = await readJson('package.json');
  const lock = await readJson('package-lock.json');
  const readme = await readFile(new URL('README.md', root), 'utf8');
  const notes = await readFile(new URL('RELEASE-NOTES-0.7.4.md', root), 'utf8');
  assert.equal(manifest.version, '0.7.4');
  assert.equal(pkg.version, '0.7.4');
  assert.equal(lock.version, '0.7.4');
  assert.equal(lock.packages[''].version, '0.7.4');
  assert.match(readme, /^# Statblock Forge for Atlas VTT 0\.7\.4/m);
  assert.match(notes, /Mobile statblock control sizing/);
  assert.match(notes, /Checkbox indicators remain fixed at 16px/);
  assert.match(notes, /Dice Roll Together `0\.2\.4` remains compatible/);
});
