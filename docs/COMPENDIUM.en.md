---
title: Statblock Forge — Compendium
aliases:
  - Statblock Forge Compendium
  - Collections Library
tags:
  - statblock-forge
  - documentation
  - compendium
  - collections
forge-version: 0.9.7
---

# Compendium

The **Compendium** is a reusable content library attached to **Collections** Fields in a Template. It lets you register abilities, list items, name/value pairs, and spell groups once, then insert copies into statblocks created from that Template.

A Compendium belongs to a Template and to the Field that owns it. It is not a Vault-wide database, it is not automatically shared between Templates, and edits made to a statblock copy are not synchronized back to the library.

## 1. Purpose and workflow

Use a Compendium when multiple statblocks need entries with the same structure. Examples include:

- Abilities, actions, traits, reactions, and talents in `entries` Fields.
- Reusable text items in `list` Fields.
- Attacks, skills, defenses, and bonuses in `pairs` Fields.
- Spell, power, or feature groups in `spells` Fields.

Typical workflow:

1. Configure a compatible Field in a Template.
2. Open the Template Editor's **Compendium** tab.
3. Create and organize library items.
4. Save the Template as a `.forgetemplate` file.
5. Open a statblock created from that Template and enter an editable mode.
6. Use the Field's **Compendium** button to insert a copy of an item.
7. Edit the copy in the statblock without changing the original library item.

This is useful when the same content appears across creatures, characters, equipment, or different NPC sheets.

## 2. Compatible Fields

The Compendium is available only to Fields in the **Collections** category whose native type is one of the following:

| Field type | Value stored for each item | Example use |
|---|---|---|
| `entries` | One structured entry, usually an ability with a name, description, and Ability Parts. | Actions, traits, talents, reactions, special abilities. |
| `list` | One text value per item. | Languages, resistances, proficiencies, equipment, tags. |
| `pairs` | One name/value pair; the value must be numeric or a recognized dice formula. | Attacks, bonuses, skills, DCs, damage. |
| `spells` | One or more groups using the Atlas-compatible Groups shape. | Spells organized by circle, usage, category, or frequency. |

Fields in other categories — such as `number`, `rating`, `dice`, `checkboxes`, `choice`, `text`, `markdown`, `image`, and `counters` — do not have their own Compendium library.

> [!important] Field types must match
> Each library item records its Field type (`fieldType`). An `entries` item cannot be inserted into a `list` Field. Sharing a library also requires both Fields to have exactly the same native type.

## 3. Storage and stable Field identity

The Compendium is Forge metadata stored in the Template layout. Each Field has a stable identity (`fieldId`) separate from its editable `key` and visible `label`.

In a `.forgetemplate` file, the data is stored under `statblockForge.layout`:

- `fieldIds` maps each current Field `key` to a stable ID.
- `compendiumByFieldId` stores library items, indexed by the stable ID of the owning Field.
- `compendiumSourceByFieldId` records Fields that reuse another Field's library.

Simplified structural example:

```json
{
  "statblockForge": {
    "format": "statblock-forge-metadata",
    "version": 1,
    "layout": {
      "format": "statblock-forge-layout",
      "version": 1,
      "templateId": "example-template-id",
      "fieldIds": {
        "abilities": "field_abilities_001"
      },
      "compendiumByFieldId": {
        "field_abilities_001": [
          {
            "id": "fid_0123456789abcdef0123",
            "name": "Second Wind",
            "fieldType": "entries",
            "category": "Features",
            "value": {
              "name": "Second Wind",
              "desc": "Recover a small amount of stamina."
            }
          }
        ]
      },
      "compendiumSourceByFieldId": {}
    }
  }
}
```

This is not a complete Template file. It only shows the Compendium-related properties; the rest of the Template and layout is omitted.

### 3.1 Stable Field IDs

The library is not indexed by the display label. It uses the Field's stable ID. Therefore:

- Changing the `label` does not change the library.
- Renaming the Field `key` in the Field editor preserves its ID and keeps the library attached.
- Two Fields with the same `label` can still have separate libraries.
- Duplicating a Field does not mean its library is shared automatically; configure sharing in the Compendium tab.

Do not edit `fieldIds`, `compendiumByFieldId`, or `compendiumSourceByFieldId` manually unless you understand their relationships. A removed ID or incompatible reference can make a library disappear from a Field.

### 3.2 `.forgetemplate` and native Atlas Templates

The recommended way to preserve a Compendium is to save the Template as a Forge `.forgetemplate`. This format embeds Forge metadata alongside the native Template structure.

