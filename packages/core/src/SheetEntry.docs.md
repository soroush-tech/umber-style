# Sheet entries

What `createSheet` of an engine gives: a named style that carries its class name. How the bindings use sheets is in [Style sheets and the style prop](../../../docs/style-sheets.md).

## API

```text
import { isSheetEntry, isThemedSheet, findEntryCache } from '@umber-style/core'

isSheetEntry(value: unknown): value is SheetEntry
isThemedSheet(sheet: object): sheet is ThemedSheet<string, unknown>
findEntryCache(values: readonly unknown[]): Cache | undefined

engine.createSheet(styles: ObjectSheet<K>): SheetEntries<K>
engine.createSheet(styles: (theme: T) => Record<K, WebStyleObject>): ThemedSheet<K, T>
```

`SheetEntry` has `className`, and prints as it. Its rule is written when the entry is first used, not when it is made. An entry has one class for each way it is used: on its own it is in the `components` layer, given alone to a styled component it is in the `overrides` layer.

`SheetEntries<K>` is one entry for each name, made when the name is first read. An object given to `createSheet` (`ObjectSheet<K>`) gives the entries at once and reads no theme. A function of the theme gives a `ThemedSheet<K, T>`, whose `resolve(theme?)` returns the entries for a theme view, or for the base theme. `SheetStyles` is a style object for each name, and `SheetInput<K, T>` is either form.

`findEntryCache` returns the cache of the first entry among `values` that a cache made.

`ThemedEntry` is the handle of one entry of a sheet made from a function of the theme, as a binding's `StyleSheet.create` gives it, and `ThemedEntries<K>` is one for each name: it has no class until it is given to a component, which resolves it against its theme. See [a sheet of the theme without a hook](../../../docs/style-sheets.md#a-sheet-of-the-theme-without-a-hook).

## Examples

A sheet of the theme, an object sheet, and what the three tests say about them:

```ts
const sheet = engine.createSheet((view) => ({ box: { padding: view.space[2] } }))
const plain = engine.createSheet({ title: { fontSize: 18 } })

const themed = isThemedSheet(sheet) // true
const { box } = sheet.resolve()
const entry = isSheetEntry(box) // true
const owner = findEntryCache([plain.title]) // engine.cache
```
