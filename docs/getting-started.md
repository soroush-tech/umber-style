# Getting started

After this page you can install a package and render a themed button with React, Vue, React Native or plain JavaScript. The four examples are the same idea: one theme object, one styled button, one provider.

## Install

Install the package for your platform:

```sh
pnpm add @umber-style/react        # React on the web
pnpm add @umber-style/vue          # Vue
pnpm add @umber-style/react-native # React Native
pnpm add @umber-style/core         # plain JavaScript, no framework
pnpm add umber-style               # all of them, as subpaths
```

Every package has a stable release on the `latest` tag of npm, which the lines above install. Prereleases go to the `alpha` and `rc` tags, for trying a change before it reaches `latest`: `pnpm add umber-style@alpha`. See [Releasing](releasing.md).

`umber-style` re-exports the core at its root and each binding as `umber-style/react`, `umber-style/react-native` and `umber-style/vue`, with `@umber-style/rtl` as `umber-style/rtl` and the prop filters as `umber-style/is-prop-valid/react`, `/vue` and `/react-native`. The pages use the scoped packages for web code. `umber-style/react-hybrid` is special: it is the entry for one source that runs on the web and on React Native, and its types are the intersection of both platforms. `umber-style/react` is the web binding with its own full types, like every other entry. See [Typed styles](typed-styles.md) and [Style sheets and the style prop](style-sheets.md).

