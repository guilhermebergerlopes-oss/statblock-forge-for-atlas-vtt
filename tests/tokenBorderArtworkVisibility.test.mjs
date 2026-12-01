import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const scss = await readFile(new URL('../src/styles/border-presets.scss', import.meta.url), 'utf8');
const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
const renderer = await readFile(new URL('../src/render/statblockPreviewRenderer.ts', import.meta.url), 'utf8');

function tokenBorderSection(source) {
  const start = source.indexOf('.statblock-forge__token-header-frame {');
  const end = source.indexOf('.statblock-forge__preview-image.is-portrait .statblock-forge__image-socket-frame', start);
  assert.notEqual(start, -1, 'token border styles should exist');
  assert.notEqual(end, -1, 'token border style section should have an end');
  return source.slice(start, end);
}

test('custom Token art uses a definite absolute layout through the socket hierarchy', () => {
  const section = tokenBorderSection(scss);
  assert.match(section, /\.statblock-forge__header-token\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*calc\(/s);
  assert.match(section, /\.statblock-forge__image-socket\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;/s);
  assert.match(section, /\.statblock-forge__image-socket-frame\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;/s);
  assert.match(section, /\.statblock-forge__image-socket-art\s*\{[^}]*position:\s*absolute;[^}]*width:\s*100%;[^}]*height:\s*100%;/s);
});

test('decorative Token border remains behind the artwork and does not paint an opaque inner surface', () => {
  const section = tokenBorderSection(scss);
  assert.match(section, /\.statblock-forge__token-border-frame\s*\{[^}]*z-index:\s*0;/s);
  assert.doesNotMatch(section, /\.statblock-forge__token-border-frame\s*\{[^}]*&::after/s);
  assert.doesNotMatch(section, /\.statblock-forge__token-border-frame::after/);
  assert.doesNotMatch(section, /--forge-token-inner/);
});

test('custom geometric presets clip the Token artwork opening and decorative rim', () => {
  const section = tokenBorderSection(scss);
  assert.match(section, /@each \$preset, \$shape in \$forge-token-border-shapes/);
  assert.match(section, /data-token-border-preset='#\{\$preset\}'[\s\S]*?\.statblock-forge__image-socket-frame/);
  assert.match(section, /data-token-border-preset='#\{\$preset\}'[\s\S]*?\.statblock-forge__token-border-frame/);
  const compiled = tokenBorderSection(css);
  for (const preset of ['oval', 'diamond', 'regular-hexagon', 'triangle-up', 'triangle-right', 'triangle-down', 'triangle-left', 'pointed', 'angular', 'hexagonal', 'shield']) {
    assert.match(compiled, new RegExp(`data-token-border-preset=${preset}\\] \.statblock-forge__image-socket-frame`), `missing artwork clip for ${preset}`);
    assert.match(compiled, new RegExp(`data-token-border-preset=${preset}\\] \.statblock-forge__token-border-frame`), `missing border shape for ${preset}`);
  }
});

test('compiled stylesheet mirrors the image visibility and layering rules', () => {
  const section = tokenBorderSection(css);
  assert.match(section, /\.statblock-forge__header-token\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*calc\(/s);
  assert.match(section, /\.statblock-forge__image-socket-frame\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;/s);
  assert.match(section, /\.statblock-forge__image-socket-art\s*\{[^}]*position:\s*absolute;[^}]*z-index:\s*1;/s);
  assert.doesNotMatch(section, /\.statblock-forge__token-border-frame::after/);
});

test('Token border keeps the existing image child and only changes its presentation', () => {
  assert.match(renderer, /const art = renderImage\(tokenBlock, imageField/);
  assert.match(renderer, /const tokenHeader = atlasHeaderFrame\('token', 'image', 'image', imageField, art/);
  assert.match(renderer, /const layer = element\('span', 'statblock-forge__token-border-frame'\)/);
  assert.match(renderer, /node\.append\(layer\)/);
});
