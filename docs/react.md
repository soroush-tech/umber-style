# React

After this page you can choose between the two ways of getting the React API, and you know what the React binding has that the other bindings do not.

`@umber-style/react` needs `react` `^19.0.0`; a strict nonce policy on a page rendered on a server needs 19.2 or later (see [Content security policy](server-rendering.md#content-security-policy)). Most of what you use is on other pages: [Writing styles](writing-styles.md), [Style sheets and the style prop](style-sheets.md), [Themes](themes.md).

## Two ways to get the API

**`createStyle(theme, options)`** returns an object with the API for that theme: its own engine and cache, and types inferred from `theme`. Use it when you have one theme shape and want it typed with no declaration:

```tsx
import { createStyle } from '@umber-style/react'

const style = createStyle(lightTheme, { prefix: 'umber' })
export const { styled, ThemeProvider, useTheme, StyleSheet, useStyle, apply } = style
```

**Direct imports** (`import { styled } from '@umber-style/react'`) are one default style that makes its engine on first use. Its theme type is the interface `Theme` of `@umber-style/core`, which you declare once, as in [Themes](themes.md).

### Configure once, at the top of the app

The app configures the default style once for the whole program, in a `setup` module that every entry of the app calls first: one file that holds the theme and a `setup()` function that calls `configure`. The options are kept in the registry that every copy of the packages shares, so one call configures the server components build, the server render of client components, React Native, Vue and any second copy of a package in the same process (one process on a server, one page in the browser). Every other file imports `styled` and the rest from the package and defines its components at the top level, in any order. A definition only records what to do: `styled(...)(...)` in any form (a function, an object, a template, a tag shorthand such as `styled.div`, a component wrapped again), `StyleSheet.create` with an object or a function, `css`, `keyframes`, `globalStyles`, `withTheme` and `withStyle` bind nothing. The default style binds at the first render, the first theme read or the first `getEngine()`, and reads the options then. So a bundler that loads the component modules before the app configures (Next.js with Turbopack, Vike's prerender) does not fail with `configure must be called before the default style is used`, which it did before 0.9.2.

```ts
// setup.ts, from fixtures/next-config/app/setup.ts
import { asIs, configure, defineTheme } from '@umber-style/react'

export const configTheme = defineTheme({
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
  breakpoints: asIs({ md: '840px' }),
})

export function setup(): void {
  configure({ prefix: 'cfg', serverTheme: configTheme })
}
```

- **`serverTheme` is the theme of anything with no provider, everywhere.** `useTheme()`, `withTheme` and the function styles read it in server components, in client components that render with no provider above them (on the server and in the browser), and `getEngine().givenTheme` is it. A `ThemeProvider` above gives its own theme to what is below it; the outermost one is the default theme of the page, in the first HTML and in the browser. A server provider sends its theme to the browser as plain data, with its `$modes` (the modes of its parts, see [Tokens](tokens.md#modes-in-the-theme)), so both sides write the same variables and classes. `theme` is the older name of `serverTheme`: a pure alias, deprecated; when both are given `serverTheme` wins, with a warning in development.
- **`configure` runs once per program.** In production the first call wins and later calls are ignored, whatever their options. That is what lets two bundles of one app both call `setup()`: Next.js builds `instrumentation.ts` and the root layout as two bundles, each minified on its own with its own copy of the theme module, so the same theme function has other source text in each and an engine passed in is two objects. In development and in tests a later call is compared with the first: the same options by value (the same prefix, the same cache key, a theme of the same contents, functions with the same source text) do nothing; other options replace the first ones in development, with a warning, and every default style that is bound binds again, so a hot reload of the setup module applies; in tests they throw `configure was already called.`. Production is `NODE_ENV` set to anything but `development` or `test`, unset, or no `process` at all (a browser bundle) and no replacement of `process.env.NODE_ENV` either: a bundler that writes `"development"` for `process.env.NODE_ENV` in the code, as Vite and Vike do in a browser that has no `process` object, makes it development. A call before any default style is bound always applies. The first call after a default style was used still throws `configure must be called before the default style is used.`. The message goes on to say how to hold the order (call `configure` in a module of its own, and import that module first in the entry), and in development it ends with the stack of the first use, which names the module to look at (see [One set-up module, imported first](getting-started.md#one-set-up-module-imported-first)). It takes the options of `createStyle` and `serverTheme`.
- **What does bind.** Rendering a component, `useTheme()`, `getEngine()`, `apply`, `when`, `whenScheme` and `themeClass` (they return a name of the engine) use the default style, so they must run after `configure`. A component selector of a component with no `target` (`${Card}:hover &`) names its class, which depends on the engine: reading it binds the default style. Give the component a `target` and the selector is that class, with no engine. Reading the statics of a component (`Card._tag`, `Card._styles`, `Card._target`, `Card._shouldForwardProp`) binds nothing: they are what the definition was given, so a library wrapper that copies them when it is defined, and `styled(Wrapper)` over it, leave `configure` open.

Each entry of the app that runs first calls `setup()` before it does anything else. Where that is:

| App                         | Where `setup()` is called                                                                                                                                                                                                     |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js, App Router         | `instrumentation.ts` (`register()`, the server when it starts), `instrumentation-client.ts` (the browser, before hydration) and the root layout (the build). See [Next.js](nextjs.md#the-default-style-configured-at-the-top) |
| Vike                        | `+onCreateGlobalContext.ts`, which runs once on the server (the development server, the prerender) and once in the browser. See [Server rendering](server-rendering.md#vike)                                                  |
| Vite and React Router       | The first lines of `main.tsx`, and of the server entry (`entry-server.tsx`) when the app renders on a server                                                                                                                  |
| Astro                       | An integration: `injectScript('before-hydration', ...)` for the browser and `injectScript('page-ssr', ...)` for the server render. From the API of Astro, and not run in this repository                                      |
| Tests                       | `resetForTests()` from `@umber-style/react/testing` before each test file or test, then the test calls `configure` (or `setup()`)                                                                                             |
| The edge runtime of Next.js | The same files: an edge route runs in a sandbox of its own, so `register()` and the layout configure it once for each sandbox                                                                                                 |

The Astro integration, from the API of Astro (`astro:config:setup` gives `injectScript`), with the setup module at `/src/setup.ts`:

```ts
// integration.ts
import type { AstroIntegration } from 'astro'

export function umberSetup(): AstroIntegration {
  return {
    name: 'umber-setup',
    hooks: {
      'astro:config:setup': ({ injectScript }) => {
        // The browser: imported before the first island hydrates.
        injectScript('before-hydration', "import '/src/setup.ts'")
        // The server: imported at the top of every page that is rendered or prerendered.
        injectScript('page-ssr', "import '/src/setup.ts'")
      },
    },
  }
}
```

`/src/setup.ts` calls `setup()` at its top level. No test or fixture of this repository runs an Astro app, so the table row and the integration above are from the API of Astro, not from a run.

**In tests.** A test file that configures its own theme imports `resetForTests` from the binding it tests and calls it first. It clears the shared configuration and unbinds every default style, so the next `configure` applies and the next render binds again. It throws where `NODE_ENV` is `production`.

```ts
import { configure } from '@umber-style/react'
import { resetForTests } from '@umber-style/react/testing'

beforeEach(() => {
  resetForTests()
  configure({ prefix: 'test', serverTheme: testTheme })
})
```

The tests are `packages/react/src/style/defaultStyle.definitions.test.tsx`, `packages/react/src/style/defaultStyle.definitions.server.test.tsx` and `packages/react/src/style/defaultStyle.shared.test.tsx`, which configures through one build and reads through the other, and the pages of `fixtures/next-config` and of the Vike fixture (`e2e/helpers/config.ts`).

### A library that wraps the engine

A design system that re-exports the default style configures it for its users. Do it in a function that the app calls, not in a module that the library imports only for its side effect:

```ts
// engine.ts of the library
import { configure } from '@umber-style/react'
import { lightTheme } from './theme'

let isConfigured = false

/** Configures the engine of the library. The app calls it once, before it renders. */
export function setUpEngine(): void {
  if (isConfigured) return
  isConfigured = true
  configure({ prefix: 'soroush', serverTheme: lightTheme })
}
```

A library whose `package.json` says `"sideEffects": false` tells the bundler that a module can be dropped when nothing it exports is used. `import './engine'` uses nothing, so a production build may leave the module out: `configure` never runs, and nothing says so, because an unconfigured default style works, with the prefix `css` and the default options. A function that the app calls is used, so it is kept. If the library keeps a module for its side effect, list it in `sideEffects` (`"sideEffects": ["./dist/engine.js"]`).

The order of the modules no longer matters: a component module that calls `styled` at its top level and is imported before the module that configures binds nothing, so `configure` still takes its options. The call must run before the first render, theme read or `getEngine()`.

In development, a component of a default style that was never configured warns once when it renders under a `CacheProvider` whose cache has another key (the `key` of `createCache`): the warning names both prefixes and these two causes. A configured style may use a cache of any key, and a cache with the key `css` is the default prefix on purpose: neither warns. See [The cache and server packages](cache-and-server.md).

**`@umber-style/styled`** has the `styled` of the default style as its default export, for code that imports it that way, and as the named export `styled` (`import { styled } from '@umber-style/styled'`). It is the same function, so `configure` from `@umber-style/react` sets it up, and under the `react-server` condition it is the `styled` of the server build:

```tsx
import styled from '@umber-style/styled'

const Card = styled.div({ padding: 16, borderRadius: 8 })
```

Its types are `Styled`, `StyledComponent`, `StyledFactory`, `StyledOptions`, `StyledStatics`, `StyledTags`, `StyleProp`, `CreateStyled`, `FilteringStyledOptions`, `PropsOf`, `CSSObject`, `Interpolation` and `Theme`, the same as in `@umber-style/react`.

### A library that ships a CommonJS build

A library that is an ES module package (`"type": "module"`) and also ships a CommonJS build imports the entries that have a default export by name. Each has its function as the default export and as a named one, the same function (the subpaths of `@umber-style/is-prop-valid` have `isPropValid`). From the CommonJS file that `pnpm smoke:packed` compiles:

```ts
import { createCache } from '@umber-style/cache'
import { createInstance as createCssInstance } from '@umber-style/css/create-instance'
import { createInstance } from '@umber-style/server/create-instance'
import { styled } from '@umber-style/styled'

export const cache = createCache({ key: 'lib' })
export const badge: string = createCssInstance({ cache }).css({ margin: 4 })
export const Card = styled.div({ padding: 4 })
export const page: string = createInstance(cache).renderStylesToString('<p></p>')
```

The bundler compiles an import for the CommonJS build as Node's interop does, where the default is the whole `module.exports` of our CommonJS file, an object, so `import styled from '@umber-style/styled'` gives that object and the call throws `(0, _mod.default) is not a function`. A name is read from `module.exports` itself, so it gives the function; an app is not affected, because it resolves the ES module build.

## What the binding exports

<!-- readme:react-api start -->

| Name                                                       | What it is                                                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `createStyle(theme, options?)`                             | A new style for one theme: returns everything below, plus `engine` and `cache`                   |
| `bindEngine(engine)`                                       | The same over an engine you made yourself                                                        |
| `createDefaultStyle()`                                     | Makes one default style; the direct imports are made with it                                     |
| `configure(options)`                                       | Options and `serverTheme` of the default style, once for the program, before first use           |
| `getEngine()`                                              | The engine of the default style                                                                  |
| `styled`, `StyleSheet`, `useStyle`, `apply`                | Styling, sheets (an object sheet needs no `useStyle`), and putting entries on elements           |
| `css`                                                      | One style made once and passed around: see [Style sheets](style-sheets.md)                       |
| `keyframes`, `globalStyles`, `Global`                      | [Animations and global styles](animations-and-global-styles.md)                                  |
| `ThemeProvider`, `useTheme`, `themeClass`                  | The theme                                                                                        |
| `withTheme`, `withStyle`                                   | `useTheme()` and `useStyle(sheet)` as props, for a class component                               |
| `themeScript`, `ThemeScript`, `themeAttributes`            | The stored or chosen theme at the first paint: see [The root theme and switching](root-theme.md) |
| `ThemeScope`, `useThemeClass`                              | The wrapper of the nearest nested provider, again, for portal content                            |
| `Direction`                                                | An area in one direction: see [`Direction`](#direction)                                          |
| `ThemeContext`                                             | The React context of the real theme, for `useContext` or a consumer                              |
| `CacheProvider`                                            | Gives a subtree its cache: see [The cache and server packages](cache-and-server.md)              |
| `when`, `whenScheme`                                       | Keys for [theme conditions](theme-conditions.md)                                                 |
| `add`, `alpha`, `divide`, `multiply`, `negate`, `subtract` | The helpers of [Tokens](tokens.md)                                                               |

<!-- readme:react-api end -->

Types: `StyleOptions`, `DefaultStyleOptions`, `WrappedComponent`, `StyleWrapper`, `PropsTaking`, `StyledOptions`, `FilteringStyledOptions`, `StyledStatics`, `StyleProp`, `StyledComponent`, `Styled`, `CreateStyled`, `StyledCall`, `StyledFactory`, `StyledTags`, `PropsOf`, `CssFunction`, `SheetDefinition`, `ThemeProviderProps`, `WebThemeProviderProps`, `ThemeScopeProps`, `CacheProviderProps`, `Style`, `WebStyle`, `ServerStyle`, `Theme` (the theme of the default style), `Interpolation`, and `ThemeInput` (the type of `theme`). The style types of the core are re-exported too: `CSSObject`, `SerializedStyles`, `Keyframes`, `UmberCache` and the others listed in [Typed styles](typed-styles.md).

`createStyle` returns a `WebStyle`. The `theme` of a function given to `styled`, `StyleSheet.create`, `keyframes`, `globalStyles` and `Global` is typed `ThemeRefs<AppTheme>`, the references that it is at run time, so arithmetic on a token is a type error; `useTheme`, `withTheme`, `ThemeProvider` and `ThemeContext` keep the real theme ([Typed styles](typed-styles.md#the-theme-of-a-style-function-themerefs)). It has `styled`, `StyleSheet`, `useStyle`, `withStyle`, `useStyleValue` (see [Writing styles](writing-styles.md#a-value-that-changes-without-a-render)), `useCache` (the cache of the nearest `CacheProvider`, else the style's own: see [Cache and server](cache-and-server.md#usecache-the-cache-of-a-component)), `apply`, `css`, `keyframes`, `globalStyles`, `Global`, `ThemeProvider`, `ThemeScope`, `ThemeContext`, `useTheme`, `withTheme`, `useThemeClass`, `themeClass`, `when`, `whenScheme`, and `engine` and `cache`, the engine and its cache. The default style creates its `ThemeContext` before its engine, so the direct import exists before `configure`. The direct imports have no `engine` or `cache`: use `getEngine()` and `getEngine().cache`. `WebStyleObject` and the other style types (`WebProperties`, `WebNested`, `NestedKey`, `StyleObject`, `AlphaColor`, `SheetEntry`) are re-exported from this package as types, in both builds, and `at` and `alpha` and the arithmetic helpers are exported as values. See [Typed styles](typed-styles.md).

## `ThemeProvider`

| Prop          | Type                                | Default | Effect                                                                                                                                  |
| ------------- | ----------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `theme`       | `ThemeInput<Theme>`                 | none    | The theme, or the part of it that this subtree changes, or a function of the theme above that returns it                                |
| `colorScheme` | `'light' \| 'dark' \| 'light dark'` | none    | Sets `color-scheme` (on `:root`, or in the theme class) and, for a nested provider with `light` or `dark`, adds the scheme marker class |
| `className`   | `string`                            | none    | Added to the classes of the wrapper of a nested provider                                                                                |
| `as`          | `string`                            | `'div'` | The element of the wrapper of a nested provider                                                                                         |
| `isRoot`      | `boolean`                           | `false` | Renders no element, no class and no rule: see [The root theme and switching](root-theme.md)                                             |
| `children`    | `ReactNode`                         | none    | The subtree                                                                                                                             |

Give `themes` and `defaultTheme` instead of `theme` for several named themes (the outermost provider may leave `defaultTheme` out: `'system'` when `system` is given, else the first name; it is required on a provider with a `switchKey`; a nested provider that follows the switch above takes that switch's default when it has none), switched by an attribute on `<html>` with no render (with `colorSchemes`, `system`, `attribute`, `storageKey`, `theme` as the name to show, and `switchKey` on a nested provider that has a switch of its own): see [The root theme and switching](root-theme.md#several-themes-themes). `ThemeProvider` has two call signatures, one for `theme` and one for `themes`, which keeps the names of `themes` for `defaultTheme`, `theme` and `colorSchemes`.

`useSwitchTheme(switchKey?)` returns `[name, setTheme]` for the switch of a set: the page's with no key, a nested provider's with its `switchKey`. `name` is `undefined` in a server render and in the render of a hydration (unless the provider was given [`choices`](root-theme.md#the-chosen-theme-from-a-server-theme-cookies)), `'system'` while the switch follows the system, and the default's name while nothing is chosen under a named default; `setTheme` stores the choice and writes the attribute, and no styled component renders again; Where the provider follows the device (`system`, or `defaultTheme="system"`), `setTheme('system')` returns to the system's scheme ([Following the device](root-theme.md#following-the-device-system)). `useSelectTheme(switchKey?)` returns `[current, setTheme, themes]`, what a picker needs. `useSwitchTheme<typeof themes>(key)` limits the names in the types. They are hooks: the server components build exports them as client references. See [Switching: `useSwitchTheme` and `useSelectTheme`](root-theme.md#switching-useswitchtheme-and-useselecttheme).

The outermost provider (no provider of its engine above it in the page, of either build: a provider that a server component renders counts) renders no element: its theme is declared on `:root`. A nested provider renders a wrapper with `display: contents` and its theme classes. See [Themes](themes.md), which also shows `ThemeScope` and `useThemeClass` for portal content.

`ThemeScope` takes `children` only. `useThemeClass()` returns a `string`, or `undefined` under the outermost provider or none.

## `Direction`

`<Direction dir="ltr">` renders what it holds in a `div` with that `dir` attribute, for an area of the other direction than the page (a canvas, a code sample in a right-to-left page), or around the whole app. The wrapper has the class of a styled component of the default style with `display: contents`, so it takes no space and has no `style` attribute.

| Prop       | Type        | Default | Effect                    |
| ---------- | ----------- | ------- | ------------------------- |
| `dir`      | `'ltr'      | 'rtl'`  | none                      | The `dir` attribute of the wrapper, which `:dir()` reads |
| `children` | `ReactNode` | none    | What is in that direction |

It has no context and no hook, so the same component is in both builds of the package and renders the same in a server component, a server render and the browser (`packages/react/src/styled/Direction.test.tsx`, `Direction.ssr.test.tsx` and `Direction.server.test.tsx`). Alone it sets the attribute: text direction and logical properties follow it. With the plugin `rtl()` of `@umber-style/rtl` in `configure`, the classes that hold both directions follow it too: see [Right to left](right-to-left.md), which has the example and says what `Direction` does with and without the plugin.

## `styled` in React

- A string tag receives the attributes of HTML and SVG by their React names, `data-*`, `aria-*`, event handlers and React's own props; `shouldForwardProp` replaces that default, for a tag and for a component alike. A custom element and a component tag receive every prop. `theme`, `className` and `style` are never passed on; `as` replaces a string tag (also at the end of a chain of styled components), and is passed on as a prop to a component that is not made by `styled`, which is rendered unless a `shouldForwardProp` keeps `as` off (then `as` replaces it) and is typed by that component's own `as`. See [Writing styles](writing-styles.md#as).
- `styled.div(...)` and the other HTML and SVG tags are shorthands for `styled('div')(...)`, typed as the tag, in both builds. `target` adds a class of your own to the element.
- `style` is typed `StyleProp`: sheet entries and web style objects in arrays, with falsy values dropped, and by default React's `CSSProperties` too, so props spread from `HTMLAttributes` fit (not with the strict switch of [Typed styles](typed-styles.md#the-default-types-and-the-strict-switch)). It never renders an attribute: see [No inline styles](no-inline-styles.md). In the browser, an element given a plain object counts the class that the object made, from the commit that shows it to the one that drops it (an insertion effect in a child that renders nothing, only for such an element), and the class is removed when no element uses it. A server renders an empty place where the browser renders this child, so that the server and the browser render the same tree: React's `useId` makes an id from the place of a component in the tree, and an id below the element is the one the server wrote (see [Server rendering](server-rendering.md#the-server-render-of-a-client-component)). A component that is never given a plain object has no such child and no extra hook.
- A component that has only object styles reads no context. One with a function style reads the view of the nearest provider's theme through a hook. The view stays the same object while only the values of tokens change, so such a component renders again only when a value that is not a token changes (a breakpoint, an `inline` token, a function in the theme).

## Class components: `withTheme` and `withStyle`

A class component cannot call a hook. `withTheme(Component)` renders `Component` with `theme` set to `useTheme()`, and `withStyle(sheet)(Component)` renders it with `styles` set to `useStyle(sheet)`: the wrapper is a function component that calls the hook in its own render. From `packages/react/src/styled/wrappers.types.test.tsx`, which compiles it and renders it:

```tsx
import { Component } from 'react'
import { createStyle, type SheetEntry } from '@umber-style/react'

const lightTheme = { palette: { primary: '#1b5fd1', surface: '#ffffff' }, space: [0, 4, 8, 16] }

const { StyleSheet, apply, withStyle, withTheme } = createStyle(lightTheme, { prefix: 'doc' })

const sheet = StyleSheet.create((theme) => ({
  card: { padding: theme.space[3], background: theme.palette.surface },
}))

interface CardProps {
  title: string
  theme: typeof lightTheme
  styles: { card: SheetEntry }
}

class Card extends Component<CardProps> {
  static variant = 'outlined'

  render() {
    const { title, theme, styles } = this.props
    return (
      <section {...apply(styles.card)} data-accent={theme.palette.primary}>
        {title}
      </section>
    )
  }
}

// The props of Card without theme and styles, its ref, and its statics.
export const ThemedCard = withTheme(withStyle(sheet)(Card))
```

`<ThemedCard title="Plan" ref={ref} />` renders the section with the class of `styles.card` and `data-accent="#1b5fd1"`, and `ref.current` is the instance of `Card`.

- **The values are the hooks' own.** `theme` is what `useTheme()` returns in the same place: the nearest provider in a client component and in its server render, the base theme in a server component. `styles` is what `useStyle(sheet)` returns there: an object sheet itself, or the entries of a sheet made from a function of the theme, resolved against the nearest provider (under a `CacheProvider`, written in its cache). Give an entry to a styled component (`style={styles.card}`) or to a plain element (`apply(styles.card)`).
- **The sheet is made once, at module level**, as for `useStyle`.
- **The props.** The wrapper takes the props of the component without `theme` (or `styles`): passing one is a type error, and at run time the wrapper's value wins. `theme` is typed as `useTheme()` returns it (the registered `Theme` with the direct imports, the type of the theme with `createStyle`), and a component whose `theme` is of another type is a type error. `styles` is typed as `useStyle(sheet)` returns it: a component whose `styles` names an entry the sheet does not have is a type error.
- **`ref` is forwarded.** In React 19 `ref` is a prop: the wrapper passes it on with the others, so it reaches the instance of a class component, or the element a function component gives its own `ref` prop to.
- **Statics are kept.** The wrapper has the statics of the component (`Card.variant` above, static methods, symbols), but not those React reads (`defaultProps`, `propTypes`, `contextType`, `displayName`, `getDerivedStateFromProps` and the like), which the component keeps and reads itself when it renders.
- **The display name** is `withTheme(Card)` or `withStyle(Card)`, after the component's `displayName`, else its name, else `Component`; the example above is `withTheme(withStyle(Card))`.
- **The default style.** The direct imports `withTheme` and `withStyle` read the style when the wrapper renders: wrapping a component at module level leaves `configure` open, as every definition does.
- **Both builds.** In the server components build the wrappers call the plain `useTheme` and `useStyle` of that build, and use no hook and no context.

`withStyle` pairs with `useStyle`: a component library that offers a `withStyles` of its own, with another signature (one entry), builds it on this one.

## Sharing one engine with another binding

`createStyle` accepts an existing engine. Two bindings that share it have one cache and make the same class names:

```tsx
import { createEngine } from '@umber-style/core'
import { createStyle as createReactStyle } from '@umber-style/react'
import { createStyle as createVueStyle } from '@umber-style/vue'

const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8] }
const engine = createEngine(theme, { prefix: 'umber' })

const reactStyle = createReactStyle(theme, { engine })
const vueStyle = createVueStyle(theme, { engine })
```

A `span` styled with the same style in both bindings gets the same class name (this was run).

## A cache for a subtree

`<CacheProvider value={cache}>` gives the subtree below it its cache: the classes, sheet entries, global rules, keyframes, root theme and theme classes of the components below are written there, by the engine of the same theme over that cache, whose prefix is the cache's. A `ThemeProvider` below it, under a provider outside it, is the outermost one of its cache and declares its theme on `:root` there. On a server it turns the automatic style elements off below it, so that a registry is the only output. A cache whose sheet is in an iframe styles a subtree that a portal renders there. One `CacheProvider` serves every style (the default one and those of `createStyle`). Under it the engine keeps the options of the style that describe how the styles are written (the token options, `hasValueRepair`, `hasColorFallbacks`, `hasBaseClass`) and takes from the cache what the cache holds (the prefix, the suffix, labels, layers, pruning, `hasScope`, the sheet):

| Option                                                                      | Follows   | Why                                                                                                                                                                         |
| --------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rawKeys`, `lengthKeys`, `timeKeys`, `modes`, `registered`, `alwaysDeclare` | the style | They decide what a token is in the author's styles                                                                                                                          |
| `hasValueRepair`                                                            | the style | The author wrote `var(--x)1F` and `-var(--x)` for it: without it the declaration is invalid and the browser drops it                                                        |
| `hasColorFallbacks`                                                         | the style | How the author's `alpha()` values are written                                                                                                                               |
| `hasBaseClass`                                                              | the style | How a component's style list is split into classes                                                                                                                          |
| `hasDevChecks`                                                              | both      | The engine's own checks (what a style function returns, global styles) follow the engine's option; the cache's checks (the page, `CSS.supports`, values) follow the cache's |
| `prefix`                                                                    | the cache | Classes and variables use the cache's prefix                                                                                                                                |
| `suffix`, `hasLabels`                                                       | the cache | How the cache names its classes                                                                                                                                             |
| `hasLayers`, `hasPruning`, `hasScope`                                       | the cache | How and where the cache stores its rules and themes                                                                                                                         |
| `speedy`, `sheet`, `onInsert`                                               | the cache | Where the rules go                                                                                                                                                          |

See [The cache and server packages](cache-and-server.md#cacheprovider-a-cache-for-a-subtree) for the details.

Until the first `CacheProvider` renders, no component reads it. From then on each styled component reads its context with `use`, which React lets a mounted component start to read without a change in the order of its hooks.

## Server components

The package has a second build for server components, picked by the `react-server` condition. It has `useTheme` too, a plain function there that returns the base theme, and `readTheme`, another name of it, and `withTheme` and `withStyle` over those plain functions; it has no `ThemeContext`, and it exports `useMediaQuery`, `useSwitchTheme`, `useSelectTheme`, `CacheProvider`, `ThemeScope` and `useThemeClass` as client references (`'use client'` modules, so a server component gets a reference, not their code). In a client component `useTheme()` gives the theme of the nearest provider, also of one that a server component rendered; in a server component it gives the base theme, the same in every render. A component that needs the nearest theme's values in a server tree is marked `'use client'`, its code unchanged. See [Server rendering](server-rendering.md#usetheme-one-name-one-rule).

## What `@umber-style/styled` exports

<!-- readme:styled-api start -->

| Export                       | What it is                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| `default`                    | The `styled` of the default style of `@umber-style/react`, for code that imports it that way |
| `styled`                     | The same function by name, which a library that ships a CommonJS build imports               |
| the `react-server` condition | The `styled` of the server components build                                                  |

<!-- readme:styled-api end -->

## Limits

- The context part of the binding is a client module (it has the `'use client'` directive). Whether a framework treats it as one was not checked.
- `useTheme()` returns the real theme, merged: do not mutate it. With no provider and no base theme it returns an empty object.
- The value of `ThemeContext` is `undefined` with no provider above, where `useTheme()` returns the base theme given to `createStyle(theme)` or `configure({ theme })` (`serverTheme` is the same theme everywhere: `configure({ serverTheme })`) (a theme that a provider gave the engine does not count), or an empty object. Every style of one prefix shares one `ThemeContext`, as it shares the marks of the providers: two styles with one prefix see each other's providers.
- Below a provider of the server build, `useTheme()` reads the plain data of its theme only: a function or a class instance in that theme keeps the value of the theme above. See [Server rendering](server-rendering.md#what-crosses-to-the-browser).

<!-- readme:react-limits start -->

- Under a nested provider the DOM has one more element; a portal without `ThemeScope` sees the outer theme. See [Themes](themes.md).
- In production a second `configure` call with options that really differ (two setup modules with two themes) is ignored with no warning: the first one wins. Only development warns, and only tests throw.
- The default style is one for the program: two copies of the package in one app share it, as they share the contexts of each prefix and of `CacheProvider` (see [How it works](how-it-works.md#two-copies-in-one-program)). A copy of 0.1.0 shares nothing.

<!-- readme:react-limits end -->

- An element that is given a plain object in `style` renders a second child next to it in the browser, which renders nothing (a server renders an empty place there): the element's own state is kept when the object comes and goes (checked in jsdom), but the component's root is then a list.
- Outside a `CacheProvider`, with `hasServerStyleElements` on (the default), each `ThemeProvider`, and each styled element with a component below it (or whose tag is a component), has a place in front of it for the style elements that a server render sends, which the browser renders empty: the root of each is a list (for a styled element, with an empty fragment in front, one more fiber), in an app that is never rendered on a server too. A styled element of a tag with only text, tags and styled elements of tags below it is alone in the browser, because no id below it can move. Turn the option off, or render under a `CacheProvider`, and every element is alone again. The element keeps its state when its place comes and goes (checked in jsdom).
- The CommonJS build of a library is checked with the interop of Node written out in `scripts/smoke-packed.mjs` (the default is the whole `module.exports`, the names are read from it), on the packed tarballs; no bundler's own output was run.
- `withTheme` and `withStyle` were tested with class and function components in jsdom, in a server render of the client build, and in the server components build with function components rendered by a test helper that calls them, not by React's server renderer. The type of a hoisted static is the component's own; a static that a library adds to a component at run time is kept, but not typed.
- `apply`, `themeClass`, `when` and `whenScheme` are not hooks and do not see a `CacheProvider`: read a sheet with `useStyle` under the provider, so that `apply` writes its entries there. The server components build has no `CacheProvider`. The other limits of the provider are in [The cache and server packages](cache-and-server.md).

<!-- readme:styled-limits start -->

- `@umber-style/styled` is the `styled` of the default style, so its theme type is the `Theme` interface you declare, and `configure` of `@umber-style/react` sets it up. A bundler that compiles an import of a CommonJS build as Node's interop does gives the whole `module.exports` from the default import: import it by name there (see [A library that ships a CommonJS build](#a-library-that-ships-a-commonjs-build)).

<!-- readme:styled-limits end -->
