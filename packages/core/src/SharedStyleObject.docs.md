# Types for one source on web and React Native

The types of a style that both platforms take, used by `@umber-style/react-hybrid`. What a shared style may hold is in [Typed styles](../../../docs/typed-styles.md#web-and-mobile-umber-stylereact-hybrid).

## API

```text
import type { SharedStyleObject, SharedTheme } from '@umber-style/core'
```

| Type                                                                                                                         | What it is                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `SharedStyleObject`                                                                                                          | A style of both platforms, with state, scheme, `web` and `native` parts                                        |
| `SharedProperties`                                                                                                           | Its properties                                                                                                 |
| `SharedStateStyle`                                                                                                           | Properties and state blocks                                                                                    |
| `SharedStyleResult`                                                                                                          | A `SharedStyleObject` or nothing                                                                               |
| `SharedStyleFunction<T, P>`                                                                                                  | A function of the props and the theme that returns one                                                         |
| `SharedStyleInput<T, P>`, `SharedAnyStyleInput<T>`                                                                           | A style or a function; the second with any props                                                               |
| `SharedSheetStyles`, `SharedObjectSheet<K>`, `SharedSheetInput<K, T>`                                                        | The styles of a sheet: by name, as an object, or either form                                                   |
| `SharedStyleValue<V>`                                                                                                        | A live value that both platforms take in a style                                                               |
| `SharedTheme<T, K>`, `SharedUnitValue<V>`, `SharedLength<V>`, `SharedLengthStep<V>`                                          | The theme of a shared style, whose lengths are typed by unit                                                   |
| `SharedKey`, `SharedLengthKey`, `SharedAutoLengthKey`, `SharedLengthThemeKey`                                                | The property names, those that take lengths, those that also take `auto`, and the theme keys that hold lengths |
| `SharedStateKey`, `SharedSchemeKey`                                                                                          | `@state <StateName>` and `@scheme <SchemeName>`                                                                |
| `SharedPercent`, `SharedLengthNumber`, `SharedPx`, `SharedRem`, `SharedEm`, `SharedMs`, `SharedS`, `SharedDeg`, `SharedTurn` | What the [unit helpers](px.docs.md) give, as types                                                             |
| `NativeStyleTypes`                                                                                                           | What the React Native binding merges its style types into                                                      |

## Examples

These are types only.
