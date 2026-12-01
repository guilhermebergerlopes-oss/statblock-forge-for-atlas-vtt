/**
 * Rendering for template field definitions and their common settings.
 * Specialized field editors (Entries, Counters and Checkboxes) remain injected
 * by the FileView so they can be extracted independently without coupling this
 * module to Obsidian's view lifecycle.
 */
import { isRecord, registerTemplateField, type ForgeField, type ForgeLayoutDocument, type ForgeTemplate } from '../templates/forgeTemplate.ts';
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
import { clonePostRollDieGroups, clonePostRollRules, createDefaultPostRollRule, DEFAULT_POST_ROLL_OUTCOME_PRIORITY, DEFAULT_SUM_SEARCH_BUDGET, MIN_SUM_SEARCH_BUDGET, MAX_SUM_SEARCH_BUDGET, getBuiltInPostRollRulePresets, isPostRollDieGroups, isPostRollRules, type PostRollComparisonOperator, type PostRollComparison, type PostRollConditionInput, type PostRollNumericInput, type PostRollGroupOrder, type PostRollOutcomeCategory, type PostRollDieGroupDefinition, type PostRollDieGroupReference, type PostRollDieGroupSource, type PostRollDieGroupSourceClause, postRollDieGroupDependencyRuleIds, postRollDieGroupExpressionGroupIds, postRollDieGroupExpressionRuleIds, postRollDieGroupSourceGroupIds, postRollDieGroupSourceRuleClauses, type PostRollDieGroupSourceExpression, type PostRollDieOutcome, type PostRollRule, type PostRollRulePreset } from '../statblocks/postRollRules.ts';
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

export function renderNumericFieldFormulaEditor(context: Pick<TemplateFieldEditorContext, 'render' | 'renderPreviewOnly' | 'language' | 'template' | 'getLayout' | 'showNotice' | 'confirmDelete'>, field: ForgeField): HTMLElement {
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
  { value: 'critical-outcomes', label: 'Critical successes and failures' },
  { value: 'result-modifier', label: 'Result modifier' },
];

const COMPARISON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '=', label: '=' },
  { value: '<', label: '<' },
  { value: '<=', label: '<=' },
  { value: '>', label: '>' },
  { value: '>=', label: '>=' },
];

const postRollEditorCollapseState = new WeakMap<ForgeField, { rules: boolean; groups: boolean }>();
const postRollRuleCollapseState = new WeakMap<ForgeField, Map<string, boolean>>();
const postRollGroupOpenState = new WeakMap<ForgeField, Set<string>>();
const postRollGroupSaveState = new WeakMap<ForgeField, Map<string, 'saved' | 'dirty'>>();

function postRollGroupsForField(field: ForgeField): PostRollDieGroupDefinition[] {
  return isPostRollDieGroups(field.postRollGroups) ? field.postRollGroups : [];
}

function postRollRulesForField(field: ForgeField): PostRollRule[] {
  return isPostRollRules(field.postRollRules, postRollGroupsForField(field)) ? field.postRollRules : [];
}

function postRollRuleDefinitionsForField(field: ForgeField): PostRollRule[] {
  if (!Array.isArray(field.postRollRules)) return [];
  return field.postRollRules.filter((rule): rule is PostRollRule => isRecord(rule) && typeof rule.id === 'string');
}

function parsePostRollGroupList(value: string, kind: 'number' | 'text'): number[] | string[] | undefined {
  const text = value.trim();
  if (!text) return undefined;
  const parts = text.split(',').map((item) => item.trim()).filter(Boolean);
  if (parts.length > 16) throw new Error('A group selector can contain at most 16 entries.');
  if (kind === 'number') {
    const values = parts.map(Number);
    if (values.some((entry) => !Number.isSafeInteger(entry) || entry < 2 || entry > 1000) || new Set(values).size !== values.length) {
      throw new Error('Die sizes must be unique whole numbers from 2 to 1000.');
    }
    return values;
  }
  const normalized = parts.map((entry) => entry.slice(0, 40));
  if (normalized.some((entry) => !entry) || new Set(normalized.map((entry) => entry.toLocaleLowerCase())).size !== normalized.length) {
    throw new Error('Group names and labels must be non-empty and unique.');
  }
  return normalized;
}


function createPostRollGroupExpressionEditor(
  initial: string | undefined,
  language: ForgeLanguage,
  rules: readonly Pick<PostRollRule, 'id'>[],
  context: Pick<TemplateFieldEditorContext, 'showNotice' | 'template'>,
): { element: HTMLElement; getValue: () => string | undefined } {
  const panel = el('div', 'statblock-forge__post-roll-group-expression');
  const enabled = el('input', 'statblock-forge__checkbox');
  enabled.type = 'checkbox';
  enabled.checked = initial !== undefined;
  panel.append(labeledControl(translateForgeText('Use a membership expression', language), enabled));

  const body = el('div', 'statblock-forge__post-roll-group-expression-body');
  const expression = el('textarea', 'statblock-forge__post-roll-expression-input') as HTMLTextAreaElement;
  expression.rows = 4;
  expression.spellcheck = false;
  expression.placeholder = 'die.value >= 8 && (ruleResult("rule-id") >= 2 || ruleOutcome("rule-id", "critical-success"))';
  expression.value = initial ?? '';
  const detail = el('small', 'statblock-forge__detail', translateForgeText(
    'Safe formula: die.value, die.index, die.sides, die.min, die.label, die.name, fieldValue(\"numeric-field-key\") for Number/Rating Fields; arithmetic, comparisons, &&, ||, !, parentheses, ternaries and floor/ceil/round/abs/min/max. Earlier rules: ruleResult("id"), ruleSelected("id"), ruleConsumed("id"), ruleOutcome("id", "critical-success"), ruleGroupCount("matching-set-rule-id", "hunger") to count a label in the current matching set, and the Count variants. Group statistics: groupCount, groupSum, groupAvg, groupMedian, groupMin, groupMax, groupContains. Set operations: groupIntersectionCount, groupUnionCount, groupDifferenceCount, groupSymmetricDifferenceCount, groupIntersectionSum, groupUnionSum, and groupDifferenceSum.', language,
  ));
  body.append(labeledControl(translateForgeText('Membership expression', language), expression), detail);
  const availableRules = el('div', 'statblock-forge__post-roll-expression-rule-references');
  availableRules.append(el('small', 'statblock-forge__detail', translateForgeText(
    'Available Rule IDs. Copy the exact ID into ruleResult() or ruleSelected(). Referenced rules must appear before every rule that uses this group.', language,
  )));
  if (rules.length === 0) {
    availableRules.append(el('small', 'statblock-forge__detail', translateForgeText('Create the prerequisite rules first; their IDs will appear here.', language)));
  } else {
    rules.forEach((rule, index) => {
      availableRules.append(postRollReferenceIdControl(rule.id, `Rule ${index + 1} ID`, context, language));
    });
  }
  const ruleReferencesDisclosure = el('details', 'statblock-forge__post-roll-reference-disclosure') as HTMLDetailsElement;
  ruleReferencesDisclosure.append(el('summary', '', `${translateForgeText('Rule references', language)} (${rules.length})`), availableRules);
  body.append(ruleReferencesDisclosure);
  const numericFields = context.template.fields.filter((field) => field.type === 'number' || field.type === 'rating');
  const availableFields = el('div', 'statblock-forge__post-roll-expression-rule-references');
  availableFields.append(el('small', 'statblock-forge__detail', translateForgeText('Available numeric Field keys. Use fieldValue("key") to read the value captured when the roll is made.', language)));
  if (numericFields.length === 0) availableFields.append(el('small', 'statblock-forge__detail', translateForgeText('This Template has no Number or Rating Fields.', language)));
  else numericFields.forEach((field) => availableFields.append(postRollReferenceIdControl(field.key, field.label || field.key, context, language)));
  const fieldReferencesDisclosure = el('details', 'statblock-forge__post-roll-reference-disclosure') as HTMLDetailsElement;
  fieldReferencesDisclosure.append(el('summary', '', `${translateForgeText('Field references', language)} (${numericFields.length})`), availableFields);
  body.append(fieldReferencesDisclosure);
  panel.append(body);
  const refresh = (): void => {
    body.hidden = !enabled.checked;
    expression.disabled = !enabled.checked;
  };
  enabled.addEventListener('change', refresh);
  refresh();
  return {
    element: panel,
    getValue: () => {
      if (!enabled.checked) return undefined;
      const value = expression.value.trim();
      if (!value) throw new Error('Enter a membership expression or disable the expression filter.');
      if (value.length > 500) throw new Error('Membership expressions are limited to 500 characters.');
      return value;
    },
  };
}

function createPostRollGroupResultConditionEditor(
  initial: PostRollConditionInput | undefined,
  language: ForgeLanguage,
): { element: HTMLElement; getValue: () => PostRollConditionInput | undefined } {
  const panel = el('div', 'statblock-forge__post-roll-group-condition');
  const enabled = el('input', 'statblock-forge__checkbox');
  enabled.type = 'checkbox';
  enabled.checked = initial !== undefined;
  panel.append(labeledControl(translateForgeText('Filter by die result', language), enabled));

  const body = el('div', 'statblock-forge__post-roll-group-condition-body');
  const join = selectInput(
    initial && !('operator' in initial) ? initial.join : 'all',
    [
      { value: 'all', label: translateForgeText('Match all conditions (AND)', language) },
      { value: 'any', label: translateForgeText('Match any condition (OR)', language) },
    ],
  );
  const joinControl = labeledControl(translateForgeText('Combine conditions', language), join);
  body.append(joinControl);
  const rows = el('div', 'statblock-forge__post-roll-group-condition-rows');
  body.append(rows);
  const add = button(translateForgeText('Add condition', language), () => {
    if (conditionRows.length >= 8) return;
    addConditionRow({ operator: '>=', value: 1 });
    refresh();
  }, true);
  body.append(add);
  panel.append(body);

  const initialConditions: PostRollComparison[] = initial
    ? ('operator' in initial ? [initial] : initial.conditions)
    : [{ operator: '>=', value: 1 }];
  const conditionRows: Array<{ operator: HTMLSelectElement; value: HTMLInputElement; row: HTMLElement }> = [];
  const addConditionRow = (condition: PostRollComparison): void => {
    const row = el('div', 'statblock-forge__post-roll-group-condition-row');
    const operator = selectInput(condition.operator, COMPARISON_OPTIONS.map((item) => ({ value: item.value, label: item.label })));
    const value = inputText(String(condition.value), translateForgeText('Die result', language));
    const remove = button(translateForgeText('Remove condition', language), () => {
      const index = conditionRows.findIndex((item) => item.row === row);
      if (index >= 0) conditionRows.splice(index, 1);
      if (!conditionRows.length) addConditionRow({ operator: '>=', value: 1 });
      refresh();
    }, true);
    row.append(labeledControl(translateForgeText('Comparison', language), operator), labeledControl(translateForgeText('Die result', language), value), remove);
    conditionRows.push({ operator, value, row });
    rows.append(row);
  };
  const refresh = (): void => {
    body.hidden = !enabled.checked;
    joinControl.hidden = conditionRows.length < 2;
    add.disabled = conditionRows.length >= 8;
    for (const item of conditionRows) item.row.hidden = !enabled.checked;
  };
  initialConditions.slice(0, 8).forEach(addConditionRow);
  if (initialConditions.length > 1 && initial && !('operator' in initial)) join.value = initial.join;
  enabled.addEventListener('change', refresh);
  refresh();

  return {
    element: panel,
    getValue: () => {
      if (!enabled.checked) return undefined;
      const conditions = conditionRows.map((item) => {
        const parsed = Number(item.value.value.trim());
        if (!Number.isSafeInteger(parsed) || parsed < -100000 || parsed > 100000) {
          throw new Error('Dynamic group conditions require whole-number results between -100000 and 100000.');
        }
        return { operator: item.operator.value as PostRollComparisonOperator, value: parsed };
      });
      return conditions.length === 1
        ? conditions[0]!
        : { join: join.value as 'all' | 'any', conditions };
    },
  };
}

