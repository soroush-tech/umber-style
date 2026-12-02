# classValues.ts

## What it does

`sortClassValues(values, registered, adopt, report?)` splits the values given to `css`/`cssWith` into the
styles to merge, the class names to pass through, and the entry whose style is the only one (`sole`).
`splitClassNames` splits a class string or an entry into names; `cache.ts` uses it too.

## Why it exists

`cache.ts` is one large closure. Reading the values (a nested list of objects, entries, class strings and
falsy leftovers) needs no state of it, only the map of registered classes and the `adopt` function, so it
is a module of its own. Each kind of value has one small function: `addClassValues` walks a list,
`addStyleObject` takes a plain style, `addNameOrEntry` takes a class string or an entry, and `isLeftOut`
tells and reports what is not a value at all.

## The logic

```mermaid
flowchart TD
  sortv["sortClassValues(values, registered, adopt, report?)"] --> add["addClassValues: each item in order"]
  add --> falsy{"falsy?"}
  falsy -->|yes| skip["skipped"]
  falsy -->|no| arr{"array?"}
  arr -->|yes| add
  arr -->|no| obj{"object and not an entry?"}
  obj -->|yes| themed{"a handle?"}
  themed -->|yes| boom["throw: the TypeError of a class"]
  themed -->|no| pushS["addStyleObject: push the style"]
  obj -->|no| left{"neither string nor entry?"}
  left -->|yes| rep["isLeftOut: report(value), dropped"]
  left -->|no| ne["addNameOrEntry"]
  ne --> src{"an entry that a cache made (after adopt)?"}
  src -->|yes| pushE["push its style, remember it as the last entry"]
  src -->|no| names["sortClassNames: a registered class is a style, the rest pass through"]
  add --> sole{"exactly one style?"}
  sole -->|yes| setSole["sole = the last entry"]
```

## What it guarantees

- Values are read in order, a list as if its items were given one by one.
- `sole` is set only when exactly one style was found.
- A value that is not a style, a string or an entry is left out and `report` is told, in order.

## Limits

- `ClassValue` is imported as a type from `cache.ts`; nothing else of the cache is used here.