The bindings declare these peer dependencies: `react` `^19.0.0`, `vue` `^3.5.0`, and `react-native` `>=0.76.0`. Every one is optional, in the bindings and in `umber-style`: npm 7 and later and pnpm install the required peers of every package in the tree, so a required `vue` would put Vue in a React app that installs `umber-style`. Install the framework your app uses (`react`, `vue`, or `react` with `react-native`) yourself, as every app does; the others are not installed, and no peer warning appears. `umber-style` also lists `next`, `react-native-reanimated` and `react-native-worklets` as optional peers, with the ranges of the bindings, so a strict layout (pnpm without hoisting, Yarn Plug'n'Play) lets the bindings inside it find what the app installs. The tests run on each React 19 minor, 19.0 to 19.3. A strict nonce policy on a page rendered on a server needs React 19.2 or later (see [Content security policy](server-rendering.md#content-security-policy)). An app on the Next.js App Router runs the React that Next.js bundles, not the one it installs.

On the Next.js App Router, add the registry of `@umber-style/next` once, around the page, in the root layout: `import { StyleRegistry } from '@umber-style/next'`, then `<body><StyleRegistry>{children}</StyleRegistry></body>`. It writes the styles of each request into the stream, server components and client components, with the request's nonce under a content security policy. `next` is a peer dependency of `@umber-style/next` (`^16.3.0`), not of `@umber-style/react`: the `StyleRegistry` of `@umber-style/react/next` throws when it renders, and names `@umber-style/next`. The umbrella gives the same registry as `umber-style/react/next`. The whole set-up, file by file, is in [Next.js App Router](nextjs.md); how the registry works is in [A registry for the Next.js App Router](cache-and-server.md#a-registry-for-the-nextjs-app-router).

## React

```tsx
import { createRoot } from 'react-dom/client'
import { createStyle } from '@umber-style/react'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}

const { styled, ThemeProvider } = createStyle(theme, { prefix: 'umber' })

const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  padding: theme.space[2],
  '&:hover': { opacity: 0.8 },
}))

const App = () => (
  <ThemeProvider theme={theme}>
    <Button>Save</Button>
  </ThemeProvider>
)

createRoot(document.getElementById('root') as HTMLElement).render(<App />)
```

The page ends up as:

```html
<button class="umber-button-root-15gvy7r">Save</button>
```

The provider renders no element: the variables of its theme are declared on `:root`, in the style element of the engine. A provider nested inside another renders a wrapper with its own theme: see [Themes](themes.md).

The hashes in these pages come from real output; yours will differ if your theme or styles differ.

## One set-up module, imported first

An app that imports `styled` and the rest from the package, with no `createStyle`, sets the default style with `configure` (React, Vue and React Native). Call it in a module of its own, and import that module first in the entry:

```ts
// setup.ts
import { configure } from '@umber-style/react'
import { theme } from './theme'

configure({ prefix: 'app', serverTheme: theme })
```

```ts
// main.ts, the entry
import './setup' // first: a module below may use the default style as it loads
import './app'
```

A call that comes after the default style was used throws `configure must be called before the default style is used.`, before the app is mounted. A module that reads a sheet or renders a styled element at its top level is such a use. In development the error ends with the stack of the first use: find your module in it, and import the set-up module before it. See [Configure once, at the top of the app](react.md#configure-once-at-the-top-of-the-app).

## Vue

```ts
import { createApp, h } from 'vue'
import { createStyle } from '@umber-style/vue'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}

const { styled, ThemeProvider } = createStyle(theme, { prefix: 'umber' })

const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  padding: theme.space[2],
  '&:hover': { opacity: 0.8 },
}))

createApp({
  render: () => h(ThemeProvider, { theme }, () => h(Button, null, () => 'Save')),
}).mount('#app')
```

The examples use render functions. A template of a single-file component uses the same components: one is compiled with the compiler of single-file components in a test of the Vue binding, and gives the class names of the same tree written with `h` (see [Vue](vue.md#limits)).

## React Native

```tsx
import { Pressable, Text } from 'react-native'
import { createStyle } from '@umber-style/react-native'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}

const { styled, ThemeProvider } = createStyle(theme)

const Button = styled(Pressable)(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  padding: theme.space[2],
  borderRadius: 8,
}))

const Label = styled(Text)(({ theme }) => ({ color: theme.palette.onPrimary }))

const App = () => (
  <ThemeProvider theme={theme}>
    <Button>
      <Label>Save</Label>
    </Button>
  </ThemeProvider>
)
```

On React Native `styled` needs a component, not a tag name, and a style function receives the real values (`padding: 8`), not variable references. There is no `:hover`, no media query and no class: a style is an object of the platform's own keys. See [React Native](react-native.md).

## Plain JavaScript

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

`button` is `umber-sarboa`. `light` is `umber-theme-jg3s2a umber-boundary umber-scheme-light`: put it on an element and every `var(--umber-...)` below it has a value. Put `night` there instead and the same `button` class turns dark.

## The entries of `umber-style`

<!-- readme:umber-style-api start -->

| Entry                                    | What it is                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `umber-style`                            | The engine of `@umber-style/core`: `createEngine`, the cache, theme classes, the helpers of tokens                   |
| `umber-style/react`                      | The React binding, on the web, with its full types                                                                   |
| `umber-style/react-hybrid`               | The React binding on the web, and the React Native binding under the `react-native` condition, with one set of types |
| `umber-style/react/next`                 | The registry of the Next.js App Router                                                                               |
| `umber-style/react-native`               | The React Native binding                                                                                             |
| `umber-style/react-native/animated`      | The animated entry of the React Native binding                                                                       |
| `umber-style/vue`                        | The Vue binding                                                                                                      |
| `umber-style/testing`                    | `resetForTests`                                                                                                      |
| `umber-style/rtl`                        | `rtl()` and `dir()` of `@umber-style/rtl`: the plugin of `configure` that writes both directions of a class          |
| `umber-style/is-prop-valid/react`        | `isPropValid` (also the default export) for React, from `@umber-style/is-prop-valid`                                 |
| `umber-style/is-prop-valid/vue`          | The same filter under Vue's names                                                                                    |
| `umber-style/is-prop-valid/react-native` | The same filter for the props of React Native's components                                                           |

<!-- readme:umber-style-api end -->

## Next

- [How it works](how-it-works.md) explains what just happened.
- [Writing styles](writing-styles.md) covers `styled` in full.
- [Themes](themes.md) covers nesting and typing your theme.

## Limits

- The install lines install the release on `latest`; the examples here are checked against the code of this repository, which can be ahead of that release (see the release notes of each package).
- The React Native example was compiled against the real `react-native` types and run against a stand-in for the platform in a test. The binding has run in a real app: an Expo example on an iPhone in Expo Go (themes, a nested theme, state keys and the animated entry); Android has not been observed.
- The Vue template form is compiled and rendered on a server in a test; it is not run in a browser in this repository.