const POST_ROLL_GROUP_SOURCE_MODES: Array<{ value: PostRollDieGroupSourceClause['mode']; label: string }> = [
  { value: 'selected', label: 'Selected dice' },
  { value: 'not-selected', label: 'Dice not selected' },
  { value: 'die-outcome', label: 'Per-die outcome' },
  { value: 'rule-result', label: 'Aggregate rule result' },
];
const POST_ROLL_GROUP_SOURCE_OUTCOMES: Array<{ value: PostRollDieOutcome; label: string }> = [
  { value: 'matched', label: 'Matched' }, { value: 'not-matched', label: 'Not matched' },
  { value: 'success', label: 'Success' }, { value: 'failure', label: 'Failure' },
  { value: 'success-and-failure', label: 'Matched both conditions' }, { value: 'grouped', label: 'Grouped' },
  { value: 'not-grouped', label: 'Not grouped' }, { value: 'not-selected', label: 'Not selected' },
  { value: 'selected', label: 'Selected' }, { value: 'below-threshold', label: 'Below threshold' },
  { value: 'critical-success', label: 'Critical success' }, { value: 'critical-failure', label: 'Critical failure' },
  { value: 'group-excluded', label: 'Outside selected group' },
  { value: 'group-condition-excluded', label: 'Outside dynamic result condition' },
  { value: 'group-source-excluded', label: 'Outside previous-rule membership source' },
  { value: 'group-expression-excluded', label: 'Outside group membership expression' },
  { value: 'filtered-out', label: 'Filtered out' },
  { value: 'neutral', label: 'Neutral' },
];

function createPostRollGroupSourceEditor(
  initial: PostRollDieGroupSource | undefined,
  rules: readonly PostRollRule[],
  groups: readonly PostRollDieGroupDefinition[],
  currentGroupId: string | undefined,
  language: ForgeLanguage,
): { element: HTMLElement; getValue: () => PostRollDieGroupSource | undefined } {
  const panel = el('div', 'statblock-forge__post-roll-group-condition statblock-forge__post-roll-group-source');
  const enabled = el('input', 'statblock-forge__checkbox');
  enabled.type = 'checkbox';
  enabled.checked = initial !== undefined;
  enabled.disabled = false;
  panel.append(labeledControl(translateForgeText('Derive membership from earlier rules or groups', language), enabled));

  const body = el('div', 'statblock-forge__post-roll-group-condition-body');
  const tree = el('div', 'statblock-forge__post-roll-group-source-tree');
  const rootJoin = el('div', 'statblock-forge__post-roll-group-source-root-actions');
  body.append(tree, rootJoin);
  panel.append(body);

  const defaultRuleSource = (): PostRollDieGroupSourceClause => ({
    ruleId: rules[0]?.id ?? '', mode: 'die-outcome', outcomes: ['success', 'critical-success'],
  });
  const defaultGroupReference = (): PostRollDieGroupReference => ({
    groupId: availableGroupReferences()[0]?.id ?? '',
  });
  const defaultSourceLeaf = (): PostRollDieGroupSourceExpression => rules.length ? defaultRuleSource() : defaultGroupReference();
  let root: PostRollDieGroupSourceExpression | undefined = initial
    ? JSON.parse(JSON.stringify(initial)) as PostRollDieGroupSourceExpression
    : (rules.length ? defaultRuleSource() : availableGroupReferences().length ? defaultGroupReference() : undefined);

  function dependsOn(groupId: string, targetId: string, visited = new Set<string>()): boolean {
    if (groupId === targetId) return true;
    if (visited.has(groupId)) return false;
    const nextVisited = new Set(visited);
    nextVisited.add(groupId);
    const group = groups.find((item) => item.id === groupId);
    return [...postRollDieGroupSourceGroupIds(group?.source), ...postRollDieGroupExpressionGroupIds(group?.expression)]
      .some((dependency) => dependsOn(dependency, targetId, nextVisited));
  }

  function availableGroupReferences(): PostRollDieGroupDefinition[] {
    return groups.filter((candidate) => candidate.id !== currentGroupId
      && (!currentGroupId || !dependsOn(candidate.id, currentGroupId)));
  }
  enabled.disabled = rules.length === 0 && availableGroupReferences().length === 0;

  function countNodes(node: PostRollDieGroupSourceExpression | undefined): number {
    if (!node) return 0;
    if ('clauses' in node) return 1 + node.clauses.reduce((total, child) => total + countNodes(child), 0);
    return 1;
  }

  const ruleOptions = [
    { value: '', label: translateForgeText('Choose source rule', language) },
    ...rules.map((rule, index) => ({
      value: rule.id,
      label: `${translateForgeText('Rule', language)} ${index + 1} — ${translateForgeText(POST_ROLL_RULE_TYPES.find((item) => item.value === rule.type)?.label ?? rule.type, language)}`,
    })),
  ];
  const groupOptions = (): Array<{ value: string; label: string }> => [
    { value: '', label: translateForgeText('Choose named group', language) },
    ...availableGroupReferences().map((group) => ({ value: group.id, label: group.name })),
  ];

  const addRootToComposite = (join: 'all' | 'any', child: PostRollDieGroupSourceExpression): void => {
    if (!root) root = child;
    else root = { join, clauses: [root, child] };
    renderTree();
  };

  const renderRuleSource = (node: PostRollDieGroupSourceClause, container: HTMLElement): void => {
    const row = el('div', 'statblock-forge__post-roll-group-source-row');
    const ruleSelect = selectInput(node.ruleId, ruleOptions);
    const modeSelect = selectInput(node.mode, POST_ROLL_GROUP_SOURCE_MODES.map((item) => ({
      value: item.value, label: translateForgeText(item.label, language),
    })));
    row.append(
      labeledControl(translateForgeText('Source rule', language), ruleSelect),
      labeledControl(translateForgeText('Membership source', language), modeSelect),
    );
    ruleSelect.addEventListener('change', () => { node.ruleId = ruleSelect.value; });
    modeSelect.addEventListener('change', () => {
      node.mode = modeSelect.value as PostRollDieGroupSourceClause['mode'];
      if (node.mode === 'die-outcome') {
        node.outcomes = node.outcomes?.length ? node.outcomes : ['success', 'critical-success'];
        delete node.condition;
      } else if (node.mode === 'rule-result') {
        node.condition = node.condition ?? { operator: '>=', value: 1 };
        delete node.outcomes;
      } else {
        delete node.outcomes;
        delete node.condition;
      }
      renderTree();
    });

    if (node.mode === 'die-outcome') {
      const outcomesPanel = el('div', 'statblock-forge__post-roll-group-source-outcomes');
      outcomesPanel.append(el('strong', '', translateForgeText('Include per-die outcomes', language)));
      const selectedOutcomes = new Set(node.outcomes ?? []);
      for (const outcome of POST_ROLL_GROUP_SOURCE_OUTCOMES) {
        const checkbox = el('input', 'statblock-forge__checkbox');
        checkbox.type = 'checkbox';
        checkbox.checked = selectedOutcomes.has(outcome.value);
        checkbox.addEventListener('change', () => {
          const next = new Set(node.outcomes ?? []);
          if (checkbox.checked) next.add(outcome.value); else next.delete(outcome.value);
          node.outcomes = [...next];
        });
        outcomesPanel.append(labeledControl(translateForgeText(outcome.label, language), checkbox));
      }
      row.append(outcomesPanel);
    } else if (node.mode === 'rule-result') {
      const aggregatePanel = el('div', 'statblock-forge__post-roll-group-source-aggregate');
      const condition = node.condition ?? { operator: '>=' as const, value: 1 };
      const conditionOperator = selectInput(condition.operator, COMPARISON_OPTIONS.map((item) => ({ value: item.value, label: item.label })));
      const conditionValue = numberInput(typeof condition.value === 'number' ? condition.value : 1, -100000, 100000);
      conditionOperator.addEventListener('change', () => {
        node.condition = { operator: conditionOperator.value as PostRollComparisonOperator, value: Number(conditionValue.value) };
      });
      conditionValue.addEventListener('change', () => {
        node.condition = { operator: conditionOperator.value as PostRollComparisonOperator, value: Number(conditionValue.value) };
      });
      aggregatePanel.append(
        labeledControl(translateForgeText('Previous rule result condition', language), conditionOperator),
        labeledControl(translateForgeText('Compare result against', language), conditionValue),
      );
      row.append(aggregatePanel);
    }
    container.append(row);
  };

  const renderNode = (
    node: PostRollDieGroupSourceExpression,
    container: HTMLElement,
    depth: number,
  ): void => {
    if ('ruleId' in node) {
      const card = el('div', 'statblock-forge__post-roll-group-source-leaf');
      card.append(el('strong', '', translateForgeText('Rule membership condition', language)));
      renderRuleSource(node, card);
      container.append(card);
      return;
    }
    if ('groupId' in node) {
      const card = el('div', 'statblock-forge__post-roll-group-source-leaf');
      const reference = selectInput(node.groupId, groupOptions());
      reference.addEventListener('change', () => { node.groupId = reference.value; });
      card.append(
        el('strong', '', translateForgeText('Named group membership', language)),
        labeledControl(translateForgeText('Include members of group', language), reference),
      );
      container.append(card);
      return;
    }

    const card = el('div', `statblock-forge__post-roll-group-source-node${depth ? ' is-nested' : ''}`);
    const header = el('div', 'statblock-forge__post-roll-group-source-node-header');
    const join = selectInput(node.join, [
      { value: 'all', label: translateForgeText('Match all (AND)', language) },
      { value: 'any', label: translateForgeText('Match any (OR)', language) },
    ]);
    join.addEventListener('change', () => { node.join = join.value as 'all' | 'any'; });
    header.append(labeledControl(translateForgeText('Combine membership sources', language), join));
    card.append(el('small', 'statblock-forge__detail', translateForgeText('Nested AND/OR expressions can combine rule results and other named groups.', language)));
    card.append(header);

    const children = el('div', 'statblock-forge__post-roll-group-source-children');
    node.clauses.forEach((child, index) => {
      const childWrap = el('div', 'statblock-forge__post-roll-group-source-child');
      renderNode(child, childWrap, depth + 1);
      const remove = button(translateForgeText('Remove condition', language), () => {
        if (node.clauses.length > 2) {
          node.clauses.splice(index, 1);
          renderTree();
        }
      }, true);
      remove.disabled = node.clauses.length <= 2;
      childWrap.append(remove);
      children.append(childWrap);
    });
    card.append(children);

    const actions = el('div', 'statblock-forge__post-roll-group-source-actions');
    const addRule = button(translateForgeText('Add rule source', language), () => {
      if (node.clauses.length >= 8 || countNodes(root) >= 32) return;
      node.clauses.push(defaultRuleSource());
      renderTree();
    }, true);
    const addGroup = button(translateForgeText('Add group reference', language), () => {
      if (node.clauses.length >= 8 || countNodes(root) >= 32 || !availableGroupReferences().length) return;
      node.clauses.push(defaultGroupReference());
      renderTree();
    }, true);
    const addNestedAll = button(translateForgeText('Add nested AND', language), () => {
      if (node.clauses.length >= 8 || countNodes(root) + 3 > 32 || depth >= 3) return;
      node.clauses.push({ join: 'all', clauses: [defaultSourceLeaf(), defaultSourceLeaf()] });
      renderTree();
    }, true);
    const addNestedAny = button(translateForgeText('Add nested OR', language), () => {
      if (node.clauses.length >= 8 || countNodes(root) + 3 > 32 || depth >= 3) return;
      node.clauses.push({ join: 'any', clauses: [defaultSourceLeaf(), defaultSourceLeaf()] });
      renderTree();
    }, true);
    addGroup.disabled = availableGroupReferences().length === 0;
    addRule.disabled = rules.length === 0;
    addNestedAll.disabled = rules.length === 0 && availableGroupReferences().length === 0;
    addNestedAny.disabled = addNestedAll.disabled;
    actions.append(addRule, addGroup, addNestedAll, addNestedAny);
    card.append(actions);
    container.append(card);
  };

  const renderTree = (): void => {
    tree.replaceChildren();
    rootJoin.replaceChildren();
    if (!enabled.checked) return;
    if (root) renderNode(root, tree, 0);
    else tree.append(el('small', 'statblock-forge__detail', translateForgeText('Add at least one previous-rule source or named group reference.', language)));

    if (root && !('clauses' in root)) {
      const wrapAll = button(translateForgeText('Wrap in AND group', language), () => addRootToComposite('all', defaultSourceLeaf()), true);
      const wrapAny = button(translateForgeText('Wrap in OR group', language), () => addRootToComposite('any', defaultSourceLeaf()), true);
      const wrapGroup = button(translateForgeText('Combine with named group', language), () => {
        const reference = defaultGroupReference();
        if (reference.groupId) addRootToComposite('all', reference);
      }, true);
      wrapGroup.disabled = availableGroupReferences().length === 0;
      wrapAll.disabled = rules.length === 0 && availableGroupReferences().length === 0;
      wrapAny.disabled = wrapAll.disabled;
      rootJoin.append(wrapAll, wrapAny, wrapGroup);
    }
  };

  const refresh = (): void => {
    body.hidden = !enabled.checked;
    renderTree();
  };
  enabled.addEventListener('change', refresh);
  refresh();

  return {
    element: panel,
    getValue: () => {
      if (!enabled.checked) return undefined;
      if (!root) throw new Error('Add at least one previous-rule source or named group reference.');
      return JSON.parse(JSON.stringify(root)) as PostRollDieGroupSource;
    },
  };
}
async function copyPostRollReferenceId(
  id: string,
  context: Pick<TemplateFieldEditorContext, 'showNotice' | 'template'>,
  language: ForgeLanguage,
): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(id);
    } else {
      const temporaryInput = document.createElement('textarea');
      temporaryInput.value = id;
      temporaryInput.setAttribute('readonly', '');
      temporaryInput.style.position = 'fixed';
      temporaryInput.style.opacity = '0';
      document.body.append(temporaryInput);
      temporaryInput.select();
      const copied = document.execCommand('copy');
      temporaryInput.remove();
      if (!copied) throw new Error('Clipboard copy was rejected.');
    }
    context.showNotice(translateForgeText('Copied ID to clipboard.', language));
  } catch {
    context.showNotice(translateForgeText('Could not copy ID to clipboard.', language));
  }
}