An `.atlastemplate` is an Atlas-native format; it does not turn the Compendium into an Atlas-native library. Forge can import an Atlas Template and create a Forge-owned copy. Forge-only features, including the Compendium, belong to that copy and its Forge metadata. The native mirror published for Atlas Role compatibility does not expose the Forge Compendium in the native Atlas editor.

## 4. Open the Compendium tab

1. Open the Template in the **Template Editor**.
2. Select **Compendium** in the sidebar navigation.
3. Use the **Field** selector to choose the `entries`, `list`, `pairs`, or `spells` Field to manage.
4. The list shows the effective library for that Field.

If no compatible Field exists, the tab explains that a **Collections** Field must be added.

Each Field has its own library by default. The Field selector does not change the Field's type or configuration; it only chooses which library to display and edit.

## 5. Create and organize items

Click **Add** to open the form. Every item needs a library **Name** and accepts an optional **Category**. For some types, the form can infer the name from the content.

### 5.1 Name

The name identifies the item in the library and appears as the title in the Compendium card and statblock picker.

- The name cannot be empty.
- The name is a library identifier, not necessarily the content inserted into the Field.
- For `list`, if the name is empty, the item text is used as its name.
- For `pairs`, if the name is empty, the pair label is used as its name.
- For `spells`, if the name is empty, Forge tries the group heading or first value.

Library item names are not required to be unique. Use clear names to make searching easier.

### 5.2 Category

A category is an optional organizational label for library items. Examples: `Actions`, `Traits`, `Reactions`, `Weapons`, `Defenses`, `Level 1`.

- A category belongs to the Compendium item, not to the Field or inserted value.
- Existing categories appear as suggestions in the form.
- You can also type a new category.
- The list groups items by category in alphabetical order.
- Items without a category appear under **Uncategorized**.
- The category is not inserted into the Field value.
- Categories are local to each library; they are not global and are not synchronized between independent libraries.

### 5.3 Search and filters

The library list supports text search and category filtering.

Search checks:

- Item name.
- Category.
- A readable summary for the current Field type.
- The serialized JSON value as a search fallback.

Search is case-insensitive and uses text matching. The category filter can show all items, one category, or **Uncategorized**.

Search and filters only affect the list view; they do not change or remove items.

## 6. Field-specific item formats

Forms are tailored to keep each item in the native value shape expected by its Field.

### 6.1 Entries — abilities and structured entries

An `entries` item is an ability entry. The form provides:

- Ability **Name**.
- **Description**.
- Inputs for every **Ability Part** configured on the Field.

The ability name and description keys are configurable in the Field schema. If not customized, Forge uses `name` and `desc`.

Ability Parts are defined in the `entries` Field settings and can use the types supported by the Parts editor, such as `text`, `number`, `dice`, `list`, `tags`, `choice`, and `counter`. The Compendium form displays controls according to the configured Parts.

| Ability Part | Stored value |
|---|---|
| `text` | Text. |
| `number` | A number if the entire input is numeric; otherwise the entered text is retained. |
| `dice` | Dice formula text for the Field renderer to interpret. |
| `list` | Comma- or newline-separated list, preserving separators inside parentheses, brackets, or braces. |
| `tags` | Comma-separated tags, each displayed as an independent tag. |
| `tags` | Comma-separated tags, each displayed as an independent tag. |
| `choice` | Chosen/entered text; allowed options come from the Part configuration. |
| `counter` | Boolean marks and a row maximum. The maximum can be specific to each entry. |

An ability card in the Compendium shows a read-only preview of its name, description, and Parts. Counters are displayed as marks and a count.

Simplified ability value example:

```json
{
  "name": "Second Wind",
  "desc": "Recover stamina during a short rest.",
  "uses": [false, false, false],
  "range": "Self"
}
```

`uses` and `range` are example Part keys. Use the keys actually configured in your Template. Do not copy this example if your Field has different Part names or types.

### 6.2 List — text items

Each library item stores one text value. The form asks for the item text; the library name is optional because it can default to the item text.

Examples:

- `Darkvision 60 ft.`
- `Resistance to fire`
- `Thieves' tools`

When inserted, the text is appended to the current List Field value. Existing values are preserved; insertion does not replace the entire list.

### 6.3 Pairs — label and value

Each item is a name/value pair. The label identifies the row; the value accepts:

- A number, such as `+5`, `12`, or `-2`.
- A dice formula recognized by the parser, such as `2d8+3`.

Examples:

| Name | Value |
|---|---:|
| Perception | `+5` |
| Claw | `2d6+3` |
| Difficulty | `15` |

Numeric values are stored as numbers. Valid dice formulas remain formula strings so the native presentation can recognize them as rolls. Arbitrary text that is neither a number nor a valid formula is rejected.

When inserted, the Forge appends a pair to the current value. It does not replace existing pairs.

### 6.4 Spells — Atlas-compatible groups

