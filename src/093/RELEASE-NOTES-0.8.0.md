# Statblock Forge 0.8.0

This release consolidates the changes introduced in 0.7.5, 0.7.6, and 0.7.7, and adds positional formula references for Number Boxes. The earlier 0.7.5–0.7.7 release-note files are replaced by this consolidated note.

## Number Boxes

- **Responsive layout:** Box Tracks wrap onto additional lines when the available block width is insufficient. Individual boxes keep their 12×12px dimensions and 4px spacing instead of shrinking to fit; each line remains capped at the existing 188px width. Gauge Tracks are unchanged.
- **Multiple click stages:** each Box Track can configure 1–10 click stages and a color for each stage. By default, the first click is yellow and the second is red. Clicking after the final stage clears that box.
- **Independent boxes:** an optional setting allows each box to cycle through its own stages without automatically selecting earlier boxes. With the option disabled, progressive selection remains the default.
- **Saved state:** per-box click stages are stored alongside the Number value. Existing statblocks without stage metadata are reconstructed from their numeric active-box count, so their previous appearance is preserved. `{field}` continues to return the total count of active boxes.
- **Individual formula references:** each position can now be read using `{armor.box1}`, `{armor.box2}`, or the corresponding `@armor.boxN` / bare-key form where supported. Numbering starts at 1. A box returns `1` at any non-empty click stage and `0` when empty; the reference does not return the stage or color. An index beyond the Track's current maximum remains unresolved. The original `{field}` total-count reference is unchanged.
- Positional Box references are available to Number/Rating, Metric, Table, Dice, and Rest formula contexts, including Dice Roll Together's field-roll and Rest resolution paths.

## Counter starting state

- Each Counter row can be configured to **Start with: Full** or **Empty**. Full remains the default to preserve existing Template behavior.
- Empty starts with `used = max`.
- A character's already-saved usage is preserved when the Template's starting default changes. Formulas, visual indicators, and Rest calculations use the configured initial state for newly initialized rows.

## Compatibility

- Existing Templates remain compatible; the new Box stage and Counter start settings are optional and default to the previous behavior.
- Existing numeric Box formulas continue to read the active Box count. Positional aliases are calculated from the displayed Track state and are not persisted as character data.
- Dice Roll Together `0.2.5` remains compatible with the Forge API v3 roll and Rest interfaces.


## Independent Counter pips and formula references

- Added a per-Counter-row **Independent pips** option. When enabled, each pip toggles independently instead of setting a contiguous remaining-use count.
- Independent pip states are persisted per character; the `used` count remains synchronized for existing formulas, Rest rules, and numeric displays.
- Added 1-based pip formula references on 0-based Counter rows: `{spell_slots.0.pip1}`, `{spell_slots.0.pip2}`, etc. Each returns `1` when that pip is available and `0` when spent.
- Existing Counter rows retain progressive pip behavior unless the new option is enabled.

## Number Gauge — Multi-segment bars

- A single Number Gauge can combine multiple Number Fields into one proportional bar.
- Each extra segment selects its own current-value Field, maximum Field, and fill color.
- The primary segment keeps the Track's existing tracking behavior and can have its own color.
- Segment widths are proportional to their maximum values; filled widths represent each segment's current value. Unused capacity remains empty at the end of the bar.
- Legacy Gauges without segment configuration keep their previous appearance and behavior.

## Number Gauge controls

- Tapping a Gauge `+` or `−` button changes the primary Number value by 1.
- Holding either button starts repeated adjustments in steps of 10 after a short press-and-hold delay. Pointer release now commits only short taps; the following native click is consumed by a gesture state shared across statblock refreshes, preventing an extra one-point adjustment after a hold.
- Held adjustments respect the configured minimum of 0 and the Number's maximum; the final step is clamped at either limit.
- The stepper behavior applies to Number Gauge controls and does not change the regular Number editor or Boxes controls.
- The primary current value is displayed on the Gauge by default. Its position is configurable as **Above the bar**, **Inside the bar**, **Below the bar**, or **Hidden**.


## Number Boxes — available-width wrapping

- Box Tracks now wrap to the actual width of their containing block instead of overflowing when the block is narrower than the Box run.
- Each Box retains its fixed 12×12px size and the 4px gap; only the number of Boxes per line changes. The existing 188px per-line cap is preserved.
