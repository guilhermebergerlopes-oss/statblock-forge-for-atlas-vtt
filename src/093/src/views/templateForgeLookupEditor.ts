import type { ForgeField, ForgeTemplate } from '../templates/forgeTemplate.ts';
import type { ForgeLayoutDocument } from '../templates/forgeTemplate.ts';
import {
  FORGE_LOOKUP_OPERATORS,
  FORGE_LOOKUP_CONDITION_MODES,
  forgeLookupDefinitionForField,
  setForgeLookupDefinition,
  type ForgeLookupDefinition,
  type ForgeLookupOperator,
  type ForgeLookupRule,
} from '../templates/forgeLookupFieldModel.ts';
import { translateForgeText, type ForgeLanguage } from '../i18n/localization.ts';
import { button, checkboxInput, el, inputText, labeledControl, section, selectInput, textareaInput } from './templateEditorDom.ts';

export interface TemplateForgeLookupEditorContext {
  template: ForgeTemplate;
  getLayout(): ForgeLayoutDocument | null;
  language: ForgeLanguage;
  render(): void;
  renderPreviewOnly(): void;
  showNotice(message: string): void;
}

const FORGE_LOOKUP_SOURCE_TYPES = new Set(['number', 'rating', 'dice', 'text', 'choice']);

const OPERATOR_LABELS: Record<ForgeLookupOperator, string> = {
  equals: 'Equals',
  'not-equals': 'Does not equal',
  'greater-than': 'Greater than',
  'greater-or-equal': 'Greater than or equal',
  'less-than': 'Less than',
  'less-or-equal': 'Less than or equal',
  contains: 'Contains',
  'is-empty': 'Is empty',
  'is-not-empty': 'Is not empty',
};

const CONDITION_MODE_LABELS = {
  simple: 'Simple condition',
  formula: 'Condition Formula',
} as const;

function cloneDefinition(definition: ForgeLookupDefinition): ForgeLookupDefinition {
  return {
    sourceField: definition.sourceField,
    rules: definition.rules.map((rule) => ({ ...rule })),
    ...(definition.fallback !== undefined ? { fallback: definition.fallback } : {}),
  };
}

function newRule(rules: readonly ForgeLookupRule[]): ForgeLookupRule {
  let index = 1;
  const used = new Set(rules.map((rule) => rule.id));
  while (used.has(`rule_${index}`)) index += 1;
  return { id: `rule_${index}`, operator: 'equals', value: '', output: '' };
}

function saveDefinition(
  context: TemplateForgeLookupEditorContext,
  field: ForgeField,
  definition: ForgeLookupDefinition,
  rerender = false,
): void {
  const layout = context.getLayout();
  if (!layout) {
    context.showNotice('The Forge layout is not available.');
    return;
  }
  try {
    setForgeLookupDefinition(layout, field, definition);
    if (rerender) context.render();
    else context.renderPreviewOnly();
  } catch (error) {
    context.showNotice(error instanceof Error ? error.message : String(error));
  }
}

