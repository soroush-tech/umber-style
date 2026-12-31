# Linting

After this page you can lint an app that uses UmberStyle with ESLint or oxlint, choose between the `recommended` and `strict` configs, and know what each of the thirteen rules reports, why, and what to write instead.

The engine warns in development about a few mistakes (a number with no unit in a theme, the deprecated `lengthKeys` and `timeKeys`), and the pages of these docs call a few patterns costly (a `styled` component made in a render, a live value read where the engine cannot see the element, a layout property in an animation). Those warnings are text in a console, and those pages are read once. `@umber-style/eslint-plugin` says the same where the code is written: in the editor, and in CI before a build that runs no development check.

It is one set of rules for both tools, written once against the ESLint rule API, with no dependency. The rules match what is imported from `react-umber`, `vue-umber`, `react-native-umber`, `react-hybrid-umber`, `umber-style/<platform>` and `@umber-style/*` only: a `styled` of another package is left alone.

```sh
pnpm add -D @umber-style/eslint-plugin
```

Install the tool you lint with too: `eslint` 10 or `oxlint` 1.97 and later (both are optional peer dependencies of the plugin).

Every example on this page is a string of `packages/eslint-plugin/src/linting.docs.test.ts`, which lints it with the rule and the config it names: the first example of a rule is reported by that rule and by no other, the second is not reported by any rule. The same test reads this page and fails when a fenced example of it is not one of its strings, so an example cannot change here and stay unchecked. The `eslint.config.js` that has `recommended` is the one of the test `packages/umber-style/readme-examples/eslint-plugin.test.ts`. The imports are from `@umber-style/*`; the rules read the umbrella packages in the same way.

## The two configs

`recommended` has the eleven rules that are right for almost every app: the rules of the theme, of cost at run time and of correctness. `strict` is `recommended` and two rules that cost more attention, because each has a place where the code they report is right: `prefer-style-value` and `no-inline-style`.

<!-- readme:linting-rules start -->

