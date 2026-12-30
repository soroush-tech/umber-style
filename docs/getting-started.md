# Getting started

After this page you can install a package and render a themed button with React, Vue, React Native or plain JavaScript. The four examples are the same idea: one theme object, one styled button, one provider.

## Install

Install the package of your platform, with its framework:

```sh
pnpm add react-umber react                      # React on the web
pnpm add vue-umber vue                          # Vue
pnpm add react-native-umber react react-native  # React Native
pnpm add react-hybrid-umber react react-native        # one source for the web and React Native
pnpm add @umber-style/core                      # plain JavaScript, no framework
```

Each of the four holds no code: it re-exports the binding of its platform at its root, with motion, right to left and the prop filter as subpaths (see [The package of each platform](#the-package-of-each-platform)), and it installs nothing for another platform. A binding can also be installed alone (`@umber-style/react`, `@umber-style/vue`, `@umber-style/react-native`), and `umber-style` gives the same under one name, installed beside the package of your platform: see [its README](https://github.com/soroush-tech/umber-style/blob/main/packages/umber-style/README.md).

Every package has a stable release on the `latest` tag of npm, which the lines above install. Prereleases go to the `alpha` and `rc` tags, for trying a change before it reaches `latest`: `pnpm add @umber-style/react@alpha`. See [Releasing](releasing.md).

`umber-style` has its paths grouped by platform and nothing else: `umber-style/react`, `umber-style/vue`, `umber-style/react-native` and `umber-style/react-hybrid`, each with the subpaths of the package of that platform, such as `umber-style/react/motion` and `umber-style/vue/is-prop-valid` (see [The entries of `umber-style`](#the-entries-of-umber-style)). It has no root entry: the engine with no framework is `@umber-style/core`. The pages use the scoped packages for web code. `umber-style/react-hybrid` is special: it is the entry for one source that runs on the web and on React Native, and its types are the intersection of both platforms. `umber-style/react` is the web binding with its own full types, like every other entry. See [Typed styles](typed-styles.md) and [Style sheets and the style prop](style-sheets.md).

The bindings declare these peer dependencies: `react` `^19.0.0`, `vue` `^3.5.0`, and `react-native` `>=0.76.0`. Every one is optional, in the bindings and in the packages of each platform: npm 7 and later and pnpm install the required peers of every package in the tree, so a required `vue` would put Vue in a React app. Install the framework your app uses (`react`, `vue`, or `react` with `react-native`) yourself, as every app does; the others are not installed, and no peer warning appears. `umber-style` declares no framework: the package of each platform declares its own. The tests run on each React 19 minor, 19.0 to 19.3. A strict nonce policy on a page rendered on a server needs React 19.2 or later (see [Content security policy](server-rendering.md#content-security-policy)). An app on the Next.js App Router runs the React that Next.js bundles, not the one it installs.

On the Next.js App Router, add the registry of `@umber-style/next` once, around the page, in the root layout: `import { StyleRegistry } from '@umber-style/next'`, then `<body><StyleRegistry>{children}</StyleRegistry></body>`. It writes the styles of each request into the stream, server components and client components, with the request's nonce under a content security policy. `next` is a peer dependency of `@umber-style/next` (`^16.3.0`), not of `@umber-style/react`: the `StyleRegistry` of `@umber-style/react/next` throws when it renders, and names `@umber-style/next`. The whole set-up, file by file, is in [Next.js App Router](nextjs.md); how the registry works is in [A registry for the Next.js App Router](cache-and-server.md#a-registry-for-the-nextjs-app-router).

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

## The package of each platform

A build plugin (`@umber-style/vite-react`, `@umber-style/vite-vue`, `@umber-style/turbopack-next`) is in none of them: install the one for your build beside the package. Neither is `@umber-style/next`, the registry of the Next.js App Router, which a Next.js app installs itself (see [Next.js App Router](nextjs.md#install-and-the-files-of-a-set-up)). The pages use the scoped names; the root of each package has the same names.

### `react-umber`

<!-- readme:react-umber-api start -->

| Entry                             | What it is                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `react-umber`                     | The React binding, `@umber-style/react`                                                                           |
| `react-umber/motion`              | The builders of `@umber-style/motion`, which a server component can call                                          |
| `react-umber/motion/hooks`        | The motion hooks of `@umber-style/motion/react`                                                                   |
| `react-umber/motion/hooks/<hook>` | One hook by name: `useAnimate`, `useInView`, `useMotionValue`, `useSpringValue`, `useToggle`, `useTransformValue` |
| `react-umber/rtl`                 | `rtl()` and `dir()` of `@umber-style/rtl`                                                                         |
| `react-umber/is-prop-valid`       | `isPropValid` (also the default export) for React                                                                 |
| `react-umber/testing`             | `resetForTests`                                                                                                   |

<!-- readme:react-umber-api end -->

### `vue-umber`

<!-- readme:vue-umber-api start -->

| Entry                           | What it is                                                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `vue-umber`                     | The Vue binding, `@umber-style/vue`                                                                               |
| `vue-umber/motion`              | The builders of `@umber-style/motion`                                                                             |
| `vue-umber/motion/hooks`        | The motion composables of `@umber-style/motion/vue`                                                               |
| `vue-umber/motion/hooks/<hook>` | One hook by name: `useAnimate`, `useInView`, `useMotionValue`, `useSpringValue`, `useToggle`, `useTransformValue` |
| `vue-umber/rtl`                 | `rtl()` and `dir()` of `@umber-style/rtl`                                                                         |
| `vue-umber/is-prop-valid`       | `isPropValid` (also the default export) for Vue                                                                   |
| `vue-umber/testing`             | `resetForTests`                                                                                                   |

<!-- readme:vue-umber-api end -->

### `react-native-umber`

<!-- readme:react-native-umber-api start -->

| Entry                                    | What it is                                                                                                                                                                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-native-umber`                     | The React Native binding, `@umber-style/react-native`                                                                                                                                                            |
| `react-native-umber/animated`            | The animated driver, which needs the animation library                                                                                                                                                           |
| `react-native-umber/motion`              | The builders of `@umber-style/motion`                                                                                                                                                                            |
| `react-native-umber/motion/hooks`        | The motion hooks, which need the animation library                                                                                                                                                               |
| `react-native-umber/motion/hooks/<hook>` | One hook by name: `useAnimate`, `useInView`, `useMotionValue`, `useSpringValue`, `useToggle`, `useTransformValue`, `useLayoutTransition` (with no animation library), `useScrollProgress`, `useTimelineProgress` |
| `react-native-umber/rtl`                 | `rtl()` and `dir()` of `@umber-style/rtl`                                                                                                                                                                        |
| `react-native-umber/is-prop-valid`       | `isPropValid` (also the default export) for React Native's components                                                                                                                                            |
| `react-native-umber/testing`             | `resetForTests`                                                                                                                                                                                                  |

<!-- readme:react-native-umber-api end -->

### `react-hybrid-umber`

<!-- readme:react-hybrid-umber-api start -->

| Entry                                    | What it is                                                                                                                                                                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-hybrid-umber`                     | The React binding on the web, the React Native binding under the `react-native` condition, one set of types                                                                                                      |
| `react-hybrid-umber/motion`              | The builders of `@umber-style/motion`                                                                                                                                                                            |
| `react-hybrid-umber/motion/hooks`        | The motion hooks for web and mobile                                                                                                                                                                              |
| `react-hybrid-umber/motion/hooks/<hook>` | One hook by name: `useAnimate`, `useInView`, `useMotionValue`, `useSpringValue`, `useToggle`, `useTransformValue`, `useLayoutTransition` (with no animation library), `useScrollProgress`, `useTimelineProgress` |
| `react-hybrid-umber/rtl`                 | `rtl()` and `dir()` of `@umber-style/rtl`                                                                                                                                                                        |
| `react-hybrid-umber/is-prop-valid`       | `isPropValid` (also the default export): the filter of React, or of React Native under its condition                                                                                                             |
| `react-hybrid-umber/testing`             | `resetForTests`                                                                                                                                                                                                  |

<!-- readme:react-hybrid-umber-api end -->

## The entries of `umber-style`

<!-- readme:umber-style-api start -->

The paths are grouped by platform, and those of a platform are the entries of its package (see [The package of each platform](#the-package-of-each-platform)). There is no other path. `umber-style` has no dependency of its own: install it beside the package of your platform, for example `pnpm add umber-style react-umber react`.

| Entry                                          | The same as                              |
| ---------------------------------------------- | ---------------------------------------- |
| `umber-style/react`                            | `react-umber`                            |
| `umber-style/react/motion`                     | `react-umber/motion`                     |
| `umber-style/react/motion/hooks`               | `react-umber/motion/hooks`               |
| `umber-style/react/motion/hooks/<hook>`        | `react-umber/motion/hooks/<hook>`        |
| `umber-style/react/rtl`                        | `react-umber/rtl`                        |
| `umber-style/react/is-prop-valid`              | `react-umber/is-prop-valid`              |
| `umber-style/react/testing`                    | `react-umber/testing`                    |
| `umber-style/vue`                              | `vue-umber`                              |
| `umber-style/vue/motion`                       | `vue-umber/motion`                       |
| `umber-style/vue/motion/hooks`                 | `vue-umber/motion/hooks`                 |
| `umber-style/vue/motion/hooks/<hook>`          | `vue-umber/motion/hooks/<hook>`          |
| `umber-style/vue/rtl`                          | `vue-umber/rtl`                          |
| `umber-style/vue/is-prop-valid`                | `vue-umber/is-prop-valid`                |
| `umber-style/vue/testing`                      | `vue-umber/testing`                      |
| `umber-style/react-native`                     | `react-native-umber`                     |
| `umber-style/react-native/animated`            | `react-native-umber/animated`            |
| `umber-style/react-native/motion`              | `react-native-umber/motion`              |
| `umber-style/react-native/motion/hooks`        | `react-native-umber/motion/hooks`        |
| `umber-style/react-native/motion/hooks/<hook>` | `react-native-umber/motion/hooks/<hook>` |
| `umber-style/react-native/rtl`                 | `react-native-umber/rtl`                 |
| `umber-style/react-native/is-prop-valid`       | `react-native-umber/is-prop-valid`       |
| `umber-style/react-native/testing`             | `react-native-umber/testing`             |
| `umber-style/react-hybrid`                     | `react-hybrid-umber`                     |
| `umber-style/react-hybrid/motion`              | `react-hybrid-umber/motion`              |
| `umber-style/react-hybrid/motion/hooks`        | `react-hybrid-umber/motion/hooks`        |
| `umber-style/react-hybrid/motion/hooks/<hook>` | `react-hybrid-umber/motion/hooks/<hook>` |
| `umber-style/react-hybrid/rtl`                 | `react-hybrid-umber/rtl`                 |
| `umber-style/react-hybrid/is-prop-valid`       | `react-hybrid-umber/is-prop-valid`       |
| `umber-style/react-hybrid/testing`             | `react-hybrid-umber/testing`             |

<!-- readme:umber-style-api end -->

## Moving from 0.25

0.26.0 removes the paths of `umber-style` that belong to no platform, and `umber-style/react/next`. Add the package of your platform (`react-umber`, `vue-umber`, `react-native-umber` or `react-hybrid-umber`), which `umber-style` no longer installs, and take the path of your platform:

<!-- readme:moving start -->

| Removed                                  | Plain JavaScript            | React                                      | Vue                             | React Native                             | Web and React Native                     |
| ---------------------------------------- | --------------------------- | ------------------------------------------ | ------------------------------- | ---------------------------------------- | ---------------------------------------- |
| `umber-style`                            | `@umber-style/core`         | `umber-style/react`                        | `umber-style/vue`               | `umber-style/react-native`               | `umber-style/react-hybrid`               |
| `umber-style/testing`                    | `@umber-style/core/testing` | `umber-style/react/testing`                | `umber-style/vue/testing`       | `umber-style/react-native/testing`       | `umber-style/react-hybrid/testing`       |
| `umber-style/rtl`                        | `@umber-style/rtl`          | `umber-style/react/rtl`                    | `umber-style/vue/rtl`           | `umber-style/react-native/rtl`           | `umber-style/react-hybrid/rtl`           |
| `umber-style/is-prop-valid/react`        |                             | `umber-style/react/is-prop-valid`          |                                 |                                          | `umber-style/react-hybrid/is-prop-valid` |
| `umber-style/is-prop-valid/vue`          |                             |                                            | `umber-style/vue/is-prop-valid` |                                          |                                          |
| `umber-style/is-prop-valid/react-native` |                             |                                            |                                 | `umber-style/react-native/is-prop-valid` | `umber-style/react-hybrid/is-prop-valid` |
| `umber-style/react/next`                 |                             | `@umber-style/next` (installed by the app) |                                 |                                          |                                          |

<!-- readme:moving end -->

<!-- readme:umber-style-missing start -->

- With the package of a platform not installed, `umber-style/<platform>` has nothing to re-export. Node names it (`Cannot find package 'react-umber'`), and so does TypeScript with `skipLibCheck` off (`TS2307`). A Vite build says only `"styled" is not exported by ".../umber-style/dist/react.mjs"`, and TypeScript with `skipLibCheck` on says only that the module has no exported member: both mean that `react-umber` (or the package of the platform in the path) is missing.

<!-- readme:umber-style-missing end -->

## Next

- [How it works](how-it-works.md) explains what just happened.
- [Writing styles](writing-styles.md) covers `styled` in full.
- [Themes](themes.md) covers nesting and typing your theme.

## Limits

- The install lines install the release on `latest`; the examples here are checked against the code of this repository, which can be ahead of that release (see the release notes of each package).
- The React Native example was compiled against the real `react-native` types and run against a stand-in for the platform in a test. The binding has run in a real app: an Expo example on an iPhone in Expo Go (themes, a nested theme, state keys and the animated entry); Android has not been observed.
- The Vue template form is compiled and rendered on a server in a test; it is not run in a browser in this repository.
