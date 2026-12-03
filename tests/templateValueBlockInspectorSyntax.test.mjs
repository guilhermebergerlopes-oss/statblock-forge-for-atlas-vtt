import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inspectorPath = path.join(projectRoot, 'src/views/templateValueBlockInspector.ts');

test('Template Value Block inspector parses without duplicate declarations', () => {
  assert.doesNotThrow(() => {
    execFileSync(process.execPath, ['--experimental-strip-types', '--check', inspectorPath], {
      cwd: projectRoot,
      stdio: 'pipe',
    });
  });
});
