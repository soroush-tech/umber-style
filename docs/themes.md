# Themes

After this page you can give a page and a subtree their themes, theme portal content, read theme values in JavaScript, know what a style function sees as `theme`, and type your theme in two ways.

## The provider

`ThemeProvider` takes a theme and makes it the theme of everything below it. How it does that on the web depends on whether another provider is above it:

- **The outermost provider** (no provider above it) renders no element and puts no class on `<html>`. It declares the variables of its theme on the document root, in one rule `:where(:root){...}` in the `theme` layer. Everything on the page sees them: plain elements, portal content, and the rules for `html` and `body` that `Global` writes. A change of its theme rewrites that one rule, and no styled component renders again (unless the theme changes a value that is not a token, see below).
- **A nested provider** renders one wrapper element, which carries its classes.

```html
<div class="umber-theme-1lpp26f umber-boundary umber-scope">...</div>
```

- `umber-theme-1lpp26f` is the theme class of the theme it was given: it declares those variables. The hash is of the declarations. [Theme conditions](theme-conditions.md) match it.
- `umber-boundary` marks an element that starts a theme. Theme conditions use it.
- `umber-scheme-light` or `umber-scheme-dark` is added when you pass `colorScheme="light"` or `"dark"`.
- Below another nested provider, a second theme class follows the boundary (and the scheme marker): the class of the themes of the nested providers above it and its own, merged, with every variable of those themes that the page uses. It is there for content whose element is not inside the wrappers above it, such as a provider rendered through a portal. It leaves out the theme of the outermost provider: that one is on `:root` (or on the class of `<html>`, with `isRoot`), which reaches every element of the page, portal content too. So a nested provider directly under the outermost one has one theme class, the class of the theme it was given, written once; three deep, the innermost one has its own class and the class of the middle one's theme with its own over it.
- `umber-scope` has `display: contents`, so the wrapper takes no space in the layout. It is a class, not an inline style.

A change of a nested provider's theme changes these classes, and no styled component renders again either.

The `theme` prop is a partial theme. A nested provider gives only what it changes and the rest comes from the provider above:

```tsx
import { at, createStyle } from '@umber-style/react'

const lightTheme = {
  palette: { primary: '#1b5fd1', text: '#1a1a1a', surface: '#ffffff' },
  space: [0, 4, 8, 16],
  breakpoints: ['600px', '900px'],
}

const { styled, ThemeProvider, useTheme } = createStyle(lightTheme, { prefix: 'umber' })

const Card = styled('div', { name: 'Card' })(({ theme }) => ({
  color: theme.palette.text,
  backgroundColor: theme.palette.surface,
  ...at(`@media (min-width: ${theme.breakpoints[0]})`, { padding: theme.space[3] }),
}))

function Swatch() {
  const theme = useTheme()
  return <code>{theme.palette.primary}</code>
}

const App = () => (
  <ThemeProvider theme={lightTheme}>
    <Card />
    <ThemeProvider theme={{ palette: { surface: '#fff4d6' } }}>
      <Card />
    </ThemeProvider>
    <ThemeProvider theme={{ breakpoints: ['480px'] }}>
      <Card />
    </ThemeProvider>
    <ThemeProvider theme={{ palette: { primary: '#0b7a4b' } }}>
      <Swatch />
    </ThemeProvider>
  </ThemeProvider>
)
```

The result:

```html
<meta name="umber-root" content="umber-root-1x8aice" />
<div class="umber-card-root-c45tr"></div>
<div class="umber-theme-1lpp26f umber-boundary umber-scope">
  <div class="umber-card-root-c45tr"></div>
</div>
<div class="umber-theme-0 umber-boundary umber-scope">
  <div class="umber-card-root-1h3unrm"></div>
</div>
<div class="umber-theme-45hmwp umber-boundary umber-scope">
  <code>#0b7a4b</code>
</div>
```

```text
:where(:root){--umber-palette-text:#1a1a1a;--umber-palette-surface:#ffffff;--umber-space-3:16px;}
.umber-theme-1lpp26f{--umber-palette-surface:#fff4d6;}
.umber-card-root-c45tr{color:var(--umber-palette-text);background-color:var(--umber-palette-surface);}
@media (min-width: 600px){.umber-card-root-c45tr{padding:var(--umber-space-3);}}
.umber-card-root-1h3unrm{color:var(--umber-palette-text);background-color:var(--umber-palette-surface);}
@media (min-width: 480px){.umber-card-root-1h3unrm{padding:var(--umber-space-3);}}
```

