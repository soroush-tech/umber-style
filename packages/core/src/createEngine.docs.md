# createEngine() and createLazyEngine()

The engine of one theme shape: a cache, the theme as CSS variables, and what every binding builds on. It needs no framework. Using it on its own is in [Plain JavaScript](../../../docs/plain-javascript.md).

## API

```text
import { createEngine, createLazyEngine, NO_THEME_MESSAGE } from '@umber-style/core'

createEngine<T>(theme: T, options?: EngineOptions): Engine<T>
createLazyEngine<T = Theme>(options?: EngineOptions): Engine<T>
```

`createEngine` is `createLazyEngine` followed by `setTheme(theme)`. An engine with no theme takes one from `setTheme`, `adoptTheme` or the first `themeClass`. Until then `refs` throws an `Error` whose message is `NO_THEME_MESSAGE`.

Both throw a `TypeError` for a `prefix` that differs from the prefix of a given `cache`. The errors of [`createCache`](createCache.docs.md) apply to the cache they make.

### Options

Each option is explained in [Options reference](../../../docs/options.md#engine-options).

| Option                                                                                                       | Default                                                            |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `prefix`                                                                                                     | `'css'`, or the prefix of the given `cache`                        |
| `suffix`                                                                                                     | `''`                                                               |
| `hasLabels`, `hasLayers`, `hasPruning`, `hasColorFallbacks`, `hasVendorPrefixes`, `hasScope`, `hasBaseClass` | `true`                                                             |
| `hasValueRepair`, `hasStyleMemo`, `hasInputMemo`                                                             | `false`                                                            |
| `hasDevChecks`                                                                                               | on in development                                                  |
| `speedy`                                                                                                     | `true` in production and where there is no `process`, else `false` |
| `nonce`                                                                                                      | none                                                               |
| `alwaysDeclare`                                                                                              | `[]`                                                               |
| `cache`                                                                                                      | one is made                                                        |
| `modes`, `registered`, `rawKeys`, `lengthKeys`, `timeKeys`                                                   | those of [`createTokens`](createTokens.docs.md)                    |

### Engine

The members of `Engine<T>`:

| Member                                                                              | What it does                                                                                                                                                      |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cache`                                                                             | The cache every rule is written to                                                                                                                                |
| `hasTheme`, `baseTheme`                                                             | Whether there is a base theme, and what it is: given, or adopted                                                                                                  |
| `givenTheme`                                                                        | The base theme given on purpose (`createEngine(theme)`, `setTheme`), else undefined                                                                               |
| `refs`                                                                              | The base theme with a `var(--name)` reference for each token                                                                                                      |
| `tokenOptions`                                                                      | What names the variables and says which values are tokens                                                                                                         |
| `setTheme(theme)`                                                                   | Gives the base theme. The same object again does nothing; another replaces it                                                                                     |
| `adoptTheme(theme)`                                                                 | Makes `theme` the base theme when there is none, without making it the given one                                                                                  |
| `createThemeView(realTheme)`                                                        | References for the tokens of `realTheme`, real values for the rest. Made once for each theme object                                                               |
| `css(...values)`                                                                    | One class in the `components` layer, see [`Cache.css`](createCache.docs.md)                                                                                       |
| `themeClass(theme, colorScheme?)`                                                   | The class string that declares the variables of a whole or partial theme: theme class, `<prefix>-boundary` and, with a scheme, `<prefix>-scheme-light` or `-dark` |
| `themeId(theme, colorScheme?)`, `findThemeIds(theme)`                               | The theme class alone, and those already made for a theme object                                                                                                  |
| `declareRoot(theme, colorScheme?, options?)`                                        | Declares a whole theme on `:root` and returns the id of the rule. There is one root theme: another replaces it                                                    |
| `declareRootSet(settings, themes, options?)`                                        | The same for one theme for each name of a theme set                                                                                                               |
| `declareThemeSet(settings, themes, kind, inherited?)`, `registerThemeSet(settings)` | The theme sets of providers                                                                                                                                       |
| `readThemeText(theme)`                                                              | The variables of a theme as text (`declarations`, `properties`, `names`); nothing is written                                                                      |
| `when(theme, colorScheme?)`, `when(name)`, `whenScheme(scheme)`                     | Keys for [theme conditions](../../../docs/theme-conditions.md). `when(name)` throws a `TypeError` for a name that is not letters, digits, underscores and hyphens |
| `scopeClass()`                                                                      | The class of the `display: contents` wrapper of a provider                                                                                                        |
| `createSheet(styles)`                                                               | A sheet of named styles, see [sheet entries](SheetEntry.docs.md)                                                                                                  |
| `createStyler(options, styles, inherited?)`                                         | What a web `styled` shares: label, style list, base and props classes                                                                                             |
| `keyframes(steps, options?)`                                                        | [`keyframes`](keyframes.docs.md), typed by the theme                                                                                                              |
| `insertKeyframes(name)`                                                             | Writes the `@keyframes` rule of a name now. Throws a `TypeError` for a name that `keyframes` did not return                                                       |
| `resolveGlobal(input, theme?)`                                                      | The rule sets of [global styles](globalStyles.docs.md); nothing is written                                                                                        |
| `insertGlobal(input, theme?)`                                                       | Writes them into the `global` layer and returns the function that releases them                                                                                   |
| `guardTheme(theme, label)`                                                          | With the development checks, the theme as a wrapper that throws on a write; else the theme itself                                                                 |
| `withCache(cache)`                                                                  | The engine of the same theme over another cache, see [Plain JavaScript](../../../docs/plain-javascript.md#the-engine-of-another-cache)                            |
| `adoptSheet(entries)`                                                               | The entries of this cache for a sheet of another                                                                                                                  |

### Types

- `ColorScheme`: `'light' | 'dark' | 'light dark'`.
- `StylerOptions`: `name`, `slot` (default `'root'`), `label` (wins over both) and `inputMemo` (wins over `hasInputMemo`).
- `Styler`: what `createStyler` returns: `styles`, `isDynamic`, `getClassName(props, extra?, theme?)` and `getHeldClass(props, extra?, theme?)`.
- `StyleInput<T, P>`: a style object or a `StyleFunction<T, P>`, which gets `props & { theme }` and returns a `StyleResult`: a style object, nothing, or a list of them.

## Examples

An engine, a class and the class of its theme:

```ts
const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8] }
const engine = createEngine(theme, { prefix: 'app' })

const button = engine.css({ color: engine.refs.palette.primary, padding: engine.refs.space[2] })
const themeClass = engine.themeClass(theme, 'light')
```

An engine that takes its theme later:

```ts
const engine = createLazyEngine<{ space: number[] }>({ prefix: 'lazy' })
const before = engine.hasTheme // false
engine.setTheme({ space: [0, 4] })
const gap = engine.refs.space[1] // 'var(--lazy-space-1)'
```

## Limits

- `css` returns a class name and does not put it anywhere: apply it to an element yourself.
- A theme object is read once for each color scheme. Do not change one after it was used.
