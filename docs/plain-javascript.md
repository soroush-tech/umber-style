# Plain JavaScript

After this page you can use the engine on its own: make classes from style objects, make theme classes, extract the CSS, and know every export of `@umber-style/core`.

`@umber-style/core` is the engine. It knows no framework and touches no browser API at module level, so it runs in Node, in a worker and in a browser. Each binding is a thin layer over it.

## An engine, classes and theme classes

```ts
import { createEngine } from '@umber-style/core'

const theme = {
  palette: { primary: '#1b5fd1', text: '#1a1a1a' },
  space: [0, 4, 8, 16],
}
const dark = { palette: { primary: '#8ab4ff', text: '#f2f2f2' } }

const engine = createEngine(theme, { prefix: 'umber' })
const { refs } = engine

const button = engine.css({
  color: refs.palette.primary,
  padding: refs.space[2],
  '&:hover': { opacity: 0.8 },
})
const light = engine.themeClass(theme, 'light')
const night = engine.themeClass(dark, 'dark')
```

- `engine.refs` is the theme as `var(--name)` references. Use it for the values of your styles.
- `engine.css(...styles)` merges the styles into one class and inserts its rules once. It returns the class name: `button` is `umber-sarboa`.
- `engine.themeClass(theme, colorScheme?)` makes the class that declares a theme's variables and returns the class string. `light` is `umber-theme-jg3s2a umber-boundary umber-scheme-light` and `night` is `umber-theme-l0twti umber-boundary umber-scheme-dark`. Put one on `document.documentElement`, or on any element, to give everything below it the theme.

