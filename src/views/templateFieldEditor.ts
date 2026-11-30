/**
 * Rendering for template field definitions and their common settings.
 * Specialized field editors (Entries, Counters and Checkboxes) remain injected
 * by the FileView so they can be extracted independently without coupling this
 * module to Obsidian's view lifecycle.
 */
import { registerTemplateField, type ForgeField, type ForgeLayoutDocument, type ForgeTemplate } from '../templates/forgeTemplate.ts';
import {
  changeTemplateFieldType,
  renameTemplateFieldKey,
  setTemplateFieldMeaning,
  templateFields,
  type FieldMeaning,
} from '../templates/fieldEditorModel.ts';
import { renameAbilityPartAppearanceField } from '../templates/abilityPartsModel.ts';
import { removePinnedTemplateImageField, renamePinnedTemplateImageField } from '../templates/imageFieldModel.ts';
import { renameFieldCompendiumIdentity } from '../templates/fieldCompendiumModel.ts';
import { setNumericFieldFormula } from '../templates/numericFieldModel.ts';
import { MAX_MATH_FORMULA_LENGTH } from '../templates/formulaLimits.ts';
import { isDiceFieldFormulaSyntaxValid, MAX_DICE_FIELD_FORMULA_LENGTH, setDiceFieldFormula } from '../statblocks/diceFieldFormulaModel.ts';
import {
  DICE_FIELD_DISPLAY_ICON_SIDES,
  getDiceFieldDisplaySettings,
  setDiceFieldDisplayIconSides,
  setDiceFieldDisplayMode,
  setDiceFieldDisplayText,
} from '../statblocks/diceFieldDisplayModel.ts';
import { ATLAS_DICE_ICON_DATA_URLS } from '../render/atlasDiceIconAssets.ts';
import { createDefaultPostRollRule, isPostRollRules, type PostRollComparisonOperator, type PostRollRule } from '../statblocks/postRollRules.ts';
import { FIELD_CATEGORY_DEFAULT_TYPES, fieldTypesForCategory, resolveFieldCategory, type ForgeFieldCategory } from '../templates/fieldCategoryModel.ts';
import { renderChoiceFieldSettings } from './templateChoiceFieldSettings.ts';
import { renderTemplateForgeLookupEditor } from './templateForgeLookupEditor.ts';
import { removeForgeLookupField, renameForgeLookupFieldReferences } from '../templates/forgeLookupFieldModel.ts';
import { normalizeForgeLanguage, translateForgeText, type ForgeLanguage } from '../i18n/localization.ts';
import {
  FIELD_MEANING_OPTIONS,
  FIELD_TYPE_OPTIONS,
  button,
  el,
  fieldTypeLabel,
  inputText,
  textareaInput,
  labeledControl,
  numberInput,
  selectInput,
} from './templateEditorDom.ts';
import type { ComponentHelpGroup } from './componentHelp.ts';

