# markedValue.ts

## What it does

`markValue(mark, values)` makes a value of a style that only plugins read: a name of its kind and one value
for each of its variants (`markValue('dir', { ltr: 2, rtl: 4 })`). `isMarkedValue` tells one from any other
value. `MarkedValue` is its type, and the type of what a plugin is given for it, with each value as text.

## Why it exists

A plugin may need more than one value for one property: `dir()` of `@umber-style/rtl` gives a value for
each direction. The core carries such a value through to the plugins generically, without knowing what it
means: the serializer writes each of its values as the text of a declaration of its property (a number gets
its unit) and hands them to the plugins.

## The logic

```mermaid
flowchart LR
  make["markValue(mark, values)"] --> obj["an object whose prototype holds the mark"]
  obj --> inStyle["in a style object, under a property"]
  inStyle --> merge["mergeStyles, isStyleObject: a value, not a nested style"]
  inStyle --> decl["declarations.ts: each value as text"]
  decl --> plugins["the plugins, as { mark, values }"]
  plugins --> none{"no plugin reads it?"}
  none -->|yes| nothing["nothing is written for the property"]
```

## What it guarantees

- A marked value is never taken for a nested style (`isStyleObject`), checked as an invalid value
  (`findInvalidValues`), or remembered by the memo of contents, which takes plain objects only.
- The mark is on a shared prototype, so a copy made with `{ ...value }` is no longer a marked value.

## Limits

- The style types do not take a `MarkedValue`; a function that makes one for a property (`dir()`) types its
  result as the values it is given.
- A marked value that no plugin reads writes nothing, and with the development checks is reported with `console.error`
  (`createUnreadReporter`, `../dev/devChecks.ts`), naming the property and the mark. `markValue` has no default for
  it: `dir()` belongs to the plugin `rtl()`, not to the core (#123).
- React Native reads no plugin of the core: its binding removes a marked value itself, when no plugin has `native`
  (`packages/react-native/src/styled/toNativeStyle.md`), and reports it.
