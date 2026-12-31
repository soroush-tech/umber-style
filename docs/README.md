# UmberStyle documentation

UmberStyle is a styling engine for React, React Native, Vue and plain JavaScript. Every theme token becomes a CSS variable, so a style is the same for every theme and is computed once. A theme is a class on an element: switching it re-renders nothing. React Native has no CSS, so there the same API hands your styles the real values.

**Status:** UmberStyle is at version 0.27.0 and the API can still change. How the packages reach npm, and how to try a prerelease, is in [Releasing](releasing.md).

These pages are the guides for every package below. The reference of each API is beside its code, as `<Name>.docs.md` with a page of live demos, and the guide of its topic links to it; `@umber-style/motion` has its references so far, from [Motion](motion.md). A documentation site will be built from them later; until then they are read in this folder.

One page with the web scenarios of `styled` and motion, running in an app: [the showcase example](../examples/showcase/README.md). Smaller ones: [Vue](../examples/vue/README.md), [Next.js](../examples/next/README.md) and [React Native](../examples/react-native/README.md).

## Pages

| Page                                                            | What you can do after reading it                                                                                                                                                   |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Getting started](getting-started.md)                           | Install a package and render a themed button on any platform                                                                                                                       |
| [How it works](how-it-works.md)                                 | Follow a style object to a CSS rule, read the text format of a rule, and see why one class serves every theme                                                                      |
| [Writing styles](writing-styles.md)                             | Use `styled`, labels, function styles, `shouldForwardProp`, `as` and wrapping                                                                                                      |
| [Prop filters](prop-filters.md)                                 | Keep the props of a component off the element on each platform with `@umber-style/is-prop-valid`                                                                                   |
| [Style sheets and the style prop](style-sheets.md)              | Share styles with `StyleSheet`, `useStyle` and `apply`, and override a component                                                                                                   |
| [Themes](themes.md)                                             | Nest providers, read values, and type your theme                                                                                                                                   |
| [The root theme and switching](root-theme.md)                   | Switch light and dark with no render, render the chosen theme on a server, add a theme at run time, render a static page                                                           |
| [Theme conditions](theme-conditions.md)                         | Write a rule that applies only in one theme or colour scheme                                                                                                                       |
| [Tokens](tokens.md)                                             | Do arithmetic on tokens, use `alpha`, pick token modes, animate tokens                                                                                                             |
| [Animations and global styles](animations-and-global-styles.md) | Define an animation with `keyframes`, write `body` rules and resets with `globalStyles` and `Global`                                                                               |
| [Cascade layers and overrides](cascade-layers.md)               | Know which style wins, and fit your own CSS and resets around the engine's                                                                                                         |
| [Typed styles](typed-styles.md)                                 | Know what each platform's types catch and what they do not                                                                                                                         |
| [Server rendering](server-rendering.md)                         | Render on the server, extract CSS, hydrate, and use server components                                                                                                              |
| [The cache and server packages](cache-and-server.md)            | Make a cache with `createCache`, add `StyleRegistry` to the App Router, extract the CSS of a page in chunks                                                                        |
| [Next.js App Router](nextjs.md)                                 | Set up an App Router app file by file, with server and client components, a strict nonce policy, partial prerendering and the edge runtime                                         |
| [React](react.md)                                               | Use what is specific to the React binding                                                                                                                                          |
| [Vue](vue.md)                                                   | Use what is specific to the Vue binding                                                                                                                                            |
| [React Native](react-native.md)                                 | Use what is specific to the React Native binding                                                                                                                                   |
| [Plain JavaScript](plain-javascript.md)                         | Use the engine with no framework                                                                                                                                                   |
| [Class names without a theme](css.md)                           | Make class names from styles with `@umber-style/css`: no framework, no theme, no provider                                                                                          |
| [Motion](motion.md)                                             | Write easings, animations, transitions, timelines, triggers and staggers with `@umber-style/motion`, and know what runs on React Native                                            |
| [Right to left](right-to-left.md)                               | Write both directions in one class with `@umber-style/rtl`, switch with `dir`, keep an area left to right with `Direction` of the binding, give a value per direction with `dir()` |
| [Working with styled-system](styled-system.md)                  | Use `@soroush.tech/styled-system` parsers and variants, and know the gaps                                                                                                          |
| [No inline styles](no-inline-styles.md)                         | Understand the guarantee, its one caveat, and what a content security policy needs                                                                                                 |
| [The style memo](style-memo.md)                                 | Decide whether to turn on `hasStyleMemo`, turn it on, and know its costs, risks and known issues                                                                                   |
| [Options reference](options.md)                                 | Look up every option and prop: name, type, default and effect                                                                                                                      |
| [Browser and platform support](browser-support.md)              | See which browser features each part of the output needs                                                                                                                           |
| [CSS files from a Vite build](vite.md)                          | Have `vite build` write the static CSS of styled components to files with `@umber-style/vite-react` or `@umber-style/vite-vue`, and know what stays at run time                    |
| [CSS files from a Next.js build](turbopack.md)                  | Have `next build` with Turbopack write the static CSS of styled components to files with `@umber-style/turbopack-next`, and know what stays at run time                            |
| [Linting](linting.md)                                           | Lint an app with ESLint or oxlint: the two configs, what each of the thirteen rules reports and how to fix it, and what a rule cannot see                                          |
| [Testing](testing.md)                                           | Choose the tier of a test, run the browser tests and the fixture apps, turn the development checks on, read the gaps                                                               |
| [Benchmarks](benchmarks.md)                                     | Run the benchmark suite in its sandbox, read its table, and know which figures are steady                                                                                          |
| [Performance](performance.md)                                   | Know how fast the engine is against its last release and the styling library the design system used before, and where it is slow                                                   |
| [Releasing](releasing.md)                                       | Publish the packages through alpha, rc and stable, install a prerelease, and verify a tarball                                                                                      |

