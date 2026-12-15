import { normalizeGaugeSegmentDefinitions, normalizeGaugeValuePosition, type GaugeValuePosition } from '../templates/gaugeSegmentsModel.ts';
import { isRecord, type ForgeBlock, type ForgeField, type ForgeTemplate } from '../templates/forgeTemplate.ts';
import { translateForgeText } from '../i18n/localization.ts';
import type { ForgeLanguage } from '../i18n/localization.ts';
import { button, el, labeledControl, selectInput } from './templateEditorDom.ts';

interface GaugeSegmentContext {
  template: ForgeTemplate;
  block: ForgeBlock;
  language: ForgeLanguage;
  render(): void;
  renderPreviewOnly(): void;
}

const DEFAULT_MAIN_COLOR = '#d9534f';
const DEFAULT_EXTRA_COLOR = '#2eae68';

function fieldLabel(field: ForgeField): string {
  return field.label.trim() || field.key;
}

function segmentColorInput(value: string, label: string): HTMLInputElement {
  const input = el('input', 'statblock-forge__color');
  input.type = 'color';
  input.value = value;
  input.setAttribute('aria-label', label);
  return input;
}

/** Adds editable, separately colored Number segments to a single Gauge bar. */
export function renderGaugeSegmentsControls(context: GaugeSegmentContext, panel: HTMLElement): void {
  const { template, block, language } = context;
  const translate = (value: string): string => translateForgeText(value, language);
  const primaryKey = typeof block.field === 'string' ? block.field : '';
  const numberFields = template.fields.filter((field) => field.type === 'number');
  const extras = normalizeGaugeSegmentDefinitions(block.gaugeSegments, template.fields, primaryKey);
  const settings = el('div', 'statblock-forge__gauge-segment-settings');
  settings.append(el('strong', 'statblock-forge__subheading', translate('Gauge segments')));
  settings.append(el('small', 'statblock-forge__hint', translate('Combine multiple Number Fields in this bar. Each segment uses its own value, maximum, and color.')));
  const valuePosition = selectInput(normalizeGaugeValuePosition(block.gaugeValuePosition), [
    { value: 'above', label: translate('Above the bar') },
    { value: 'inside', label: translate('Inside the bar') },
    { value: 'below', label: translate('Below the bar') },
    { value: 'hidden', label: translate('Hidden') },
  ]);
  valuePosition.addEventListener('change', () => {
    const next = valuePosition.value as GaugeValuePosition;
    if (next === 'inside') delete block.gaugeValuePosition;
    else block.gaugeValuePosition = next;
    context.renderPreviewOnly();
  });
  settings.append(labeledControl(translate('Current value position'), valuePosition));

  const primaryField = numberFields.find((field) => field.key === primaryKey);
  if (primaryField) {
    const mainRow = el('div', 'statblock-forge__gauge-segment-row');
    mainRow.append(el('span', 'statblock-forge__gauge-segment-name', fieldLabel(primaryField)));
    const hasCustomMainColor = typeof block.gaugeMainColor === 'string' && /^#[0-9a-f]{6}$/i.test(block.gaugeMainColor);
    const mainColor = segmentColorInput(
      hasCustomMainColor ? block.gaugeMainColor as string : DEFAULT_MAIN_COLOR,
      `${fieldLabel(primaryField)} ${translate('Color').toLowerCase()}`,
    );
    mainColor.disabled = !hasCustomMainColor;
    const customColorToggle = el('label', 'statblock-forge__gauge-segment-custom-color');
    const customColorCheckbox = el('input', 'statblock-forge__checkbox');
    customColorCheckbox.type = 'checkbox';
    customColorCheckbox.checked = hasCustomMainColor;
    customColorCheckbox.addEventListener('change', () => {
      mainColor.disabled = !customColorCheckbox.checked;
      if (customColorCheckbox.checked) block.gaugeMainColor = mainColor.value.toLowerCase();
      else delete block.gaugeMainColor;
      context.renderPreviewOnly();
    });
    customColorToggle.append(customColorCheckbox, document.createTextNode(translate('Custom')));
    mainColor.addEventListener('change', () => {
      if (!customColorCheckbox.checked) return;
      block.gaugeMainColor = mainColor.value.toLowerCase();
      context.renderPreviewOnly();
    });
    mainRow.append(customColorToggle, labeledControl(translate('Color'), mainColor));
    settings.append(mainRow);
  }

  const writeExtras = (next: typeof extras): void => {
    if (next.length) block.gaugeSegments = next.map((segment) => ({ ...segment }));
    else delete block.gaugeSegments;
  };

  extras.forEach((segment, index) => {
    const row = el('div', 'statblock-forge__gauge-segment-row is-extra');
    const availableValues = numberFields.filter((candidate) => candidate.key !== primaryKey
      && (candidate.key === segment.field || !extras.some((other, otherIndex) => otherIndex !== index && other.field === candidate.key)));
    const value = selectInput(segment.field, availableValues.map((field) => ({ value: field.key, label: fieldLabel(field) })));
    value.setAttribute('aria-label', `${translate('Value field')} ${index + 2}`);
    value.addEventListener('change', () => {
      const next = extras.map((item) => ({ ...item }));
      next[index]!.field = value.value;
      const selectedField = numberFields.find((candidate) => candidate.key === value.value);
      const selectedTracks = selectedField && isRecord(selectedField.tracks) ? selectedField.tracks : {};
      if (selectedTracks.counts === 'up' || selectedTracks.counts === 'down') {
        const configuredMaximum = typeof selectedTracks.max === 'string' ? selectedTracks.max : '';
        next[index]!.maxField = configuredMaximum && configuredMaximum !== value.value ? configuredMaximum : '';
      } else if (!next[index]!.maxField || next[index]!.field === next[index]!.maxField) {
        const alternative = numberFields.find((candidate) => candidate.key !== next[index]!.field);
        if (alternative) next[index]!.maxField = alternative.key;
      }
      writeExtras(next);
      context.render();
    });

    const segmentSource = numberFields.find((field) => field.key === segment.field);
    const segmentTracks = segmentSource && isRecord(segmentSource.tracks) ? segmentSource.tracks : {};
    const segmentIsTracked = segmentTracks.counts === 'up' || segmentTracks.counts === 'down';
    const maximumOptions = [
      { value: segmentIsTracked ? '' : segment.field, label: translate('This value') },
      ...numberFields.filter((field) => field.key !== segment.field)
        .map((field) => ({ value: field.key, label: fieldLabel(field) })),
    ];
    const maximum = selectInput(segment.maxField, maximumOptions);
    maximum.setAttribute('aria-label', `${translate('Maximum field')} ${index + 2}`);
    maximum.addEventListener('change', () => {
      const next = extras.map((item) => ({ ...item }));
      next[index]!.maxField = maximum.value;
      writeExtras(next);
      context.renderPreviewOnly();
    });

    const color = segmentColorInput(segment.color, `${translate('Segment')} ${index + 2} ${translate('Color').toLowerCase()}`);
    color.addEventListener('change', () => {
      const next = extras.map((item) => ({ ...item }));
      next[index]!.color = color.value.toLowerCase();
      writeExtras(next);
      context.renderPreviewOnly();
    });

    const remove = button('×', () => {
      const next = extras.filter((_, itemIndex) => itemIndex !== index);
      writeExtras(next);
      context.render();
    }, true);
    remove.classList.add('statblock-forge__gauge-segment-remove');
    remove.setAttribute('aria-label', `${translate('Remove')} ${translate('Segment').toLowerCase()} ${index + 2}`);
    row.append(labeledControl(translate('Value field'), value), labeledControl(translate('Maximum field'), maximum), labeledControl(translate('Color'), color), remove);
    settings.append(row);
  });

  const usedFields = new Set([primaryKey, ...extras.map((segment) => segment.field)]);
  const addableFields = numberFields.filter((field) => !usedFields.has(field.key));
  const add = button(translate('Add segment'), () => {
    const valueField = addableFields[0];
    if (!valueField) return;
    const sourceTracks = isRecord(valueField.tracks) ? valueField.tracks : {};
    const isSelfTracked = sourceTracks.counts === 'up' || sourceTracks.counts === 'down';
    const primaryField = numberFields.find((field) => field.key === primaryKey);
    const primaryTracks = primaryField && isRecord(primaryField.tracks) ? primaryField.tracks : {};
    const preferredMaximumKey = typeof sourceTracks.max === 'string' ? sourceTracks.max
      : typeof primaryTracks.max === 'string' ? primaryTracks.max : primaryKey;
    const maximumField = numberFields.find((field) => field.key === preferredMaximumKey && field.key !== valueField.key)
      ?? numberFields.find((field) => field.key !== valueField.key);
    if (!isSelfTracked && !maximumField) return;
    if (typeof block.gaugeMainColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(block.gaugeMainColor)) {
      block.gaugeMainColor = DEFAULT_MAIN_COLOR;
    }
    const configuredMaximum = typeof sourceTracks.max === 'string' && sourceTracks.max !== valueField.key
      ? sourceTracks.max : isSelfTracked ? '' : maximumField!.key;
    writeExtras([...extras, { field: valueField.key, maxField: configuredMaximum, color: DEFAULT_EXTRA_COLOR }]);
    context.render();
  }, true);
  add.disabled = addableFields.length === 0 || numberFields.length < 2;
  settings.append(add);

  if (numberFields.length < 2) {
    settings.append(el('small', 'statblock-forge__hint', translate('Add another Number Field to create a multi-segment Gauge.')));
  }
  panel.append(settings);
}
