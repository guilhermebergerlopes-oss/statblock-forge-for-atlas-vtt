import type { ForgeTemplate } from '../templates/forgeTemplate.ts';
import {
  createLookupTable,
  lookupTableEntries,
  lookupTableNames,
  nextLookupEntryKey,
  removeLookupEntry,
  removeLookupTable,
  renameLookupEntry,
  renameLookupTable,
  setLookupEntry,
} from '../templates/templateLookupModel.ts';
import { button, el, inputText, labeledControl, section } from './templateEditorDom.ts';

export interface TemplateLookupsEditorContext {
  template: ForgeTemplate;
  render(): void;
  renderPreviewOnly(): void;
  showNotice(message: string): void;
  confirmDelete(itemName: string, onConfirm: () => void): void;
}

/** Editor for Atlas-compatible Template-level lookup tables. */
export function renderTemplateLookupsEditor(context: TemplateLookupsEditorContext): HTMLElement {
  const { template } = context;
  const panel = section(
    'Lookups',
    'Create reusable value-to-text tables. Use them in a block Pattern with {fieldKey|lookup:tableName}.',
  );
  panel.classList.add('statblock-forge__lookups-panel');

  if (template.lookups !== undefined && (typeof template.lookups !== 'object' || template.lookups === null || Array.isArray(template.lookups))) {
    panel.append(el('p', 'statblock-forge__warning', 'The template lookups property is not a valid object. Open Edit JSON to repair it without losing the original data.'));
    return panel;
  }

  const addRow = el('div', 'statblock-forge__lookup-add-row');
  const name = inputText('', 'Lookup name, e.g. xp');
  const add = button('Add Lookup', () => {
    try {
      createLookupTable(template, name.value);
      name.value = '';
      context.render();
    } catch (error) {
      context.showNotice(error instanceof Error ? error.message : String(error));
    }
  }, true);
  addRow.append(name, add);
  panel.append(addRow);

  const names = lookupTableNames(template);
  if (names.length === 0) {
    panel.append(el('p', 'statblock-forge__empty-note', 'No lookup tables yet. Add one above to map exact Field values to display text.'));
    return panel;
  }

  for (const tableName of names) {
    let entries: Array<{ key: string; value: string }>;
    try {
      entries = lookupTableEntries(template, tableName);
    } catch (error) {
      panel.append(el('p', 'statblock-forge__warning', error instanceof Error ? error.message : String(error)));
      continue;
    }

    const card = el('section', 'statblock-forge__lookup-card');
    const header = el('div', 'statblock-forge__lookup-card-header');
    const tableNameInput = inputText(tableName, 'Lookup name');
    tableNameInput.setAttribute('aria-label', `Lookup name ${tableName}`);
    tableNameInput.addEventListener('change', () => {
      try {
        renameLookupTable(template, tableName, tableNameInput.value);
        context.render();
      } catch (error) {
        tableNameInput.value = tableName;
        context.showNotice(error instanceof Error ? error.message : String(error));
      }
    });
    const deleteTable = button('Delete', () => context.confirmDelete(`Lookup “${tableName}”`, () => {
      removeLookupTable(template, tableName);
      context.render();
    }), true);
    deleteTable.classList.add('is-danger');
    header.append(tableNameInput, deleteTable);
    card.append(header);

    const columnHead = el('div', 'statblock-forge__lookup-row statblock-forge__lookup-row--heading');
    columnHead.append(el('span', '', 'Input value'), el('span', '', 'Output text'), el('span', '', ''));
    card.append(columnHead);

    for (const entry of entries) {
      const row = el('div', 'statblock-forge__lookup-row');
      const keyInput = inputText(entry.key, 'Exact input value');
      keyInput.setAttribute('aria-label', `${tableName} input value ${entry.key}`);
      keyInput.addEventListener('change', () => {
        try {
          renameLookupEntry(template, tableName, entry.key, keyInput.value);
          context.render();
        } catch (error) {
          keyInput.value = entry.key;
          context.showNotice(error instanceof Error ? error.message : String(error));
        }
      });
      const valueInput = inputText(entry.value, 'Displayed text');
      valueInput.setAttribute('aria-label', `${tableName} output for ${entry.key}`);
      valueInput.addEventListener('change', () => {
        try {
          setLookupEntry(template, tableName, entry.key, valueInput.value);
          context.renderPreviewOnly();
        } catch (error) {
          context.showNotice(error instanceof Error ? error.message : String(error));
        }
      });
      const remove = button('×', () => {
        removeLookupEntry(template, tableName, entry.key);
        context.render();
      }, true);
      remove.classList.add('statblock-forge__lookup-remove-row');
      remove.setAttribute('aria-label', `Delete lookup entry ${entry.key}`);
      row.append(keyInput, valueInput, remove);
      card.append(row);
    }

    const addEntry = button('Add row', () => {
      const key = nextLookupEntryKey(template, tableName);
      setLookupEntry(template, tableName, key, '');
      context.render();
    }, true);
    addEntry.classList.add('statblock-forge__lookup-add-entry');
    card.append(addEntry);
    panel.append(card);
  }

  const example = el('div', 'statblock-forge__lookup-example');
  example.append(
    el('strong', '', 'Pattern example'),
    el('code', '', '{cr|lookup:xp}'),
    el('small', 'statblock-forge__hint', 'If cr is 1, the xp table returns the text stored under key "1". If a key is not found, its original value is shown.'),
  );
  panel.append(example);
  return panel;
}