export interface TemplateFieldEditorContext {
  template: ForgeTemplate;
  getLayout(): ForgeLayoutDocument | null;
  getSelectedTemplateFieldKey(): string | null;
  setSelectedTemplateFieldKey(key: string | null): void;
  language: ForgeLanguage;
  render(): void;
  renderPreviewOnly(): void;
  showNotice(message: string): void;
  removeField(key: string): void;
  confirmDelete(itemName: string, onConfirm: () => void): void;
  getAddFieldSelection(): { category: ForgeFieldCategory; type: string };
  setAddFieldSelection(category: ForgeFieldCategory, type: string): void;
  renderComponentHelpPicker(
    group: ComponentHelpGroup,
    options: Array<{ value: string; label: string; disabled?: boolean }>,
    selectedValue: string,
    onSelect: (value: string) => void,
    sections?: Array<{ label: string; values: readonly string[] }>,
  ): HTMLElement;
  renderEntryExtras(inputFields: ForgeField[] | ForgeField): HTMLElement;
  renderCounterPresets(field: ForgeField): HTMLElement;
  renderCheckboxFieldOptions(field: ForgeField): HTMLElement;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function renderNumericFieldFormulaEditor(context: Pick<TemplateFieldEditorContext, 'render' | 'renderPreviewOnly' | 'language' | 'template'>, field: ForgeField): HTMLElement {
  const panel = el('div', 'statblock-forge__numeric-field-formula-editor');
  if (field.type === 'number' || field.type === 'rating') {
    const formula = textareaInput(typeof field.formula === 'string' ? field.formula : '', 'Formula', 5);
    formula.classList.add('statblock-forge__formula-textarea');
    formula.maxLength = MAX_MATH_FORMULA_LENGTH;
    formula.wrap = 'soft';
    formula.addEventListener('change', () => {
      setNumericFieldFormula(field, formula.value);
      context.renderPreviewOnly();
    });
    panel.append(labeledControl('Formula', formula));
  } else if (field.type === 'dice') {
    const formula = textareaInput(typeof field.diceFormula === 'string' ? field.diceFormula : '', '{proficiency}d{might}+{level}', 5);
    formula.classList.add('statblock-forge__formula-textarea');
    formula.maxLength = MAX_DICE_FIELD_FORMULA_LENGTH;
    formula.wrap = 'soft';
    const hint = el('small', 'statblock-forge__detail', translateForgeText(
      'Use the same references as Number/Rating formulas: {fieldKey}, @fieldKey, bare keys, Checkboxes, Selection, calculated Fields, structured values, and Table cells. Resolved values must be whole numbers, and the outer expression must remain valid dice notation.',
      contextLanguage(context),
    ));
    const warning = el('small', 'statblock-forge__hint is-warning', translateForgeText(
      'Enter a valid dice formula with at least one die.', contextLanguage(context),
    ));
    warning.hidden = !formula.value.trim() || isDiceFieldFormulaSyntaxValid(formula.value, context.template.fields);
    formula.addEventListener('input', () => {
      warning.hidden = formula.value.trim() === '' || isDiceFieldFormulaSyntaxValid(formula.value, context.template.fields);
    });
    formula.addEventListener('change', () => {
      setDiceFieldFormula(field, formula.value);
      warning.hidden = formula.value.trim() === '' || isDiceFieldFormulaSyntaxValid(formula.value, context.template.fields);
      context.renderPreviewOnly();
    });
    panel.append(labeledControl(translateForgeText('Dice Formula', contextLanguage(context)), formula), hint, warning);

    const display = getDiceFieldDisplaySettings(field);
    const displayMode = selectInput(display.mode, [
      { value: 'formula', label: translateForgeText('Formula', contextLanguage(context)) },
      { value: 'icon', label: translateForgeText('Die icon', contextLanguage(context)) },
      { value: 'text', label: translateForgeText('Custom word', contextLanguage(context)) },
    ]);
    displayMode.setAttribute('aria-label', translateForgeText('Dice display', contextLanguage(context)));

    const iconSides = selectInput(String(display.iconSides), DICE_FIELD_DISPLAY_ICON_SIDES.map((sides) => ({
      value: String(sides),
      label: `d${sides}`,
    })));
    iconSides.setAttribute('aria-label', translateForgeText('Die icon', contextLanguage(context)));
    const iconControl = labeledControl(translateForgeText('Die icon', contextLanguage(context)), iconSides);

    const customText = inputText(display.text, translateForgeText('e.g. Damage, Attack', contextLanguage(context)));
    customText.maxLength = 40;
    customText.setAttribute('aria-label', translateForgeText('Custom word', contextLanguage(context)));
    const textControl = labeledControl(translateForgeText('Display text', contextLanguage(context)), customText);

    const preview = el('span', 'statblock-forge__dice-display-preview');
    const previewWrap = el('div', 'statblock-forge__dice-display-preview-row');
    previewWrap.append(el('small', 'statblock-forge__detail', translateForgeText('Preview', contextLanguage(context))), preview);
    const displayHint = el('small', 'statblock-forge__detail', translateForgeText(
      'The original formula remains unchanged and clickable; only its visible label is replaced.',
      contextLanguage(context),
    ));

    const updateDisplayControls = (): void => {
      const mode = displayMode.value === 'icon' || displayMode.value === 'text' ? displayMode.value : 'formula';
      iconControl.hidden = mode !== 'icon';
      textControl.hidden = mode !== 'text';
      preview.replaceChildren();
      if (mode === 'icon') {
        const sides = Number(iconSides.value);
        const icon = el('img', 'statblock-forge__dice-display-icon') as HTMLImageElement;
        icon.src = ATLAS_DICE_ICON_DATA_URLS[sides] ?? ATLAS_DICE_ICON_DATA_URLS[6];
        icon.alt = `d${sides}`;
        icon.draggable = false;
        preview.append(icon);
      } else {
        preview.textContent = mode === 'text'
          ? (customText.value.trim() || formula.value.trim() || '—')
          : (formula.value.trim() || '2d6');
      }
    };

    formula.addEventListener('input', updateDisplayControls);
    displayMode.addEventListener('change', () => {
      const mode = displayMode.value === 'icon' || displayMode.value === 'text' ? displayMode.value : 'formula';
      setDiceFieldDisplayMode(field, mode);
      updateDisplayControls();
      context.renderPreviewOnly();
    });
    iconSides.addEventListener('change', () => {
      setDiceFieldDisplayIconSides(field, Number(iconSides.value));
      updateDisplayControls();
      context.renderPreviewOnly();
    });
    customText.addEventListener('input', () => {
      setDiceFieldDisplayText(field, customText.value);
      updateDisplayControls();
      context.renderPreviewOnly();
    });
    updateDisplayControls();
    const displaySettings = el('div', 'statblock-forge__dice-display-settings');
    displaySettings.append(
      labeledControl(translateForgeText('Dice display', contextLanguage(context)), displayMode),
      iconControl,
      textControl,
      previewWrap,
      displayHint,
    );
    panel.append(displaySettings);
    panel.append(renderPostRollRulesEditor(context, field));
  }
  return panel;
}

const POST_ROLL_RULE_TYPES: Array<{ value: PostRollRule['type']; label: string }> = [
  { value: 'success-count', label: 'Count successes' },
  { value: 'cancel-successes', label: 'Successes and failures' },
  { value: 'matching-sets', label: 'Matching sets' },
  { value: 'sum-combination', label: 'Dice combinations by sum' },
  { value: 'total-threshold', label: 'Total sum / raises' },
  { value: 'highest-lowest', label: 'Highest or lowest die' },
  { value: 'sequence', label: 'Number sequences' },
];

const COMPARISON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '=', label: '=' },
  { value: '<', label: '<' },
  { value: '<=', label: '<=' },
  { value: '>', label: '>' },
  { value: '>=', label: '>=' },
];

