import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Ctrl-hover uses a definite, single scroll viewport around an intrinsic statblock', async () => {
  const source = await read('src/atlas/forgeStatblockPreviewWindow.ts');
  const styles = await read('styles.css');

  assert.match(source, /private readonly contentHost: HTMLElement/);
  assert.match(source, /const naturalCardHeight = renderedCard[\s\S]*?renderedCard\.scrollHeight/);
  assert.match(source, /const maxContentHeight = Math\.max\(1, maxHeight - controlsHeight - verticalChrome\)/);
  assert.match(source, /this\.contentHost\.style\.height = `\$\{contentHeight\}px`/);
  assert.match(source, /this\.renderHost\.style\.height = `\$\{contentHeight\}px`/);
  assert.match(source, /this\.contentObserver\?\.observe\(renderHost, \{ childList: true \}\)/);
  assert.match(source, /this\.contentObserver\?\.disconnect\(\)/);

  const mountRule = styles.match(/\.atlas-statblock-preview-window \.atlas-sheet-render-container\.statblock-forge__atlas-preview-mount\s*\{([^}]*)\}/g) ?? [];
  assert.ok(mountRule.some((rule) => /overflow-x:\s*auto/.test(rule) && /overflow-y:\s*auto/.test(rule)));
  assert.match(styles, /\.atlas-statblock-preview-window \.statblock-forge__atlas-preview-mount > \.statblock-forge__final-card\.atlas-statblock\s*\{[^}]*flex:\s*0 0 auto[^}]*max-height:\s*none/s);
  assert.match(styles, /\.atlas-statblock-preview-window \.statblock-forge__atlas-preview-mount > \.statblock-forge__final-card\.atlas-statblock > \.statblock-forge__preview-body\s*\{[^}]*overflow:\s*visible/s);
});
