import test from 'node:test';
import assert from 'node:assert/strict';
import { createForgeLayout } from '../src/templates/forgeTemplate.ts';
import { parseTemplateFileText, serializeForgeTemplateFile } from '../src/templates/forgeFileFormat.ts';

const template = () => ({
  format: 'atlas-statblock-template',
  version: 1,
  id: 'lookup-template-123abc',
  fields: [
    { key: 'fatigue', label: 'Fatigue', type: 'number' },
  ],
  lookups: {
    fatigueStatus: {
      '0': 'No Fatigue',
      '1': 'Light Fatigue',
      '2': 'Moderate Fatigue',
    },
  },
  layout: {
    maxColumns: 12,
    blocks: [{ id: 'status', type: 'text', pattern: '{fatigue|lookup:fatigueStatus}' }],
  },
});

test('Atlas lookup tables survive Forge save and reopen without format migration', () => {
  const source = template();
  const text = serializeForgeTemplateFile(source, createForgeLayout(source));
  const parsed = parseTemplateFileText(text, 'forgetemplate');

  assert.deepEqual(parsed.template.lookups, source.lookups);
  assert.equal(parsed.template.layout.blocks[0].pattern, '{fatigue|lookup:fatigueStatus}');
  assert.equal(parsed.fileFormat, 'forge');
  assert.equal(parsed.canOverwrite, true);
});

test('Atlas lookup tables survive import from an .atlastemplate file', () => {
  const source = template();
  const parsed = parseTemplateFileText(JSON.stringify(source), 'atlastemplate');

  assert.deepEqual(parsed.template.lookups, source.lookups);
  assert.equal(parsed.template.layout.blocks[0].pattern, '{fatigue|lookup:fatigueStatus}');
  assert.equal(parsed.fileFormat, 'atlas');
  assert.equal(parsed.canOverwrite, false);
});