(Each rule is inside its cascade layer; the layers and the `umber-scope` rule are left out here. The markup is shown with line breaks; the CSS is the engine's text, one rule on a line. It is the output of a classic server render, asserted in `packages/react/src/theme/providers.docs.ssr.test.tsx`.)

- The outermost provider has no element: the first Card is at the top, and its theme is on `:root`.
- The second provider changes one token. Its theme class declares one variable, and the Card inside has the same class as the first, because only a variable changed.
- The third provider changes a breakpoint. A breakpoint is not a token (see below), so it is written into the media rule and the Card inside has its own class. Its own theme class is `umber-theme-0`: it has nothing to declare, so no rule is written for it.

### A function of the theme above

`theme` can be a function of the theme above it. It returns the theme to give, which is merged over that theme like an object:

```tsx
<ThemeProvider theme={(outer) => ({ palette: { surface: outer.palette.text } })}>
```

The outermost provider calls it with the base theme that was given (`createStyle(theme)`, `configure({ theme })`), or with an empty object when none was. A provider of the server components build calls it with the theme of `configure({ serverTheme })`, which is the base theme everywhere. In the server components build every provider calls it with the base theme, in every render: no context tells a server component which providers are above it, and a request that renders only a part of the page (a client-side navigation in the App Router renders the segment that changed) does not render the providers of the layouts above. See [Server rendering](server-rendering.md#server-components).

### Portal content: `ThemeScope` and `useThemeClass`

Content that a portal (`createPortal`, a Vue `Teleport`) puts elsewhere in the document is outside the wrapper of the nested provider above it in the tree, so it sees the variables of `:root`, the outer theme. `ThemeScope` gives it the nested theme: it renders the wrapper of the nearest nested provider again (the same element and classes) around its children. Under the outermost provider only, or under none, it renders its children and no element.

```tsx
const { ThemeProvider, ThemeScope } = createStyle(lightTheme, { prefix: 'umber' })
const darkTheme = { palette: { text: '#f2f2f2', surface: '#101114' } }

const Dialog = () =>
  createPortal(
    <ThemeScope>
      <Card />
    </ThemeScope>,
    document.body
  )

const App = () => (
  <ThemeProvider theme={lightTheme}>
    <ThemeProvider theme={darkTheme}>
      <Dialog />
    </ThemeProvider>
  </ThemeProvider>
)
```

`useThemeClass()` returns the class string of that wrapper, or `undefined`, for code that already has a container element of its own (the root element of a dialog component): put the class on it. A theme change reaches `ThemeScope` and `useThemeClass` as it reaches the wrapper.

A provider rendered inside portal content is merged over the providers above it in the tree, and its wrapper declares its own theme and those of the nested providers above it in the tree (the second theme class, above), so it shows them there too; the rest comes from `:root`, or from the class on `<html>`, as everywhere on the page.

Both exist in the React client build and in Vue (where `useThemeClass()` returns a computed ref). The server components build has no portal and has neither; in a client component below a nested provider of the server build they give that provider's wrapper, which declares the theme it was given. `useTheme()` in portal content reads the theme of the nearest provider in the tree, with `ThemeScope` or without it. On React Native `ThemeScope` renders its children and `useThemeClass()` returns `undefined`: a modal stays inside the React tree, so its content already reads the theme of the provider above it.

These cases are checked in a real browser (Chromium) by `packages/react/src/theme/themeProvider.browser.test.tsx`: the computed values below the wrapper of a nested provider, plain elements too; portal content with and without `ThemeScope`; a provider inside portal content under a nested provider; and, with the class of a theme on `<html>` (`isRoot`), a nested provider two and three deep, in the tree and in a portal, that follows a switch of that class for the tokens that no nested provider above it changes.

### The theme context

`ThemeContext` (React client build and React Native) is the React context that holds the real theme of the nearest provider, merged over the ones above: `<ThemeContext.Consumer>{(theme) => ...}</ThemeContext.Consumer>`, or `useContext(ThemeContext)`. With no provider above, its value is `undefined`; `useTheme()` gives the given base theme there instead, or an empty object. On the web every style of one prefix shares it, and a provider of the server build fills it too, with the plain data of its theme (see [Server rendering](server-rendering.md#what-crosses-to-the-browser)).

### Two React roots on one page

Each React root's outermost provider writes to `:root`, so several roots on one page should share a theme. An engine has one `:root` rule. Two React roots whose outermost providers share an engine (the default style, or one `createStyle`) share it: the theme of the provider that committed last is the one on `:root`, for both. Give both the same theme, which is the usual case (islands of one app). For a root that needs another theme, give its outermost provider the same theme as the other root, and put the theme it needs on a nested provider inside it: that one renders its wrapper.

## What a style function sees as `theme`

A function style (and a function sheet) gets the theme as a view of the nearest provider:

| Part of the theme                                                         | In the view                                     | Its type                 |
| ------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------ |
| A token (a string or number in `variable` mode)                           | A `var(--name)` reference                       | `` `var(--${string})` `` |
| A `fallback` token (old name `reference`)                                 | `var(--name, <base value>)`                     | `` `var(--${string})` `` |
| A `val` or `asIs` token (old names `inline`, `raw`), anything not a token | The real value, taken from the nearest provider | Its real type            |

The types say the same on the web, in React and in Vue: `theme` in a style function, in the function of a sheet, in `keyframes`, in `globalStyles` and in `Global` is `ThemeRefs<AppTheme>`, so `theme.space[1] * 2` is a type error (a reference is not a number), `theme.palette.primary` is a string that goes where a colour goes, and `theme.breakpoints` keeps its real type. `useTheme()`, `withTheme`, `ThemeProvider` and `ThemeContext` keep the real theme: they are where JavaScript needs the numbers. On React Native a style function gets real values, so there is no such type there. See [Typed styles](typed-styles.md#the-theme-of-a-style-function-themerefs).

```tsx
const Card = styled('div')(({ theme }) => ({
  padding: theme.space[2], // a reference: good where a length goes
  // margin: theme.space[1] * 2, // a type error: a reference is not a number
  margin: multiply(theme.space[1], 2), // calc(var(--space-1) * 2)
  maxWidth: theme.breakpoints[0], // breakpoints keep their type
}))
```

By default `breakpoints` and `components` are `asIs`, and everything else is a variable. The `$modes` of the theme (written by hand, or by `defineTheme` from marks such as `asIs()`) or the `modes` option changes that for any path, and a nested provider adds its `$modes` to those of the theme above, path by path: see [Tokens](tokens.md#modes-in-the-theme). Real values are why a nested theme with another breakpoint gets its own class, as above. A function in the theme (a helper, a mixin) is a real value too.

### The theme a function gets is shared: never change it

The theme given to a function of your code is one object, shared by every render and, on a server, by every request of the process: the base theme, a view the engine keeps, or the theme of a provider above. That holds for a style function, a function sheet (`StyleSheet.create(theme => ...)`), a function of `keyframes` and of `globalStyles` (and of their template forms), and the function given to `ThemeProvider` as its `theme`, on every platform. A change to it reaches every later render and request. Never write into it: build a new object instead.

In development (the development checks of the engine on the web, `NODE_ENV` other than `production` on React Native) it cannot be written: an assignment, a `delete` or an `Object.defineProperty` at any level throws a `TypeError` that names the path and the function (the label of the component, or `Global`, `keyframes <name>`, `StyleSheet`, `ThemeProvider`):

```
[umber] theme.space.3 is set by a function of "card-root". The theme is one object, shared by every render and every request, so a change to it reaches all of them: never change it. Build a new object instead, such as [...theme.space].
```

is what this component throws in development (and in production it changes the theme of every request):

```tsx
const Card = styled('div', { name: 'Card' })(({ theme }) => {
  theme.space.push(16)
  return null
})
```

What it reads is unchanged: the same values, and the same object for the same part read by the same function, render after render. In production nothing of this runs: the function gets the theme itself.

## Reading values in JavaScript: `useTheme`

`useTheme()` returns the real values of the nearest provider, merged over the providers above: `theme.palette.primary` is `'#0b7a4b'` in `Swatch`, not a reference. Use it when JavaScript needs a number or a name (a chart colour, a measured size). Do not write it into a style: a style function already receives `theme` for that, and a real value in a style makes the class depend on the theme.

`useTheme()` is the one name in both React builds, so a component that reads the theme is written once:

- In a client component it gives the theme of the nearest provider, whether a client file or a server component rendered that provider.
- In a server component (the server components build) it gives the base theme, the same in every render: a server component cannot see the providers above it.
- A component that needs the nearest theme's values in a server tree is marked `'use client'`, its code unchanged. See [Server rendering](server-rendering.md#usetheme-one-name-one-rule).

| Binding      | `useTheme()` returns                             |
| ------------ | ------------------------------------------------ |
| React        | the theme                                        |
| React Native | the theme                                        |
| Vue          | a computed ref of the theme (`useTheme().value`) |

A class component cannot call `useTheme()`. `withTheme(Component)` wraps it: the wrapper calls `useTheme()` in its render and gives the result to the component as its `theme` prop, so it is the same value in the same place (the nearest provider in a client component, the base theme in a server component, the lengths as numbers on React Native). The wrapper takes the props of the component without `theme`, typed as `useTheme()` returns it, forwards `ref`, keeps the statics and is named `withTheme(Card)`. It is in both React builds, React Native, `umber-style/react` and `umber-style/react-hybrid`; Vue keeps its composables. See [React](react.md#class-components-withtheme-and-withstyle).

In a client component of React the theme is the same object from render to render while the theme given to each provider above is (`toBe`, so it can be a dependency of a memo or an effect). A branch that a provider's theme does not change is the object of the theme above, not a copy, and an outermost provider with no given base theme gives the very object it was given.

With no provider above, `useTheme()` returns the base theme that was given on purpose (below), or an empty object when none was. A theme that a provider gave the engine does not count: once that provider unmounts, a tree with no provider has the empty theme again, in every binding. Styles still render: a style function then gets an empty theme, and one that reads a token (`theme.palette.primary`) throws a `TypeError` of the language, because `theme.palette` is `undefined`.

## Lengths and durations in a theme

Write a length where it is written with `px()` or `rem()` and a duration with `ms()`: `space: px(0, 4, 8)`, `letterSpacings: { tight: px(-0.5) }`, `motion: { duration: { fast: ms(150) } }`. They are text on the web (`'4px'`, `'1rem'`, `'150ms'`) and numbers on React Native, so one theme runs on both, and no list of keys has to say which numbers are lengths. A bare number under `space`, `sizes`, `radii`, `fontSizes`, `borderWidths` or `motion.duration` still gets `px` or `ms` on the web, with a development warning that points to the helper, and the `lengthKeys` and `timeKeys` options are deprecated: both go in 1.0. The rules, and what 1.0 changes, are in [Tokens](tokens.md#units-in-a-theme-px-rem-and-ms).

## The base theme

The engine needs one full theme to know its shape: which tokens exist and what their variables are called. It is the base theme. It comes from the first of these:

- `createStyle(theme)`, or `createEngine(theme)`.
- `configure({ serverTheme })` (or `configure({ theme })`, its deprecated alias), the theme of anything with no provider, read by every build and binding. The app configures once, at the top of its entries: see [Configure once, at the top of the app](react.md#configure-once-at-the-top-of-the-app).
- The first `ThemeProvider` that renders, or the first `themeClass(theme)` or `when(theme)` call, when none of the above was used. That theme gives the engine its shape (`engine.baseTheme`), so give the full theme to the outermost provider, not a partial one. It is not a given base theme (`engine.givenTheme` stays empty): `useTheme()` with no provider above, the outermost provider's merge and its function theme, a function style, a function sheet and `Global` with no provider, and `useTheme()` of every server component read only a theme given with `createStyle(theme)`, `configure({ theme })`, `createEngine(theme)` or `setTheme`. A provider of the server components build never gives the engine a theme at all.

With no given base theme and no provider, a style function, a function sheet and `Global` get an empty theme, and `useTheme` returns an empty object. What needs the shape of the theme still throws `There is no theme yet: render a ThemeProvider with the full theme first, or call setTheme (or configure({ theme })) before a function style, a sheet or useTheme is used.`: the engine's own calls, such as `engine.refs`, and `keyframes` steps given as a function of the theme.

Arrays are replaced as a whole in the real values: a provider with `{ space: [0, 8] }` makes `useTheme().space` that two-item array. The variables are per item, so only `--umber-space-0` and `--umber-space-1` are redeclared and `--umber-space-2` and `--umber-space-3` keep the outer values. If you need to change an array, give all of it.

A merge keeps every own member of an object, with its descriptor: a helper function that is not enumerable (the `up` of `theme.breakpoints`, made with `Object.defineProperty`) survives a nested provider that sets `breakpoints`, from that provider's object when it has one, else from the one above. A provider of a server component is the exception: its theme crosses without such members, and the browser takes those of the theme below only where its raw values are the same (see [Server rendering](server-rendering.md#hidden-members-helpers-on-breakpoints)).

## Typing your theme

A style function's `theme` needs a type. There are three ways: `createStyle(theme)` infers it, the interface `Theme` gives the shape, and `Register` names the themes of the app once, which give `Theme` its shape. The first can be mixed with either of the others, and the other two with each other. Each gives the types of [what a style function sees](#what-a-style-function-sees-as-theme): the references of the theme in a style function, the real theme in `useTheme()`.

### Way 1: `createStyle(theme)` infers it

For an app that uses UmberStyle directly: everything is inferred from the theme object, and nothing is declared.

`createStyle` takes the theme object and returns `styled`, `ThemeProvider`, `useTheme` and the rest, typed for that theme. Nothing else is needed:

```ts
const { styled } = createStyle(lightTheme, { prefix: 'umber' })

styled('div')(({ theme }) => ({ color: theme.palette.primary })) // theme.palette.primary is a var(--...) reference
```

Export the returned functions from one module of your app and import them from there. This is the way the pages use.

### Way 2: direct imports and one module declaration

For a library built on UmberStyle, such as a design system: its components import `styled` and the rest directly, and the declaration below, derived from the theme object and written once, is hidden from the users of the library. A library whose own code names the type of its theme writes it as `ThemeRefs<AppTheme>` where a style function is annotated.

The functions that `@umber-style/react` exports directly (`styled`, `ThemeProvider`, `useTheme`, `StyleSheet`, `useStyle`, `apply`, `themeClass`, `when`, `whenScheme`, `configure`) share one engine that is made on first use, and their theme type is the interface `Theme` of the binding, which extends the interface `Theme` of `@umber-style/core`. Both are empty until you merge your theme into one of them, once, or register your themes (way 3):

```tsx
import { configure, styled, ThemeProvider, useTheme } from '@umber-style/react'

export const lightTheme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}

type AppTheme = typeof lightTheme

declare module '@umber-style/core' {
  interface Theme extends AppTheme {}
}

configure({ prefix: 'umber', serverTheme: lightTheme })

export const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  padding: theme.space[2],
}))

export const App = () => (
  <ThemeProvider theme={lightTheme}>
    <Button>{useTheme().palette.primary}</Button>
  </ThemeProvider>
)
```

The declaration is derived from the object (`typeof lightTheme`), so the type and the value cannot drift apart. `configure` runs once, in a setup module that every entry calls, before the first render or theme read: defining components before it is fine, because a definition binds nothing, and in production a later call is ignored, so the first call wins, while in development other options replace the first ones with a warning and in tests they throw (see [Configure once, at the top of the app](react.md#configure-once-at-the-top-of-the-app)). It takes the same options as `createStyle` (see [Options reference](options.md)) and the base theme.

The same works with `@umber-style/vue` and `@umber-style/react-native`. The declaration in `@umber-style/core` serves all of them, so an app that uses two bindings declares it once. A declaration in the module of a binding (`declare module '@umber-style/react' { interface Theme extends AppTheme {} }`, and the same with `@umber-style/vue` and `@umber-style/react-native`) types that binding only, and the two can be used together: the binding's `Theme` has the members of both. A library whose web and phone themes give one member different types declares each in the module of its binding:

```ts
declare module '@umber-style/react' {
  interface Theme extends WebTheme {}
}

declare module '@umber-style/react-native' {
  interface Theme extends PhoneTheme {}
}
```

The binding's `Theme` extends the core's, so a member declared in `@umber-style/core` is in every binding's and cannot have another type on one of them: the compiler reports `Interface 'Theme' cannot simultaneously extend types 'Theme' and 'WebTheme'` in the declaration files of that binding (nothing with `skipLibCheck`). `umber-style/react-hybrid` takes its theme type from the React binding on both platforms. See [Typed styles](typed-styles.md).

#### A library that declares the modes of its theme

A library whose theme is an `interface` that apps extend has no object for `ThemeRefs` to read the modes from, so it says them in the interface: an optional `$modes` member. `ThemeRefs<AppTheme>` then keeps `theme.sizes.md` the number it is, where every leaf would be `var(--...)`. An app that adds parts of its own redeclares `$modes` with its entries (an interface member must be assignable to the one it extends), or the library names its modes (`interface LibraryModes`) and the app extends them (`$modes?: LibraryModes & { readonly grid: 'val' }`):

```ts
interface LibraryTheme {
  sizes: Record<string, number>
  palette: { primary: string }
  readonly $modes?: { readonly sizes: 'asIs' }
}

interface AppTheme extends LibraryTheme {
  grid: { cols: number; inner: { gap: number } }
  readonly $modes?: {
    readonly sizes: 'asIs'
    readonly grid: 'val'
    readonly 'grid.inner': 'variable'
  }
}
```

`ThemeRefs<AppTheme>` has `sizes.md` and `grid.cols` as numbers, `grid.inner.gap` and `palette.primary` as references. The open form is in the same test file. A theme made by `defineTheme` from marks is assignable to such an interface (its `$modes` names each mark), and one that marks `sizes` as `val` where the interface says `asIs` is a type error. From `packages/core/src/theme/themeRefs.test.ts` and `packages/core/src/theme/defineTheme.test.ts`.

An optional `$modes` leaves a gap: a value typed as the interface may have no `$modes` at run time, and nothing checks that a theme object given as the interface has the entries. A library that ships complete theme objects declares the required form (`readonly $modes: { ... }`) on the theme it hands out, which TypeScript then checks where the theme is written; the optional form is for the interface that an app's theme is checked against.

### Way 3: `Register`, the themes of the app

`Register` is an interface of `@umber-style/core` that an app fills once, with a record of its themes. The interface `Theme` then takes their shape: the keys that every theme has, each typed with the union of the themes' values. Every API is typed with `Theme`, so it reads that shape: `useTheme()`, `withTheme`, the `theme` of `StyleSheet.create((theme) => ...)`, of a function style of `styled`, of `Global`, `globalStyles` and `keyframes`, the `theme` of `ThemeProvider` and its function form, `themeClass`, `when`, and what `Interpolation` reads. Every binding, `umber-style` and `@umber-style/css` re-export `Register`, so a file may merge into the module it imports from.

```ts
export const light = { palette: { primary: '#0000ff' }, space: [0, 4] }
export const dark = { palette: { primary: '#ffffff' }, space: [0, 4], onlyDark: 'dark' }
export const themes = { light, dark }
```

```ts
import type { themes } from './themes'

declare module '@umber-style/core' {
  interface Register {
    themes: typeof themes
  }
}
```

```tsx
import { styled, useTheme } from '@umber-style/react'

export const Box = styled('div')(({ theme }) => ({ color: theme.palette.primary }))

export function Reader() {
  return useTheme().palette.primary // the theme is Theme: { palette: { primary: string }; space: number[] }
}
```

`ThemeRefs` reads the modes of a union of themes by part: a part is kept as it is (`asIs` or `val`) only where every theme declares it so, and a part that the themes declare differently is typed as the union of the two. A member that every theme has is read with the union of the themes' values (`mode: 'light' | 'dark'` for two themes with `mode` as a literal), and a key that only one of them has (`onlyDark` above) is not a key of `Theme`: it is an error where it is read. Give every theme the key. The `theme` of a provider takes any of the themes, or a part of one.

The themes give `Theme` its shape, and a declaration file writes `Theme` by name. So a library that wraps an API with no annotation (`export const useDsTheme = () => useTheme()`, `export const Box = styled('div')`, `export const styled = umber.styled`) keeps the app's themes: its declaration says `() => Theme`, and `Theme` is read again in the app's program.

When `Register` has no `themes`, `Theme` has the members that an app merges into it, as before: way 2 keeps working. When an app fills both, `Theme` has the members of both: a member merged into `Theme` that no theme has is added (`fromTheme` below), and one that the themes have must be assignable to theirs, else the declaration is an error (`Interface 'Theme' incorrectly extends interface ...`).

```ts
declare module '@umber-style/core' {
  interface Theme {
    fromTheme: string
  }
}
```

The three cases are compiled by the type tests of `packages/umber-style/register-types/` (`theme`, `register` and `both`). A module declaration is global to a program, so each case is a program of its own (`tsconfig.theme.json`, `tsconfig.register.json`, `tsconfig.both.json`), for `@umber-style/react`, `@umber-style/react-native`, `@umber-style/vue` and `umber-style/react-hybrid`; `packages/css/src/register.types.test.ts` compiles it for `@umber-style/css`.

#### A library registers the themes for its apps

A design system sits between UmberStyle and its apps, and under pnpm an app cannot import a package it did not install. The library fills `Register` for them: it declares a registry of its own, merges it into `Register` in its declarations, and re-exports the hooks. The merge goes in a `declare module` of the binding that the library depends on:

```ts
// the declarations of the library (index.d.ts)
export { styled, ThemeProvider, useTheme, withTheme, StyleSheet } from '@umber-style/react'

/** The registry of the library: its apps fill it with `themes`. */
export interface LibraryRegister {}

declare module '@umber-style/react' {
  interface Register extends LibraryRegister {}
}
```

```ts
// the app, which depends on the library only
import { useTheme } from 'my-library'
import { themes } from './themes'

declare module 'my-library' {
  interface LibraryRegister {
    themes: typeof themes
  }
}

const theme = useTheme() // Theme, with the shape of the themes
```

The form that works is the one above: `declare module '@umber-style/react'`, the binding's re-export of `Register`, with the binding as a dependency of the library. It was compiled under pnpm, as a library and an app that are two packages (`fixtures/register-bridge/lib` and `fixtures/register-bridge/app`, the app listing the library alone; `pnpm typecheck` runs it), and from the packed tarballs by `pnpm smoke:packed`. The other bindings have the same re-export of `Register`, but a library over `@umber-style/vue`, `@umber-style/react-native` or `umber-style/react-hybrid` was not compiled; a merge in `@umber-style/core`, which declares `Register`, was not needed and was not tried either.

A chain of two libraries works the same way, with no annotation in either. `fixtures/register-bridge` holds one as three packages: a styling layer over `@umber-style/react` (`styling`), a design-system layer over it and the binding that bridges its own registry with the fallback form of the Limits below (`design`), and an app that depends on the design-system layer alone (`chain-app`). The two libraries are built with the declaration emit of TypeScript, and the app reads what they emitted, as an installed app does. Both depend on `@umber-style/react` and nothing else: a library depends on the binding it uses, since each binding exports every type of the core that its declarations name (and the umbrella, the CSS package, the cache and the server do the same), so what a library hands on as a value is named through the binding, which a package manager that lets a package see only what it lists can resolve; `pnpm typecheck` builds the two libraries under pnpm's install, with `skipLibCheck` off, and fails when a declaration they emit names `@umber-style/core`; `pnpm smoke:packed` checks from the tarballs that every entry of every package exports the types of the core that its declarations name. They hand the APIs on by `export { }`, as values (`export const useTheme = umber.useTheme`), in wrappers that call them (`() => umber.useTheme()`), as parts (`umber.styled('div')`, `umber.styled.span`), and in components with inferred and with hand-written props. Through each of these routes the app reads its themes in `useTheme`, `withTheme`, `withStyle`, `StyleSheet.create` (an object sheet, a function sheet, and their entries in the `style` prop), `styled` and its callbacks, `Global`, `globalStyles`, `keyframes`, the theme of `ThemeProvider` (an object and a function), `themeClass` and `when`; a key no theme has and a key only one theme has are errors, and an app that registers no themes reads the built-in theme of the design-system layer. `pnpm typecheck` compiles it in the workspace with `skipLibCheck` off and keeps a budget of its type cost ([How the cost of the types is kept](typed-styles.md#how-the-cost-of-the-types-is-kept)), and `pnpm smoke:packed` builds and compiles it again over the packed tarballs.

A type that a library leaves to inference follows the same rule. `export const cache = createCache({ key: 'lib' })` and `` export const rule = css`color: red;` `` have no annotation, so the declaration emit writes the type itself, and it names the package that declares it when it can resolve that package. A library that depends on the binding alone cannot resolve `@umber-style/core` under pnpm's install, and its declarations name the binding: `import("@umber-style/react").UmberCache` and `import("@umber-style/react").SerializedStyles`, both of which the binding exports. A library that also lists `@umber-style/core` as a dependency can resolve it, and TypeScript then names the core there, which the apps of that library may not resolve. So a library depends on the binding it uses and does not add the core for these types. `fixtures/register-bridge/inferred` is such a library, and `pnpm smoke:packed` installs it from the packed tarballs under pnpm, builds its declarations with `skipLibCheck` off and fails when they name `@umber-style/core`.

## Limits

- The type of what a style function sees (`ThemeRefs`) reads the modes that the theme states in its `$modes`, written by hand, made by `defineTheme` from marks, or declared optional by an interface (a path only an interface declares is not checked against a theme object). A mark in a theme that did not go through `defineTheme` is not read. The `modes` option of the engine and `rawKeys` are not seen by the types: a token given a mode only there is typed by the mode of its part in the theme. See [Tokens](tokens.md#limits).
- The `theme` of a style function of shared code (`umber-style/react-hybrid`) is `SharedTheme<T>`, the theme as React Native holds it: what `px()`, `rem()` and `ms()` write is a `number` wherever it is, whatever the key, and under the length keys (by default `space`, `sizes`, `radii`, `fontSizes`, `borderWidths`; the `lengthKeys` option of `createStyle` for a style of its own, deprecated and removed in 1.0; the type parameter stays, given explicitly: `createStyle<AppTheme, 'space' | 'sizes'>(theme)`, `SharedTheme<AppTheme, 'space' | 'sizes'>`) every step typed as a string, a plain `string` too, is a `number`, because the same code runs on React Native, where the binding converts them. Under the keys it maps by key, not by the type of the value; a step that is an object stays as it is. `keyframes`, `globalStyles` and `Global` get `SharedTheme<T, K>` too; `useTheme()`, `withTheme` and `ThemeContext` keep the real `T`. On the web the value is still a string, so `theme.space[1] * 2` compiles and is `NaN` there: use `multiply` and the other helpers. A function that annotates its theme, `({ theme }: { theme: AppTheme })`, names `SharedTheme<AppTheme>` instead when the theme has length tokens. See [Typed styles](typed-styles.md#web-and-mobile-umber-stylereact-hybrid).
- Themes of different shapes are not compared. `Theme` has the keys that every theme of `Register` has: a key that only one of them has is an error where it is read, and nothing checks that the themes agree (a key one of them lacks is found where it is read, not where `themes` is written).
- `Theme` is one shape, not the union of the themes, so it cannot be narrowed by one of its values: with `mode: 'light'` in one theme and `mode: 'dark'` in the other, `theme.mode` is `'light' | 'dark'`, but `if (theme.mode === 'dark')` does not make `theme.onlyDark` readable.
- Themes typed with `Theme` itself (`const light: Theme = { ... }`) cannot be registered: `Theme` would take the shape of themes typed by `Theme`. The checker reports `Type alias 'RegisteredShape' circularly references itself` and `Type 'Theme' recursively references itself as a base type`, in the declaration files of the packages, so with `skipLibCheck` nothing is reported and `Theme` has none of the app's members. Type the themes by their values (`typeof light`) or by an interface of the app's own.
- A library that registers the themes for its apps and also merges an interface of its own into `Theme` (`interface Theme extends LibraryTheme {}`) gives `Theme` two bases that both have a key, of different types, once an app registers its themes: `Interface 'Theme' cannot simultaneously extend types 'Theme' and 'LibraryTheme'`, reported in the declaration files of the binding and of the library (nothing with `skipLibCheck`). The shape of the registered themes is the first base and is the one read. A library that merges its interface only while no themes are registered (`interface Theme extends LibraryFallback {}`, with `type LibraryFallback = LibraryRegister extends { themes: unknown } ? Record<never, never> : LibraryTheme`) has no such error: an app that registers its themes reads their keys and not the library's, and an app that registers none reads the library's theme. That form is compiled with `skipLibCheck` off, for both apps, by `fixtures/register-bridge` (`lib/fallback.d.ts`, and the programs `tsconfig.fallback-registered.json` and `tsconfig.fallback-default.json` of its app, which `pnpm typecheck` runs) and from the packed tarballs by `pnpm smoke:packed`. The form that merges the interface directly was compiled only outside the tests of this repository.
- Which package TypeScript names for an inferred type was measured with TypeScript 7.0.2, with `skipLibCheck` off, under pnpm's install of the packed tarballs: the binding when the library depends on it alone, the core when the library lists the core too. Only the first is checked by `pnpm smoke:packed`, for `@umber-style/react`.
- The check that each binding exports the types of the core its declarations name reads the built declaration files and matches by name: a binding that exports its own type under the name of one of the core (`Theme` of a binding extends the core's) passes it, and what a library built over `@umber-style/vue`, `@umber-style/react-native` or a path of `umber-style` hands on as a value was not compiled without the core, as the chain over `@umber-style/react` was.
- There is one registry for a program: a module declaration is global to it, so `Register` holds one `themes` record, and two apps compiled together share it. A library that merges its registry into `Register` gives every program that imports it that registry.
- The functions that `createStyle(theme)` returns keep the type of that `theme`, not `Register`.
- The shape that the first provider gave the engine stays after that provider unmounts (`engine.baseTheme`, and `engine.refs` made from it). Only what reads the theme with no provider forgets it. Give the theme to `createStyle(theme)` or `configure({ theme })` when the shape must not depend on which provider renders first.

- The module declaration names `@umber-style/core`, and TypeScript resolves that name from the file that holds the declaration. It was verified with the workspace layout of this repository. With a package manager that does not let your app see a package it did not install itself, you may need to install `@umber-style/core` directly; that was reasoned, not tried.
- `Theme` is one interface for the whole program. Two different themes in one program (two `createStyle` calls with different shapes) are typed by `createStyle`, not by `Theme`.
- With the strict style types, a key built at run time in a web style, such as the media query above, is written with `at()`: written directly it is a type error. The default types take it directly. See [Typed styles](typed-styles.md).
- A provider that changes only raw values (a breakpoint) declares nothing, and its own theme class is always `umber-theme-0`. No rule is written for it, and every such provider shares that name.
- Under a nested provider the DOM has one more element, the wrapper. It has `display: contents`, so the layout is the same, but selectors that count elements see it: a child selector (`>`), a sibling selector (`+`, `~`), `:first-child` and the like.
- Portal content without `ThemeScope` sees the outer theme (the variables of `:root`), not the theme of the nested provider above it in the tree.
- A provider inside portal content shows the themes of the nested providers above it in the tree and its own; for the rest it sees what the place of the portal sees: `:root` and the class on `<html>`, not a theme class that the app put on an element of its own between `<html>` and the provider above (a class of `themeClass` on a `<div>`), which the portal content is outside.
- A provider inside portal content that has no `colorScheme` of its own declares none: `color-scheme` there comes from `:root`, and `whenScheme` follows the system preference.
- A theme change of the outermost provider renders no styled component when only token values change. A change of a value that is not a token (a breakpoint, an `inline` token, a function in the theme) makes a new view of the theme, and every styled component with a function style renders again, as it must. What reads `useTheme()` renders again on every change.
- The `:root` rule is written in an insertion effect in the browser, after the render. Of two React roots, the one that commits last decides, and an unmounted root leaves its theme there until another provider declares one.
- In both React builds the outermost provider is the one with no provider of its engine above it in the page, of either build. The server components build cannot see the page, so its provider renders a client component that decides where the tree is whole (see [Server rendering](server-rendering.md#server-components)). A nested provider of the server build declares only the theme it was given: it cannot know the providers between it and the root. A provider of the client build below one of the server build merges over that provider's theme, which the browser part of the server provider puts into the context; its second theme class declares the themes of the nested providers above it of either build, and its own, as usual; a member of the server provider's theme that is not plain data (a function) does not reach it, and the theme above gives that member instead.
- The theme a function gets cannot be written in development only: in production a write is not stopped, and reaches every later render and request. `useTheme()` gives the theme itself, not guarded. A part copied out of the theme (`{ ...theme.palette }`) is a new object the function may change, and a write into a function, a `Date` or a `Map` of the theme is not seen. In development a provider function that returns parts of the theme above as they are (`(outer) => ({ ...outer, mode: 'dark' })`) passes on the guarded parts, which read the same and refuse a write; and each function gets its own wrapper of a part it reads, so a cache of yours keyed by a part of the theme (`theme.breakpoints`) is made once for each component there, where production makes it once.
- `isRoot` keeps working as before: no element, no class, no rule, and the class on `<html>` is yours. See [The root theme and switching](root-theme.md).
- A provider given `themes` has a theme class for its set, not the merged class for portal content of the providers above it: see [The root theme and switching](root-theme.md#several-themes-themes). A provider given `theme` alone is unchanged.
