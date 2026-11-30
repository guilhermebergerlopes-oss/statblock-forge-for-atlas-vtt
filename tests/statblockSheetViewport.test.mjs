import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  clampStatblockSheetZoom,
  statblockSheetZoomAfterPinch,
  statblockSheetZoomAfterStep,
  statblockSheetFitZoom,
  statblockSheetPanHasStarted,
  STATBLOCK_SHEET_PAN_START_DISTANCE,
  MIN_STATBLOCK_SHEET_ZOOM,
  MAX_STATBLOCK_SHEET_ZOOM,
} from '../src/views/statblockSheetViewport.ts';

test('statblock sheet zoom is clamped to safe bounds', () => {
  assert.equal(clampStatblockSheetZoom(-10), MIN_STATBLOCK_SHEET_ZOOM);
  assert.equal(clampStatblockSheetZoom(99), MAX_STATBLOCK_SHEET_ZOOM);
  assert.equal(clampStatblockSheetZoom(Number.NaN), 1);
});

test('toolbar zoom steps are repeatable and bounded', () => {
  assert.equal(statblockSheetZoomAfterStep(1, 1), 1.1);
  assert.equal(statblockSheetZoomAfterStep(1, -1), 0.9);
  assert.equal(statblockSheetZoomAfterStep(MAX_STATBLOCK_SHEET_ZOOM, 1), MAX_STATBLOCK_SHEET_ZOOM);
});

test('pinch zoom follows the change in finger distance', () => {
  assert.equal(statblockSheetZoomAfterPinch(1, 100, 150), 1.5);
  assert.equal(statblockSheetZoomAfterPinch(1, 100, 50), 0.5);
  assert.equal(statblockSheetZoomAfterPinch(1, 0, 100), 1);
});

test('fit zoom preserves sheet proportions and does not enlarge beyond 100 percent', () => {
  assert.equal(statblockSheetFitZoom(360, 720), 0.5);
  assert.equal(statblockSheetFitZoom(1200, 720), 1);
  assert.equal(statblockSheetFitZoom(0, 720), 1);
});


test('stacked Markdown note panels keep the sheet viewport visible instead of collapsing its flex height', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /statblock-forge__note-layout--stacked \.statblock-forge__note-panel > \.statblock-forge__render-view > \.statblock-forge__sheet-controls \+ \.statblock-forge__sheet-viewport\s*\{[\s\S]*?flex:\s*0\s+0\s+auto;[\s\S]*?height:\s*min\(94vh,\s*88rem\);[\s\S]*?height:\s*min\(94dvh,\s*88rem\);/);
});


test('touch pan starts from any sheet surface after a small movement threshold', () => {
  assert.equal(STATBLOCK_SHEET_PAN_START_DISTANCE, 6);
  assert.equal(statblockSheetPanHasStarted(10, 10, 13, 13), false);
  assert.equal(statblockSheetPanHasStarted(10, 10, 16, 10), true);
  assert.equal(statblockSheetPanHasStarted(10, 10, 10, 17), true);
});

test('touch dragging is tracked in capture phase without excluding interactive statblock blocks', async () => {
  const source = await readFile(new URL('../src/views/statblockSheetViewport.ts', import.meta.url), 'utf8');
  const pointerDown = source.match(/const onPointerDown = \(event: PointerEvent\): void => \{([\s\S]*?)\n  \};/)?.[1] ?? '';
  assert.match(pointerDown, /pointerType !== 'touch'/);
  assert.match(pointerDown, /closest\('\[data-forge-block-height-resize-handle\]'\)/);
  assert.doesNotMatch(pointerDown, /isInteractiveTarget\(event\.target\)/);
  assert.match(source, /viewport\.addEventListener\('pointerdown', onPointerDown, true\)/);
  assert.match(source, /ownerDocument\.addEventListener\('pointermove', onPointerMove, \{ capture: true, passive: false \}\)/);
  assert.match(source, /STATBLOCK_SHEET_PAN_START_DISTANCE/);
});

test('touch sheet pan leaves adjustable-height grips to their own resize gesture', async () => {
  const source = await readFile(new URL('../src/views/statblockSheetViewport.ts', import.meta.url), 'utf8');
  const pointerDown = source.match(/const onPointerDown = \(event: PointerEvent\): void => \{([\s\S]*?)\n  \};/)?.[1] ?? '';
  assert.match(pointerDown, /closest\('\[data-forge-block-height-resize-handle\]'\)\) return/);
});

test('dragging from an interactive control suppresses its synthetic click, while a tap stays untouched', async () => {
  const source = await readFile(new URL('../src/views/statblockSheetViewport.ts', import.meta.url), 'utf8');
  assert.match(source, /ended\?\.dragging && ended\.interactiveTarget/);
  assert.match(source, /const matchesPointer = typeof clickPointerId === 'number'/);
  assert.match(source, /event\.stopImmediatePropagation\(\)/);
  assert.match(source, /if \(!previous\.dragging && !statblockSheetPanHasStarted/);
});

test('panning temporarily disables text selection over the full sheet surface', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /statblock-forge__sheet-viewport--panning,\s*\.statblock-forge__sheet-viewport--panning \*\s*\{[\s\S]*?user-select:\s*none !important;[\s\S]*?-webkit-user-select:\s*none !important;/);
});


test('mobile toolbar handles pointerup directly and prevents duplicate synthetic clicks', async () => {
  const source = await readFile(new URL('../src/views/statblockSheetViewport.ts', import.meta.url), 'utf8');
  assert.match(source, /const onToolbarPointerUp = \(event: PointerEvent\)/);
  assert.match(source, /toolbar\.addEventListener\('pointerup', onToolbarPointerUp, true\)/);
  assert.match(source, /lastPointerActivation/);
  assert.match(source, /activateToolbarControl\(control\)/);
});

test('mobile zoom controls stay below Obsidian native chrome and expose touch-sized hit targets', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.statblock-forge__sheet-controls\s*\{[\s\S]*?top:\s*calc\(env\(safe-area-inset-top, 0px\) \+ 56px\);[\s\S]*?margin-top:\s*calc\(env\(safe-area-inset-top, 0px\) \+ 48px\);/);
  assert.match(css, /\.statblock-forge__sheet-controls \.statblock-forge__sheet-zoom-button\s*\{[\s\S]*?min-width:\s*2\.75rem;[\s\S]*?min-height:\s*2\.75rem;[\s\S]*?touch-action:\s*manipulation;/);
});

test('fixed-layout mobile sheets preserve Template font sizes instead of WebView text autosizing', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.statblock-forge__render-view--fixed-layout \.statblock-forge__final-card\s*\{[^}]*-webkit-text-size-adjust:\s*none;[^}]*text-size-adjust:\s*none;/);
});
