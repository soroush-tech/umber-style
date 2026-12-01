# flattenStyle.ts

## What it does

`flattenStyle(style, findEntry?, cache?)` reads what a `style` prop holds into a flat list, in order, for
the cache to merge into one class: sheet entries and plain style objects, with arrays flattened and what is
empty dropped. It is exported from `sheetEntry.ts` and from `../internal.ts`, and `css()` and the styled
components of React and Vue call it.

## Why it exists

A `style` prop reaches a styled component in several shapes: an entry, a list of them, an object in which
a framework (Vue) merged entries and plain keys, a handle of a sheet made from a function of the theme, or
a leftover that a server component passed to a client component with its CSS lost. One function turns all
of them into the same flat list. The model of the entry itself (brand, source, key prefix) is in
`sheetEntry.md`; this file is the reading of it back. The function is split by kind of value so that each
part stays small: `visitStyle` chooses by kind, `visitObject` splits an object by key, `pushEntryKey` and
`pushHandleKey` handle the two prefixed keys.

## The logic

```mermaid
flowchart TD
  flat["flattenStyle(style, findEntry, cache?)"] --> visit{"visitStyle: value is"}
  visit -->|array| rec["visitStyle on each item"]
  visit -->|"non-empty string"| err["throw: a string cannot be merged"]
  visit -->|"a handle"| handle{"cache given (a styled component)?"}
  handle -->|yes| readH["push source.read(): the binding's useStyle(sheet)[key]"]
  handle -->|no| typeErr["TypeError of css()"]
  visit -->|"entry with a source"| keep["push the entry"]
  visit -->|"other object"| split["visitObject: split keys"]
  split --> k{"key"}
  k -->|"--umber-entry-NAME (pushEntryKey)"| left1{"cache, no findEntry, no brand, and the only key?"}
  left1 -->|yes| warn1["warnLeftover: once a key, in development"] --> look
  left1 -->|no| look["findEntry(NAME) or a name-only entry"]
  k -->|"--umber-themed-ID (pushHandleKey)"| merges{"findEntry given (Vue)?"}
  merges -->|yes| merged["the handle of ID: same as a handle above"]
  merges -->|no| left2{"cache, and the only key?"}
  left2 -->|yes| warn2["warnLeftover; nothing pushed"]
  left2 -->|no| dropped["nothing pushed"]
  k -->|other| rest["collect into one plain object"]
  rest --> pushR["push the object if it has keys"]
  visit -->|"anything else"| drop["dropped"]
```

## What it guarantees

- Order: entries and plain keys come out in the order met, with the plain keys of one object collected
  together after its entries.
- A handle is resolved only with `cache`; without it it is a `TypeError` naming `css()`.
- With `cache` and no `findEntry` (the React builds), a leftover (one key, no brand) warns once for each
  key, in development. The entry leftover is still its class name; a handle leftover gives nothing.
- Nothing is allocated for the walk itself: the helpers take `flat`, `findEntry` and `cache` as arguments
  instead of closing over them, and an array is walked with a `for` loop.

## Decisions

- A spread copies the brand but not the source (non-enumerable), so an entry with a source is taken to be
  whole; a spread copy falls back to its key.
- Only a binding that merges style objects (`findEntry` given) looks up the key of a handle: in React such
  a key can only be a leftover, and its id could name another handle of this program.
- A style given as a string is an error: a text style cannot be merged into a class.
- `flattenStyle.ts` imports the entry functions of `sheetEntry.ts`, and nothing imports back: its importers (`../engine/css.ts`, `../internal.ts`) import it from here, so the two modules form no cycle.

## Limits

- A leftover in an object with other keys, or in Vue, is not warned about.
- `warnedLeftovers` is module state: a key warns once for the life of the module.
