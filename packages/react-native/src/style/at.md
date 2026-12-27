# style/at.ts

`at` of the core with the types of the platform. The core's takes a style of the web, which has no `transform` list, no `shadowOffset` and no `elevation`, so a style that a native component takes was an error under `at(state('pressed'), ...)` (#374). Nothing differs at run time.

```mermaid
flowchart LR
  key["key: NestedKey"] --> at["at of the core, one function for every entry"]
  body["style: NativeStyleResult"] --> at
  at --> object["{ [key]: style }"] --> spread["spread into the style of a component or a sheet"]
```

## Decided

- The value is the core's function itself, with a cast of its type: `at` is the same object in every entry, as `state` is.
- The style is a `NativeStyleResult`: that of a component, so a length in `em` is accepted, or nothing. A sheet does not resolve `em`, and the types do not catch one that is spread into it from here.
- A property that only the web has is an error now, as it is at the top of a native style.
- `umber-style/react-hybrid` declares its own `at`, for shared styles.
