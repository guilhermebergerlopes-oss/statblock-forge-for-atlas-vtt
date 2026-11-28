import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const api = await readFile(new URL('../src/integration/diceRollTogetherApi.ts', import.meta.url), 'utf8');
const main = await readFile(new URL('../main.ts', import.meta.url), 'utf8');
const backup = await readFile(new URL('../src/templates/templateBackup.ts', import.meta.url), 'utf8');

test('Forge exposes a versioned session Template package through API v3', () => {
  assert.match(api, /interface DiceTogetherSessionTemplatePackageV1/);
  assert.match(api, /exportSessionTemplatePackage\(templateId: string\)/);
  assert.match(main, /getTemplateFolder: \(\) => this\.settings\.templateFolder/);
});

test('export includes only a unique Forge Template file and binds it to its execution fingerprint', () => {
  const exporter = api.slice(api.indexOf('async exportSessionTemplatePackage'), api.indexOf('async inspectSessionTemplateInstall'));
  assert.match(exporter, /file\.extension\.toLowerCase\(\) !== 'forgetemplate'/);
  assert.match(exporter, /matches\.length > 1/);
  assert.match(exporter, /buildTemplateRollContract\(parsed\.template, file\.basename, \{ requireDiceSet: false \}\)/);
  assert.match(exporter, /sha256: hash\(contents\)/);
  assert.match(exporter, /sizeBytes > 512 \* 1024/);
  assert.doesNotMatch(exporter, /characterPath|readCharacter\(/);
});

test('inspection detects conflicts by Template ID and destination path before install', () => {
  const inspection = api.slice(api.indexOf('async inspectSessionTemplateInstall'), api.indexOf('async installSessionTemplatePackage'));
  assert.match(inspection, /parsed\.template\.id === pkg\.templateId/);
  assert.match(inspection, /getAbstractFileByPath\(targetPath\)/);
  assert.match(inspection, /status: 'identical'/);
  assert.match(inspection, /status: 'conflict'/);
});

test('replacement requires the exact confirmed file snapshot and creates a Forge-restorable backup', () => {
  const installer = api.slice(api.indexOf('async installSessionTemplatePackage'), api.indexOf('private async validateSessionTemplatePackage'));
  assert.match(installer, /overwrite\.path !== inspection\.existingPath/);
  assert.match(installer, /hash\(previousContents\) !== overwrite\.sha256/);
  assert.match(installer, /createTemplateBackupEnvelope\(existing\.path, previousContents/);
  assert.match(installer, /serializeTemplateBackup\(backupEnvelope\)/);
  assert.match(installer, /\.forgetemplate\.bak/);
  assert.match(installer, /this\.app\.vault\.modify\(existing, previousContents\)/);
  assert.match(backup, /FORGE_TEMPLATE_BACKUP_FORMAT = 'statblock-forge-template-backup'/);
});

test('installed package is re-validated for size, checksum, format, ID and execution fingerprint', () => {
  const validator = api.slice(api.indexOf('private async validateSessionTemplatePackage'), api.indexOf('private async ensureTemplateFolder'));
  assert.match(validator, /bytes > 512 \* 1024/);
  assert.match(validator, /hash\(pkg\.contents\) !== pkg\.sha256/);
  assert.match(validator, /parsed\.template\.id !== pkg\.templateId/);
  assert.match(validator, /contract\.fingerprint !== pkg\.templateFingerprint/);
});
