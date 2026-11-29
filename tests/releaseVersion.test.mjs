import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));

test('Forge release metadata and lockfile consistently identify version 0.7.3', async () => {
  const manifest = await readJson('manifest.json');
  const pkg = await readJson('package.json');
  const lock = await readJson('package-lock.json');
  const readme = await readFile(new URL('README.md', root), 'utf8');
  const notes = await readFile(new URL('RELEASE-NOTES-0.7.3.md', root), 'utf8');
  assert.equal(manifest.version, '0.7.3');
  assert.equal(pkg.version, '0.7.3');
  assert.equal(lock.version, '0.7.3');
  assert.equal(lock.packages[''].version, '0.7.3');
  assert.match(readme, /^# Statblock Forge for Atlas VTT 0\.7\.3/m);
  assert.match(notes, /Mobile experience and rendering fixes/);
  assert.match(notes, /public Forge API v3/);
});