function postRollReferenceIdControl(
  id: string,
  label: string,
  context: Pick<TemplateFieldEditorContext, 'showNotice' | 'template'>,
  language: ForgeLanguage,
): HTMLElement {
  const row = el('div', 'statblock-forge__post-roll-id-control');
  const value = el('code', 'statblock-forge__post-roll-id-value', id);
  value.title = id;
  const copy = button(translateForgeText('Copy ID', language), () => {
    void copyPostRollReferenceId(id, context, language);
  }, true);
  copy.title = `${translateForgeText('Copy ID', language)}: ${id}`;
  copy.setAttribute('aria-label', `${translateForgeText('Copy ID', language)} — ${label} ${id}`);
  row.append(el('small', 'statblock-forge__post-roll-id-label', translateForgeText(label, language)), value, copy);
  return row;
}

function postRollReferenceIdDisclosure(
  id: string,
  label: string,
  context: Pick<TemplateFieldEditorContext, 'showNotice' | 'template'>,
  language: ForgeLanguage,
): HTMLDetailsElement {
  const disclosure = el('details', 'statblock-forge__post-roll-reference-disclosure') as HTMLDetailsElement;
  disclosure.append(el('summary', '', translateForgeText('Reference ID', language)));
  disclosure.append(postRollReferenceIdControl(id, label, context, language));
  return disclosure;
}

function postRollRuleHasReference(rule: PostRollRule, ruleId: string): boolean {
  const visit = (value: unknown): boolean => {
    if (Array.isArray(value)) return value.some(visit);
    if (value === null || typeof value !== 'object') return false;
    const record = value as Record<string, unknown>;
    if (record.ruleResult === ruleId || record.targetRuleId === ruleId) return true;
    if (typeof record.expression === 'string' && postRollDieGroupExpressionRuleIds(record.expression).includes(ruleId)) return true;
    return Object.values(record).some(visit);
  };
  return visit(rule);
}

function postRollGroupReferencesGroup(
  rootGroupId: string,
  targetGroupId: string,
  groups: readonly PostRollDieGroupDefinition[],
  visited = new Set<string>(),
): boolean {
  if (rootGroupId === targetGroupId) return true;
  if (visited.has(rootGroupId)) return false;
  const group = groups.find((item) => item.id === rootGroupId);
  if (!group) return false;
  const nextVisited = new Set(visited);
  nextVisited.add(rootGroupId);
  const references = [
    ...postRollDieGroupExpressionGroupIds(group.expression),
    ...postRollDieGroupSourceGroupIds(group.source),
  ];
  return references.some((id) => postRollGroupReferencesGroup(id, targetGroupId, groups, nextVisited));
}

function postRollGroupValidationError(
  rules: readonly PostRollRule[],
  groups: readonly PostRollDieGroupDefinition[],
  groupId: string,
): string | null {
  if (!isPostRollDieGroups(groups)) return 'The dice group configuration is invalid. Check its expression and filters.';
  const dependencies = postRollDieGroupDependencyRuleIds(groupId, groups);
  const positions = new Map(rules.map((rule, index) => [rule.id, index] as const));
  const missing = dependencies.filter((id) => !positions.has(id));
  if (missing.length > 0) {
    return `Unknown Rule ID(s): ${missing.join(', ')}. Use Copy ID on the corresponding rule card.`;
  }
  const consumers = rules.flatMap((rule, index) => rule.groupId
    && postRollGroupReferencesGroup(rule.groupId, groupId, groups) ? [index] : []);
  if (consumers.length > 0) {
    const firstConsumer = Math.min(...consumers);
    const later = dependencies.filter((id) => (positions.get(id) ?? -1) >= firstConsumer);
    if (later.length > 0) {
      return `Referenced rules must appear before the first rule that uses this group: ${later.join(', ')}.`;
    }
  }
  if (!isPostRollRules(rules, groups)) {
    return 'The group is invalid. Check that its Rule IDs exist and that referenced rules are placed before rules using this group.';
  }
  return null;
}

