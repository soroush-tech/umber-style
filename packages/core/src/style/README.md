# style/

The vocabulary of a style and how it is written: the web style type, colour mixing, the keys of conditions and states, the stand-in for a theme value, the table of prefixed declarations, arithmetic on tokens, the hook of plugins and the serializer that turns a style object into CSS rules, stage by stage. Imports `dev`, `text` and `theme`.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File                 | What it is for                                                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `alpha.ts`           | `alpha(color, opacity)`: a colour at an opacity, with a fallback, and the guards that read one.                                         |
| `at.ts`              | `at(key, style)`: a one-key object that can be spread into a web style.                                                                 |
| `breakpointOrder.ts` | The order of the width blocks of a style: lower bounds ascending, upper bounds descending.                                              |
| `calc.ts`            | Arithmetic on tokens: `multiply`, `divide`, `add`, `subtract` and `negate`.                                                             |
| `composing.ts`       | The composing values of a style: the style that is compiled for a merged one, and their part of a class name.                           |
| `declarations.ts`    | The declarations of a property: units, a list of fallbacks, `alpha()`, prefixed forms, through the plugins.                             |
| `inputMemo.ts`       | `createInputMemo`: the memo of one styled component, keyed by the props its style functions read and the theme.                         |
| `markedValue.ts`     | `markValue`: a value that only the plugins read, one value for each of its variants.                                                    |
| `mergeStyles.ts`     | The `StyleObject` type, the merge of style objects and the labels they carry.                                                           |
| `plugins.ts`         | The hook of plugins: `CachePlugin`, and what their declarations are written into, under conditions too.                                 |
| `repairValue.ts`     | Rewrites the string forms of token maths that are never valid CSS (`var(--x)1F`, `-var(--x)`, `var(--x)px`).                            |
| `sharedStyle.ts`     | `SharedStyleObject` and the shared style types: the keys both platforms have, declared, and `NativeStyleTypes` for the binding to fill. |
| `sharedTheme.ts`     | `SharedTheme<T>`: the theme as a shared style function gets it, with the length tokens as numbers.                                      |
| `rem.ts`             | `rem(n)`: a number as a length in `rem`, the text that a strict shared style takes.                                                     |
| `scope.ts`           | The keys `@theme` and `@scheme`, their marker classes, the class string of a theme and the `@scope` rule.                               |
| `selectors.ts`       | Splits and joins selectors: a list, `&`, a state, a descendant.                                                                         |
| `serialize.ts`       | Turns a style object into flat CSS rules: nested keys, conditions, states and at-rules.                                                 |
| `standIn.ts`         | A proxy that stands for the theme at a path, and the readers that tell one from any value.                                              |
| `state.ts`           | The state keys (`hovered`, `pressed`, `focused`, `disabled`) and the selector each is written as.                                       |
| `vendorPrefixes.ts`  | The table of declarations that still need a prefixed form in a supported browser.                                                       |
| `webStyle.ts`        | `WebStyleObject`, the type of a style written for the web, and the property types it is built from.                                     |