| Rule                                                                | What it reports                                                                                                                                                                                                            | Set           |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| [`prefer-unit-helpers`](#prefer-unit-helpers)                       | A length or a duration as text in a theme (`'4px'`, `'1.5rem'`, `'-0.05em'`, `'150ms'`, `'0.2s'`); the fix writes the helper of the unit (`px(4)`, `rem(1.5)`, `em(-0.05)`, `ms(150)`, `s(0.2)`) and adds the import       | `recommended` |
| [`no-bare-theme-length`](#no-bare-theme-length)                     | A number with no unit under `space`, `sizes`, `radii`, `fontSizes`, `borderWidths` or `motion.duration` of a theme (`0` is allowed); a suggestion wraps it in `px()` or `ms()`                                             | `recommended` |
| [`no-deprecated-options`](#no-deprecated-options)                   | `lengthKeys` or `timeKeys` given to `createStyle` or `configure`: both are removed in 1.0                                                                                                                                  | `recommended` |
| [`no-deprecated-imports`](#no-deprecated-imports)                   | An import of a deprecated entry (`@umber-style/react/next`); the fix writes the import of its replacement                                                                                                                  | `recommended` |
| [`hybrid-transform`](#hybrid-transform)                             | The function of `useTransformValue` from `@umber-style/motion/react-hybrid` with no `'worklet'` directive (the fix adds it), a `.value` read in it, or a call in it that is not `get()`, `Math.*` or a worklet of the file | `recommended` |
| [`no-token-arithmetic`](#no-token-arithmetic)                       | Arithmetic on a theme token in a style function (`theme.space[1] * 2`, `-theme.space[2]`), which is `NaN` on the web; a suggestion writes `multiply()`, `divide()`, `subtract()`, `add()` or `negate()`                    | `recommended` |
| [`no-em-in-native-sheet`](#no-em-in-native-sheet)                   | A length in `em` (`em()` or `'1em'`) in a style sheet of React Native or of the hybrid entry, where there is no font size to read it against                                                                               | `recommended` |
| [`configure-in-own-file`](#configure-in-own-file)                   | `compiled()` of `@umber-style/vite-react/runtime`, `@umber-style/vite-vue/runtime` or `@umber-style/turbopack-next/runtime` in a file that mounts the app, which stops the build                                           | `recommended` |
| [`no-styled-in-render`](#no-styled-in-render)                       | `styled`, `css`, `keyframes` or `StyleSheet.create` called inside a component or a hook (`useMemo` is allowed)                                                                                                             | `recommended` |
| [`no-live-value-on-plain-element`](#no-live-value-on-plain-element) | A `useStyleValue` value read in `apply()` or in the `css()` class of a plain element                                                                                                                                       | `recommended` |
| [`no-layout-animation`](#no-layout-animation)                       | `keyframes`, `transition({ property })` or a `transition` of a style that animates `top`, `left`, `width`, `margin`, `padding` and the other layout properties                                                             | `recommended` |
| [`prefer-style-value`](#prefer-style-value)                         | A value from props or state in the `style` object of a styled component of the file                                                                                                                                        | `strict`      |
| [`no-inline-style`](#no-inline-style)                               | A `style` attribute on a plain element of JSX (`<div style={...}>`)                                                                                                                                                        | `strict`      |

<!-- readme:linting-rules end -->

In ESLint a rule is `umber-style/<name>`; in oxlint it is the same id.

## Set-up in ESLint

The plugin is a flat-config plugin. `configs.recommended` and `configs.strict` register it under the name `umber-style` and turn their rules on as errors:

```js
// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [umberStyle.configs.recommended]
```

For `strict`:

```js
// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [umberStyle.configs.strict]
```

A rule is turned off, or given another level, by a config after the plugin's:

```js
// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { rules: { 'umber-style/no-layout-animation': 'off' } },
]
```

Files of TypeScript and JSX are linted with the parser your config already has for them: the rules read the syntax tree and ask for nothing else.

## Set-up in oxlint

The preset loads the plugin as a JS plugin by its package name, with the rules of `recommended`. oxlint takes a path in `extends`, not a package name, so the path goes into `node_modules`:

```json
{
  "extends": ["./node_modules/@umber-style/eslint-plugin/dist/oxlint.json"]
}
```

The preset has no `strict`. Add its two rules by hand, in `rules` of your own `.oxlintrc.json`:

```json
{
  "extends": ["./node_modules/@umber-style/eslint-plugin/dist/oxlint.json"],
  "rules": {
    "umber-style/prefer-style-value": "error",
    "umber-style/no-inline-style": "error"
  }
}
```

oxlint's JS plugins are in alpha and are not subject to semver: pin the `oxlint` version you have tried.

## Settings

The rules match what is imported from `react-umber`, `vue-umber`, `react-native-umber`, `react-hybrid-umber`, their subpaths, `umber-style/<platform>/*` and `@umber-style/*`. A library that re-exports UmberStyle, or a module of your own that does, is not one of them, so a file that imports `styled` and `transition` from it gets no finding. The `sources` setting lists more modules to treat as UmberStyle, and every rule that reads an import (all but `no-deprecated-imports` and `no-inline-style`) sees an import from a listed one as it sees one from `@umber-style/*` (a library can build the list into [a plugin of its own](#a-plugin-for-a-library)):

```js
// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { settings: { 'umber-style': { sources: ['@gild-ui/react', '@gild-ui/react/motion'] } } },
]
```

In oxlint the same setting goes in `settings` of `.oxlintrc.json`:

```json
{
  "extends": ["./node_modules/@umber-style/eslint-plugin/dist/oxlint.json"],
  "settings": { "umber-style": { "sources": ["@gild-ui/react", "@gild-ui/react/motion"] } }
}
```

Put `settings` in the `.oxlintrc.json` that oxlint is run with. oxlint 1.98 and 1.99 do not pass the `settings` of a config named in `extends` to a JS plugin, so `sources` in a shared config that an app extends is ignored, with no warning, and the rules match their own packages only. The shared config can keep the rules; each app writes `settings` in its own file.

`sources` is an array of strings. Each is compared with the module specifier of the import, as it is written there:

- A package name or a subpath matches exactly: `@gild-ui/react` is not `@gild-ui/react/motion`.
- A local module is its specifier as written: `./engine/styleEngine` does not match `../engine/styleEngine`, which is another specifier.
- A glob has `*` for any text inside one segment of the path and `**` for any text across segments: `@gild-ui/*` matches `@gild-ui/react` and not `@gild-ui/react/motion`, and `**/engine/styleEngine` matches `./engine/styleEngine` and `../../engine/styleEngine`.

A local module is how a library imports its own re-export of UmberStyle: the rules do not follow the file, so the module is listed instead.

```js
// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { settings: { 'umber-style': { sources: ['**/engine/styleEngine'] } } },
]
```

`no-em-in-native-sheet` reads a listed module as React Native when its specifier ends in `react-native` or `react-hybrid` (`@gild-ui/react-native`) or is `react-native-umber` or `react-hybrid-umber`, and as the web otherwise.

A setting of another shape (not an array, or an entry that is not a string) is ignored, with no error: the rules then match their own packages only. `no-deprecated-imports` keeps its own list of deprecated entries, which a source does not add to.

The `realParts` setting is for `no-token-arithmetic`. A style function reads `breakpoints` and `components` as real values (they are `asIs` by default), so arithmetic on them is not reported. A theme that marks another top-level part `asIs` (or `val`) has real values there too, and the rule, which reads no types, does not know it: list the part, and arithmetic on it is left alone. A part that is not listed is reported as before.

```js
// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { settings: { 'umber-style': { realParts: ['transitions'] } } },
]
```

The setting is an array of strings, each the name of a top-level part of the theme (`transitions` for `theme.transitions.fast`), and it goes in `settings` of `.oxlintrc.json` in oxlint, in the file oxlint is run with, as `sources` does. Another shape is ignored, with no error.

## A plugin for a library

A library that re-exports UmberStyle can publish these rules as its own plugin, so that its users list no `sources`. `createPlugin({ name, sources })` returns a plugin with the same rules and the two configs, under `name`, with `sources` built in. `sources` is written as the [`sources` setting](#settings) is. UmberStyle's own packages stay matched, so an app that imports from the library and from UmberStyle needs the library's plugin only.

The library publishes a package of its own, which depends on `@umber-style/eslint-plugin`:

```json
{
  "name": "@gild-ui/eslint-plugin",
  "type": "module",
  "exports": { ".": "./index.js", "./oxlint.json": "./oxlint.json" },
  "files": ["index.js", "oxlint.json"],
  "dependencies": { "@umber-style/eslint-plugin": "^0.27.0" }
}
```

Its entry is the plugin:

```js
// index.js
import { createPlugin } from '@umber-style/eslint-plugin'

export default createPlugin({ name: 'gild', sources: ['@gild-ui/**'] })
```

oxlint loads a plugin from a JSON preset that names the package, so the library ships one. `configs.recommended.rules` already holds the rules by `gild/<rule>`, so a script run before the package is published writes the preset, and no list of rules is kept by hand:

```js
// write-oxlint.js
import { writeFileSync } from 'node:fs'
import gild from './index.js'

const preset = {
  jsPlugins: [{ name: 'gild', specifier: '@gild-ui/eslint-plugin' }],
  rules: gild.configs.recommended.rules,
}
writeFileSync(new URL('oxlint.json', import.meta.url), JSON.stringify(preset, null, 2))
```

A user of the library installs `@gild-ui/eslint-plugin` and writes no settings. In ESLint:

```js
// eslint.config.js
import gild from '@gild-ui/eslint-plugin'

export default [gild.configs.recommended]
```

In oxlint:

```json
{
  "extends": ["./node_modules/@gild-ui/eslint-plugin/oxlint.json"]
}
```

A rule is then `gild/<name>` in both tools, for example `gild/no-layout-animation`. `gild.configs.strict` adds `gild/prefer-style-value` and `gild/no-inline-style`; an app on oxlint adds those two to its own `rules`.

Turn on one of the two plugins, not both: the library's plugin already matches what `umber-style` matches, so an app with both gets every finding twice. An app that had the `umber-style` preset replaces it with the library's. `settings['umber-style']` is still read by the library's plugin: its `sources` add to the built-in ones, and [`realParts`](#settings) works as it does here.

## The rules of the theme

### `prefer-unit-helpers`

In `recommended`.

**Catches** a length or a duration written as text in a theme: `'4px'`, `'1.5rem'`, `'-0.05em'`, `'150ms'`, `'0.2s'`, at any depth and under any key of an object given to `createStyle`, `configure` (`serverTheme`) or a provider's `theme`. A value with more than one number (`'4px 8px'`), a percentage, an angle (`'45deg'`, `'0.25turn'`: neither a length nor a duration) and a template literal are not matched.

**Why.** A helper writes the same text on the web and says its unit to the types of shared code, which take it for a length or a duration where a string written by hand is an error. On React Native `px()`, `rem()`, `ms()` and `s()` are numbers, and `em()` stays text in the theme, with a type of its own, until a styled component reads it against the font size. See [Units in a theme](tokens.md#units-in-a-theme-px-rem-and-ms).

**Fix.** The rule fixes it, and keeps the unit that was written: `'4px'` is `px(4)`, `'1.5rem'` is `rem(1.5)`, `'-0.05em'` is `em(-0.05)`, `'150ms'` is `ms(150)` and `'2.02s'` is `s(2.02)`. The import is added to the one from UmberStyle that the file already has.

```js
import { createStyle } from '@umber-style/react'

const theme = {
  space: ['4px', '8px'],
  letterSpacings: { tight: '-0.05em' },
  motion: { duration: { fast: '150ms', slow: '2.02s' } },
}
export const style = createStyle(theme)
```

The fix of the code above:

```js
import { createStyle, px, em, ms, s } from '@umber-style/react'

const theme = {
  space: [px(4), px(8)],
  letterSpacings: { tight: em(-0.05) },
  motion: { duration: { fast: ms(150), slow: s(2.02) } },
}
export const style = createStyle(theme)
```

### `no-bare-theme-length`

In `recommended`.

**Catches** a number with no unit under `space`, `sizes`, `radii`, `fontSizes` or `borderWidths` of a theme, at any depth, and under `motion.duration`. `0` is allowed: it is the same with or without a unit.

**Why.** The engine gives such a number `px` (or `ms`) from the default `lengthKeys` and `timeKeys` and warns in development, and in 1.0 both options are gone: the unit comes from where a value is used. The rule says it before the warning, and in a build that never runs the development checks. See [Lengths and durations in a theme](themes.md#lengths-and-durations-in-a-theme).

**Suggestion.** Each report has a suggestion, not a fix, that wraps the number in `px()` (or `ms()` for a duration) and adds the import: only the author knows if a number was meant as `rem`.

```js
import { createStyle } from '@umber-style/react'

export const style = createStyle({ space: [0, 4, 8], motion: { duration: { fast: 150 } } })
```

Written with the helpers:

```js
import { createStyle, px, ms } from '@umber-style/react'

export const style = createStyle({
  space: [0, px(4), px(8)],
  motion: { duration: { fast: ms(150) } },
})
```

### `no-deprecated-options`

In `recommended`.

**Catches** the key `lengthKeys` or `timeKeys` in the options given to `createStyle` (its second argument) or `configure` (its first), as an object written there or a `const` of the file that holds it.

**Why.** Both are deprecated, warn in development, and go in 1.0. A value says its unit where it is written, so no list of keys has to say which numbers are lengths. See [Options reference](options.md).

**Fix.** None: delete the option and write the units in the theme (see `no-bare-theme-length`).

```js
import { createStyle, px } from '@umber-style/react'

export const style = createStyle({ space: [px(0), px(4)] }, { lengthKeys: ['space'] })
```

Without the option:

```js
import { createStyle, px } from '@umber-style/react'

export const style = createStyle({ space: [px(0), px(4)] })
```

## The rules of correctness

### `no-token-arithmetic`

In `recommended`.

**Catches** arithmetic on a theme token in a style function: `theme.space[1] * 2`, `theme.radii.md / 2`, `theme.space[1] - 2`, `theme.space[1] % 2`, `theme.space[1] + 2` and `-theme.space[2]`. The functions it reads are the ones an UmberStyle call takes: the function of a `styled` component, of `StyleSheet.create`, of `keyframes` and of `globalStyles`.

**Why.** On the web a style function is given the theme as references ([`ThemeRefs`](typed-styles.md#the-theme-of-a-style-function-themerefs)): each token is a string, `var(--umber-space-1)`. So `*`, `/`, `-` and `%` give `NaN`, and `+` with a number gives text that is not a length. `multiply`, `divide`, `subtract`, `add` and `negate` take a token on every platform (see [Arithmetic on tokens](tokens.md#arithmetic-on-tokens)). A token made with `em()`, `s()`, `deg()` or `turn()` is reported as one made with `px()` is; `multiply`, `divide` and `negate` keep its unit.

**Suggestion.** Each report has a suggestion, not a fix, that writes the call and adds the import: `T * n` is `multiply(T, n)`, `T / n` is `divide(T, n)`, `a - b` is `subtract(a, b)`, `T + n` is `add(T, n)` and `-T` is `negate(T)`. There is none for `%` (no helper is a remainder), nor where a helper cannot take the operands (`T * T`, `n / T`).

```js
import { styled } from '@umber-style/react'

export const Box = styled('div')(({ theme }) => ({ padding: theme.space[1] * 2 }))
```

With the suggestion applied:

```js
import { styled, multiply } from '@umber-style/react'

export const Box = styled('div')(({ theme }) => ({ padding: multiply(theme.space[1], 2) }))
```

### `no-em-in-native-sheet`

In `recommended`.

**Catches** a length in `em`, as `em()` or as text (`'-0.05em'`), in `StyleSheet.create`, `css()` (also in its template), `useStyle` and `apply()`, where the call is imported from `@umber-style/react-native` or `@umber-style/react-hybrid`, or from a path of an umbrella package for one of them. A `const` of the file that is given to one of these calls is read too. A sheet of a web entry is not reported, and neither is a `web` part.

**Why.** An em is relative to the font size of the element it is on, and a style sheet on React Native is made before any element exists. The value is left out, with a warning in development. React Native's own types cannot refuse it under every key (sizes, margins, paddings, gaps, radii, translations and colors among them).

**Fix.** None: move the style into a styled component, where the em is read against the element's font size.

```js
import { StyleSheet, em } from '@umber-style/react-hybrid'

export const sheet = StyleSheet.create({ title: { fontSize: 20, letterSpacing: em(-0.05) } })
```

In a styled component:

```js
import { styled, em } from '@umber-style/react-hybrid'

export const Title = styled('h1')({ fontSize: 20, letterSpacing: em(-0.05) })
```

### `no-deprecated-imports`

In `recommended`.

**Catches** a module source that is a deprecated entry: `@umber-style/react/next`, in an `import` (also `import type`), an `export { } from`, an `export * from` and a dynamic `import('...')` with a string literal. The message names the entry, the release that removes it (1.0) and the replacement, `@umber-style/next`.

**Why.** The entry holds no registry any more: rendering its `StyleRegistry` throws, and 1.0 removes the entry. The rule says it in the editor and in CI, before a page renders it.

**Fix.** The source is replaced by the replacement, in the same quotes.

```js
import { StyleRegistry } from '@umber-style/react/next'
```

From the replacement:

```js
import { StyleRegistry } from '@umber-style/next'
```

### `hybrid-transform`

In `recommended`.

**Catches** the function given to `useTransformValue` of `@umber-style/motion/react-hybrid` (or of a module of the [`sources` setting](#settings)) in three cases. It does not start with the `'worklet'` directive. It reads `.value`: a hybrid value has `get()` and `set()` only. It calls something that is not `<x>.get()`, `Math.*` or a function of the same file whose body starts with `'worklet'`: that call cannot run on the UI thread of React Native, and the report says so.

**Why.** One source for the web and React Native runs the function on both. The web runs it as plain JavaScript and does not need the directive; React Native runs it as a worklet on the UI thread, where a function that is not one fails when it reads a value. The types of the entry already have no `.value`; the rule is for what a type cannot see, the directive and the calls. In development the web entry also warns once when the directive is missing.

**Fix.** The directive is added as the first statement of a function with a block body. A function with an expression body (`() => a.get() * 2`) is reported with no fix: it has no place for a directive, so write a block.

```js
import { useTransformValue } from '@umber-style/motion/react-hybrid'

export function useDouble(source) {
  return useTransformValue(() => {
    return source.value * 2
  })
}
```

As a worklet that reads with `get()`:

```js
import { useTransformValue } from '@umber-style/motion/react-hybrid'

export function useDouble(source) {
  return useTransformValue(() => {
    'worklet'
    return source.get() * 2
  })
}
```

### `configure-in-own-file`

In `recommended`.

**Catches** a file that calls `compiled()` of `@umber-style/vite-react/runtime`, `@umber-style/vite-vue/runtime` or `@umber-style/turbopack-next/runtime` and also mounts the app, in any order: `createRoot` or `hydrateRoot` of `react-dom/client`, or `mount` of an app of `createApp` or `createSSRApp` of `vue`. The report is at `compiled()`, once for the file.

**Why.** `umber()` of the [Vite plugins](vite.md) runs the module that uses `compiled()` in Node during `vite build`, and `withUmber()` of [`@umber-style/turbopack-next`](turbopack.md) during `next build`. Node has no `document`, so a module that also mounts or hydrates the app stops the build.

**Fix.** None: move `configure` to a file of its own, and import that file first in this one.

```jsx
// src/main.jsx
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'
import { createRoot } from 'react-dom/client'
import { App } from './App'

configure({ prefix: 'app', plugins: [compiled()] })
createRoot(document.getElementById('root')).render(<App />)
```

In two files:

```js
// src/setup.js
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'

configure({ prefix: 'app', plugins: [compiled()] })
```

```jsx
// src/main.jsx
import './setup'
import { createRoot } from 'react-dom/client'
import { App } from './App'

createRoot(document.getElementById('root')).render(<App />)
```

### `no-inline-style`

In `strict` only.

**Catches** a `style` attribute on a plain (lowercase) element of JSX, whatever its value: `<div style={{ width: 1 }}>`, `<span style={x}>`. The `style` prop of a styled component is the engine's own and is not reported.

**Why.** The engine never renders a `style` attribute on the web, and this is the check for the same rule in your own code. An inline style cannot use the theme, a media query or a state, and it skips the class cache. See [No inline styles](no-inline-styles.md). It is in `strict` and not in `recommended` because many apps have one place where it is right: a value from a third-party library, a one-off position.

**Fix.** None: what the style becomes (a styled component, a sheet entry, a prop) is for the author.

```js
export function Card() {
  return <div style={{ width: 240 }}>Card</div>
}
```

With a styled component:

```js
import { styled } from '@umber-style/react'

const Box = styled('div')({ width: 240 })

export function Card() {
  return <Box>Card</Box>
}
```

## The rules of cost at run time

### `no-styled-in-render`

In `recommended`.

**Catches** `styled(...)`, `styled.x(...)`, `css(...)`, `keyframes(...)` and `StyleSheet.create(...)`, as a call or as a template, made inside a function component or a hook (a function with a name that starts with a capital letter and returns JSX, or one whose name starts with `use`). A call inside `useMemo` is allowed: that is memoisation on purpose.

**Why.** A `styled` call in a render makes a new component on each render: React unmounts the old one and mounts the new one, and the DOM and the state under it go. A `css`, `keyframes` or `StyleSheet.create` there hashes and looks up again each time. A styled component is made once, at module scope (see [Writing styles](writing-styles.md)).

**Fix.** None: move the call to module scope. A value that depends on props goes in a function of props or in `style` (see `prefer-style-value`).

```js
import { styled } from '@umber-style/react'

export function Card({ children }) {
  const Box = styled('div')({ padding: 8 })
  return <Box>{children}</Box>
}
```

At module scope:

```js
import { styled } from '@umber-style/react'

const Box = styled('div')({ padding: 8 })

export function Card({ children }) {
  return <Box>{children}</Box>
}
```

### `prefer-style-value`

In `strict` only.

**Catches** a property of the object given to the `style` prop of a styled component of the file when its value comes from props or state (`<Bar style={{ width: props.width }} />`, a `useState` value, a template literal of one). A plain object in `style` is the documented default way to give a value, and it is right for a value that changes rarely: that is why the rule is in `strict`.

**Why.** Each value makes a class of its own. For a value that changes many times a second (a slider's thumb, a progress bar), `useStyleValue` writes the class once and changes a CSS variable, with no render. See [A value that changes without a render](writing-styles.md#a-value-that-changes-without-a-render) and [No inline styles](no-inline-styles.md#a-value-that-changes).

**Fix.** None: the value becomes a `useStyleValue` and its setter is called where the value changes.

```js
import { styled } from '@umber-style/react'

const Bar = styled('div')({ height: 4 })

export function Progress({ percent }) {
  return <Bar style={{ width: `${percent}%` }} />
}
```

With a live value:

```js
import { styled, useStyleValue } from '@umber-style/react'

const Bar = styled('div')({ height: 4 })

export function Progress() {
  const [width, setWidth] = useStyleValue('0%')
  return <Bar style={{ width }} onClick={() => setWidth('50%')} />
}
```

### `no-live-value-on-plain-element`

In `recommended`.

**Catches** a value of `useStyleValue` read inside `apply(...)`, or inside a `css(...)` that is the `className` of a plain element. The report is at the read of the value.

**Why.** The engine writes a live value on the elements of styled components through the CSSOM, about 0.005 ms a write. Where it cannot see the element, it keeps the value in a rule on `:root` in step, and each change makes the browser recheck every element: 6.6 ms on a page of 12,000 elements. See [A value that changes without a render](writing-styles.md#a-value-that-changes-without-a-render).

**Fix.** None: give the value to the `style` of a styled component.

```js
import { apply, useStyleValue } from '@umber-style/react'

export function Thumb() {
  const [left] = useStyleValue('10%')
  return <div {...apply({ left })} />
}
```

With a styled component:

```js
import { styled, useStyleValue } from '@umber-style/react'

const Box = styled('div')({ position: 'absolute' })

export function Thumb() {
  const [left] = useStyleValue('10%')
  return <Box style={{ left }} />
}
```

### `no-layout-animation`

In `recommended`.

**Catches** an animation or a transition of a property that changes layout: `top`, `left`, `right`, `bottom`, `inset` and `inset-*`, `width`, `height`, `min-*`, `max-*`, `margin` and `margin-*`, `padding` and `padding-*`, in camelCase or in kebab-case. It looks in the steps of `keyframes` (the object, the array and the template form), in `transition({ property })` of `@umber-style/motion`, and in a `transition` or `transitionProperty` of a style given to `styled`, `css` or `StyleSheet.create`. `transition: all` and a property that is only set (`{ top: 0 }`) are not reported, and neither is a transition with a duration of zero: it animates nothing. A `duration` of `0`, `'0s'` or `'0ms'` in `transition()`, a `transitionDuration` that is all zeros next to a `transition` or `transitionProperty`, and a `0s` or `0ms` in the entry of a shorthand (`height 0s`) leave that property alone.

**Why.** The browser lays out and paints every frame of such an animation, and marks the accessibility tree changed; `transform` and `opacity` can run on the compositor. See [Motion](motion.md#transition-and-transitions) and [Animations and global styles](animations-and-global-styles.md).

**Fix.** None: a layout animation and its `transform` form are not the same motion in every case. Animate `translate` or `scale` instead. For a size that pushes content (a push sidebar, a collapse), which no `transform` changes, transition the grid tracks of the parent: `grid-template-columns`, or `grid-template-rows` from `0fr` to `1fr` (see [A size that pushes content](motion.md#a-size-that-pushes-content)). The rule does not report it.

**On React Native.** In a file whose name has a `.native.` part (`Sidebar.native.tsx`) the message names the cost there: React Native lays out on every frame, and the fix is the same, a `transform`. Any other file gets the message of the web, which says the browser lays out and paints.

**Option `allow`.** For a layout transition that neither a `transform` nor the grid tracks can do. A list of properties, in camelCase or in kebab-case, is not reported (`minWidth` and `min-width` are the same entry; `margin` does not allow `margin-left`):

```js
// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { rules: { 'umber-style/no-layout-animation': ['error', { allow: ['height', 'width'] }] } },
]
```

oxlint takes the same option in `rules`: `"umber-style/no-layout-animation": ["error", { "allow": ["height", "width"] }]`.

```js
import { keyframes } from '@umber-style/react'

export const slide = keyframes({ from: { left: 0 }, to: { left: 200 } })
```

With `transform`:

```js
import { keyframes } from '@umber-style/react'

export const slide = keyframes({
  from: { transform: 'translateX(0)' },
  to: { transform: 'translateX(200px)' },
})
```

## Limits

<!-- readme:linting-limits start -->

- Needs the tool it runs in: `eslint` 10 or `oxlint` 1.97 and later, both optional peer dependencies. oxlint's JS plugins are in alpha and not subject to semver.
- The rules read one file's syntax and no types. A theme or a style is found where it is written in the call, or in a `const` of the same file given to it; a value that comes from another file, is built by a function, is a `let` or is spread is not followed, and no report is made for what is not seen.
- The oxlint preset has the rules of `recommended`; for `strict`, add `umber-style/prefer-style-value` and `umber-style/no-inline-style` to `rules` of your own config.
- A fix that adds an import can overlap another fix of the same file, so one pass may apply one of them: ESLint repeats its passes, and oxlint needs `--fix` run twice (see [Set-up in oxlint](#set-up-in-oxlint)).
- A suggestion (`no-bare-theme-length`, `no-token-arithmetic`) is applied by choosing it in an editor, and the tests of the suggestions run under ESLint: whether oxlint offers them was not observed.

<!-- readme:linting-limits end -->

- Only imports from the packages of the platforms, `umber-style/<platform>/*`, `@umber-style/*` and the modules listed in the `sources` setting (or built into a plugin of `createPlugin`) are matched: a `styled` renamed through a wrapper of your own, or re-exported from another file, is not seen unless the module that holds the re-export is listed. A source is compared with the specifier as written in the import, so one local module imported by two paths needs a glob or two entries, and the rules do not follow the file's own re-exports.
- In oxlint, `settings` written in a config that the run reaches through `extends` does not reach the plugin (observed with oxlint 1.98 on 2026-12-21 and 1.99 on 2026-12-22, a shared config with `sources` against the same setting in the app's own file): write `sources` in the `.oxlintrc.json` oxlint runs with. A later oxlint may pass it on.
- `prefer-style-value` reads the `style` of a styled component made in the same file, with an object written there; a component of another file may be anything, and a plain element's `style` is React's own. `no-live-value-on-plain-element` follows the variable of a `useStyleValue` of the same file, and judges a `css()` by where it lands: one kept in a variable is left alone.
- `no-token-arithmetic` reads the theme through the parameter of a style function given to an UmberStyle call (`({ theme })` or `(props)` for `styled`, the first parameter for `StyleSheet.create`, `keyframes` and `globalStyles`). A function that is not given to one of them, or a theme read through another name, is not a style function to it.
- `no-layout-animation` does not report `all` (the default of `transition()`, which animates whatever changes), `animation()` of motion (the keyframes it names are checked where `keyframes` is called), a property or a duration from an expression, or a keyframes object that is a `let`, from another file or from a function with a block body. A zero duration is read where it is written as `0`, `'0s'` or `'0ms'` (`ms(0)` and a `const` are not), and `transitionDuration` is read in a style object, not in a template. A property built by an expression is not seen, so the web copy and the React Native copy of one component can be reported differently (one writes `height` plainly, the other builds it): the message depends on the file name, and what is reported on what is written.
- `hybrid-transform` reads the function written in place as the argument of `useTransformValue`, not one passed by name, and a worklet of the same file by the name it is called with: a function from another file is not known to be a worklet, so a call to it is reported. A hybrid value is told from another object by name only: any `.value` in the function is reported.
- `no-em-in-native-sheet` reads one file. A theme token that holds an em (`theme.letterSpacings.tight`), a style from another file, and `StyleSheet` or `css` taken from the result of `createStyle` are not seen. A module of the `sources` setting is read as React Native only when its specifier ends in `react-native` or `react-hybrid`. It reads the import, not the file: a `.web.` file that imports from the hybrid entry is reported too.
- `prefer-unit-helpers` does not read a string built by code (a template literal), and does not match a value of several numbers (`'4px 8px'`) or `calc()`.
- `configure-in-own-file` reads one file: `compiled` passed on by a module of your own, and `react-dom/client` loaded by `import()`, are not seen, and a `createRoot` or `hydrateRoot` inside a function that the module never calls is reported too. It does not report other reads of `window` or `document` that stop the build, and the `sources` setting does not change what it matches.
- The examples above are one file each and the rules were tried on them and on the tests of the package, not on a large app: a pattern the tests do not hold may be reported or missed in ways this page does not list.