The editor organizes content into **groups**, each containing **Category / usage** lines and **Values**.

- **Group name** is optional. Example: `Arcane spells`.
- Each line has a label, such as `At will`, `3/day`, `1/day`, `Recharge 5–6`, `Circle 2`, or `Passive`.
- **Values** accepts a comma-separated list.
- You can add or remove groups and lines.
- Empty lines are ignored when saving.
- A line with no label receives the default `General`.

Forge serializes the value into the Atlas-compatible Groups shape: group headings are strings ending in `:`, and rows are single-key objects.

Simplified example:

```json
[
  "Arcane spells:",
  { "At will": "Light, Mage Hand" },
  { "3/day": "Shield, Misty Step" },
  "Special abilities:",
  { "Recharge 5–6": "Arcane Burst" }
]
```

The Compendium item's **Name** identifies the package in the library; the groups and lines above are the content actually inserted into the Field.

## 7. Share a library between Fields

A Compendium can be shared by two or more compatible Fields in the same Template.

1. Open the **Compendium** tab.
2. Select the Field that should reuse a library.
3. Under **Compendium source**, choose another compatible Field.
4. The selected Field now uses the source Field's library.

The source selector only lists other Fields in Collections with exactly the same native type. For example:

- `entries` can share with `entries`.
- `list` can share with `list`.
- `pairs` can share with `pairs`.
- `spells` can share with `spells`.
- `entries` cannot share with `list`, `pairs`, or `spells`.

### 7.1 What sharing means

The linked Field does not receive a copy of the library. It uses the effective library owned by the source Field.

Consequences:

- Adding an item from any linked Field adds it to the same library.
- Editing an item changes the shared version.
- Deleting an item removes it from the shared library.
- Other linked Fields see those changes when they access the library.
- Categories are shared too, because they belong to library items.

The link resolves to the effective library owner. If a Field already shares a library, another Field can use that same library without creating an independent chain. Circular references are rejected/discarded during normalization.

Choosing **Own Compendium** removes the link and restores an independent library for that Field. It does not automatically copy shared items into the new private library.

> [!warning] Edits and deletion are shared
> If two Fields use the same library, do not edit or delete an item under the assumption that only the currently selected Field will be affected. The operation changes the shared library.

## 8. Insert content into a statblock

The picker appears on compatible Fields when the statblock is in an editable context.

1. Open a statblock created from the Template that contains the Compendium.
2. Enter an editing mode permitted for that statblock.
3. Locate the `entries`, `list`, `pairs`, or `spells` Field.
4. Click **Compendium**.
5. Search by name, category, or content if needed.
6. Click **Add** on the desired item.

The popover includes:

- Text search.
- Category filter.
- Item counts.
- Category groups.
- Ability preview for `entries` Fields.
- Empty-library and no-match messages.

The button is hidden when the Field is not editable or its type is not supported.

### 8.1 Insertion creates a copy

Forge deep-clones an item's value before appending it to the statblock. This protects the library: editing the statblock copy does not change the Template-owned item.

Existing Field content is preserved. The new content is appended; it is not automatically merged with an existing item and does not replace the whole Field.

### 8.2 Entries have special picker availability

For `entries` Fields, Forge tracks which library item produced a copy. If the same ability is already present and has not been modified, it becomes unavailable in the picker for Fields sharing that library. This check spans all Fields linked to the same library.

This helps prevent inserting the same ability multiple times by mistake across tabs or Fields representing one logical collection.

- Removing the statblock copy makes the library item available again.
- Editing the copy turns it into a statblock-specific ability; the source link is released and the library item can be inserted again.
- The copy remains independent of the library after editing.

Entries tracking controls picker availability; it is not live synchronization.

For `list`, `pairs`, and `spells`, the picker does not apply the same one-item-used rule. Depending on the use case, the same item can be inserted more than once.

### 8.3 Custom content

Items created directly in a statblock are not automatically added to the Compendium.

- `list`, `pairs`, and `spells` show a **Custom** action to open the Field editor and add content for that statblock only.
- `entries` uses the Field's own ability/entry editor to create a local ability.

To make an item reusable in other statblocks, open the Template Editor and add it in the **Compendium** tab.

## 9. Edit and delete library items

In the Template Editor's Compendium tab, each card has **Edit** and **Delete** actions.

### Edit

1. Select the Field that owns the library or a Field linked to it.
2. Click **Edit** on an item.
3. Change the name, category, and type-specific values.
4. Click **Save content**.

The item ID is preserved during editing. This keeps the item's identity for Entries tracking.

**Items already copied into statblocks are not updated automatically.** Editing changes the library for future insertions. Each statblock keeps its own copied content.

### Delete

