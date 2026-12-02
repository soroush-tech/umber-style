# isPlainObject.ts

## What it does

`isPlainObject(value)` says whether `value` is an object made by a literal or with no prototype. An array,
a function, `null`, a primitive and a class instance are not.

## Why it exists

Three files of the core (`mergeDeep.ts`, `tokenMode.ts`, `tokens.ts`) and two of the bindings
(`packages/react/src/theme/plainTheme.ts`, `packages/react-native/src/native/nativeTheme.ts`) each wrote
this test, character for character. A theme is walked, merged and sent across a boundary only where it is
plain data, and the rule for "plain" has to be one rule. `../internal.ts` exports it for the bindings.

## The logic

```mermaid
flowchart TD
  start["isPlainObject(value)"] --> obj{"typeof object, and not null?"}
  obj -->|no| no["false"]
  obj -->|yes| proto["prototype of value"]
  proto --> lit{"Object.prototype or null?"}
  lit -->|yes| yes["true"]
  lit -->|no| no
```

## What it guarantees

- An array is not plain, so a caller that walks arrays too tests `Array.isArray` itself (`isContainer`
  of `tokenMode.ts`).
- The test reads the prototype only; it does not look at the members.

## Decisions

- The guard narrows to `Record<PropertyKey, unknown>`: a theme carries symbol keys (the marks of a token
  mode), and a caller reads them after the guard.
- `templateStyle.ts` keeps its own `isPlainObject`: it asks something else (a `toString` that is the
  object's own), and the name is the only thing the two share.