export function renderTemplateForgeLookupEditor(
  context: TemplateForgeLookupEditorContext,
  field: ForgeField,
): HTMLElement {
  const t = (value: string): string => translateForgeText(value, context.language);
  const panel = section(
    t('Forge Lookup'),
    t('Compute this Text Field from another Field using ordered conditions. The result is read-only in each statblock.'),
  );
  panel.classList.add('statblock-forge__forge-lookup-editor');
  const layout = context.getLayout();
  if (!layout) {
    panel.append(el('p', 'statblock-forge__warning', t('The Forge layout is not available.')));
    return panel;
  }

  const current = forgeLookupDefinitionForField(layout, field);
  const enabled = checkboxInput(Boolean(current), (checked) => {
    if (checked) {
      const firstSource = context.template.fields.find((candidate) => candidate.key !== field.key
        && FORGE_LOOKUP_SOURCE_TYPES.has(candidate.type));
      saveDefinition(context, field, {
        sourceField: firstSource?.key ?? '',
        rules: [newRule([])],
      }, true);
    } else {
      setForgeLookupDefinition(layout, field, null);
      context.render();
    }
  });
  panel.append(labeledControl(t('Use as a computed Lookup Field'), enabled,
    t('When enabled, this Text Field is calculated by Forge and cannot be edited directly on a statblock.')));
  if (!current) return panel;

  const definition = cloneDefinition(current);
  const sourceOptions = [
    { value: '', label: t('— Select a Field —') },
    ...context.template.fields
      .filter((candidate) => candidate.key !== field.key && FORGE_LOOKUP_SOURCE_TYPES.has(candidate.type))
      .map((candidate) => ({ value: candidate.key, label: `${candidate.label.trim() || candidate.key} · ${candidate.key}` })),
  ];
  const source = selectInput(definition.sourceField, sourceOptions);
  source.addEventListener('change', () => {
    definition.sourceField = source.value;
    saveDefinition(context, field, definition);
  });
  panel.append(labeledControl(t('Source Field'), source));
  const sourceFieldDefinition = context.template.fields.find((candidate) => candidate.key === definition.sourceField);
  const numericSource = sourceFieldDefinition?.type === 'number' || sourceFieldDefinition?.type === 'rating';

  const rulesHost = el('div', 'statblock-forge__forge-lookup-rules');
  panel.append(el('h4', 'statblock-forge__subsection-title', t('Rules')));
  panel.append(el('small', 'statblock-forge__detail',
    t('Rules are checked from top to bottom. The first matching rule supplies the displayed text.')));

  const renderRules = (): void => {
    rulesHost.replaceChildren();
    definition.rules.forEach((rule, index) => {
      const row = el('article', 'statblock-forge__forge-lookup-rule');
      row.setAttribute('aria-label', `${t('Rule')} ${index + 1}`);
      const conditionMode = rule.conditionMode ?? 'simple';

      // Keep rule identity and ordering actions in a dedicated header so they
      // never compete with condition/output controls in the responsive grid.
      const header = el('div', 'statblock-forge__forge-lookup-rule-header');
      const actions = el('div', 'statblock-forge__forge-lookup-rule-actions');
      const order = el('div', 'statblock-forge__forge-lookup-rule-order');
      const moveUp = button('↑', () => {
        if (index <= 0) return;
        [definition.rules[index - 1], definition.rules[index]] = [definition.rules[index], definition.rules[index - 1]];
        saveDefinition(context, field, definition, true);
      }, true);
      moveUp.disabled = index === 0;
      moveUp.setAttribute('aria-label', `${t('Move rule up')} ${index + 1}`);
      const moveDown = button('↓', () => {
        if (index >= definition.rules.length - 1) return;
        [definition.rules[index + 1], definition.rules[index]] = [definition.rules[index], definition.rules[index + 1]];
        saveDefinition(context, field, definition, true);
      }, true);
      moveDown.disabled = index === definition.rules.length - 1;
      moveDown.setAttribute('aria-label', `${t('Move rule down')} ${index + 1}`);
      order.append(moveUp, moveDown);
      const remove = button('×', () => {
        definition.rules = definition.rules.filter((candidate) => candidate.id !== rule.id);
        saveDefinition(context, field, definition, true);
      }, true);
      remove.classList.add('statblock-forge__lookup-remove-row');
      remove.setAttribute('aria-label', `${t('Remove Lookup rule')} ${index + 1}`);
      actions.append(order, remove);
      header.append(el('strong', 'statblock-forge__forge-lookup-rule-title', `${t('Rule')} ${index + 1}`), actions);

      const body = el('div', 'statblock-forge__forge-lookup-rule-body');
      const conditionBlock = el('div', 'statblock-forge__forge-lookup-rule-condition');
      const mode = selectInput(conditionMode, FORGE_LOOKUP_CONDITION_MODES.map((value) => ({
        value,
        label: translateForgeText(CONDITION_MODE_LABELS[value], context.language),
      })));
      mode.setAttribute('aria-label', `Rule ${index + 1} condition mode`);
      mode.addEventListener('change', () => {
        rule.conditionMode = mode.value as typeof FORGE_LOOKUP_CONDITION_MODES[number];
        if (rule.conditionMode === 'formula') rule.condition ??= 'false';
        else {
          delete rule.conditionMode;
          delete rule.condition;
        }
        saveDefinition(context, field, definition, true);
      });
      const modeControl = labeledControl(t('Condition mode'), mode);
      modeControl.classList.add('statblock-forge__forge-lookup-rule-mode');
      conditionBlock.append(modeControl);

      const conditionInputs = el('div', 'statblock-forge__forge-lookup-rule-condition-inputs');
      if (conditionMode === 'formula') {
        row.classList.add('is-formula-condition');
        const condition = textareaInput(rule.condition ?? '', '{currentFatigue} > 0 && {currentFatigue} < ({tier} + {power} + {will}) * 0.5', 3);
        condition.classList.add('statblock-forge__forge-lookup-condition-formula');
        condition.setAttribute('aria-label', `Rule ${index + 1} condition formula`);
        condition.spellcheck = false;
        condition.autocomplete = 'off';
        condition.addEventListener('change', () => {
          rule.condition = condition.value;
          saveDefinition(context, field, definition);
        });
        const formulaControl = labeledControl(t('Condition Formula'), condition);
        formulaControl.classList.add('statblock-forge__forge-lookup-rule-formula');
        conditionInputs.append(formulaControl);
        conditionBlock.append(conditionInputs);
        conditionBlock.append(el('small', 'statblock-forge__detail statblock-forge__forge-lookup-formula-help',
          t('Use arithmetic, comparisons, parentheses, &&, ||, !, and nested ternaries. A rule matches only when the formula resolves to true or a non-zero number.')));
      } else {
        const operator = selectInput(rule.operator, FORGE_LOOKUP_OPERATORS.map((value) => ({
          value,
          label: translateForgeText(OPERATOR_LABELS[value], context.language),
        })));
        operator.setAttribute('aria-label', `Rule ${index + 1} condition`);
        operator.addEventListener('change', () => {
          rule.operator = operator.value as ForgeLookupOperator;
          saveDefinition(context, field, definition, true);
        });
        conditionInputs.append(labeledControl(t('Condition'), operator));

        const usesValue = rule.operator !== 'is-empty' && rule.operator !== 'is-not-empty';
        const numericComparison = rule.operator.startsWith('greater') || rule.operator.startsWith('less')
          || numericSource && (rule.operator === 'equals' || rule.operator === 'not-equals');
        if (usesValue) {
          const value = inputText(rule.value, numericComparison
            ? '{fatigueMaximum} * 0.5'
            : t('Exact value or Number Formula'));
          value.setAttribute('aria-label', `Rule ${index + 1} comparison value or formula`);
          value.addEventListener('change', () => {
            rule.value = value.value;
            saveDefinition(context, field, definition);
          });
          conditionInputs.append(labeledControl(
            t(numericComparison ? 'Value / Formula' : 'Match value'),
            value,
          ));
        }
        conditionBlock.append(conditionInputs);
      }

      const output = textareaInput(rule.output, t('Displayed text'), 2);
      output.classList.add('statblock-forge__forge-lookup-output-text');
      output.setAttribute('aria-label', `Rule ${index + 1} output text`);
      output.addEventListener('change', () => {
        rule.output = output.value;
        saveDefinition(context, field, definition);
      });
      const outputControl = labeledControl(t('Output text'), output);
      outputControl.classList.add('statblock-forge__forge-lookup-rule-output');
      body.append(conditionBlock, outputControl);
      row.append(header, body);
      rulesHost.append(row);
    });

    const add = button(t('Add rule'), () => {
      if (definition.rules.length >= 100) {
        context.showNotice(t('A Forge Lookup can contain up to 100 rules.'));
        return;
      }
      definition.rules.push(newRule(definition.rules));
      saveDefinition(context, field, definition, true);
    }, true);
    add.classList.add('statblock-forge__forge-lookup-add-rule');
    add.disabled = definition.rules.length >= 100;
    rulesHost.append(add);
  };
  renderRules();
  panel.append(rulesHost);

  const fallback = inputText(definition.fallback ?? '', t('Leave empty to show the source value'));
  fallback.addEventListener('change', () => {
    if (fallback.value) definition.fallback = fallback.value;
    else delete definition.fallback;
    saveDefinition(context, field, definition);
  });
  panel.append(labeledControl(t('Fallback text'), fallback));
  panel.append(el('small', 'statblock-forge__detail',
    t('Numeric conditions accept Number Formulas and Field references, for example {fatigueMaximum} * 0.5.')));
  return panel;
}
