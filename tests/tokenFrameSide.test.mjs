import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeTokenFrameAppearance } from '../src/templates/forgeTemplate.ts';

const [editor, renderer, scss, css, localization] = await Promise.all([
  readFile(new URL('../src/views/templateAppearanceEditor.ts', import.meta.url), 'utf8'),
  readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8'),
  readFile(new URL('../src/styles/border-presets.scss', import.meta.url), 'utf8'),
  readFile(new URL('../styles.css', import.meta.url), 'utf8'),
  readFile(new URL('../src/i18n/localization.ts', import.meta.url), 'utf8'),
]);

test('legacy Token appearance defaults to the right side', () => {
  assert.equal(normalizeTokenFrameAppearance(undefined).side, 'right');
  assert.equal(normalizeTokenFrameAppearance({ enabled: true }).side, 'right');
  assert.equal(normalizeTokenFrameAppearance({ enabled: true, side: 'invalid' }).side, 'right');
});

test('Token appearance preserves a left-side selection', () => {
  assert.equal(normalizeTokenFrameAppearance({ enabled: false, side: 'left' }).side, 'left');
});

test('Appearance exposes Token side independently of decorative border customization', () => {
  assert.match(editor, /const side = selectInput\(tokenAppearance\.side \?\? 'right'/);
  assert.match(editor, /tokenAppearance\.side = side\.value === 'left' \? 'left' : 'right'/);
  assert.match(editor, /labeledControl\('Token side', side\)/);
  assert.doesNotMatch(editor, /side\.disabled\s*=/);
});

test('header renderer writes the persisted Token side even when no custom border is enabled', () => {
  assert.match(renderer, /tokenHeader\.dataset\.tokenSide = layout\.tokenAppearance\?\.side === 'left' \? 'left' : 'right'/);
});

test('left Token art floats left and keeps the text-wrap margin mirrored', () => {
  const selector = /\.atlas-sb-header\s*>\s*\.atlas-sb-item\.statblock-forge__token-header-frame\[data-token-side=['"]left['"]\]\[data-block=['"]image['"]\]\s*\{[^}]*float:\s*left;[^}]*margin:\s*0\s+0\.75rem\s+0\.75rem\s+0;/s;
  assert.match(scss, selector);
  assert.match(css, /\.atlas-sb-header > \.atlas-sb-item\.statblock-forge__token-header-frame\[data-token-side=left\]\[data-block=image\]\s*\{[^}]*float:\s*left;[^}]*margin:\s*0 0\.75rem 0\.75rem 0;/s);
});

test('Token side options are localized', () => {
  assert.match(localization, /'Token side': \{ en: 'Token side', 'pt-BR': 'Lado do token' \}/);
  assert.match(localization, /'Right': \{ en: 'Right', 'pt-BR': 'Direita' \}/);
  assert.match(localization, /'Left': \{ en: 'Left', 'pt-BR': 'Esquerda' \}/);
});