## The packages

| Package                       | What it is                                                                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@umber-style/core`           | The engine: tokens, the class cache, theme classes. It knows no framework                                                                                           |
| `@umber-style/react`          | `styled`, `ThemeProvider`, `useTheme`, `StyleSheet`, `useStyle`, `apply` for React                                                                                  |
| `@umber-style/react-native`   | The same names for React Native, over the real theme values                                                                                                         |
| `@umber-style/vue`            | The same names for Vue, with a reactive `useTheme`                                                                                                                  |
| `@umber-style/react-hybrid`   | One source for the web and React Native: the binding of the platform, picked by the bundler, with one set of types                                                  |
| `react-umber`                 | React on the web in one install: the binding, `/motion`, `/rtl`, `/is-prop-valid`                                                                                   |
| `vue-umber`                   | Vue in one install: the binding, `/motion`, `/rtl`, `/is-prop-valid`                                                                                                |
| `react-native-umber`          | React Native in one install: the binding, `/animated`, `/motion`, `/rtl`, `/is-prop-valid`                                                                          |
| `react-hybrid-umber`          | One source for the web and React Native in one install: the two bindings, `/motion`, `/rtl`, `/is-prop-valid`                                                       |
| `umber-style`                 | The paths `umber-style/<platform>/*`, each the entry of a package above, installed beside it                                                                        |
| `@umber-style/css`            | Class names from styles, with no framework and no theme: `css`, `cx`, `keyframes`, `injectGlobal`                                                                   |
| `@umber-style/cache`          | `createCache({ key })`: the engine's cache with the members a server-rendering set-up reads                                                                         |
| `@umber-style/server`         | `@umber-style/server/create-instance`: the CSS of one page as chunks and `<style data-umber>` tags; `/cookie`: theme cookies                                        |
| `@umber-style/rtl`            | `rtl()`: the plugin of `configure` that writes both directions of a class under `:where(:dir())`; `dir()` for a value per direction; `Direction` is in the bindings |
| `@umber-style/motion`         | Typed animation: easings as CSS strings, `animation()`, `transition()`, timelines, triggers, `stagger()`, and the calculation behind them                           |
| `@umber-style/is-prop-valid`  | `/react`, `/vue`, `/react-native`: whether a prop is one that an element of that platform takes (no root entry)                                                     |
| `@umber-style/vite-react`     | The Vite plugin for React: `umber()` writes the static base classes to CSS files in `vite build`; `compiled()` of `/runtime` goes in `configure`                    |
| `@umber-style/vite-vue`       | The Vite plugin for Vue: `umber()` writes the static base classes to CSS files in `vite build`; `compiled()` of `/runtime` goes in `configure`                      |
| `@umber-style/turbopack-next` | For `next build` with Turbopack: `withUmber()` in `next.config` writes the static base classes to CSS files; `compiled()` of `/runtime` goes in `configure`         |
| `@umber-style/eslint-plugin`  | Lint rules for ESLint and oxlint: the plugin, its `recommended` and `strict` configs, the oxlint preset, and `createPlugin` for a library's own plugin              |
| `@umber-style/styled`         | Legacy: the `styled` of `@umber-style/react` as a default export, for code that imports it that way                                                                 |

## How these pages were checked

The CSS and HTML that these pages show as output come from real runs, with the prefix `umber`, or the key of the test an example was copied from (`app`, `soroush`, `css`). The CSS is shown as the engine writes it (`.a{color:red;}`: no space after a colon, no line break; see [How it works](how-it-works.md#the-text-of-a-rule)), one rule on a line; the markup around it is shown with line breaks added for reading. Class names, hashes and values are exact. The hashes depend on the theme and the styles of each example, so yours will differ.

Every code example was compiled with the repository's TypeScript and run against the packages, or copied from a passing test. Where a statement rests on reasoning only, or on something that no test in the repository runs, the page says so in its "Limits" section.

The server components build runs in the Next.js App Router fixture, and `Global` and `keyframes` run end to end in every fixture app (see [Testing](testing.md)). These run in a real browser (`pnpm test:browser`):

- The transitions of registered tokens: `packages/core/src/theme/registered.browser.test.ts` checks that `@property` is accepted and a registered colour computes to a colour, that a colour transition on an element that uses the token is half way between both ends after a theme class change, that the token itself transitions on the element that carries the theme class, and that without registration the colour jumps.
- The theme of the outermost provider on `:root`: `packages/react/src/theme/themeProvider.browser.test.tsx` checks that `<html>`, `<body>` and a `Global` rule for `body` see it, that a change of the theme switches every element, that a theme class on `<html>` wins over it, and that portal content reaches a nested provider's theme through `ThemeScope`.
- Global rules and animations: `packages/core/src/cache/global.browser.test.ts`, `packages/react/src/global/Global.browser.test.tsx` and `packages/core/src/sheet/keyframes.browser.test.ts` check that a rule for `body` applies, loses to a component and is gone after its release, that a rule from a server page is taken over and not written again, and that a registered animation runs.
- `hasValueRepair` (`packages/core/src/engine/valueRepair.browser.test.ts`: the repaired forms compute, the raw forms are dropped) and the development checker's question to `CSS.supports` (`packages/core/src/dev/unsupported.browser.test.ts`, `border-color: light` named with the label of its class too).
- Right to left (`packages/react/src/style/rtl.browser.test.tsx`): an element under `dir="rtl"` has the mirrored box of the same element under `dir="ltr"`, an area under `Direction dir="ltr"` of `@umber-style/react` is not mirrored, a change of `<html dir>` mirrors with no render, the style prop and the props class still win in both directions, and the rules that a browser without `:dir()` keeps give the left-to-right box.
- The two ways a DOM sheet writes (`packages/core/src/cache/sheetText.browser.test.ts`): by text, an element for each rule, and with `insertRule`, the layers of a global rule, a component and an override give the same computed values, a released global rule leaves the cascade, and a root theme written anew is the one that applies, with one root rule live; 1600 rules by text are 1600 elements in order, each readable, a removed rule takes its element, and the time stays within a small factor of `insertRule`.

## Limits

Some things have not been run: the React Native binding on Android (it has run on an iPhone, in Expo Go); `@umber-style/cache` and `@umber-style/server` in an app outside this repository (they run in the fixture apps: see [The cache and server packages](cache-and-server.md)); and `@umber-style/css` in a real browser. The pages that depend on them say it.
