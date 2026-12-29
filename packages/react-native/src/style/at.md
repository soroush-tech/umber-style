# style/at.ts

`at` of the core with the types of the platform. The core's takes a style of the web, which has no `transform` list, no `shadowOffset` and no `elevation`, so a style that a native component takes was an error under `at(state('pressed'), ...)` (#374). Nothing differs at run time.

```mermaid
flowchart LR
  key["key: NestedKey"] --> at["at of the core, one function for every entry"]
  body["style: S, a NativeStyleResult"] --> check{"a key the platform does not have, at any depth?"}
  check -- yes --> error["type error"]
  check -- no --> at
  at --> object["{ [key]: S }"] --> spread["spread into the style of a component or a sheet"]
```

## Decided

- The value is the core's function itself, with a cast of its type: `at` is the same object in every entry, as `state` is.
- The result keeps the type of the style, `Record<K, S>`, so that `at(state('focused'), {})` is also a style where a web one is expected, which a library that writes one source for both platforms needs (#386). Typed with the widest native style, it was not.
- A constraint on `S` checks no unknown key once another key is known, so `Exact` turns each key that the platform does not have into `never`, also inside a `transform` item or a shadow offset. It applies to a style held in a variable as well. A string is left as it is (`em()` returns a branded one), and so is the symbol that marks a sheet entry.
- A function that is generic over `S extends NativeStyleResult` cannot pass its `S` on: `Exact` of a type parameter is not resolved.
- The style is a `NativeStyleResult`: that of a component, so a length in `em` is accepted, or nothing. A sheet does not resolve `em`, and the types do not catch one that is spread into it from here.
- A property that only the web has is an error now, as it is at the top of a native style.
- `umber-style/react-hybrid` declares its own `at`, for shared styles.
