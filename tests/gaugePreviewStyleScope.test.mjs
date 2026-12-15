import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const previewScopes = ':is(.statblock-forge, .statblock-forge__final-card)';

test('Gauge layout and value styles also apply to Atlas direct-preview cards', async () => {
  const stylesheet = await readFile(new URL('styles.css', root), 'utf8');

  const requiredSelectors = [
    `${previewScopes} .statblock-forge__track-preview`,
    `${previewScopes} .statblock-forge__track-content`,
    `${previewScopes} .statblock-forge__preview-track.is-gauge`,
    `${previewScopes} .atlas-sb-gauge.statblock-forge__track-gauge`,
    `${previewScopes} .atlas-sb-gauge-track.statblock-forge__track-gauge-track.is-value-inside`,
    `${previewScopes} .statblock-forge__track-gauge-controls`,
    `${previewScopes} .statblock-forge__track-gauge-value`,
    `${previewScopes} .statblock-forge__track-gauge-value.is-inside`,
  ];

  for (const selector of requiredSelectors) {
    assert.ok(stylesheet.includes(`${selector} {`), `Missing shared Gauge selector: ${selector}`);
  }
});