Run in a browser, the engine writes into `<style data-style="umber">` elements it creates in the head: outside production each rule as the text of an element of its own, in production with `insertRule` into one element (`speedy`, see [Options reference](options.md#speedy)). Run where there is no `document`, it keeps the rules in memory.

## Sheets

`engine.createSheet` is what `StyleSheet.create` is built on. It takes a function of the theme or an object of styles, and they give different things.

A function gives a sheet, which `resolve` turns into entries:

```ts
const sheet = engine.createSheet((view) => ({
  box: { padding: view.space[2] },
  accent: { color: view.palette.primary },
}))
const { box, accent } = sheet.resolve()
const merged = engine.css(box, accent, { opacity: 0.9 })
```

`merged` is `umber-1ntlncu`: one class with all three. `sheet.resolve()` resolves against the base theme; `resolve(view)` takes the theme view that `engine.createThemeView(realTheme)` makes. `isThemedSheet(value)` says whether a value is such a sheet.

An object gives the entries themselves, at once, with no `resolve` and no theme:

```ts
const plain = engine.createSheet({ title: { fontSize: 18 }, note: { opacity: 0.5 } })
const title = plain.title.className // 'umber-1uho00b'
```

An object sheet works with an engine that has no theme yet (`createLazyEngine`, before `setTheme`), because it reads none: its styles cannot use tokens (there are no references to write), only plain values and `var(--name)` strings. The entries are made when a key is first read, so `createSheet` itself computes and writes nothing. `Object.keys` and a spread list the keys; a spread reads every one, which makes the entries and still writes no rule.

An entry writes its rule when it is first used, not when it is made. Using it is reading its `className`, passing it to `css`, or giving it to a styled component's `style`. `box` and `accent` above were only merged, so their own classes (`umber-qdsl9p`, `umber-n8ncc0`, which `className` would write) are not in the sheet. An entry has two classes, one for each way it is used: on its own it is in the `components` layer, and given alone to a styled component it is in the `overrides` layer; each is written only when used that way. See [Style sheets and the style prop](style-sheets.md).

## Getting the CSS out

`createStyleTag(engine.cache)` is a `<style>` element as a string, with every rule inserted so far, whatever page inserted it. A process that renders more than one page uses `extractPageStyles` instead (see [Server rendering](server-rendering.md)):

```ts
import { createStyleTag } from '@umber-style/core'

const tag = createStyleTag(engine.cache)
```

```text
<style data-style="umber" data-options="p=umber;x=;l=1;y=1;r=1;b=1;s=1;f=1;t=">@layer umber-theme,umber-global,umber-components,umber-overrides;@layer umber-components{.umber-sarboa{color:var(--umber-palette-primary);padding:var(--umber-space-2);}}@layer umber-components{.umber-sarboa:hover{opacity:0.8;}}@layer umber-theme{.umber-theme-jg3s2a{--umber-palette-primary:#1b5fd1;--umber-space-2:8px;color-scheme:light;}}@layer umber-theme{.umber-theme-l0twti{--umber-palette-primary:#8ab4ff;color-scheme:dark;}}@layer umber-components{.umber-1ntlncu{padding:var(--umber-space-2);color:var(--umber-palette-primary);opacity:0.9;}}</style>
```

`cache.extract()` returns the same as `{ css, ids }`. `data-options` is the stamp of the options of the cache: a cache made later in a browser compares it with its own and, when they differ, throws one error that names the options at its first use. The browser finds out which rules are already there by reading them, not from a list. See [Server rendering](server-rendering.md).

## A cache of your own

`createCache(options)` makes the cache an engine uses. Make one when you want to choose where the rules go, or to share it. The sheet is where rules are inserted: `createMemorySheet()` keeps them in an array, `createDomSheet(key, container?)` writes to the `<style data-style="key">` element, and any object with `insert(rule)` and `rules` is a sheet.

`createDomSheet(key, container)` looks up and creates its style elements in the document of `container` (`document.head` by default), and its `document` member is that document. A cache made over it serves that document: it reads the style elements a server left there and those that arrive later as children of its `<head>` or `<body>`, compares the stamp of the options there, and in development checks that page. So a cache for an iframe is `createCache({ prefix: 'frame', sheet: createDomSheet('frame', iframe.contentDocument.head) })` (`packages/core/src/cache/cache.document.test.ts`). A sheet with no `document` (one in memory) leaves the cache with the global `document`, where there is one.

```ts
import { createCache, createEngine, createMemorySheet } from '@umber-style/core'

const sheet = createMemorySheet()
const cache = createCache({ prefix: 'umber', sheet })
const engine = createEngine({ space: [0, 4] }, { cache })
engine.css({ padding: engine.refs.space[1] })
```

`sheet.rules` is then the layer statement and `@layer umber-components{.umber-d940h0{padding:var(--umber-space-1);}}`.

When you give an engine a cache, its `hasLayers`, `hasBaseClass`, `hasPruning`, `hasColorFallbacks`, `hasScope`, `suffix` and `hasLabels` come from the cache. The engine takes the `prefix` of the cache for its variable names too, so give only the cache. Giving the engine a `prefix` as well is allowed only if it is the same one: a different one throws a `TypeError` that names both prefixes.

## The engine of another cache

`engine.withCache(cache)` is the engine of the same theme over another cache: the engine itself for its own cache, else one made on the first call and kept while the cache lives. It keeps the token options of the engine; its prefix is the cache's, for classes and variables alike. The two share one base theme: `setTheme` of either is the base of both. From `packages/core/src/engine/createEngine.withCache.test.ts`:

```ts
import { createCache, createEngine, createMemorySheet } from '@umber-style/core'

const theme = { palette: { primary: '#0000ff', accent: '#ff0000' }, space: [0, 4, 8] }
const engine = createEngine(theme, {
  cache: createCache({ prefix: 'css', sheet: createMemorySheet() }),
})
const frame = createCache({ prefix: 'frame', sheet: createMemorySheet() })
const derived = engine.withCache(frame)
const name = derived.css({ color: derived.refs.palette.primary })
derived.declareRoot(theme)
```

`name` starts with `frame-`, its rule is `color:var(--frame-palette-primary)`, the root rule declares `--frame-palette-primary:#0000ff`, and the first cache has no rule. This is what a `CacheProvider` of a binding uses.

A sheet entry belongs to the cache that made it. Given to another cache (`cssIn('overrides', entry)`, `css(entry, ...)`), its style is written there, under a class of that cache: `cache.adoptEntry(entry)` is that cache's entry for it, made once. `engine.adoptSheet(entries)` does it for each entry of a sheet, and `findEntryCache(values)` is the cache that made the first entry among `values`.

## An engine with no theme yet

`createLazyEngine` makes an engine that takes its theme later, from `setTheme(theme)` or from the first `themeClass(theme)` call. The bindings use it for their default style:

```ts
import { createLazyEngine } from '@umber-style/core'

const theme = { palette: { primary: '#1b5fd1' } }

const engine = createLazyEngine<typeof theme>({ prefix: 'umber' })
const before = engine.hasTheme // false
engine.setTheme(theme)
const class1 = engine.css({ color: engine.refs.palette.primary }) // 'umber-n8ncc0'
```

`createLazyEngine` without a type argument types the theme as the `Theme` interface, which you declare once: see [Themes](themes.md). `setTheme` with the same object does nothing; with another object it replaces the base theme. Reading `refs` before there is a theme throws.

## What an engine has

| Member                                            | What it does                                                                                                                       |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `cache`                                           | The cache                                                                                                                          |
| `hasTheme`, `baseTheme`                           | Whether there is a base theme, and what it is: given, or adopted from the first `themeClass` or provider                           |
| `givenTheme`                                      | The base theme given on purpose (`createEngine(theme)`, `setTheme`), or undefined: what a binding reads where no provider is above |
| `refs`                                            | The base theme as references. Throws before there is a theme                                                                       |
| `setTheme(theme)`                                 | Gives the engine its base theme, on purpose                                                                                        |
| `adoptTheme(theme)`                               | Gives the engine a base theme for its shape when it has none, not as a given one: what the first provider does                     |
| `createThemeView(realTheme)`                      | The view of a real theme: references for tokens, real values for the rest. Made once for each theme object                         |
| `css(...values)`                                  | One class for style objects, sheet entries and class names the cache made                                                          |
| `themeClass(theme, colorScheme?)`                 | The theme class string: theme class, boundary marker and scheme marker                                                             |
| `themeId(theme, colorScheme?)`                    | The theme class alone, which rules and style elements are keyed by                                                                 |
| `findThemeIds(theme)`                             | The theme classes already made for a theme object, without making any                                                              |
| `when(theme, colorScheme?)`, `whenScheme(scheme)` | Keys for [theme conditions](theme-conditions.md)                                                                                   |
| `scopeClass()`                                    | The class of the `display: contents` wrapper a provider renders, made once                                                         |
| `createSheet(styles)`                             | The entries of an object of styles, or a sheet for a function of the theme, as above                                               |
| `createStyler(options, styles, inherited?)`       | What every web `styled` shares: the label, the style list, the base and props classes and the class memo                           |
| `keyframes(steps, options?)`                      | Registers an animation and returns its name; the same as `keyframes` of the core, typed by the theme                               |
| `insertKeyframes(name)`                           | Writes the `@keyframes` rule of a name now, for a use the engine cannot see in a class                                             |
| `insertGlobal(styles, theme?)`                    | Writes global styles into the `global` layer and returns the function that releases them                                           |
| `resolveGlobal(styles, theme?)`                   | The sets of rules of global styles, `{ id, rules, animations }`, without writing them                                              |

## A value that composes

A helper or a plugin's package can make a value that joins with what the element already has, where a later class
would replace it. `markValue` takes it as a fourth argument, with two optional functions:

- `finish(merged)` is given the merged style that holds the value, and returns the style that is compiled in its
  place. The merged style is what the cache keeps for the class, so a class name read back composes again.
- `carry(earlier)` is for a class that goes over other classes of the element: a `style` or `className` given to a
  styled component, and a style that reads props. It is given what those classes compile to, merged, and returns the
  style to put in front of its own. The styles of one list need no `carry`: `finish` sees them all.

This value adds a name to the `fontFamily` list of its element:

```ts
import { markValue, type StyleObject } from '@umber-style/core'

function add(name: string): StyleObject {
  const key = `--add-${name}`
  const value = markValue('add', { name }, undefined, {
    carry: ({ fontFamily }) => (fontFamily === undefined ? {} : { fontFamily }),
    finish: ({ [key]: _value, fontFamily, ...rest }) => ({
      ...rest,
      fontFamily: fontFamily === undefined ? name : `${String(fontFamily)}, ${name}`,
    }),
  })
  return { [key]: value as never }
}
```

`css({ fontFamily: 'A' }, add('b'))` is written as `font-family:A, b;`, and so is `add('b')` given as `style` to a
component whose own style has `fontFamily: 'A'`.

Put the value at the top level of a style, as above. Inside a nested block (`'&:hover'`, a media query) it is not
composed, and the development checks say so. A value that has something to write in a nested block writes it from
`finish`, which is given the whole style.

Give each value a key of its own, as above, so that two of them in one element both stay. What the two functions do
must follow from the mark and the values of the marked value: classes are named and remembered by those. Neither
function may change the style it is given. Each value's `finish` is called, on what the one before it gave.

Only classes are composed: not global styles, `keyframes`, or the styles of React Native.

The third argument of `markValue` is a handler: a plugin of the value's own, which is asked when no configured plugin
reads the mark. A handler that does something in the browser beyond the text it returns sets `hasBrowserEffect: true`.
A [build plugin](vite.md#what-stays-at-run-time) then leaves a base that is a function and holds the value to the
browser.

A server component runs no code in the browser, so such a handler also gives `browserEffect` under the `react-server`
condition: a client component, which the server build of `@umber-style/react` renders after each element of a
`styled` component whose styles hold the value, and which starts the effect there. The core only carries it, and no
other binding reads it. `on('enter')` of [`@umber-style/motion`](motion.md#enter) gives one.

## Everything `@umber-style/core` exports

Every value the entry exports is in this table, once (`index.test.ts` of the core compares the table with the entry).

<!-- readme:core-api start -->

| Export                                                              | What it is                                                                                                                                                                                           |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createEngine`, `createLazyEngine`, `NO_THEME_MESSAGE`              | The engine, the engine without a theme, and the error text of "no theme yet"                                                                                                                         |
| `createCache`, `createMemorySheet`, `createDomSheet`, `RULE_LAYERS` | The cache and its two sheets, and `['theme', 'global', 'components', 'overrides']`                                                                                                                   |
| `createStyleTag`, `extractPageStyles`, `extractPageStyleParts`      | The `<style>` element of a cache, and the CSS of one page (in one piece or in two parts)                                                                                                             |
| `findMissingStyles`, `findMissingPaths`, `isDevelopment`            | The development checks: the classes and variables of a page that have no rule or no value, the paths of token options that a theme does not have, and whether the build is a development one         |
| `add`, `subtract`, `multiply`, `divide`, `negate`                   | Arithmetic on tokens, and on the values of `useStyleValue`                                                                                                                                           |
| `rem`                                                               | `rem(14)`: a number as a length in `rem`, `'14rem'`; the same name in the bindings, where React Native gives the number of pixels. Several values give an array                                      |
| `px`                                                                | `px(4)`: a number as a length in `px`, `'4px'`; the same name in the bindings, where React Native gives the number. Several values give an array                                                     |
| `ms`                                                                | `ms(200)`: a number as a duration, `'200ms'`; the same name in the bindings, where React Native gives the number. Several values give an array                                                       |
| `em`                                                                | `em(-0.05)`: a number as a length in `em`, `'-0.05em'`, in the bindings too (on React Native a styled component reads it against the font size). Several values give an array                        |
| `s`                                                                 | `s(0.2)`: a number as a duration in seconds, `'0.2s'`; the same name in the bindings, where React Native gives the milliseconds, 200. Several values give an array                                   |
| `deg`                                                               | `deg(45)`: a number as an angle in degrees, `'45deg'`, in the bindings too (a rotation in a transform takes it). Several values give an array                                                        |
| `turn`                                                              | `turn(0.25)`: a number as an angle in turns, `'0.25turn'`; the same name in the bindings, where React Native gives the degrees, `'90deg'`. Several values give an array                              |
| `alpha`, `isAlphaColor`                                             | A colour at an opacity, and the test for its result                                                                                                                                                  |
| `at`                                                                | `{ [key]: style }` typed to spread into a web style: see [Typed styles](typed-styles.md)                                                                                                             |
| `isLiveValue`                                                       | The test for a value of `useStyleValue` (see [Writing styles](writing-styles.md#a-value-that-changes-without-a-render))                                                                              |
| `isSheetEntry`, `findEntryCache`, `isThemedSheet`                   | The test for a sheet entry, the cache that made the first entry among values, and the test for a sheet made from a function                                                                          |
| `mergeStyles`, `compileRules`, `readLabel`, `DEFAULT_SCOPING`       | The serializer: merge style objects, compile one to rules (scoped as `DEFAULT_SCOPING` says unless given another scoping), read its label                                                            |
| `markValue`                                                         | A value that only the plugins of `configure({ plugins })` read, carried through to them with each of its values as text: `dir()` of `@umber-style/rtl` is one. See [Right to left](right-to-left.md) |
| `state`, `readState`, `STATE_SELECTORS`                             | The [state keys](writing-styles.md#interaction-states): the key of a state, the state a key names, and the selector each state is written as on the web                                              |
| `createTokens`, `mergeDeep`                                         | Turn a theme into references and declarations, and merge a partial theme over a theme                                                                                                                |
| `defineTheme`                                                       | Write the modes of a theme into its `$modes`, from the marks below and from the `$modes` you wrote, and give back plain data: see [Tokens](tokens.md#modes-in-the-theme)                             |
| `variable`, `fallback`, `val`, `asIs`                               | Mark an object of a theme with a token mode, for `defineTheme` to read: see [Tokens](tokens.md#definetheme-and-the-marks)                                                                            |
| `keyframes`, `globalStyles`                                         | An animation's name and a handle of global styles: see [Animations and global styles](animations-and-global-styles.md)                                                                               |
| `setNonceSource`                                                    | Register where the nonce of a request comes from, for the style elements of the server components build of React (see [Server rendering](server-rendering.md#content-security-policy))               |
| `themeScript`                                                       | The text of the inline script that puts the stored theme name on `<html>` before the first paint: see [The root theme and switching](root-theme.md#applying-the-stored-choice-themescript)           |
| `themeAttributes`                                                   | The attributes of `<html>` for a server that knows the theme choices of the request (`ThemeChoices`)                                                                                                 |

<!-- readme:core-api end -->

`@umber-style/core/internal` is a second entry that holds what the bindings and the other packages of the family share with the engine (the parts of `styled`, of the providers, of theme conditions, of `useStyleValue` and of server rendering). It is not for apps, and it makes no promise of stability between releases.

Types include `Engine`, `EngineOptions`, `BindingOptions`, `Cache`, `CacheOptions`, `Sheet`, `SheetEntry`, `Styler`, `StylerOptions`, `Theme`, `ThemeKey`, `SchemeKey`, `SchemeName`, `ColorScheme`, `TokenMode`, `TokenOptions`, `Tokens`, `DeepPartial`, `RegisteredSyntax`, `AlphaColor`, `WebStyleObject`, `WebProperties`, `WebNested`, `NestedKey`, `StyleObject`, `StyleInput`, `StyleFunction`, `StyleResult`, `SheetStyles`, `SheetInput`, `SheetEntries`, `ThemedSheet`, `ObjectSheet`, `ClassOptions`, `KeyframesInput`, `KeyframesOptions`, `KeyframesStep`, `KeyframesSteps`, `GlobalStyles`, `GlobalStylesInput`, `GlobalInput`, `GlobalStyleObject`, `GlobalStyleValue`, `AtRuleDescriptors`, `GlobalRules`, `LiveValue`, `StyleTagOptions` and `PageStyleOptions`. Every option is in [Options reference](options.md).

## Limits

- `engine.css` returns a class name but does not put it anywhere: apply it to an element yourself.
- Classes are never removed from a cache. Global rules are, when the function that `insertGlobal` returned is called and nothing else holds them.
- The core was run in Node and in jsdom. It was not run in a worker or in a real browser by the tests, apart from the browser tests of the core and the iframe test of the React binding.
- A cache watches the children of the `<head>` and the `<body>` of its document; a style element added deeper is not read.
