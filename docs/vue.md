# Vue

After this page you can use the Vue binding: the provider, a reactive `useTheme`, sheets in `setup`, and the differences from the React API.

`@umber-style/vue` needs `vue` `^3.5.0`. The names are the same as in the React binding. What differs comes from how Vue works: components take attributes and slots, not props and children, and the theme is a computed ref.

## Getting the API

`createStyle(theme, options)` and the direct imports work as in [React](react.md): `configure({ prefix, serverTheme })` once, before first render (`serverTheme` is the theme components read with no provider above, and `theme` still works as its alias; `resetForTests()` of `@umber-style/vue/testing` clears the configuration for a test; a definition such as `styled(...)(...)` binds nothing, so the order of the modules does not matter, see [Configure once, at the top of the app](react.md#configure-once-at-the-top-of-the-app)), or `createStyle(theme)` for a typed, separate engine. The result of `createStyle` also has `engine` and `cache`, and the default style has `getEngine()`. `bindEngine(engine)` gives the same API over an engine you made yourself with `createEngine` of the core.

## A themed component and a sheet

```ts
import { createApp, defineComponent, h } from 'vue'
import { createStyle } from '@umber-style/vue'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}
const { styled, StyleSheet, useStyle, useTheme, ThemeProvider } = createStyle(theme, {
  prefix: 'umber',
})

const sheet = StyleSheet.create((theme) => ({
  box: { padding: theme.space[2] },
  active: { backgroundColor: theme.palette.primary },
}))

const Card = styled('div', { name: 'Card' })({ color: 'inherit' })

const Box = defineComponent({
  props: { isActive: Boolean },
  setup(props) {
    const styles = useStyle(sheet)
    const current = useTheme()
    return () =>
      h(
        Card,
        { style: [styles.box, props.isActive && styles.active] },
        () => current.value.palette.primary
      )
  },
})

createApp({
  render: () => h(ThemeProvider, { theme }, () => h(Box, { isActive: true })),
}).mount(document.createElement('div'))
```

It renders the card alone: the outermost provider renders no element, and declares its theme on `:root`.

```html
<div class="umber-card-root-1l5hymm umber-card-root-o63tmj">#1b5fd1</div>
```

## What is different from React

| Area                                                                 | Vue                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Styled components                                                    | Read `attrs`, not props. They take any attribute; only `style` is typed, as `StyleProp`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `class`                                                              | Used instead of `className`: a string, array or object, as in Vue                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Forwarding                                                           | Every attribute but `as`, `theme`, `class` and `style` goes to a string tag unless `shouldForwardProp` says otherwise: Vue has no default filter of HTML attributes (see below). A component that is not made by `styled`, as the target or given through `as`, gets every attribute but `theme` and `style`, `as` included, with the engine's classes in `class`; a given `shouldForwardProp` filters its attributes too (since 0.16.0; before, an `as` component got every attribute), and when it rejects `as`, `as` replaces the component, as in React. Listeners (`onClick`) are attributes and are forwarded; slots are passed on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `styled`, `StyleSheet.create`, `keyframes`, `globalStyles`, `Global` | The `theme` of a function is typed `ThemeRefs<AppTheme>`, the references that it is at run time, as in React: `theme.space[1] * 2` is a type error. See [Typed styles](typed-styles.md#the-theme-of-a-style-function-themerefs)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `useTheme()`                                                         | Returns a computed ref of the real theme: read `.value`. It is reactive. Call it in `setup`. With no provider and no base theme its value is an empty object                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `useThemeClass()`                                                    | Returns a computed ref of the class string of the wrapper of the nearest nested provider, or `undefined`. Call it in `setup`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `useSwitchTheme(switchKey?)`                                         | Call it in `setup`. Returns `[name, setTheme]`: `name` is a ref that is `undefined` on a server and until the component is mounted (unless the provider was given [`choices`](#the-theme-the-visitor-chose-on-a-server)), then the chosen name (the default's while nothing is chosen under a named default), or `'system'` while the switch follows the system; `setTheme(name)` chooses another, stores it in `localStorage` and the provider writes the attribute, so no styled component renders again; where the provider follows the device (`system`, or `defaultTheme: 'system'`), `setTheme('system')` returns to the system's scheme: under a `'system'` default the choice and the attribute are removed, under a named one `'system'` is stored and written as the attribute ([Following the device](root-theme.md#following-the-device-system)). With a `switchKey` it is the switch of the nested provider with that key; with none, the switch of the page (the outermost provider with `themes`). `useSwitchTheme<typeof themes>(key)` limits the names in the types; an unknown name is a warning in development and is ignored. A nested provider with a `switchKey` renders a `<script>` as its first child and `data-allow-mismatch="attribute"` on its wrapper, so the stored name that the script sets before the first paint is not a hydration mismatch (`packages/vue/src/themeSwitch.test.ts`) |
| `useSelectTheme(switchKey?)`                                         | Call it in `setup`. Returns `[current, setTheme, themes]` for a picker: `current` is the name of `useSwitchTheme`, and `themes` a ref of the names of the switch, with `'system'` last when it can follow the system; empty on a server and until mounted. See [A theme picker](root-theme.md#a-theme-picker)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `ThemeScope`                                                         | Renders the wrapper of the nearest nested provider again around its default slot, for content that a `Teleport` puts elsewhere; under the outermost provider, the slot alone                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `useStyle(sheet)`                                                    | Call it in `setup`. An object sheet (`StyleSheet.create({ ... })`) needs no `useStyle`: it is its entries, and `useStyle` returns it as it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `useStyleValue(initial, unit?)`                                      | Call it in `setup`. A number (or a percentage as text: `useStyleValue('10%')`) that a style reads through a CSS variable: `{ left }` or `${left}` in a style, `left.value = 40` changes it with no render. See [Writing styles](writing-styles.md#a-value-that-changes-without-a-render)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `useCache()`                                                         | Call it in `setup`. The cache of the nearest `CacheProvider`, else the style's own. See [Cache and server](cache-and-server.md#usecache-the-cache-of-a-component)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `apply(...entries)`                                                  | Returns `{ class }`, not `{ className }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `css(...styles)`                                                     | A sheet entry, as in React. Vue reads an object given to `class` as a map of class names, so `class: value` gives no class: write `String(value)` or `v-bind="apply(value)"`. In the `style` attribute of a styled component it works alone or in a list                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `ThemeProvider`                                                      | Props `theme` (an object, or a function of the theme above), `colorScheme`, `as` and `isRoot`; or `themes`, `system`, `defaultTheme` (the outermost provider may leave it out: `'system'` when `system` is given, else the first name; required on a provider with a `switchKey`; a nested provider with neither takes the default of the switch above), `switchKey`, `colorSchemes`, `system`, `attribute` and `storageKey` for several named themes, where `theme` is then the name to show and controls the provider (see [The root theme and switching](root-theme.md#several-themes-themes)). Neither `theme` nor `themes` is a `TypeError`. The outermost provider renders no element; the attributes you pass (`class`, `id`) go to the wrapper of a nested provider                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Helpers                                                              | `add`, `alpha`, `at`, `divide`, `multiply`, `negate` and `subtract` are exported, as in React. The style types (`WebStyleObject` and the others) are exported as types                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Types                                                                | `Theme` (the theme of the default style, which extends the core's), `StyledComponent` (a Vue component), `StyleProp` and `SheetStyleProp` (what `style` takes), `StyledOptions`, `FilteringStyledOptions`, `CreateStyled`, `PropsOf`, `Interpolation`, and the core's `CSSObject`, `SerializedStyles`, `Keyframes` and `UmberCache`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Templates                                                            | `styled`, `css`, `keyframes` and `globalStyles` take the template form of [Writing styles](writing-styles.md). A function in a template is called with the attributes and `theme`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

`styled.div(...)` and the other tags are shorthands for `styled('div')(...)`, and `target` adds a class of your own after the engine's classes, as in React: see [Writing styles](writing-styles.md).

Vue forwards every attribute to a string tag by default, where React keeps the props that are not HTML or SVG attributes off the element. In Vue, attributes that a component does not declare fall through to its element by design, they are written as they are given (`tabindex`, `stroke-width`, `for`, kebab-case or camelCase), and a list of React's names would drop the ones a template writes. Give `shouldForwardProp` to keep a prop off the element: `@umber-style/is-prop-valid/vue` is a filter of the attributes as Vue writes them, opt-in (see [Prop filters](prop-filters.md#vue)).

Entries in `style` work as in React: sheet entries and objects, in arrays, falsy values dropped, merged into one class, with no style attribute. In the browser a class made from a plain object is removed when no element uses it, as in React (see [No inline styles](no-inline-styles.md)): the element holds it through a function ref that the binding puts on it only when it is given a plain object. Vue merges the style objects of an array into one object, and keeps only the enumerable string keys of each. A sheet entry therefore has one enumerable key, a custom property named after its class with the value `null`, and the binding reads the entries back from those keys and turns them into class names before Vue renders anything.

A sheet entry given to the `style` of a plain element renders nothing in Vue on the client: Vue skips a `null` style value. Vue's server renderer writes `style=""` for any `style` prop, whatever it holds (an empty object or `null` as well), so a plain element given a `style` gets an empty attribute on the server; nothing declared is in it. For a plain element use `apply`.

A nested provider (under an outermost one with the theme above) given `{ palette: { primary: '#c2410c' } }`, a `class` of `mine` and `as: 'section'` renders `<section class="umber-theme-1an5zox umber-boundary umber-scope mine">`: the class of the theme it was given, the boundary, the scope, and yours (below another nested provider, the class of the nested themes merged comes after the boundary: see [Themes](themes.md#the-provider)) (`packages/vue/src/providers.docs.test.ts`).

There is no theme context to export in Vue: the providers use `provide` and `inject`, and `useTheme` reads them.

## Direction

`<Direction dir="ltr">` renders its default slot in a `div` with that `dir` attribute, for an area of the other direction than the page, or around the whole app. The wrapper has the class of a styled component of the default style with `display: contents`, so it takes no space and has no `style` attribute. `dir` is `'ltr'` or `'rtl'` and is required; its props are the type `DirectionProps` (`import type { DirectionProps } from '@umber-style/vue'`), as in the other bindings. It provides nothing (`packages/vue/src/Direction.test.ts`). Alone it sets the attribute: text direction and logical properties follow it. With the plugin `rtl()` of `@umber-style/rtl` in `configure`, the classes that hold both directions follow it too: see [Right to left](right-to-left.md). The Vue binding has not been run with the plugin in a browser or an app.

## A cache for a subtree

`CacheProvider`, with a `value` prop, gives the components in its slot its cache through `provide` and `inject`, with the same guarantees as in React (see [The cache and server packages](cache-and-server.md)): classes, entries of `useStyle` and `apply` of them, entries and `css()` values in `style`, `Global`, keyframes, the root theme and the theme classes go to that cache, by the engine of the same theme over it (`packages/vue/src/CacheProvider.test.ts`). What differs: `value` is read once, in `setup`, as `isRoot` is; to give the subtree another cache, render another provider (a new `key`). Vue has no automatic style elements, so there is nothing to turn off on a server. `inject` has no order to keep, so a styled component of an app that never sets up a `CacheProvider` makes no call for it, and one of an app that does calls `inject` on each render.

## Server rendering

`createSSRApp` and `renderToString` from `vue/server-renderer` work, and `extractPageStyles(cache, html, { context })` gives the CSS of a page, given the `context` that `renderToString(app, context)` ran with, which holds the root theme of that page: see [Server rendering](server-rendering.md). There is no second build for Vue.

## The theme the visitor chose, on a server

A server cannot read `localStorage`, so it renders the default theme. A cookie tells it the choice. `themeCookie()` writes the cookie, `readThemeChoices` of `@umber-style/server/cookie` reads it, and `choices` hands it to the provider. What each part does, what the cookie holds and when not to use it: [The root theme and switching](root-theme.md#the-chosen-theme-from-a-server-theme-cookies).

```sh
pnpm add @umber-style/server
```

This is `packages/umber-style/readme-examples/server.cookie.vue.test.ts`, which renders the page, mounts it and switches it:

```ts
import { extractPageStyles } from '@umber-style/core'
import { readThemeChoices, themeCookie } from '@umber-style/server/cookie'
import {
  configure,
  createStyle,
  themeAttributes,
  themeScript,
  useSwitchTheme,
  type ThemeChoices,
} from '@umber-style/vue'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

// The module that the server and the browser both import. The plugin keeps each choice in a cookie.
configure({ plugins: [themeCookie()] })

const themes = {
  light: { palette: { surface: '#ffffff', text: '#1a1a1a' } },
  dark: { palette: { surface: '#101114', text: '#f2f2f2' } },
}
const { styled, ThemeProvider, cache } = createStyle(themes.light)

const Main = styled('main')(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
}))

function useToggle() {
  const [name, setTheme] = useSwitchTheme<typeof themes>()
  const toggle = () => setTheme(name.value === 'dark' ? 'light' : 'dark')
  return () => h('button', { onClick: toggle }, name.value ?? 'light')
}

const Toggle = defineComponent({ setup: useToggle })

export const createApp = (choices: ThemeChoices) =>
  createSSRApp({
    render: () =>
      h(ThemeProvider, { themes, defaultTheme: 'light', choices }, () =>
        h(Main, null, () => h(Toggle))
      ),
  })

// On the server, for each request: render with the choices of its Cookie header.
export async function render(cookieHeader: string | undefined) {
  const choices = readThemeChoices(cookieHeader)
  const options = { names: Object.keys(themes), defaultTheme: 'light', choices }
  const attributes = Object.entries(themeAttributes(options))
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('')
  const context = {}
  const html = await renderToString(createApp(choices), context)
  const style = extractPageStyles(cache, html, { context }).tag
  // The browser needs the same choices. readThemeChoices lets no `<` through.
  const script = `<script>window.themeChoices = ${JSON.stringify(choices)};${themeScript(options)}</script>`
  return `<!doctype html><html${attributes}><head>${style}${script}</head><body><div id="root">${html}</div></body></html>`
}

// In the browser:
// createApp(window.themeChoices).mount('#root')
```

`createApp` is one function for both sides, given the same `choices`; with TypeScript, declare `themeChoices: ThemeChoices` on `Window`. In a template, `choices` is `:choices="choices"` on the provider. Send the page with `Cache-Control: private` or `Vary: Cookie`, since it differs from one visitor to the next.

## What the binding exports

<!-- readme:vue-api start -->

| Name                                                                     | What it is                                                                           |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `createStyle(theme, options?)`, `bindEngine(engine)`                     | A new style for one theme, or the same over an engine you made                       |
| `configure(options)`, `getEngine()`                                      | The options and `serverTheme` of the default style, once for the program; its engine |
| `styled`, `StyleSheet`, `useStyle`, `useStyleValue`, `apply`, `css`      | Styling, sheets and putting entries on elements                                      |
| `ThemeProvider`, `useTheme`, `ThemeScope`, `useThemeClass`, `themeClass` | The theme; `useTheme` is a computed ref                                              |
| `ThemeScript`, `themeScript`, `themeAttributes`                          | The stored or chosen theme at the first paint                                        |
| `Direction`, `CacheProvider`                                             | An area in one direction; a cache for a subtree                                      |
| `when`, `whenScheme`, `keyframes`, `globalStyles`, `Global`              | Theme conditions, animations and global styles                                       |
| `add`, `alpha`, `divide`, `multiply`, `negate`, `subtract`               | The helpers of tokens                                                                |
| `@umber-style/vue/testing`                                               | `resetForTests`                                                                      |

<!-- readme:vue-api end -->

## Limits

<!-- readme:vue-limits start -->

- Examples use render functions. A template of a single-file component that names styled components and providers is compiled with `vue/compiler-sfc` in `packages/vue/src/template.node.test.ts` and gives the class names of the same tree written with `h`; that test renders it on a server. The compiled template in a browser, and the other blocks of a single-file component (`<script setup>`, `<style>`), are not run in this repository.
- The outermost provider and one with `isRoot` render their slot with no element. A `class` attribute given to them has no element to go to, and is dropped.
- Whether a provider is the outermost one, and `isRoot`, are read once, in `setup`.

<!-- readme:vue-limits end -->

- Under a nested provider the DOM has one more element; teleported content without `ThemeScope` sees the outer theme. See [Themes](themes.md).
- The Vue binding types one attribute of a styled component: `style`, as `StyleProp` (entries, handles, style objects, falsy values and lists of them). Every other attribute is `unknown`, and a function style receives the attributes as a `Record<string, unknown>`. A function style whose parameter is annotated reads the attributes it names with their types, and its `theme` is checked against the references; the component still takes any attribute, so `h(Box, { tone: 'c' })` is not a type error ([Typed styles](typed-styles.md#the-props-of-a-styled-component)).
- The types of `style` apply to `h()` and to TSX. A template is checked only by `vue-tsc`, which this repository does not run.
- A string in `style` is a type error and still throws at run time. A string in a list, and a static `style="..."` in a template, work at run time but are type errors where they are checked.
- A component that forwards its `attrs` (or `$attrs`) to a styled one declares `style` as a prop of its own, typed `StyleProp`, and passes it on: the attributes are `Record<string, unknown>`, so their `style` is `unknown`, not a `StyleProp`. Vue's `CSSProperties` is not accepted, unlike in React.

  ```ts
  const Card: FunctionalComponent<{ style?: StyleProp }> = (props, { attrs }) =>
    h(Box, { ...attrs, style: props.style })
  Card.props = ['style']
  ```

- `choices` is read once, in `setup`. A component that the browser mounts takes no name from it, which the binding tells by the context of a server render and by `vnode.el`: that is how Vue hydrates, not a documented API of it. The other limits of theme cookies are in [The root theme and switching](root-theme.md#limits).
- A `ref<StyleProp>` is "excessively deep" to TypeScript 7.0.2: hold one with `shallowRef<StyleProp>`.
- The `value` of `CacheProvider` is read once, in `setup`. `apply`, `themeClass` and `when` do not see a `CacheProvider`: read a sheet with `useStyle` under it.
- An element given a plain object in `style` gets a function ref of the binding, which counts the class. A `ref` you put on the styled component is not affected.
- Vue merges the objects of a `style` array by key before the binding sees them, so a sheet entry that appears twice in one array counts once, at its first place: `[a, b, a]` is the same class as `[a, b]`, and `b` wins over `a`, where in React the last `a` wins. Checked with Vue 3.5.45 in jsdom.
- A sheet entry given to the `style` of a plain element adds nothing to the attribute, on the client and on the server. That was observed in jsdom and in server output, not in a browser.
