# Linting

After this page you can lint an app that uses UmberStyle with ESLint or oxlint, choose between the `recommended` and `strict` configs, and know what each of the thirteen rules reports, why, and what to write instead.

The engine warns in development about a few mistakes (a number with no unit in a theme, the deprecated `lengthKeys` and `timeKeys`), and the pages of these docs call a few patterns costly (a `styled` component made in a render, a live value read where the engine cannot see the element, a layout property in an animation). Those warnings are text in a console, and those pages are read once. `@umber-style/eslint-plugin` says the same where the code is written: in the editor, and in CI before a build that runs no development check.

It is one set of rules for both tools, written once against the ESLint rule API, with no dependency. The rules match what is imported from `react-umber`, `vue-umber`, `react-native-umber`, `react-hybrid-umber`, `umber-style/<platform>` and `@umber-style/*` only: a `styled` of another package is left alone.

```sh
pnpm add -D @umber-style/eslint-plugin
```

Install the tool you lint with too: `eslint` 10 or `oxlint` 1.97 and later (both are optional peer dependencies of the plugin).

Every example on this page and on [the page of the rules](../packages/eslint-plugin/src/rules.docs.md) is a string of `packages/eslint-plugin/src/linting.docs.test.ts`, which lints it with the rule and the config it names: the first example of a rule is reported by that rule and by no other, the second is not reported by any rule. The same test reads both pages and fails when a fenced example of them is not one of its strings, so an example cannot change and stay unchecked. The `eslint.config.js` that has `recommended` is the one of the test `packages/umber-style/readme-examples/eslint-plugin.test.ts`. The imports are from `@umber-style/*`; the rules read the umbrella packages in the same way.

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

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#prefer-unit-helpers).

**Why.** A helper writes the same text on the web and says its unit to the types of shared code, which take it for a length or a duration where a string written by hand is an error. On React Native `px()`, `rem()`, `ms()` and `s()` are numbers, and `em()` stays text in the theme, with a type of its own, until a styled component reads it against the font size. See [Units in a theme](tokens.md#units-in-a-theme-px-rem-and-ms).

### `no-bare-theme-length`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#no-bare-theme-length).

**Why.** The engine gives such a number `px` (or `ms`) from the default `lengthKeys` and `timeKeys` and warns in development, and in 1.0 both options are gone: the unit comes from where a value is used. The rule says it before the warning, and in a build that never runs the development checks. See [Lengths and durations in a theme](themes.md#lengths-and-durations-in-a-theme).

### `no-deprecated-options`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#no-deprecated-options).

**Why.** Both are deprecated, warn in development, and go in 1.0. A value says its unit where it is written, so no list of keys has to say which numbers are lengths. See [Options reference](options.md).

## The rules of correctness

### `no-token-arithmetic`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#no-token-arithmetic).

**Why.** On the web a style function is given the theme as references ([`ThemeRefs`](typed-styles.md#the-theme-of-a-style-function-themerefs)): each token is a string, `var(--umber-space-1)`. So `*`, `/`, `-` and `%` give `NaN`, and `+` with a number gives text that is not a length. `multiply`, `divide`, `subtract`, `add` and `negate` take a token on every platform (see [Arithmetic on tokens](tokens.md#arithmetic-on-tokens)). A token made with `em()`, `s()`, `deg()` or `turn()` is reported as one made with `px()` is; `multiply`, `divide` and `negate` keep its unit.

### `no-em-in-native-sheet`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#no-em-in-native-sheet).

**Why.** An em is relative to the font size of the element it is on, and a style sheet on React Native is made before any element exists. The value is left out, with a warning in development. React Native's own types cannot refuse it under every key (sizes, margins, paddings, gaps, radii, translations and colors among them).

### `no-deprecated-imports`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#no-deprecated-imports).

**Why.** The entry holds no registry any more: rendering its `StyleRegistry` throws, and 1.0 removes the entry. The rule says it in the editor and in CI, before a page renders it.

### `hybrid-transform`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#hybrid-transform).

**Why.** One source for the web and React Native runs the function on both. The web runs it as plain JavaScript and does not need the directive; React Native runs it as a worklet on the UI thread, where a function that is not one fails when it reads a value. The types of the entry already have no `.value`; the rule is for what a type cannot see, the directive and the calls. In development the web entry also warns once when the directive is missing.

### `configure-in-own-file`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#configure-in-own-file).

**Why.** `umber()` of the [Vite plugins](vite.md) runs the module that uses `compiled()` in Node during `vite build`, and `withUmber()` of [`@umber-style/turbopack-next`](turbopack.md) during `next build`. Node has no `document`, so a module that also mounts or hydrates the app stops the build.

### `no-inline-style`

In `strict` only. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#no-inline-style).

**Why.** The engine never renders a `style` attribute on the web, and this is the check for the same rule in your own code. An inline style cannot use the theme, a media query or a state, and it skips the class cache. See [No inline styles](no-inline-styles.md). It is in `strict` and not in `recommended` because many apps have one place where it is right: a value from a third-party library, a one-off position.

## The rules of cost at run time

### `no-styled-in-render`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#no-styled-in-render).

**Why.** A `styled` call in a render makes a new component on each render: React unmounts the old one and mounts the new one, and the DOM and the state under it go. A `css`, `keyframes` or `StyleSheet.create` there hashes and looks up again each time. A styled component is made once, at module scope (see [Writing styles](writing-styles.md)).

### `prefer-style-value`

In `strict` only. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#prefer-style-value).

**Why.** Each value makes a class of its own. For a value that changes many times a second (a slider's thumb, a progress bar), `useStyleValue` writes the class once and changes a CSS variable, with no render. See [A value that changes without a render](writing-styles.md#a-value-that-changes-without-a-render) and [No inline styles](no-inline-styles.md#a-value-that-changes).

### `no-live-value-on-plain-element`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#no-live-value-on-plain-element).

**Why.** The engine writes a live value on the elements of styled components through the CSSOM, about 0.005 ms a write. Where it cannot see the element, it keeps the value in a rule on `:root` in step, and each change makes the browser recheck every element: 6.6 ms on a page of 12,000 elements. See [A value that changes without a render](writing-styles.md#a-value-that-changes-without-a-render).

### `no-layout-animation`

In `recommended`. [What it reports, its fix and examples](../packages/eslint-plugin/src/rules.docs.md#no-layout-animation).

**Why.** The browser lays out and paints every frame of such an animation, and marks the accessibility tree changed; `transform` and `opacity` can run on the compositor. See [Motion](motion.md#transition-and-transitions) and [Animations and global styles](animations-and-global-styles.md).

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
- The examples above are one file each and the rules were tried on them and on the tests of the package, not on a large app: a pattern the tests do not hold may be reported or missed in ways this page does not list.
- What each rule does not see is in [the limits of the rules](../packages/eslint-plugin/src/rules.docs.md#limits).
