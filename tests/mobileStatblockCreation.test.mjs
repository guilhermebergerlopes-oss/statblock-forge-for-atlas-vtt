import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('Create statblock command is registered outside the Desktop-only editor guard', async () => {
  const main = await read('../main.ts');
  const desktopGuard = main.indexOf('if (!Platform.isMobile) {');
  const sharedCommand = main.indexOf("id: 'create-statblock-from-template'");
  const settingTab = main.indexOf('this.addSettingTab(new ForgeSettingTab');
  assert.ok(desktopGuard >= 0);
  assert.ok(sharedCommand > desktopGuard);
  assert.ok(settingTab > sharedCommand);
  assert.match(main, /if \(Platform\.isMobile\) \{[\s\S]*?addRibbonIcon\([\s\S]*?'scroll-text'[\s\S]*?openCreateStatblockPicker\(\)/);
});

test('Mobile creation picker lists installed Forge Templates only and reuses the standard creation flow', async () => {
  const main = await read('../main.ts');
  const picker = main.slice(main.indexOf('private openCreateStatblockPicker'), main.indexOf('private confirmDeleteTemplate'));
  assert.match(picker, /getFiles\(\)\.filter\(\(file\) => file\.extension\.toLowerCase\(\) === FORGE_TEMPLATE_EXTENSION\)/);
  assert.match(picker, /new ForgeTemplatePickerModal\([\s\S]*?promptCreateStatblockFromTemplate\(file\)[\s\S]*?true/);
  assert.match(main, /createInitialStatblockData\(template, name, useSampleValues, parsed\.layout\)/);
  assert.match(main, /createForgeStatblockNoteFromTemplate\(/);
  assert.match(main, /openForgeStatblockNoteForEditing\(/);
});

test('Mobile statblock creation dialog does not force the on-screen keyboard open', async () => {
  const modal = await read('../src/views/StatblockCreationModal.ts');
  assert.match(modal, /import \{ Modal, Platform, type App \} from 'obsidian'/);
  assert.match(modal, /if \(!Platform\.isMobile\) window\.setTimeout\(\(\) => nameInput\.focus\(\), 0\)/);
});