function renderPostRollRulesEditor(
  context: Pick<TemplateFieldEditorContext, 'render' | 'renderPreviewOnly' | 'language' | 'getLayout' | 'showNotice' | 'confirmDelete'>,
  field: ForgeField,
): HTMLElement {
  const language = contextLanguage(context);
  const section = el('section', 'statblock-forge__post-roll-rules');
  const collapseState = postRollEditorCollapseState.get(field) ?? { rules: false, groups: false };
  postRollEditorCollapseState.set(field, collapseState);
  const heading = el('div', 'statblock-forge__post-roll-heading');
  heading.append(el('h4', '', translateForgeText('Post-Roll Rules', language)));
  section.append(heading);

  const groupPanel = el('div', 'statblock-forge__post-roll-groups');
  const groupHeading = el('div', 'statblock-forge__post-roll-section-heading');
  const groupCount = postRollGroupsForField(field).length;
  groupHeading.append(el('strong', '', `${translateForgeText('Named dice groups', language)} (${groupCount})`));
  const groupContent = el('div', 'statblock-forge__post-roll-section-content');
  const groupToggle = button('', () => {
    collapseState.groups = !collapseState.groups;
    groupContent.hidden = collapseState.groups;
    groupToggle.textContent = translateForgeText(collapseState.groups ? 'Expand groups' : 'Collapse groups', language);
    groupToggle.setAttribute('aria-expanded', String(!collapseState.groups));
  }, true);
  groupToggle.textContent = translateForgeText(collapseState.groups ? 'Expand groups' : 'Collapse groups', language);
  groupToggle.setAttribute('aria-expanded', String(!collapseState.groups));
  groupHeading.append(groupToggle);
  groupPanel.append(groupHeading, groupContent);
  groupContent.hidden = collapseState.groups;
  groupContent.append(el('small', 'statblock-forge__detail', translateForgeText(
    'Create reusable subsets of this roll. Rules can target one group or the whole pool. Groups may overlap; consuming a die removes it from every later group.', language,
  )));
  groupContent.append(el('small', 'statblock-forge__detail', translateForgeText(
    'Saving a group applies it to the current Template draft. Use Save in the editor toolbar to persist the Template file.', language,
  )));
  const groupNameInput = inputText('', translateForgeText('Group name', language));
  const groupSidesInput = inputText('', translateForgeText('Die sizes, e.g. 6, 8', language));
  const groupNamesInput = inputText('', translateForgeText('Die names / notation, e.g. d6, Fire', language));
  const groupLabelsInput = inputText('', translateForgeText('Die labels, comma-separated', language));
  const groupResultConditionEditor = createPostRollGroupResultConditionEditor(undefined, language);
  const groupExpressionEditor = createPostRollGroupExpressionEditor(undefined, language, postRollRuleDefinitionsForField(field), context);
  const groupSourceEditor = createPostRollGroupSourceEditor(undefined, postRollRuleDefinitionsForField(field), postRollGroupsForField(field), undefined, language);
  const createGroup = button(translateForgeText('Add dice group', language), () => {
    const name = groupNameInput.value.trim().slice(0, 40);
    if (!name) { context.showNotice(translateForgeText('Enter a name for this dice group.', language)); return; }
    if (postRollGroupsForField(field).length >= 8) { context.showNotice(translateForgeText('A Dice Field can have at most 8 named groups.', language)); return; }
    try {
      const dieSides = parsePostRollGroupList(groupSidesInput.value, 'number') as number[] | undefined;
      const dieNames = parsePostRollGroupList(groupNamesInput.value, 'text') as string[] | undefined;
      const dieLabels = parsePostRollGroupList(groupLabelsInput.value, 'text') as string[] | undefined;
      const resultCondition = groupResultConditionEditor.getValue();
      const expression = groupExpressionEditor.getValue();
      const source = groupSourceEditor.getValue();
      const filter = { ...(dieSides ? { dieSides } : {}), ...(dieNames ? { dieNames } : {}), ...(dieLabels ? { dieLabels } : {}) };
      if (Object.keys(filter).length === 0 && !resultCondition && !source && !expression) throw new Error('Define at least one static filter, die-result condition, membership expression or previous-rule source for this group.');
      const next = [...postRollGroupsForField(field), {
        id: `prgroup-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name, filter, ...(resultCondition ? { resultCondition } : {}), ...(source ? { source } : {}), ...(expression ? { expression } : {}),
      }];
      if (!isPostRollDieGroups(next)) throw new Error('The dice group is invalid or duplicates an existing group. Check the expression syntax and group filters.');
      const validationError = postRollGroupValidationError(postRollRuleDefinitionsForField(field), next, next[next.length - 1]!.id);
      if (validationError) throw new Error(validationError);
      field.postRollGroups = next;
      const savedGroups = postRollGroupSaveState.get(field) ?? new Map<string, 'saved' | 'dirty'>();
      savedGroups.set(next[next.length - 1]!.id, 'saved');
      postRollGroupSaveState.set(field, savedGroups);
      groupNameInput.value = ''; groupSidesInput.value = ''; groupNamesInput.value = ''; groupLabelsInput.value = '';
      context.render();
    } catch (error) {
      context.showNotice(translateForgeText(error instanceof Error ? error.message : 'Invalid dice group.', language));
    }
  }, true);
  const groupCreator = el('div', 'statblock-forge__post-roll-group-creator');
  groupCreator.append(
    labeledControl(translateForgeText('Group name', language), groupNameInput),
    labeledControl(translateForgeText('Die sizes, e.g. 6, 8', language), groupSidesInput),
    labeledControl(translateForgeText('Die names / notation, e.g. d6, Fire', language), groupNamesInput),
    labeledControl(translateForgeText('Die labels, comma-separated', language), groupLabelsInput),
    groupResultConditionEditor.element,
    groupExpressionEditor.element,
    groupSourceEditor.element,
    createGroup,
  );
  const groupCreatorDisclosure = el('details', 'statblock-forge__post-roll-disclosure statblock-forge__post-roll-group-creator-disclosure') as HTMLDetailsElement;
  const groupCreatorSummary = el('summary', '', translateForgeText('Create a group', language));
  groupCreatorDisclosure.open = postRollGroupsForField(field).length === 0;
  groupCreatorDisclosure.append(groupCreatorSummary, groupCreator);
  groupContent.append(groupCreatorDisclosure);
  const groupsList = el('div', 'statblock-forge__post-roll-group-list');
  for (const group of postRollGroupsForField(field)) {
    const row = el('details', 'statblock-forge__post-roll-group-row statblock-forge__post-roll-disclosure') as HTMLDetailsElement;
    const openGroups = postRollGroupOpenState.get(field) ?? new Set<string>();
    postRollGroupOpenState.set(field, openGroups);
    row.open = openGroups.has(group.id);
    row.addEventListener('toggle', () => { if (row.open) openGroups.add(group.id); else openGroups.delete(group.id); });
    const groupSummary = el('summary', 'statblock-forge__post-roll-group-summary');
    const groupStatus = el('span', 'statblock-forge__post-roll-group-status');
    const groupSaveStates = postRollGroupSaveState.get(field) ?? new Map<string, 'saved' | 'dirty'>();
    postRollGroupSaveState.set(field, groupSaveStates);
    const updateGroupStatus = (): void => {
      const dirty = groupSaveStates.get(group.id) === 'dirty';
      groupStatus.textContent = dirty
        ? `• ${translateForgeText('Unsaved group edits', language)}`
        : `✓ ${translateForgeText('Group saved in editor', language)}`;
      groupStatus.classList.toggle('is-dirty', dirty);
      groupStatus.classList.toggle('is-saved', !dirty);
    };
    groupSummary.append(el('strong', '', group.name), groupStatus);
    updateGroupStatus();
    row.append(groupSummary, postRollReferenceIdDisclosure(group.id, 'Group ID', context, language));
    const editFields = el('div', 'statblock-forge__post-roll-group-edit');
    const markGroupDirty = (): void => {
      groupSaveStates.set(group.id, 'dirty');
      updateGroupStatus();
    };
    editFields.addEventListener('input', markGroupDirty);
    editFields.addEventListener('change', markGroupDirty);
    editFields.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.closest('summary')) return;
      const clickedButton = target.closest('button');
      if (!clickedButton) return;
      if (clickedButton.textContent?.trim() === translateForgeText('Copy ID', language)) return;
      markGroupDirty();
    });
    const editName = inputText(group.name, translateForgeText('Group name', language));
    const editSides = inputText(group.filter.dieSides?.join(', ') ?? '', translateForgeText('Die sizes, e.g. 6, 8', language));
    const editNames = inputText(group.filter.dieNames?.join(', ') ?? '', translateForgeText('Die names / notation, e.g. d6, Fire', language));
    const editLabels = inputText(group.filter.dieLabels?.join(', ') ?? '', translateForgeText('Die labels, comma-separated', language));
    const editResultCondition = createPostRollGroupResultConditionEditor(group.resultCondition, language);
    const editExpression = createPostRollGroupExpressionEditor(group.expression, language, postRollRuleDefinitionsForField(field), context);
    const editSource = createPostRollGroupSourceEditor(group.source, postRollRuleDefinitionsForField(field), postRollGroupsForField(field), group.id, language);
    editFields.append(
      labeledControl(translateForgeText('Group name', language), editName),
      labeledControl(translateForgeText('Die sizes, e.g. 6, 8', language), editSides),
      labeledControl(translateForgeText('Die names / notation, e.g. d6, Fire', language), editNames),
      labeledControl(translateForgeText('Die labels, comma-separated', language), editLabels),
      editResultCondition.element,
      editExpression.element,
      editSource.element,
    );
    const actions = el('div', 'statblock-forge__post-roll-group-actions');
    const saveGroup = button(translateForgeText('Save group', language), () => {
      try {
        const name = editName.value.trim().slice(0, 40);
        const dieSides = parsePostRollGroupList(editSides.value, 'number') as number[] | undefined;
        const dieNames = parsePostRollGroupList(editNames.value, 'text') as string[] | undefined;
        const dieLabels = parsePostRollGroupList(editLabels.value, 'text') as string[] | undefined;
        const resultCondition = editResultCondition.getValue();
        const expression = editExpression.getValue();
        const source = editSource.getValue();
        const filter = { ...(dieSides ? { dieSides } : {}), ...(dieNames ? { dieNames } : {}), ...(dieLabels ? { dieLabels } : {}) };
        if (Object.keys(filter).length === 0 && !resultCondition && !source && !expression) throw new Error('Define at least one static filter, die-result condition, membership expression or previous-rule source for this group.');
        const next = postRollGroupsForField(field).map((item) => {
          if (item.id !== group.id) return item;
          const updated = { ...item, name, filter };
          if (resultCondition) updated.resultCondition = resultCondition;
          else delete updated.resultCondition;
          if (expression) updated.expression = expression;
          else delete updated.expression;
          if (source) updated.source = source;
          else delete updated.source;
          return updated;
        });
        if (!isPostRollDieGroups(next)) throw new Error('The dice group is invalid or duplicates an existing group. Check the expression syntax and group filters.');
        const validationError = postRollGroupValidationError(postRollRuleDefinitionsForField(field), next, group.id);
        if (validationError) throw new Error(validationError);
        field.postRollGroups = next;
        groupSaveStates.set(group.id, 'saved');
        const openGroups = postRollGroupOpenState.get(field) ?? new Set<string>();
        openGroups.add(group.id);
        postRollGroupOpenState.set(field, openGroups);
        context.showNotice(translateForgeText('Group saved in the current Template draft. Save the Template to persist it to the file.', language));
        context.render();
      } catch (error) {
        context.showNotice(translateForgeText(error instanceof Error ? error.message : 'Invalid dice group.', language));
      }
    }, true);
    const referencedByGroups = postRollGroupsForField(field).filter((item) => item.id !== group.id
      && (postRollDieGroupSourceGroupIds(item.source).includes(group.id)
        || postRollDieGroupExpressionGroupIds(item.expression).includes(group.id)));
    const remove = button(translateForgeText('Remove group', language), () => {
      const affected = postRollRulesForField(field).filter((rule) => rule.groupId === group.id);
      if (referencedByGroups.length) {
        context.showNotice(translateForgeText('This group is referenced by another named group. Remove or change those references first.', language));
        return;
      }
      context.confirmDelete(`Dice group “${group.name}”${affected.length ? ` (${affected.length} rule(s) will apply to the whole pool instead)` : ''}`, () => {
        const existingRules = Array.isArray(field.postRollRules) ? field.postRollRules as PostRollRule[] : [];
        field.postRollGroups = postRollGroupsForField(field).filter((item) => item.id !== group.id);
        groupSaveStates.delete(group.id);
        if (affected.length) field.postRollRules = existingRules.map((rule) => {
          if (rule.groupId !== group.id) return rule;
          const next = { ...rule } as PostRollRule & { groupId?: string };
          delete next.groupId;
          return next as PostRollRule;
        });
        context.render();
      });
    }, true);
    remove.disabled = referencedByGroups.length > 0;
    actions.append(saveGroup, remove);
    row.append(editFields, actions);
    if (referencedByGroups.length) row.append(el('small', 'statblock-forge__detail', translateForgeText('Referenced by: ', language) + referencedByGroups.map((item) => item.name).join(', ')));
    groupsList.append(row);
  }
  if (!groupsList.childElementCount) groupsList.append(el('small', 'statblock-forge__detail', translateForgeText('No named groups yet. Rules currently target the whole pool unless a group is selected.', language)));
  groupContent.append(groupsList);
  groupContent.querySelectorAll('input').forEach((input) => { input.style.minWidth = '0'; });
  section.append(groupPanel);

  const rulesPanel = el('div', 'statblock-forge__post-roll-rule-section');
  const rulesHeading = el('div', 'statblock-forge__post-roll-section-heading');
  const currentRuleCount = postRollRulesForField(field).length;
  rulesHeading.append(el('strong', '', `${translateForgeText('Rules', language)} (${currentRuleCount})`));
  const add = button(translateForgeText('Add rule', language), () => {
    const currentRules = postRollRulesForField(field);
    if (currentRules.length >= 12) return;
    const id = `postroll-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    field.postRollRules = [...currentRules, createDefaultPostRollRule('success-count', id)];
    context.render();
  }, true);
  add.disabled = currentRuleCount >= 12;
  const rulesContent = el('div', 'statblock-forge__post-roll-section-content');
  const rulesToggle = button('', () => {
    collapseState.rules = !collapseState.rules;
    rulesContent.hidden = collapseState.rules;
    rulesToggle.textContent = translateForgeText(collapseState.rules ? 'Expand rules' : 'Collapse rules', language);
    rulesToggle.setAttribute('aria-expanded', String(!collapseState.rules));
  }, true);
  rulesToggle.textContent = translateForgeText(collapseState.rules ? 'Expand rules' : 'Collapse rules', language);
  rulesToggle.setAttribute('aria-expanded', String(!collapseState.rules));
  rulesHeading.append(add, rulesToggle);
  rulesPanel.append(rulesHeading, rulesContent);
  rulesContent.hidden = collapseState.rules;
  section.append(rulesPanel);
  rulesContent.append(el('small', 'statblock-forge__detail', translateForgeText(
    'Rules run from top to bottom. A rule can consume selected dice, and later rules can use its success result as a numeric input.', language,
  )));

  const layout = context.getLayout();
  const presetPanel = el('div', 'statblock-forge__post-roll-presets');
  const presetDisclosure = el('details', 'statblock-forge__post-roll-disclosure');
  presetDisclosure.append(el('summary', '', translateForgeText('Reusable rule presets', language)));
  presetDisclosure.append(presetPanel);
  presetPanel.append(el('small', 'statblock-forge__detail', translateForgeText('Presets are stored with this Template and can be reused by its Dice Fields. Applying a preset replaces the current rules in this Field.', language)));
  const presets = layout?.postRollPresets ?? [];
  let selectedPresetId = '';
  const presetSelect = selectInput(selectedPresetId, [
    { value: '', label: translateForgeText('Select a saved preset', language) },
    ...presets.map((preset) => ({ value: preset.id, label: preset.name })),
  ]);
  presetSelect.disabled = presets.length === 0;
  const presetName = inputText('', translateForgeText('Preset name', language));
  presetSelect.addEventListener('change', () => {
    selectedPresetId = presetSelect.value;
    presetName.value = presets.find((preset) => preset.id === selectedPresetId)?.name ?? '';
  });
  const presetControls = el('div', 'statblock-forge__post-roll-preset-controls');
  presetControls.append(labeledControl(translateForgeText('Saved preset', language), presetSelect), labeledControl(translateForgeText('Name', language), presetName));
  presetPanel.append(presetControls);
  const presetActions = el('div', 'statblock-forge__post-roll-preset-actions');
  const applyPreset = button(translateForgeText('Apply preset', language), () => {
    const preset = (layout?.postRollPresets ?? []).find((item) => item.id === selectedPresetId);
    if (!preset) return;
    field.postRollGroups = clonePostRollDieGroups(preset.groups ?? []);
    field.postRollRules = clonePostRollRules(preset.rules, preset.groups ?? []);
    context.render();
  }, true);
  applyPreset.disabled = selectedPresetId === '';
  const savePreset = button(translateForgeText('Save / update preset', language), () => {
    if (!layout) { context.render(); return; }
    const name = presetName.value.trim().slice(0, 48);
    const currentRules = postRollRulesForField(field);
    if (!name) {
      context.showNotice(translateForgeText('Enter a name for this Post-Roll preset.', language));
      return;
    }
    if (currentRules.length === 0) return;
    const normalizedName = name.toLocaleLowerCase();
    const existing = (layout.postRollPresets ?? []).find((item) => item.id === selectedPresetId);
    const duplicate = (layout.postRollPresets ?? []).find((item) => item.name.toLocaleLowerCase() === normalizedName && item.id !== existing?.id);
    if (duplicate) {
      context.showNotice(translateForgeText('A preset with this name already exists. Select it to update it, or choose another name.', language));
      return;
    }
    const next: PostRollRulePreset = {
      id: existing?.id ?? `pr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name, rules: clonePostRollRules(currentRules, postRollGroupsForField(field)),
      ...(postRollGroupsForField(field).length ? { groups: clonePostRollDieGroups(postRollGroupsForField(field)) } : {}),
    };
    const current = layout.postRollPresets ?? [];
    if (existing) layout.postRollPresets = current.map((item) => item.id === existing.id ? next : item);
    else if (current.length < 30) layout.postRollPresets = [...current, next];
    else { context.showNotice(translateForgeText('The maximum of 30 reusable Post-Roll presets has been reached.', language)); return; }
    context.render();
  }, true);
  const deletePreset = button(translateForgeText('Delete preset', language), () => {
    const selected = (layout?.postRollPresets ?? []).find((item) => item.id === selectedPresetId);
    if (!layout || !selected) return;
    context.confirmDelete(`Post-Roll preset “${selected.name}”`, () => {
      layout.postRollPresets = (layout.postRollPresets ?? []).filter((item) => item.id !== selectedPresetId);
      context.render();
    });
  }, true);
  deletePreset.disabled = !selectedPresetId;
  presetSelect.addEventListener('change', () => { applyPreset.disabled = selectedPresetId === ''; deletePreset.disabled = selectedPresetId === ''; });
  savePreset.disabled = !layout || postRollRulesForField(field).length === 0;
  presetActions.append(applyPreset, savePreset, deletePreset);
  presetPanel.append(presetActions);
  if (!layout) presetPanel.append(el('small', 'statblock-forge__hint is-warning', translateForgeText('The Forge layout is not available.', language)));
  rulesContent.append(presetDisclosure);

  const builtInPresets = getBuiltInPostRollRulePresets();
  const builtInPanel = el('div', 'statblock-forge__post-roll-presets statblock-forge__post-roll-builtins');
  const builtInDisclosure = el('details', 'statblock-forge__post-roll-disclosure');
  builtInDisclosure.append(el('summary', '', translateForgeText('Built-in rule patterns', language)));
  builtInDisclosure.append(builtInPanel);
  builtInPanel.append(el('small', 'statblock-forge__detail', translateForgeText(
    'Start from a generic mechanic, then adjust its thresholds, grouping, consumption and order. Applying a pattern replaces the rules in this Field.', language,
  )));
  let selectedBuiltInId = '';
  const builtInSelect = selectInput('', [
    { value: '', label: translateForgeText('Choose a rule pattern', language) },
    ...builtInPresets.map((preset) => ({
      value: preset.id,
      label: `${translateForgeText(preset.category === 'pools' ? 'Dice pools' : preset.category === 'groups' ? 'Groups' : preset.category === 'totals' ? 'Totals' : 'Sequences', language)} — ${translateForgeText(preset.name, language)}`,
    })),
  ]);
  const builtInDescription = el('small', 'statblock-forge__detail', translateForgeText(
    'Choose a pattern to see what it does.', language,
  ));
  const applyBuiltIn = button(translateForgeText('Apply built-in pattern', language), () => {
    const selected = builtInPresets.find((preset) => preset.id === selectedBuiltInId);
    if (!selected) return;
    field.postRollRules = clonePostRollRules(selected.rules);
    context.render();
  }, true);
  applyBuiltIn.disabled = true;
  builtInSelect.addEventListener('change', () => {
    selectedBuiltInId = builtInSelect.value;
    const selected = builtInPresets.find((preset) => preset.id === selectedBuiltInId);
    builtInDescription.textContent = selected
      ? translateForgeText(selected.description, language)
      : translateForgeText('Choose a pattern to see what it does.', language);
    applyBuiltIn.disabled = !selected;
  });
  builtInPanel.append(labeledControl(translateForgeText('Rule pattern', language), builtInSelect), builtInDescription, applyBuiltIn);
  rulesContent.append(builtInDisclosure);

  const rules = postRollRulesForField(field);
  if (rules.length === 0) {
    rulesContent.append(el('small', 'statblock-forge__detail', translateForgeText('No post-roll rules configured.', language)));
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
  const moveRule = (from: number, to: number): void => {
    const next = [...postRollRulesForField(field)];
    if (from < 0 || to < 0 || from >= next.length || to >= next.length) return;
    [next[from], next[to]] = [next[to]!, next[from]!];
    if (!isPostRollRules(next, postRollGroupsForField(field))) return;
    field.postRollRules = next;
    context.render();
  };
  const ruleLabel = (rule: PostRollRule): string => {
    const found = POST_ROLL_RULE_TYPES.find((item) => item.value === rule.type);
    return translateForgeText(found?.label ?? rule.type, language);
  };

  rules.forEach((rule, index) => {
    const card = el('div', 'statblock-forge__post-roll-rule');
    const toolbar = el('div', 'statblock-forge__post-roll-rule-toolbar');
    const ruleHeading = el('div', 'statblock-forge__post-roll-rule-heading');
    const ruleControls = el('div', 'statblock-forge__post-roll-rule-controls');
    const title = el('strong', 'statblock-forge__post-roll-rule-title', `${translateForgeText('Rule', language)} ${index + 1}`);
    const ruleBody = el('div', 'statblock-forge__post-roll-rule-body');
    const collapsedRules = postRollRuleCollapseState.get(field) ?? new Map<string, boolean>();
    postRollRuleCollapseState.set(field, collapsedRules);
    const collapseRule = button(translateForgeText(collapsedRules.get(rule.id) ? 'Expand rule' : 'Collapse rule', language), () => {
      const collapsed = !collapsedRules.get(rule.id);
      collapsedRules.set(rule.id, collapsed);
      ruleBody.hidden = collapsed;
      collapseRule.textContent = translateForgeText(collapsed ? 'Expand rule' : 'Collapse rule', language);
      collapseRule.setAttribute('aria-expanded', String(!collapsed));
    }, true);
    collapseRule.setAttribute('aria-expanded', String(!collapsedRules.get(rule.id)));
    ruleHeading.append(title, postRollReferenceIdDisclosure(rule.id, 'Rule ID', context, language), collapseRule);
    const previousRules = rules.slice(0, index);
    const eligibleModifierTargets = previousRules.filter((previous) => previous.type !== 'result-modifier');
    const typeOptions = POST_ROLL_RULE_TYPES.filter((item) => item.value !== 'result-modifier' || eligibleModifierTargets.length > 0 || rule.type === 'result-modifier');
    const typeSelect = selectInput(rule.type, typeOptions.map((item) => ({
      value: item.value,
      label: translateForgeText(item.label, language),
    })));
    typeSelect.addEventListener('change', () => {
      const nextType = typeSelect.value as PostRollRule['type'];
      const nextRules = [...postRollRulesForField(field)];
      const current = nextRules[index];
      if (!current) return;
      let replacement: PostRollRule;
      if (nextType === 'result-modifier') {
        const target = previousRules.filter((previous) => previous.type !== 'result-modifier').at(-1);
        replacement = createDefaultPostRollRule(nextType, current.id, target?.id ?? '');
      } else replacement = createDefaultPostRollRule(nextType, current.id);
      nextRules[index] = replacement;
      if (!isPostRollRules(nextRules, postRollGroupsForField(field))) {
        typeSelect.value = rule.type;
        context.showNotice(translateForgeText('This type change would invalidate a later rule reference.', language));
        return;
      }
      field.postRollRules = nextRules;
      context.render();
    });
    ruleControls.append(labeledControl(translateForgeText('Rule type', language), typeSelect));
    const reorder = el('div', 'statblock-forge__post-roll-rule-actions');
    const up = button(translateForgeText('Move up', language), () => moveRule(index, index - 1), true);
    const down = button(translateForgeText('Move down', language), () => moveRule(index, index + 1), true);
    up.disabled = index === 0 || !isPostRollRules([...rules.slice(0, index - 1), rule, rules[index - 1]!, ...rules.slice(index + 1)], postRollGroupsForField(field));
    down.disabled = index >= rules.length - 1 || !isPostRollRules([...rules.slice(0, index), rules[index + 1]!, rule, ...rules.slice(index + 2)], postRollGroupsForField(field));
    reorder.append(up, down);
    ruleControls.append(reorder);
    const remove = button(translateForgeText('Remove', language), () => {
      field.postRollRules = postRollRulesForField(field).filter((item) => item.id !== rule.id);
      context.render();
    }, true);
    const groupSourceReference = postRollGroupsForField(field).some((group) => postRollDieGroupSourceRuleClauses(group.source, postRollGroupsForField(field)).some((source) => source.ruleId === rule.id
      || (source.mode === 'rule-result' && typeof source.condition?.value === 'object' && source.condition.value.ruleResult === rule.id)));
    remove.disabled = rules.slice(index + 1).some((item) => postRollRuleHasReference(item, rule.id)) || groupSourceReference;
    if (remove.disabled) remove.title = translateForgeText('Remove references from groups and later rules before deleting this rule.', language);
    const destructiveActions = el('div', 'statblock-forge__post-roll-rule-destructive-actions');
    destructiveActions.append(remove);
    ruleControls.append(destructiveActions);
    toolbar.append(ruleHeading, ruleControls);
    card.append(toolbar, ruleBody);
    ruleBody.hidden = collapsedRules.get(rule.id) === true;

    const addNumber = (
      label: string,
      value: PostRollNumericInput,
      min: number,
      max: number,
      onChange: (current: PostRollRule, value: PostRollNumericInput) => PostRollRule,
      target: HTMLElement = card,
      allowDecimal = false,
    ): void => {
      const wrapper = el('div', 'statblock-forge__post-roll-number-control');
      const isRuleValue = typeof value !== 'number' && 'ruleResult' in value;
      const isExpressionValue = typeof value !== 'number' && 'expression' in value;
      const expressionValue = typeof value !== 'number' && 'expression' in value ? value.expression : '';
      const selectedSource = typeof value === 'number' ? 'fixed' : 'ruleResult' in value ? `rule:${value.ruleResult}` : 'expression';
      const sourceOptions = [
        { value: 'fixed', label: translateForgeText('Fixed value', language) },
        ...previousRules.map((previous, previousIndex) => ({
          value: `rule:${previous.id}`,
          label: `${translateForgeText('Rule', language)} ${previousIndex + 1}: ${ruleLabel(previous)} (${translateForgeText('successes', language)})`,
        })),
        { value: 'expression', label: translateForgeText('Formula', language) },
      ];
      const source = selectInput(selectedSource, sourceOptions);
      const numeric = numberInput(typeof value === 'number' ? value : min, min, max);
      if (allowDecimal) numeric.step = 'any';
      numeric.hidden = typeof value !== 'number';
      const groupHints = postRollGroupsForField(field).map((group) => `${group.name}: ${group.id}`).join(' · ');
      const ruleHints = previousRules.map((previous, previousIndex) => `${translateForgeText('Rule', language)} ${previousIndex + 1} (${ruleLabel(previous)}): ${previous.id}`).join(' · ');
      const fieldHints = context.template.fields.filter((candidate) => candidate.type === 'number' || candidate.type === 'rating').map((candidate) => `${candidate.label || candidate.key}: ${candidate.key}`).join(' · ');
      const formula = textareaInput(expressionValue, 'groupSum("group-id") + ruleResult("rule-id") * 2', 4);
      formula.hidden = !isExpressionValue;
      formula.addClass('statblock-forge__post-roll-expression-input');
      numeric.addEventListener('change', () => {
        if (source.value !== 'fixed') return;
        const parsed = Number(numeric.value);
        if (!Number.isFinite(parsed) || (!allowDecimal && !Number.isSafeInteger(parsed)) || parsed < min || parsed > max) {
          numeric.value = String(typeof value === 'number' ? value : min);
          return;
        }
        updateRule(index, (current) => onChange(current, parsed));
      });
      const commitFormula = (): void => {
        const expression = formula.value.trim();
        const currentRules = postRollRulesForField(field);
        const current = currentRules[index];
        if (!current || !expression) return;
        const nextRule = onChange(current, { expression });
        const nextRules = [...currentRules];
        nextRules[index] = nextRule;
        if (!isPostRollRules(nextRules, postRollGroupsForField(field))) {
          formula.addClass('is-invalid');
          formula.title = translateForgeText('Formula is invalid or references a group/rule that is not available yet.', language);
          return;
        }
        formula.removeClass('is-invalid');
        formula.title = '';
        field.postRollRules = nextRules;
        context.renderPreviewOnly();
      };
      formula.addEventListener('change', commitFormula);
      source.addEventListener('change', () => {
        if (source.value === 'fixed') {
          updateRule(index, (current) => onChange(current, typeof value === 'number' ? value : min));
        } else if (source.value === 'expression') {
          updateRule(index, (current) => onChange(current, { expression: isExpressionValue ? expressionValue : String(Math.max(min, Math.min(max, 1))) }));
        } else {
          updateRule(index, (current) => onChange(current, { ruleResult: source.value.slice(5) }));
        }
        context.render();
      });
      wrapper.append(labeledControl(translateForgeText('Value source', language), source));
      wrapper.append(labeledControl(translateForgeText(label, language), numeric));
      const formulaControl = labeledControl(translateForgeText('Formula', language), formula);
      formulaControl.addClass('statblock-forge__post-roll-number-formula');
      wrapper.append(formulaControl);
      if (isRuleValue) {
        wrapper.append(el('small', 'statblock-forge__detail', translateForgeText('Uses the earlier rule output (its signed success result).', language)));
      } else if (isExpressionValue || selectedSource === 'expression') {
        wrapper.append(el('small', 'statblock-forge__detail', translateForgeText('Use fieldValue("numeric-field-key") to read a Number/Rating Field, plus groupSum("group-id"), groupCount("group-id"), groupAvg("group-id"), ruleResult("rule-id"), groupOutcomeCount("group-id", "classification-rule", "success"), or groupOutcomeScore("group-id", "classification-rule"). Field values are snapshotted when rolling. Only numeric fields, earlier rules and valid groups are available.', language)));
        if (groupHints || ruleHints || fieldHints) {
          const references = el('details', 'statblock-forge__post-roll-reference-disclosure');
          references.append(el('summary', '', translateForgeText('Reference IDs', language)));
          if (groupHints) references.append(el('small', 'statblock-forge__detail', `${translateForgeText('Available groups', language)}: ${groupHints}`));
          if (ruleHints) references.append(el('small', 'statblock-forge__detail', `${translateForgeText('Available rules', language)}: ${ruleHints}`));
          if (fieldHints) references.append(el('small', 'statblock-forge__detail', `${translateForgeText('Available numeric Fields', language)}: ${fieldHints}`));
          wrapper.append(references);
        }
      }
      target.append(wrapper);
    };
    const addComparison = (
      prefix: string,
      comparison: PostRollConditionInput,
      onChange: (current: PostRollRule, next: PostRollConditionInput) => PostRollRule,
    ): void => {
      type Clause = { operator: PostRollComparisonOperator; value: PostRollNumericInput };
      const comparisonKey = Object.entries(rule).find(([, value]) => value === comparison)?.[0];
      const readCondition = (current: PostRollRule): PostRollConditionInput => {
        const value = comparisonKey ? (current as unknown as Record<string, unknown>)[comparisonKey] : undefined;
        return value && typeof value === 'object' ? value as PostRollConditionInput : comparison;
      };
      const clausesOf = (condition: PostRollConditionInput): Clause[] => 'join' in condition ? [...condition.conditions] : [condition];
      const joinOf = (condition: PostRollConditionInput): 'all' | 'any' => 'join' in condition ? condition.join : 'all';
      const buildCondition = (clauses: Clause[], join: 'all' | 'any'): PostRollConditionInput => clauses.length <= 1 ? clauses[0]! : { join, conditions: clauses };
      let join: 'all' | 'any' = 'join' in comparison ? comparison.join : 'all';
      const initialConditions = clausesOf(comparison);
      const wrapper = el('div', 'statblock-forge__post-roll-condition-group');
      let joinSelect: HTMLSelectElement | null = null;
      if ('join' in comparison) {
        joinSelect = selectInput(join, [
          { value: 'all', label: translateForgeText('All conditions (AND)', language) },
          { value: 'any', label: translateForgeText('Any condition (OR)', language) },
        ]);
        joinSelect.addEventListener('change', () => {
          join = joinSelect!.value as 'all' | 'any';
          updateRule(index, (current) => onChange(current, buildCondition(clausesOf(readCondition(current)), join)));
        });
        wrapper.append(labeledControl(translateForgeText('Match mode', language), joinSelect));
      }
      const rows = el('div', 'statblock-forge__post-roll-condition-rows');
      const renderCondition = (clause: Clause, clauseIndex: number): void => {
        const row = el('div', 'statblock-forge__post-roll-condition-row');
        const operator = selectInput(clause.operator, COMPARISON_OPTIONS);
        operator.addEventListener('change', () => updateRule(index, (current) => {
          const currentCondition = readCondition(current);
          const next = clausesOf(currentCondition);
          next[clauseIndex] = { ...next[clauseIndex]!, operator: operator.value as PostRollComparisonOperator };
          const currentJoin = joinSelect ? joinSelect.value as 'all' | 'any' : joinOf(currentCondition);
          return onChange(current, buildCondition(next, currentJoin));
        }));
        const label = `${translateForgeText(prefix, language)} — ${translateForgeText('Condition', language)} ${clauseIndex + 1}`;
        row.append(labeledControl(label, operator));
        if (initialConditions.length > 1) {
          row.append(button(translateForgeText('Remove condition', language), () => {
            updateRule(index, (current) => {
              const currentCondition = readCondition(current);
              const next = clausesOf(currentCondition).filter((_, itemIndex) => itemIndex !== clauseIndex);
              const currentJoin = joinSelect ? joinSelect.value as 'all' | 'any' : joinOf(currentCondition);
              return onChange(current, buildCondition(next, currentJoin));
            });
            context.render();
          }, true));
        }
        rows.append(row);
        addNumber(`${translateForgeText('Condition', language)} ${clauseIndex + 1} — ${translateForgeText('Value', language)}`, clause.value, -100000, 100000, (current, value) => {
          const currentCondition = readCondition(current);
          const next = clausesOf(currentCondition);
          next[clauseIndex] = { operator: operator.value as PostRollComparisonOperator, value };
          const currentJoin = joinSelect ? joinSelect.value as 'all' | 'any' : joinOf(currentCondition);
          return onChange(current, buildCondition(next, currentJoin));
        }, rows);
      };
      initialConditions.forEach(renderCondition);
      wrapper.append(rows);
      if (initialConditions.length < 8) {
        wrapper.append(button(translateForgeText('Add condition', language), () => {
          updateRule(index, (current) => {
            const currentCondition = readCondition(current);
            const next = clausesOf(currentCondition);
            next.push({ ...next[next.length - 1]! });
            const currentJoin = joinSelect ? joinSelect.value as 'all' | 'any' : joinOf(currentCondition);
            return onChange(current, buildCondition(next, currentJoin));
          });
          context.render();
        }, true));
      }
      ruleBody.append(wrapper);
    };

    const addGroupLimit = (
      enabled: boolean,
      value: PostRollNumericInput | undefined,
      onChange: (current: PostRollRule, next: PostRollNumericInput | undefined) => PostRollRule,
    ): void => {
      const toggle = el('input', 'statblock-forge__checkbox');
      toggle.type = 'checkbox';
      toggle.checked = enabled;
      toggle.addEventListener('change', () => {
        updateRule(index, (current) => onChange(current, toggle.checked ? (value ?? 1) : undefined));
        context.render();
      });
      ruleBody.append(labeledControl(translateForgeText('Limit the number of scoring groups', language), toggle));
      if (enabled && value !== undefined) {
        addNumber('Maximum scoring groups', value, 1, 500, (current, next) => onChange(current, next));
      }
    };
    const addGroupOrder = (
      currentOrder: PostRollGroupOrder | undefined,
      onChange: (current: PostRollRule, next: PostRollGroupOrder) => PostRollRule,
    ): void => {
      const order = selectInput(currentOrder ?? 'first-rolled', [
        { value: 'first-rolled', label: translateForgeText('First group encountered', language) },
        { value: 'last-rolled', label: translateForgeText('Last group encountered', language) },
        { value: 'highest-value', label: translateForgeText('Highest-value group first', language) },
        { value: 'lowest-value', label: translateForgeText('Lowest-value group first', language) },
      ]);
      order.addEventListener('change', () => updateRule(index, (current) => onChange(current, order.value as PostRollGroupOrder)));
      ruleBody.append(labeledControl(translateForgeText('Group priority', language), order));
    };

    if (rule.type !== 'result-modifier') {
      const consume = el('input', 'statblock-forge__checkbox');
      consume.type = 'checkbox';
      consume.checked = rule.consumeDice === true;
      consume.addEventListener('change', () => updateRule(index, (current) => ({ ...current, consumeDice: consume.checked }) as PostRollRule));
      ruleBody.append(labeledControl(translateForgeText('Consume selected dice before the next rule', language), consume));
      const availableGroupScopes = postRollGroupsForField(field).filter((group) => {
        const sources = postRollDieGroupSourceRuleClauses(group.source, postRollGroupsForField(field));
        if (!sources.length) return true;
        const earlierIds = new Set(previousRules.map((previous) => previous.id));
        return sources.every((source) => earlierIds.has(source.ruleId)
          && !(source.mode === 'rule-result' && typeof source.condition?.value === 'object' && !earlierIds.has(source.condition.value.ruleResult)));
      });
      const groupScope = selectInput(rule.groupId ?? '', [
        { value: '', label: translateForgeText('Entire available pool', language) },
        ...availableGroupScopes.map((group) => ({ value: group.id, label: group.name })),
      ]);
      groupScope.addEventListener('change', () => {
        updateRule(index, (current) => {
          const next = { ...current } as PostRollRule & { groupId?: string };
          if (groupScope.value) next.groupId = groupScope.value;
          else delete next.groupId;
          return next as PostRollRule;
        });
        context.render();
      });
      ruleBody.append(labeledControl(translateForgeText('Apply rule to', language), groupScope));

      const filterPanel = el('div', 'statblock-forge__post-roll-filter');
      filterPanel.append(el('strong', '', translateForgeText('Dice filter', language)));
      filterPanel.append(el('small', 'statblock-forge__detail', translateForgeText('Only dice matching this filter are examined by this rule. Other dice remain available for later rules.', language)));
      const currentFilter = rule.dieFilter ?? {};
      const minFilter = inputText(currentFilter.minValue === undefined ? '' : String(currentFilter.minValue), translateForgeText('No minimum', language));
      const maxFilter = inputText(currentFilter.maxValue === undefined ? '' : String(currentFilter.maxValue), translateForgeText('No maximum', language));
      const sidesFilter = inputText(currentFilter.dieSides?.join(', ') ?? '', translateForgeText('All die sizes', language));
      const commitFilter = (): void => {
        const parseBound = (input: HTMLInputElement): number | undefined => {
          if (input.value.trim() === '') return undefined;
          const value = Number(input.value);
          if (!Number.isSafeInteger(value) || value < -100000 || value > 100000) throw new Error('Filter bounds must be whole numbers between -100000 and 100000.');
          return value;
        };
        try {
          const minValue = parseBound(minFilter);
          const maxValue = parseBound(maxFilter);
          if (minValue !== undefined && maxValue !== undefined && minValue > maxValue) throw new Error('Minimum result cannot be greater than maximum result.');
          const sideText = sidesFilter.value.trim();
          const dieSides = sideText ? sideText.split(',').map((part) => Number(part.trim())) : undefined;
          if (dieSides && (dieSides.length > 16 || dieSides.some((side) => !Number.isSafeInteger(side) || side < 2 || side > 1000)
            || new Set(dieSides).size !== dieSides.length)) throw new Error('Die sizes must be unique whole numbers from 2 to 1000 (up to 16 sizes).');
          updateRule(index, (current) => {
            const next = { ...current } as PostRollRule;
            const nextFilter = { ...(minValue === undefined ? {} : { minValue }), ...(maxValue === undefined ? {} : { maxValue }), ...(dieSides ? { dieSides } : {}) };
            if (Object.keys(nextFilter).length) next.dieFilter = nextFilter;
            else delete next.dieFilter;
            return next;
          });
        } catch (error) {
          context.showNotice(translateForgeText(error instanceof Error ? error.message : 'Invalid dice filter.', language));
        }
      };
      minFilter.addEventListener('change', commitFilter);
      maxFilter.addEventListener('change', commitFilter);
      sidesFilter.addEventListener('change', commitFilter);
      filterPanel.append(labeledControl(translateForgeText('Minimum result', language), minFilter));
      filterPanel.append(labeledControl(translateForgeText('Maximum result', language), maxFilter));
      filterPanel.append(labeledControl(translateForgeText('Die sizes (comma-separated)', language), sidesFilter));
      ruleBody.append(filterPanel);
    }

    // Any dice-selecting rule can attach a system-agnostic visual label/color/priority.
    if (rule.type !== 'result-modifier') {
      const classificationPanel = el('div', 'statblock-forge__post-roll-filter');
      classificationPanel.append(el('strong', '', translateForgeText('Visual dice classification', language)));
      const enabled = el('input', 'statblock-forge__checkbox');
      enabled.type = 'checkbox';
      enabled.checked = rule.visualClassification !== undefined;
      enabled.addEventListener('change', () => {
        updateRule(index, (current) => {
          const next = { ...current } as PostRollRule;
          if (enabled.checked) next.visualClassification = current.visualClassification ?? { label: 'Special result', color: '#D97706', priority: 0 };
          else delete next.visualClassification;
          return next;
        });
        context.render();
      });
      classificationPanel.append(labeledControl(translateForgeText('Highlight dice selected by this rule', language), enabled));
      if (rule.visualClassification) {
        const classificationLabel = inputText(rule.visualClassification.label, translateForgeText('Classification label', language));
        classificationLabel.maxLength = 40;
        classificationLabel.addEventListener('change', () => {
          const value = classificationLabel.value.trim().slice(0, 40);
          if (!value) {
            classificationLabel.value = rule.visualClassification?.label ?? 'Special result';
            context.showNotice(translateForgeText('Enter a label for this visual classification.', language));
            return;
          }
          updateRule(index, (current) => ({ ...current, visualClassification: { ...(current.visualClassification ?? { color: '#D97706' }), label: value } } as PostRollRule));
        });
        const classificationColor = el('input', 'statblock-forge__input');
        classificationColor.type = 'color';
        classificationColor.value = /^#[0-9a-fA-F]{6}$/.test(rule.visualClassification.color) ? rule.visualClassification.color : '#D97706';
        classificationColor.addEventListener('input', () => {
          updateRule(index, (current) => ({ ...current, visualClassification: { ...(current.visualClassification ?? { label: 'Special result' }), color: classificationColor.value } } as PostRollRule));
        });
        classificationPanel.append(labeledControl(translateForgeText('Classification label', language), classificationLabel));
        classificationPanel.append(labeledControl(translateForgeText('Classification color', language), classificationColor));
        const classificationPriority = numberInput(rule.visualClassification.priority ?? 0, -100, 100);
        classificationPriority.step = '1';
        classificationPriority.addEventListener('change', () => {
          const parsed = Number(classificationPriority.value);
          if (!Number.isSafeInteger(parsed) || parsed < -100 || parsed > 100) {
            classificationPriority.value = String(rule.visualClassification?.priority ?? 0);
            context.showNotice(translateForgeText('Classification priority must be an integer from -100 to 100.', language));
            return;
          }
          updateRule(index, (current) => current.visualClassification
            ? { ...current, visualClassification: { ...current.visualClassification, priority: parsed } } as PostRollRule
            : current);
        });
        classificationPanel.append(labeledControl(translateForgeText('Visual classification priority (-100 to 100)', language), classificationPriority));
      }
      classificationPanel.append(el('small', 'statblock-forge__detail', translateForgeText('Higher values win when multiple classifications apply to the same die. Equal priorities use the first rule in the Template.', language)));
      ruleBody.append(classificationPanel);
    }

    switch (rule.type) {
      case 'result-modifier': {
        const targetChoices = previousRules.filter((previous) => previous.type !== 'result-modifier');
        const hasOutcomeTarget = targetChoices.some((previous) => previous.type === 'critical-outcomes');
        const outcomeOperations = ['convert-outcomes', 'replace-outcomes', 'protect-outcomes'];
        const outcomeOperation = outcomeOperations.includes(rule.operation);
        const operationOptions = [
          { value: 'add', label: translateForgeText('Add', language) },
          { value: 'subtract', label: translateForgeText('Subtract', language) },
          { value: 'multiply', label: translateForgeText('Multiply', language) },
          { value: 'divide', label: translateForgeText('Divide', language) },
          { value: 'set', label: translateForgeText('Set result to', language) },
          { value: 'minimum', label: translateForgeText('Set minimum', language) },
          { value: 'maximum', label: translateForgeText('Set maximum', language) },
          { value: 'cancel-result', label: translateForgeText('Cancel result', language) },
          ...(hasOutcomeTarget || outcomeOperation ? [
            { value: 'convert-outcomes', label: translateForgeText('Convert die classifications', language) },
            { value: 'replace-outcomes', label: translateForgeText('Replace classifications', language) },
            { value: 'protect-outcomes', label: translateForgeText('Protect classifications', language) },
          ] : []),
        ];
        const targetChoicesForOperation = outcomeOperation
          ? targetChoices.filter((previous) => previous.type === 'critical-outcomes')
          : targetChoices;
        const targetSelect = selectInput(rule.targetRuleId, targetChoicesForOperation.map((previous) => ({
          value: previous.id,
          label: `${translateForgeText('Rule', language)} ${rules.indexOf(previous) + 1}: ${ruleLabel(previous)}`,
        })));
        targetSelect.addEventListener('change', () => {
          updateRule(index, (current) => current.type === 'result-modifier' ? { ...current, targetRuleId: targetSelect.value } : current);
          context.renderPreviewOnly();
        });
        ruleBody.append(labeledControl(translateForgeText('Target result', language), targetSelect));

        const operation = selectInput(rule.operation, operationOptions);
        operation.addEventListener('change', () => {
          const nextOperation = operation.value as 'add' | 'subtract' | 'multiply' | 'divide' | 'set' | 'minimum' | 'maximum' | 'convert-outcomes' | 'replace-outcomes' | 'protect-outcomes' | 'cancel-result';
          updateRule(index, (current) => {
            if (current.type !== 'result-modifier') return current;
            const target = targetChoices.find((candidate) => candidate.id === current.targetRuleId)
              ?? targetChoices.find((candidate) => candidate.type === 'critical-outcomes');
            if (nextOperation === 'convert-outcomes') return {
              id: current.id, type: 'result-modifier', consumeDice: false, targetRuleId: target?.id ?? '',
              operation: nextOperation, fromOutcome: 'success', toOutcome: 'failure', count: 1, selection: 'first-rolled', priority: 0,
            };
            if (nextOperation === 'replace-outcomes') return {
              id: current.id, type: 'result-modifier', consumeDice: false, targetRuleId: target?.id ?? '',
              operation: nextOperation, fromOutcome: 'success', toOutcome: 'failure', selection: 'first-rolled', priority: 0,
            };
            if (nextOperation === 'protect-outcomes') return {
              id: current.id, type: 'result-modifier', consumeDice: false, targetRuleId: target?.id ?? '',
              operation: nextOperation, outcomes: ['critical-success', 'success', 'failure', 'critical-failure'],
            };
            if (nextOperation === 'cancel-result') return {
              id: current.id, type: 'result-modifier', consumeDice: false, targetRuleId: current.targetRuleId, operation: nextOperation,
            };
            return { id: current.id, type: 'result-modifier', consumeDice: false, targetRuleId: current.targetRuleId, operation: nextOperation, value: 1 };
          });
          context.render();
        });
        ruleBody.append(labeledControl(translateForgeText('Operation', language), operation));

        const applyConditionToggle = el('input', 'statblock-forge__checkbox');
        applyConditionToggle.type = 'checkbox';
        applyConditionToggle.checked = rule.when !== undefined;
        applyConditionToggle.addEventListener('change', () => {
          updateRule(index, (current) => {
            if (current.type !== 'result-modifier') return current;
            const next = { ...current } as PostRollRule & { when?: PostRollConditionInput };
            if (applyConditionToggle.checked) next.when = current.when ?? { operator: '>=', value: 1 };
            else delete next.when;
            return next as PostRollRule;
          });
          context.render();
        });
        ruleBody.append(labeledControl(translateForgeText('Apply only when the target result meets a condition', language), applyConditionToggle));
        if (rule.when) addComparison('Target result', rule.when, (current, when) => current.type === 'result-modifier' ? { ...current, when } : current);

        if (rule.operation === 'convert-outcomes' || rule.operation === 'replace-outcomes') {
          const outcomeOptions = [
            { value: 'critical-success', label: translateForgeText('Critical success', language) },
            { value: 'success', label: translateForgeText('Normal success', language) },
            { value: 'failure', label: translateForgeText('Normal failure', language) },
            { value: 'critical-failure', label: translateForgeText('Critical failure', language) },
          ];
          const from = selectInput(rule.fromOutcome, outcomeOptions);
          const to = selectInput(rule.toOutcome, outcomeOptions);
          from.addEventListener('change', () => {
            if (from.value === to.value) {
              from.value = rule.fromOutcome;
              context.showNotice(translateForgeText('Source and destination classifications must be different.', language));
              return;
            }
            updateRule(index, (current) => current.type === 'result-modifier' && (current.operation === 'convert-outcomes' || current.operation === 'replace-outcomes')
              ? { ...current, fromOutcome: from.value as PostRollOutcomeCategory } : current);
          });
          to.addEventListener('change', () => {
            if (to.value === from.value) {
              to.value = rule.toOutcome;
              context.showNotice(translateForgeText('Source and destination classifications must be different.', language));
              return;
            }
            updateRule(index, (current) => current.type === 'result-modifier' && (current.operation === 'convert-outcomes' || current.operation === 'replace-outcomes')
              ? { ...current, toOutcome: to.value as PostRollOutcomeCategory } : current);
          });
          ruleBody.append(labeledControl(translateForgeText('Convert from', language), from));
          ruleBody.append(labeledControl(translateForgeText('Convert to', language), to));
          const selection = selectInput(rule.selection ?? 'first-rolled', [
            { value: 'first-rolled', label: translateForgeText('First rolled', language) },
            { value: 'last-rolled', label: translateForgeText('Last rolled', language) },
            { value: 'highest-value', label: translateForgeText('Highest value first', language) },
            { value: 'lowest-value', label: translateForgeText('Lowest value first', language) },
          ]);
          selection.addEventListener('change', () => updateRule(index, (current) => current.type === 'result-modifier'
            && (current.operation === 'convert-outcomes' || current.operation === 'replace-outcomes')
            ? { ...current, selection: selection.value as 'first-rolled' | 'last-rolled' | 'highest-value' | 'lowest-value' } : current));
          ruleBody.append(labeledControl(translateForgeText('Choose dice by', language), selection));
          const priority = numberInput(rule.priority ?? 0, -100, 100);
          priority.step = '1';
          priority.addEventListener('change', () => {
            const parsed = Number(priority.value);
            if (!Number.isSafeInteger(parsed) || parsed < -100 || parsed > 100) { priority.value = String(rule.priority ?? 0); return; }
            updateRule(index, (current) => current.type === 'result-modifier'
              && (current.operation === 'convert-outcomes' || current.operation === 'replace-outcomes') ? { ...current, priority: parsed } : current);
          });
          ruleBody.append(labeledControl(translateForgeText('Classification priority (-100 to 100)', language), priority));
          const dieConditionToggle = el('input', 'statblock-forge__checkbox');
          dieConditionToggle.type = 'checkbox';
          dieConditionToggle.checked = rule.dieWhen !== undefined;
          dieConditionToggle.addEventListener('change', () => {
            updateRule(index, (current) => {
              if (current.type !== 'result-modifier' || (current.operation !== 'convert-outcomes' && current.operation !== 'replace-outcomes')) return current;
              const next = { ...current };
              if (dieConditionToggle.checked) next.dieWhen = current.dieWhen ?? { operator: '>=', value: 1 };
              else delete next.dieWhen;
              return next;
            });
            context.render();
          });
          ruleBody.append(labeledControl(translateForgeText(rule.operation === 'convert-outcomes' ? 'Only convert dice whose rolled value meets a condition' : 'Only change dice whose rolled value meets a condition', language), dieConditionToggle));
          if (rule.dieWhen) addComparison('Rolled die value', rule.dieWhen, (current, dieWhen) => current.type === 'result-modifier'
            && (current.operation === 'convert-outcomes' || current.operation === 'replace-outcomes') ? { ...current, dieWhen } : current);
          if (rule.operation === 'convert-outcomes') {
            addNumber('Number of dice to convert', rule.count!, 1, 500, (current, count) => current.type === 'result-modifier' && current.operation === 'convert-outcomes'
              ? { ...current, count } : current);
          } else {
            const limitToggle = el('input', 'statblock-forge__checkbox');
            limitToggle.type = 'checkbox';
            limitToggle.checked = rule.count !== undefined;
            limitToggle.addEventListener('change', () => {
              updateRule(index, (current) => {
                if (current.type !== 'result-modifier' || current.operation !== 'replace-outcomes') return current;
                const next = { ...current };
                if (limitToggle.checked) next.count = 1;
                else delete next.count;
                return next;
              });
              context.render();
            });
            ruleBody.append(labeledControl(translateForgeText('Limit number of dice replaced', language), limitToggle));
            if (rule.count !== undefined) addNumber('Number of dice to replace', rule.count, 1, 500, (current, count) => current.type === 'result-modifier' && current.operation === 'replace-outcomes'
              ? { ...current, count } : current);
          }
          ruleBody.append(el('small', 'statblock-forge__detail', translateForgeText('A higher priority can override a lower-priority classification change. Equal priorities keep the earlier change; protected classifications cannot be changed.', language)));
        } else if (rule.operation === 'protect-outcomes') {
          const outcomeOptions: Array<[PostRollOutcomeCategory, string]> = [
            ['critical-success', 'Critical success'], ['success', 'Normal success'], ['failure', 'Normal failure'], ['critical-failure', 'Critical failure'],
          ];
          const outcomesPanel = el('div', 'statblock-forge__post-roll-outcomes');
          outcomesPanel.append(el('strong', '', translateForgeText('Protect these classifications', language)));
          for (const [category, label] of outcomeOptions) {
            const check = el('input', 'statblock-forge__checkbox');
            check.type = 'checkbox';
            check.checked = rule.outcomes.includes(category);
            check.addEventListener('change', () => {
              if (!check.checked && rule.outcomes.length <= 1) {
                check.checked = true;
                context.showNotice(translateForgeText('Select at least one classification to protect.', language));
                return;
              }
              updateRule(index, (current) => current.type === 'result-modifier' && current.operation === 'protect-outcomes'
                ? { ...current, outcomes: check.checked ? [...current.outcomes.filter((item) => item !== category), category] : current.outcomes.filter((item) => item !== category) } : current);
              context.render();
            });
            outcomesPanel.append(labeledControl(translateForgeText(label, language), check));
          }
          ruleBody.append(outcomesPanel);
          const dieConditionToggle = el('input', 'statblock-forge__checkbox');
          dieConditionToggle.type = 'checkbox';
          dieConditionToggle.checked = rule.dieWhen !== undefined;
          dieConditionToggle.addEventListener('change', () => {
            updateRule(index, (current) => {
              if (current.type !== 'result-modifier' || current.operation !== 'protect-outcomes') return current;
              const next = { ...current };
              if (dieConditionToggle.checked) next.dieWhen = current.dieWhen ?? { operator: '>=', value: 1 };
              else delete next.dieWhen;
              return next;
            });
            context.render();
          });
          ruleBody.append(labeledControl(translateForgeText('Only protect dice whose rolled value meets a condition', language), dieConditionToggle));
          if (rule.dieWhen) addComparison('Rolled die value', rule.dieWhen, (current, dieWhen) => current.type === 'result-modifier' && current.operation === 'protect-outcomes' ? { ...current, dieWhen } : current);
          ruleBody.append(el('small', 'statblock-forge__detail', translateForgeText('Protected classifications are locked against all later conversion and replacement rules, regardless of priority.', language)));
        } else if (rule.operation === 'cancel-result') {
          ruleBody.append(el('small', 'statblock-forge__detail', translateForgeText('Cancels the selected earlier result completely. Later modifiers targeting that result are skipped; other rules continue normally.', language)));
        } else {
          addNumber('Modifier amount', rule.value, -100000, 100000, (current, value) => current.type === 'result-modifier'
            && ['add', 'subtract', 'multiply', 'divide', 'set', 'minimum', 'maximum'].includes(current.operation)
            ? { ...current, value } as PostRollRule : current, card, true);
          ruleBody.append(el('small', 'statblock-forge__detail', translateForgeText('This changes the selected earlier rule result. Optional conditions can depend on its current value and earlier rule outputs. Later rules read the updated result; the original dice and their consumption are not changed.', language)));
        }
        break;
      }
      case 'success-count':
        addComparison('Success when', rule.when, (current, when) => current.type === 'success-count' ? { ...current, when } : current);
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
        const face = numberInput(typeof rule.face === 'number' ? rule.face : 1, 1, 100000);
        face.value = typeof rule.face === 'number' ? String(rule.face) : '';
        face.placeholder = translateForgeText('Any face', language);
        face.addEventListener('change', () => {
          const parsed = face.value.trim() === '' ? null : Number(face.value);
          if (parsed !== null && (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 100000)) {
            face.value = typeof rule.face === 'number' ? String(rule.face) : '';
            return;
          }
          updateRule(index, (current) => current.type === 'matching-sets' ? { ...current, face: parsed } : current);
        });
        ruleBody.append(labeledControl(translateForgeText('Match this face (blank = any)', language), face));
        addNumber('Successes per set', rule.successesPerSet, 1, 1000, (current, successesPerSet) => current.type === 'matching-sets' ? { ...current, successesPerSet } : current);
        const selection = selectInput(rule.selection ?? 'first-rolled', [
          { value: 'first-rolled', label: translateForgeText('First rolled', language) },
          { value: 'last-rolled', label: translateForgeText('Last rolled', language) },
        ]);
        selection.addEventListener('change', () => updateRule(index, (current) => current.type === 'matching-sets' ? { ...current, selection: selection.value as 'first-rolled' | 'last-rolled' } : current));
        ruleBody.append(labeledControl(translateForgeText('Which matching dice to use', language), selection));
        addGroupLimit(rule.maxGroups !== undefined, rule.maxGroups, (current, maxGroups) => current.type === 'matching-sets' ? { ...current, ...(maxGroups === undefined ? {} : { maxGroups }), ...(maxGroups === undefined ? { maxGroups: undefined } : {}) } : current);
        addGroupOrder(rule.groupOrder, (current, groupOrder) => current.type === 'matching-sets' ? { ...current, groupOrder } : current);
        break;
      }
      case 'sum-combination': {
        addNumber('Target sum', rule.target, 1, 100000, (current, target) => current.type === 'sum-combination' ? { ...current, target } : current);
        addNumber('Successes per combination', rule.successesPerGroup, 1, 1000, (current, successesPerGroup) => current.type === 'sum-combination' ? { ...current, successesPerGroup } : current);
        const selection = selectInput(rule.selection ?? 'max-groups', [
          { value: 'max-groups', label: translateForgeText('Maximize number of groups', language) },
          { value: 'fewest-dice', label: translateForgeText('Use fewest dice (ties)', language) },
          { value: 'most-dice', label: translateForgeText('Use most dice (ties)', language) },
          { value: 'highest-values', label: translateForgeText('Prefer higher values (ties)', language) },
          { value: 'lowest-values', label: translateForgeText('Prefer lower values (ties)', language) },
        ]);
        selection.addEventListener('change', () => updateRule(index, (current) => current.type === 'sum-combination' ? { ...current, selection: selection.value as NonNullable<typeof current.selection> } : current));
        ruleBody.append(labeledControl(translateForgeText('Combination selection strategy', language), selection));
        addGroupLimit(rule.maxGroups !== undefined, rule.maxGroups, (current, maxGroups) => current.type === 'sum-combination' ? { ...current, maxGroups } : current);
        addGroupOrder(rule.groupOrder, (current, groupOrder) => current.type === 'sum-combination' ? { ...current, groupOrder } : current);
        {
          const budget = numberInput(rule.searchBudget ?? DEFAULT_SUM_SEARCH_BUDGET, MIN_SUM_SEARCH_BUDGET, MAX_SUM_SEARCH_BUDGET);
          budget.addEventListener('change', () => {
            const parsed = Number(budget.value);
            if (!Number.isSafeInteger(parsed) || parsed < MIN_SUM_SEARCH_BUDGET || parsed > MAX_SUM_SEARCH_BUDGET) {
              budget.value = String(rule.searchBudget ?? DEFAULT_SUM_SEARCH_BUDGET);
              return;
            }
            updateRule(index, (current) => current.type === 'sum-combination' ? { ...current, searchBudget: parsed } : current);
          });
          ruleBody.append(labeledControl(translateForgeText('Search budget (nodes)', language), budget));
          ruleBody.append(el('small', 'statblock-forge__detail', translateForgeText('Higher budgets allow a more thorough search but may take longer. If the limit is reached, the best result found so far is returned and marked as non-optimal.', language)));
        }
        break;
      }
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
        ruleBody.append(labeledControl(translateForgeText('Select die', language), pick));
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
        ruleBody.append(labeledControl(translateForgeText('Direction', language), direction));
        addNumber('Successes per sequence', rule.successesPerSequence, 1, 1000, (current, successesPerSequence) => current.type === 'sequence' ? { ...current, successesPerSequence } : current);
        const selection = selectInput(rule.selection ?? 'first-rolled', [
          { value: 'first-rolled', label: translateForgeText('First rolled', language) },
          { value: 'last-rolled', label: translateForgeText('Last rolled', language) },
        ]);
        selection.addEventListener('change', () => updateRule(index, (current) => current.type === 'sequence' ? { ...current, selection: selection.value as 'first-rolled' | 'last-rolled' } : current));
        ruleBody.append(labeledControl(translateForgeText('Duplicate die selection', language), selection));
        addGroupLimit(rule.maxGroups !== undefined, rule.maxGroups, (current, maxGroups) => current.type === 'sequence' ? { ...current, maxGroups } : current);
        addGroupOrder(rule.groupOrder, (current, groupOrder) => current.type === 'sequence' ? { ...current, groupOrder } : current);
        break;
      }
      case 'critical-outcomes': {
        addComparison('Critical success when', rule.criticalSuccessWhen, (current, criticalSuccessWhen) => current.type === 'critical-outcomes' ? { ...current, criticalSuccessWhen } : current);
        addComparison('Normal success when', rule.successWhen, (current, successWhen) => current.type === 'critical-outcomes' ? { ...current, successWhen } : current);
        addComparison('Normal failure when', rule.failureWhen, (current, failureWhen) => current.type === 'critical-outcomes' ? { ...current, failureWhen } : current);
        addComparison('Critical failure when', rule.criticalFailureWhen, (current, criticalFailureWhen) => current.type === 'critical-outcomes' ? { ...current, criticalFailureWhen } : current);
        addNumber('Critical successes per die', rule.criticalSuccessesPerDie, 0, 1000, (current, criticalSuccessesPerDie) => current.type === 'critical-outcomes' ? { ...current, criticalSuccessesPerDie } : current);
        addNumber('Successes per die', rule.successesPerDie, 0, 1000, (current, successesPerDie) => current.type === 'critical-outcomes' ? { ...current, successesPerDie } : current);
        addNumber('Failure penalty per die', rule.failurePenaltyPerDie, 0, 1000, (current, failurePenaltyPerDie) => current.type === 'critical-outcomes' ? { ...current, failurePenaltyPerDie } : current);
        addNumber('Critical failure penalty per die', rule.criticalFailurePenaltyPerDie, 0, 1000, (current, criticalFailurePenaltyPerDie) => current.type === 'critical-outcomes' ? { ...current, criticalFailurePenaltyPerDie } : current);
        const priority = [...(rule.priority ?? DEFAULT_POST_ROLL_OUTCOME_PRIORITY)];
        const priorityLabels: Record<PostRollOutcomeCategory, string> = {
          'critical-success': 'Critical success', 'critical-failure': 'Critical failure',
          success: 'Normal success', failure: 'Normal failure',
        };
        const priorityPanel = el('div', 'statblock-forge__post-roll-priority');
        priorityPanel.append(el('strong', '', translateForgeText('Outcome priority (highest first)', language)));
        priorityPanel.append(el('small', 'statblock-forge__detail', translateForgeText('When a die matches more than one outcome, the first matching category wins.', language)));
        priority.forEach((category, priorityIndex) => {
          const priorityRow = el('div', 'statblock-forge__post-roll-priority-row');
          priorityRow.append(el('span', '', `${priorityIndex + 1}. ${translateForgeText(priorityLabels[category], language)}`));
          const priorityActions = el('div', 'statblock-forge__post-roll-rule-actions');
          const movePriority = (delta: number): void => {
            const nextPriority = [...priority];
            const destination = priorityIndex + delta;
            if (destination < 0 || destination >= nextPriority.length) return;
            [nextPriority[priorityIndex], nextPriority[destination]] = [nextPriority[destination]!, nextPriority[priorityIndex]!];
            updateRule(index, (current) => current.type === 'critical-outcomes' ? { ...current, priority: nextPriority } : current);
            context.render();
          };
          const upPriority = button(translateForgeText('Move up', language), () => movePriority(-1), true);
          const downPriority = button(translateForgeText('Move down', language), () => movePriority(1), true);
          upPriority.disabled = priorityIndex === 0;
          downPriority.disabled = priorityIndex === priority.length - 1;
          priorityActions.append(upPriority, downPriority);
          priorityRow.append(priorityActions);
          priorityPanel.append(priorityRow);
        });
        ruleBody.append(priorityPanel);
        ruleBody.append(el('small', 'statblock-forge__detail', translateForgeText('Dice that match no category are neutral. The selected category and the reason for the decision are recorded in the Roll Log.', language)));
        break;
      }
    }
    rulesContent.append(card);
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