1. Click **Delete**.
2. Confirm the operation.

Deletion removes the item from the effective library. It does not remove copies already inserted into statblocks. Existing copies remain as local content.

> [!warning] Back up before large changes
> Editing or deleting an item in a shared library affects all linked Fields for future insertions. Back up the `.forgetemplate` before bulk operations.

## 10. Field rename, deletion, and type changes

### Rename the key

The editor preserves the Field's stable identity when its key is renamed. The library stays attached to the Field.

### Change the label

The label is display text. Changing it does not create a new library or change the Compendium ID.

### Delete the Field

The library owned by the deleted Field is also removed from the layout. Links that point directly to that Field are cleared. Before deleting a Field that owns a shared library, check the other Fields and back up the Template.

### Change the Field type

Items keep their original `fieldType`. The library view only shows items matching the Field's current type. A sharing link must also remain between Fields of the same type. Do not use a type change as a library-conversion method; create/configure a compatible Field and review its content.

## 11. Relationship to other Forge features

| Feature | Relationship to Compendium |
|---|---|
| **Collections category** | Defines which Field types can own a library. |
| **Entries** | Uses the Compendium for structured abilities and Ability Parts. |
| **Ability Parts** | Defines the fields shown and saved by the Entries form. |
| **Counters inside Entries** | Per-ability Counter marks and maxima are included in the copied entry value. |
| **Inline editing** | Edits the statblock copy; editing an Entry releases its library source link. |
| **`.forgetemplate`** | Stores the library and source links in Forge metadata. |
| **Atlas native mirror** | Maintains Template/Role compatibility but does not expose the Forge library as a native Atlas feature. |

The Compendium does not replace Template `lookups`. `lookups` are text substitution tables for Patterns; the Compendium is a library of complete items inserted into Collection Fields.

## 12. Troubleshooting

| Symptom | Likely cause | What to check |
|---|---|---|
| Compendium tab says there are no Fields | The Template has no `entries`, `list`, `pairs`, or `spells` Field. | Add a Field in the **Collections** category using one of these types. |
| Library is empty | The Field has no items, its ID is missing/incompatible, or it is linked to another empty library. | Check the selected Field and **Compendium source**. Add an item or select **Own Compendium**. |
| A Field is not offered as a source | The Fields are not the same native type or one is not a Collections Field. | Use two Fields with the same type (`entries`, `list`, `pairs`, or `spells`). |
| An item cannot be saved | Empty name or invalid type-specific value. | Fill in the name and check the value format for that Field type. |
| Pairs rejects a value | The value is neither numeric nor a recognized dice formula. | Use `+5`, `-2`, `12`, or a formula such as `2d8+3`. |
| A Spells line does not appear | The line is empty or has no values. | Fill in **Values**. Empty lines are discarded when saving. |
| Compendium button is missing | The Field is unsupported or the statblock is read-only. | Confirm the Collection type and edit permissions. |
| An Entries item is missing from the picker | The ability is already in a Field linked to the same library. | Edit or remove the existing copy; editing detaches it from the source. |
| A copy did not change after editing the library | The Compendium inserts independent copies. | Remove the old copy and insert the updated item, or update the local content manually. |
| Editing an item affects another Collection | The Fields share the same library. | Check **Compendium source**; choose **Own Compendium** to separate the library. |
| Library disappeared after deleting a Field | The library belonged to the removed Field. | Restore the Template from backup; deleting the owning Field removes its library. |
| Library does not appear in native Atlas | The Compendium is Forge-only metadata. | Open/save the `.forgetemplate` copy in Forge; the `.atlastemplate` mirror does not expose this feature natively. |

## 13. Recommended practices

- Configure the Field and its Parts before entering library items.
- Use short, descriptive, consistent names.
- Use categories to separate actions, traits, reactions, equipment, or levels.
- Share a library only when Fields truly represent the same catalog.
- Never share Fields with different value formats.
- Remember that edits/deletions in a shared library affect every linked Field.
- Treat inserted items as local copies; Compendium updates do not update older statblocks.
- Use **Custom** for statblock-specific exceptions and **Compendium** for reusable content.
- Back up the `.forgetemplate` before deleting Fields or reorganizing libraries.
- For Entries, check whether an ability already exists in a linked tab before inserting it again.

## Related references

- [[05 - Fields]] — Field types and the Collections category.
- [[06 - Creating and Filling Statblocks]] — editing Values in a statblock.
- [[04 - Creating and Editing Templates]] — creating, saving, and copying Templates.
- [[26 - Checkboxes and Boolean References]] — choice fields that can complement abilities.
- [[28 - Counters]] — Field Counters and resources; Counters in Ability Parts are configured per entry.
- [[36 - Compendium]] — this reference.