function postRollRulesForField(field: ForgeField): PostRollRule[] {
  return isPostRollRules(field.postRollRules) ? field.postRollRules : [];
}

function renderPostRollRulesEditor(
  context: Pick<TemplateFieldEditorContext, 'render' | 'renderPreviewOnly' | 'language'>,
  field: ForgeField,
): HTMLElement {
  const language = contextLanguage(context);
  const section = el('section', 'statblock-forge__post-roll-rules');
  const heading = el('div', 'statblock-forge__post-roll-heading');
  heading.append(el('h4', '', translateForgeText('Post-Roll Rules', language)));
  const add = button(translateForgeText('Add rule', language), () => {
    const rules = postRollRulesForField(field);
    if (rules.length >= 12) {
      context.renderPreviewOnly();
      return;
    }
    const id = `postroll-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    field.postRollRules = [...rules, createDefaultPostRollRule('success-count', id)];
    context.render();
  }, true);
  add.disabled = postRollRulesForField(field).length >= 12;
  heading.append(add);
  section.append(heading);
  section.append(el('small', 'statblock-forge__detail', translateForgeText(
    'Rules are evaluated after the dice finish rolling. They use individual die results and are included in the GM-approved Template.', language,
  )));

  const rules = postRollRulesForField(field);
  if (rules.length === 0) {
    section.append(el('small', 'statblock-forge__detail', translateForgeText('No post-roll rules configured.', language)));
    return section;
  }

  const updateRule = (index: number, updater: (rule: PostRollRule) => PostRollRule): void => {
    const next = [...postRollRulesForField(field)];
    const current = next[index];
    if (!current) return;
    next[index] = updater(current);
    field.postRollRules = next;
    context.renderPreviewOnly();
  };

  rules.forEach((rule, index) => {
    const card = el('div', 'statblock-forge__post-roll-rule');
    const toolbar = el('div', 'statblock-forge__post-roll-rule-toolbar');
    const typeSelect = selectInput(rule.type, POST_ROLL_RULE_TYPES.map((item) => ({
      value: item.value,
      label: translateForgeText(item.label, language),
    })));
    typeSelect.addEventListener('change', () => {
      const nextType = typeSelect.value as PostRollRule['type'];
      updateRule(index, (current) => createDefaultPostRollRule(nextType, current.id));
      context.render();
    });
    toolbar.append(labeledControl(translateForgeText('Rule type', language), typeSelect));
    toolbar.append(button(translateForgeText('Remove', language), () => {
      field.postRollRules = postRollRulesForField(field).filter((item) => item.id !== rule.id);
      context.render();
    }, true));
    card.append(toolbar);

    const addNumber = (label: string, value: number, min: number, max: number, onChange: (current: PostRollRule, value: number) => PostRollRule): void => {
      const input = numberInput(value, min, max);
      input.addEventListener('change', () => {
        const parsed = Number(input.value);
        if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
          input.value = String(value);
          return;
        }
        updateRule(index, (current) => onChange(current, parsed));
      });
      card.append(labeledControl(translateForgeText(label, language), input));
    };
    const addComparison = (prefix: string, comparison: { operator: PostRollComparisonOperator; value: number }, onChange: (current: PostRollRule, next: { operator: PostRollComparisonOperator; value: number }) => PostRollRule): void => {
      const wrapper = el('div', 'statblock-forge__post-roll-comparison');
      const operator = selectInput(comparison.operator, COMPARISON_OPTIONS);
      const target = numberInput(comparison.value, 0, 100000);
      const save = (): void => {
        const parsed = Number(target.value);
        if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 100000) {
          target.value = String(comparison.value);
          return;
        }
        updateRule(index, (current) => onChange(current, { operator: operator.value as PostRollComparisonOperator, value: parsed }));
      };
      operator.addEventListener('change', save);
      target.addEventListener('change', save);
      wrapper.append(
        labeledControl(translateForgeText(`${prefix} operator`, language), operator),
        labeledControl(translateForgeText(`${prefix} value`, language), target),
      );
      card.append(wrapper);
    };

    switch (rule.type) {
      case 'success-count':
        addComparison('Success when', rule.when, (current, when) => current.type === 'success-count' || current.type === 'highest-lowest' ? { ...current, when } : current);
        addNumber('Successes per die', rule.successesPerDie, 1, 1000, (current, successesPerDie) => current.type === 'success-count' ? { ...current, successesPerDie } : current);
        break;
      case 'cancel-successes':
        addComparison('Success when', rule.successWhen, (current, successWhen) => current.type === 'cancel-successes' ? { ...current, successWhen } : current);
        addComparison('Failure when', rule.failureWhen, (current, failureWhen) => current.type === 'cancel-successes' ? { ...current, failureWhen } : current);
        addNumber('Successes per success die', rule.successesPerSuccess, 1, 1000, (current, successesPerSuccess) => current.type === 'cancel-successes' ? { ...current, successesPerSuccess } : current);
        addNumber('Successes cancelled per failure die', rule.cancelsPerFailure, 1, 1000, (current, cancelsPerFailure) => current.type === 'cancel-successes' ? { ...current, cancelsPerFailure } : current);
        break;
      case 'matching-sets': {
        addNumber('Dice per set', rule.matchSize, 2, 20, (current, matchSize) => current.type === 'matching-sets' ? { ...current, matchSize } : current);
        const face = numberInput(rule.face ?? 1, 1, 100000);
        face.value = rule.face === null ? '' : String(rule.face);
        face.placeholder = translateForgeText('Any face', language);
        face.addEventListener('change', () => {
          const parsed = face.value.trim() === '' ? null : Number(face.value);
          if (parsed !== null && (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 100000)) {
            face.value = rule.face === null ? '' : String(rule.face);
            return;
          }
          updateRule(index, (current) => current.type === 'matching-sets' ? { ...current, face: parsed } : current);
        });
        card.append(labeledControl(translateForgeText('Match this face (blank = any)', language), face));
        addNumber('Successes per set', rule.successesPerSet, 1, 1000, (current, successesPerSet) => current.type === 'matching-sets' ? { ...current, successesPerSet } : current);
        break;
      }
      case 'sum-combination':
        addNumber('Target sum', rule.target, 1, 100000, (current, target) => current.type === 'sum-combination' ? { ...current, target } : current);
        addNumber('Successes per combination', rule.successesPerGroup, 1, 1000, (current, successesPerGroup) => current.type === 'sum-combination' ? { ...current, successesPerGroup } : current);
        break;
      case 'total-threshold':
        addNumber('Initial threshold', rule.target, 0, 100000, (current, target) => current.type === 'total-threshold' ? { ...current, target } : current);
        addNumber('Raise step', rule.step, 1, 100000, (current, step) => current.type === 'total-threshold' ? { ...current, step } : current);
        addNumber('Successes per threshold', rule.successesPerStep, 1, 1000, (current, successesPerStep) => current.type === 'total-threshold' ? { ...current, successesPerStep } : current);
        break;
      case 'highest-lowest': {
        const pick = selectInput(rule.pick, [
          { value: 'highest', label: translateForgeText('Highest', language) },
          { value: 'lowest', label: translateForgeText('Lowest', language) },
        ]);
        pick.addEventListener('change', () => updateRule(index, (current) => current.type === 'highest-lowest' ? { ...current, pick: pick.value as 'highest' | 'lowest' } : current));
        card.append(labeledControl(translateForgeText('Select die', language), pick));
        addComparison('Result when', rule.when, (current, when) => current.type === 'highest-lowest' ? { ...current, when } : current);
        addNumber('Successes', rule.successes, 1, 1000, (current, successes) => current.type === 'highest-lowest' ? { ...current, successes } : current);
        break;
      }
      case 'sequence': {
        addNumber('Sequence length', rule.length, 2, 20, (current, length) => current.type === 'sequence' ? { ...current, length } : current);
        const direction = selectInput(rule.direction, [
          { value: 'ascending', label: translateForgeText('Ascending', language) },
          { value: 'descending', label: translateForgeText('Descending', language) },
        ]);
        direction.addEventListener('change', () => updateRule(index, (current) => current.type === 'sequence' ? { ...current, direction: direction.value as 'ascending' | 'descending' } : current));
        card.append(labeledControl(translateForgeText('Direction', language), direction));
        addNumber('Successes per sequence', rule.successesPerSequence, 1, 1000, (current, successesPerSequence) => current.type === 'sequence' ? { ...current, successesPerSequence } : current);
        break;
      }
    }
    section.append(card);
  });
  return section;
}

function contextLanguage(context: Pick<TemplateFieldEditorContext, 'language'>): ForgeLanguage {
  return normalizeForgeLanguage(context.language);
}

export function renderAddTemplateField(context: TemplateFieldEditorContext): HTMLElement {
  const panel = el('div', 'statblock-forge__custom-field-form');
  const form = el('div', 'statblock-forge__add-field-form');
  const name = inputText('', 'Field name');
  name.autocomplete = 'off';
  name.classList.add('statblock-forge__add-field-name-input');

  const categories: Array<{ value: ForgeFieldCategory; label: string }> = [
    { value: 'values', label: 'Values' },
    { value: 'text', label: 'Text' },
    { value: 'choice', label: 'Choice' },
    { value: 'image', label: 'Image' },
    { value: 'collections', label: 'Collections' },
  ];
  const storedSelection = context.getAddFieldSelection();
  // Metric and Table used to appear as Field categories. They are now
  // first-class Canvas Containers, so obsolete picker state falls back to Values.
  let selectedCategory = categories.some((item) => item.value === storedSelection.category)
    ? storedSelection.category : 'values';
  let selectedType = fieldTypesForCategory(selectedCategory).includes(storedSelection.type)
    ? storedSelection.type
    : FIELD_CATEGORY_DEFAULT_TYPES[selectedCategory];
  context.setAddFieldSelection(selectedCategory, selectedType);

  const categoryPicker = context.renderComponentHelpPicker('fields', categories, selectedCategory, (value) => {
    selectedCategory = value as ForgeFieldCategory;
    if (!fieldTypesForCategory(selectedCategory).includes(selectedType)) {
      selectedType = FIELD_CATEGORY_DEFAULT_TYPES[selectedCategory];
    }
    context.setAddFieldSelection(selectedCategory, selectedType);
    renderTypeControl();
    renderTypeSpecificControls();
  });
  const categoryControl = labeledControl(translateForgeText('Category', context.language), categoryPicker);
  categoryControl.classList.add('statblock-forge__add-field-category');

  const typeHost = el('div', 'statblock-forge__add-field-type-host');
  const typeControl = el('div', 'statblock-forge__add-field-type');
  typeHost.append(typeControl);

  const meaning = selectInput('', FIELD_MEANING_OPTIONS.map((option) => ({
    value: option.value,
    label: translateForgeText(option.label, context.language),
  })));
  const meaningControl = labeledControl(translateForgeText('Significado', context.language), meaning,
    translateForgeText('Opcional. O Atlas usa significados especiais para reconhecer campos do cabeçalho e outros valores.', context.language));
  meaningControl.classList.add('statblock-forge__add-field-meaning');

  const typeSpecificHost = el('div', 'statblock-forge__add-field-type-specific');
  let unit: HTMLInputElement | null = null;
  let formula: HTMLInputElement | HTMLTextAreaElement | null = null;
  let choices: HTMLInputElement | null = null;
  let unitValue = '';
  let formulaValue = '';
  let diceFormulaValue = '';
  let formulaInputKind: 'numeric' | 'dice' | null = null;
  let choicesValue = 'Option 1, Option 2';

  function renderTypeControl(): void {
    typeControl.replaceChildren();
    const compatibleTypes = new Set(fieldTypesForCategory(selectedCategory));
    const typeOptions = FIELD_TYPE_OPTIONS.filter((option) => compatibleTypes.has(option.value));
    if (typeOptions.length > 1) {
      const picker = context.renderComponentHelpPicker('fieldTypes', typeOptions, selectedType, (value) => {
        selectedType = value;
        context.setAddFieldSelection(selectedCategory, selectedType);
        renderTypeControl();
        renderTypeSpecificControls();
      });
      typeControl.append(labeledControl(translateForgeText('Type', context.language), picker));
    } else {
      const label = typeOptions[0]?.label ?? selectedType;
      typeControl.append(labeledControl(translateForgeText('Type', context.language), el(
        'span', 'statblock-forge__field-type-static', translateForgeText(label, context.language),
      )));
    }
  }

  function renderTypeSpecificControls(): void {
    if (unit) unitValue = unit.value;
    if (formula) {
      if (formulaInputKind === 'dice') diceFormulaValue = formula.value;
      else if (formulaInputKind === 'numeric') formulaValue = formula.value;
    }
    if (choices) choicesValue = choices.value;
    typeSpecificHost.replaceChildren();
    unit = null;
    formula = null;
    formulaInputKind = null;
    choices = null;

    if (selectedType === 'number') {
      unit = inputText(unitValue, translateForgeText('e.g. ft.', context.language));
      unit.addEventListener('input', () => { unitValue = unit?.value ?? ''; });
      typeSpecificHost.append(labeledControl(translateForgeText('Unidade', context.language), unit));
    }
    if (selectedType === 'number' || selectedType === 'rating') {
      formulaInputKind = 'numeric';
      formula = inputText(formulaValue, 'e.g. level * 2');
      formula.addEventListener('input', () => { formulaValue = formula?.value ?? ''; });
      typeSpecificHost.append(labeledControl(translateForgeText('Formula', context.language), formula));
    }
    if (selectedType === 'dice') {
      formulaInputKind = 'dice';
      formula = textareaInput(diceFormulaValue, '{proficiency}d{might}+{level}', 5);
      formula.classList.add('statblock-forge__formula-textarea');
      formula.maxLength = MAX_DICE_FIELD_FORMULA_LENGTH;
      formula.wrap = 'soft';
      formula.addEventListener('input', () => { diceFormulaValue = formula?.value ?? ''; });
      typeSpecificHost.append(labeledControl(translateForgeText('Dice Formula', context.language), formula, translateForgeText(
        'Use the same references as Number/Rating formulas: {fieldKey}, @fieldKey, bare keys, Checkboxes, Selection, calculated Fields, structured values, and Table cells. Resolved values must be whole numbers, and the outer expression must remain valid dice notation.', context.language,
      )));
    }
    if (selectedType === 'choice') {
      choices = inputText(choicesValue, translateForgeText('Small, Medium, Large', context.language));
      choices.addEventListener('input', () => { choicesValue = choices?.value ?? ''; });
      typeSpecificHost.append(labeledControl(
        translateForgeText('Choices', context.language),
        choices,
        translateForgeText('Separate options with commas.', context.language),
      ));
    }
  }

  const properties = el('div', 'statblock-forge__add-field-properties');
  properties.append(categoryControl, typeHost, meaningControl, typeSpecificHost);

  const add = button(translateForgeText('Create Field', context.language), () => {
    try {
      const label = name.value.trim();
      if (!label) {
        context.showNotice(translateForgeText('Enter a field name.', context.language));
        name.focus();
        return;
      }
      if (meaning.value && context.template.fields.some((field) => field.meaning === meaning.value)) {
        context.showNotice(`The meaning "${meaning.value}" is already assigned to another field.`);
        meaning.focus();
        return;
      }
      const currentLayout = context.getLayout();
      if (!currentLayout) throw new Error('The template layout is not available.');
      const field = registerTemplateField(context.template, label, selectedType);
      currentLayout.fieldKinds ??= {};
      currentLayout.fieldKinds[field.key] = selectedCategory;
      if (meaning.value) setTemplateFieldMeaning(context.template, field.key, meaning.value as FieldMeaning);
      if (selectedType === 'number' && unitValue.trim()) field.unit = unitValue.trim();
      if ((selectedType === 'number' || selectedType === 'rating') && formulaValue.trim()) {
        setNumericFieldFormula(field, formulaValue);
      }
      if (selectedType === 'dice' && diceFormulaValue.trim()) {
        setDiceFieldFormula(field, diceFormulaValue);
      }
      if (selectedType === 'choice') {
        const options = choicesValue.split(',').map((option) => option.trim()).filter(Boolean);
        if (options.length > 0) field.options = options;
      }

      // Remember the category and exact variant so repeated field creation
      // starts from the same selection. Only the new Field's name/defaults reset.
      context.setAddFieldSelection(selectedCategory, selectedType);
      context.setSelectedTemplateFieldKey(field.key);
      context.showNotice(`Field created: ${field.label} (key: ${field.key}). Select it in the list to configure it, or drag it to the canvas.`);
      context.render();
    } catch (error) {
      context.showNotice(error instanceof Error ? error.message : String(error));
    }
  });
  add.classList.add('statblock-forge__properties-primary-action', 'statblock-forge__add-field-submit');

  const nameControl = labeledControl(translateForgeText('Name', context.language), name);
  nameControl.classList.add('statblock-forge__add-field-name');
  const propertyHeading = el('strong', 'statblock-forge__add-field-properties-heading', translateForgeText('Main properties', context.language));
  form.append(nameControl, propertyHeading, properties, add);
  panel.append(form);
  renderTypeControl();
  renderTypeSpecificControls();
  return panel;
}

export function renderTemplateFieldCard(context: TemplateFieldEditorContext, field: ForgeField, showRemoveButton = true): HTMLElement {
  const { template } = context;
  const card = el('div', 'statblock-forge__field-card');
  const row = el('div', 'statblock-forge__field-main');
  const label = inputText(field.label, translateForgeText('Field label (optional)', context.language));
  label.setAttribute('aria-label', translateForgeText('Field label (optional)', context.language));
  label.setAttribute('title', translateForgeText('Leave empty to show only the value.', context.language));
  label.addEventListener('change', () => {
    // Empty labels are supported: the Field key remains its stable internal
    // identity while the rendered block can display only its value.
    field.label = label.value.trim();
    template.sample = asRecord(template.sample);
    context.render();
  });

  const key = inputText(field.key, 'field_key');
  key.addEventListener('change', () => {
    const previousKey = field.key;
    try {
      renameTemplateFieldKey(template, previousKey, key.value);
      if (context.getSelectedTemplateFieldKey() === previousKey) context.setSelectedTemplateFieldKey(field.key);
      const layout = context.getLayout();
      if (field.key !== previousKey && layout) {
        renameAbilityPartAppearanceField(layout, previousKey, field.key);
        renamePinnedTemplateImageField(layout, previousKey, field.key);
        renameFieldCompendiumIdentity(layout, previousKey, field.key);
        renameForgeLookupFieldReferences(layout, previousKey, field.key);
        const kind = layout.fieldKinds?.[previousKey];
        if (kind && layout.fieldKinds) {
          delete layout.fieldKinds[previousKey];
          layout.fieldKinds[field.key] = kind;
        }
      }
    } catch (error) {
      context.showNotice(translateForgeText(error instanceof Error ? error.message : String(error), context.language));
    }
    context.render();
  });

  const layout = context.getLayout();
  const category = resolveFieldCategory(layout, field);
  const compatibleTypes = new Set(fieldTypesForCategory(category));
  const typeOptions = FIELD_TYPE_OPTIONS.filter((option) => compatibleTypes.has(option.value));
  const typeControl = el('div', 'statblock-forge__field-type-control');
  if (typeOptions.length > 1) {
    const typeDetails = el('details', 'statblock-forge__field-type-picker');
    typeDetails.append(el('summary', '', `${translateForgeText('Type', context.language)}: ${translateForgeText(fieldTypeLabel(field.type), context.language)}`));
    const typePicker = context.renderComponentHelpPicker('fieldTypes', typeOptions, field.type, (nextType) => {
      try {
        changeTemplateFieldType(template, field.key, nextType);
        const currentLayout = context.getLayout();
        if (nextType !== 'image') removePinnedTemplateImageField(currentLayout, field.key);
        if (nextType !== 'text') removeForgeLookupField(currentLayout, field.key);
        // Type changes remain inside the selected Category; do not discard
        // that Category and silently fall back to an unrelated block family.
        if (currentLayout) {
          currentLayout.fieldKinds ??= {};
          currentLayout.fieldKinds[field.key] = category;
        }
      } catch (error) {
        context.showNotice(error instanceof Error ? error.message : String(error));
      }
      context.render();
    });
    typeDetails.append(typePicker);
    typeDetails.setAttribute('aria-label', translateForgeText('Field data type', context.language));
    typeControl.append(typeDetails);
  } else {
    typeControl.append(el('span', 'statblock-forge__field-type-static',
      `${translateForgeText('Type', context.language)}: ${translateForgeText(fieldTypeLabel(field.type), context.language)}`));
  }
  row.append(label, labeledControl('Key', key), typeControl);
  if (showRemoveButton) {
    const removeField = button(translateForgeText('Remove Field', context.language), () => context.removeField(field.key), true);
    removeField.classList.add('statblock-forge__property-delete-button', 'is-danger');
    row.append(removeField);
  }
  card.append(row);

  if (field.type === 'number') {
    const unit = inputText(typeof field.unit === 'string' ? field.unit : '', 'e.g. ft.');
    unit.addEventListener('change', () => { field.unit = unit.value; });
    card.append(labeledControl('Unidade', unit));
  }

  if (field.type === 'number' || field.type === 'rating' || field.type === 'dice') card.append(renderNumericFieldFormulaEditor(context, field));
  if (field.type === 'text') card.append(renderTemplateForgeLookupEditor(context, field));

  // Markdown is the only scalar Field whose useful template value is a
  // multiline document. Expose that sample directly in Properties instead of
  // leaving the user with only the empty-state prompt and no place to write.
  // The value is stored in template.sample, so it is preview content only;
  // each published statblock receives its own editable copy of the Field.
  if (field.type === 'markdown') {
    const sample = asRecord(template.sample);
    const sampleValue = sample[field.key];
    const content = textareaInput(
      typeof sampleValue === 'string' ? sampleValue : '',
      translateForgeText('Write Markdown content…', context.language),
      6,
    );
    content.classList.add('statblock-forge__markdown-sample-editor');
    content.setAttribute('aria-label', translateForgeText('Example content', context.language));
    const updateSample = (): void => {
      const nextSample = asRecord(template.sample);
      nextSample[field.key] = content.value;
      template.sample = nextSample;
    };
    content.addEventListener('input', updateSample);
    content.addEventListener('change', () => {
      updateSample();
      context.renderPreviewOnly();
    });
    card.append(labeledControl(translateForgeText('Example content', context.language), content));
    card.append(el('small', 'statblock-forge__detail', translateForgeText(
      'This sample is shown in the template preview. Each statblock has its own editable value.',
      context.language,
    )));
  }


  const meaning = selectInput(typeof field.meaning === 'string' ? field.meaning : '', FIELD_MEANING_OPTIONS);
  meaning.addEventListener('change', () => {
    try {
      setTemplateFieldMeaning(template, field.key, meaning.value ? meaning.value as FieldMeaning : null);
    } catch (error) {
      context.showNotice(error instanceof Error ? error.message : String(error));
    }
    context.render();
  });
  card.append(labeledControl('Significado', meaning, 'Opcional. O Atlas usa significados especiais para reconhecer campos do cabeçalho e outros valores.'));

  if (field.type === 'choice') card.append(renderChoiceFieldSettings(field, context.language, context.render));


  if (field.type === 'entries') card.append(context.renderEntryExtras(field));
  if (field.type === 'counters') card.append(context.renderCounterPresets(field));
  if (field.type === 'checkboxes') card.append(context.renderCheckboxFieldOptions(field));
  return card;
}
