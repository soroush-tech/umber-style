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

| Area                                                                 | Vue                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Styled components                                                    | Read `attrs`, not props. They take any attribute; only `style` is typed, as `StyleProp`                                                                                                                                                                                                                                             |
| `class`                                                              | Used instead of `className`: a string, array or object, as in Vue                                                                                                                                                                                                                                                                   |
| Forwarding                                                           | Every attribute but `as`, `theme`, `class` and `style` goes to a string tag unless `shouldForwardProp` says otherwise: Vue has no default filter of HTML attributes (see below). Listeners are forwarded and slots passed on. See [`styled`](../packages/vue/src/styled.docs.md)                                                    |
| `styled`, `StyleSheet.create`, `keyframes`, `globalStyles`, `Global` | The `theme` of a function is typed `ThemeRefs<AppTheme>`, the references that it is at run time, as in React: `theme.space[1] * 2` is a type error. See [Typed styles](typed-styles.md#the-theme-of-a-style-function-themerefs)                                                                                                     |
| `useTheme()`                                                         | Returns a computed ref of the real theme: read `.value`. Call it in `setup`. See [`ThemeProvider`](../packages/vue/src/ThemeProvider.docs.md)                                                                                                                                                                                       |
| `useThemeClass()`                                                    | Returns a computed ref of the class string of the wrapper of the nearest nested provider, or `undefined`. Call it in `setup`                                                                                                                                                                                                        |
| `useSwitchTheme(switchKey?)`                                         | Call it in `setup`. `name` is a ref, undefined on a server and until the component is mounted, unless the request had [a choice](#the-theme-the-visitor-chose-on-a-server). See [`useSwitchTheme`](../packages/vue/src/useSwitchTheme.docs.md)                                                                                      |
| `useSelectTheme(switchKey?)`                                         | Call it in `setup`. `current` and `themes` are refs. See [`useSwitchTheme`](../packages/vue/src/useSwitchTheme.docs.md) and [A theme picker](root-theme.md#a-theme-picker)                                                                                                                                                          |
| `ThemeScope`                                                         | Renders the wrapper of the nearest nested provider again around its default slot, for content that a `Teleport` puts elsewhere. See [`ThemeScope`](../packages/vue/src/ThemeScope.docs.md)                                                                                                                                          |
| `useStyle(sheet)`                                                    | Call it in `setup`. An object sheet (`StyleSheet.create({ ... })`) needs no `useStyle`: it is its entries, and `useStyle` returns it as it is                                                                                                                                                                                       |
| `useStyleValue(initial, unit?)`                                      | Call it in `setup`. It returns one ref-like value: setting `value` changes it with no render. See [`useStyleValue`](../packages/vue/src/useStyleValue.docs.md)                                                                                                                                                                      |
| `useCache()`                                                         | Call it in `setup`. The cache of the nearest `CacheProvider`, else the style's own. See [Cache and server](cache-and-server.md#usecache-the-cache-of-a-component)                                                                                                                                                                   |
| `apply(...entries)`                                                  | Returns `{ class }`, not `{ className }`                                                                                                                                                                                                                                                                                            |
| `css(...styles)`                                                     | A sheet entry, as in React. Vue reads an object given to `class` as a map of class names, so `class: value` gives no class: write `String(value)` or `v-bind="apply(value)"`. In the `style` attribute of a styled component it works alone or in a list                                                                            |
| `ThemeProvider`                                                      | The props are those of React, plus `as`; the themed subtree is its default slot, and the attributes you pass go to the wrapper of a nested provider. See [`ThemeProvider`](../packages/vue/src/ThemeProvider.docs.md)                                                                                                               |
| Helpers                                                              | `add`, `alpha`, `at`, `divide`, `multiply`, `negate` and `subtract` are exported, as in React. The style types (`WebStyleObject` and the others) are exported as types                                                                                                                                                              |
| Types                                                                | `Theme` (the theme of the default style, which extends the core's), `StyledComponent` (a Vue component), `StyleProp` and `SheetStyleProp` (what `style` takes), `StyledOptions`, `FilteringStyledOptions`, `CreateStyled`, `PropsOf`, `Interpolation`, and the core's `CSSObject`, `SerializedStyles`, `Keyframes` and `UmberCache` |
| Templates                                                            | `styled`, `css`, `keyframes` and `globalStyles` take the template form of [Writing styles](writing-styles.md). A function in a template is called with the attributes and `theme`                                                                                                                                                   |

`styled.div(...)` and the other tags are shorthands for `styled('div')(...)`, and `target` adds a class of your own after the engine's classes, as in React: see [Writing styles](writing-styles.md).

Vue forwards every attribute to a string tag by default, where React keeps the props that are not HTML or SVG attributes off the element. In Vue, attributes that a component does not declare fall through to its element by design, they are written as they are given (`tabindex`, `stroke-width`, `for`, kebab-case or camelCase), and a list of React's names would drop the ones a template writes. Give `shouldForwardProp` to keep a prop off the element: `@umber-style/is-prop-valid/vue` is a filter of the attributes as Vue writes them, opt-in (see [Prop filters](prop-filters.md#vue)).

Entries in `style` work as in React: sheet entries and objects, in arrays, falsy values dropped, merged into one class, with no style attribute. In the browser a class made from a plain object is removed when no element uses it, as in React (see [No inline styles](no-inline-styles.md)): the element holds it through a function ref that the binding puts on it only when it is given a plain object. Vue merges the style objects of an array into one object, and keeps only the enumerable string keys of each. A sheet entry therefore has one enumerable key, a custom property named after its class with the value `null`, and the binding reads the entries back from those keys and turns them into class names before Vue renders anything.

A sheet entry given to the `style` of a plain element renders nothing in Vue on the client: Vue skips a `null` style value. Vue's server renderer writes `style=""` for any `style` prop, whatever it holds (an empty object or `null` as well), so a plain element given a `style` gets an empty attribute on the server; nothing declared is in it. For a plain element use `apply`.

A nested provider (under an outermost one with the theme above) given `{ palette: { primary: '#c2410c' } }`, a `class` of `mine` and `as: 'section'` renders `<section class="umber-theme-1an5zox umber-boundary umber-scope mine">`: the class of the theme it was given, the boundary, the scope, and yours (below another nested provider, the class of the nested themes merged comes after the boundary: see [Themes](themes.md#the-provider)).

There is no theme context to export in Vue: the providers use `provide` and `inject`, and `useTheme` reads them.

## Direction

[`Direction`](../packages/vue/src/Direction.docs.md) puts an area in one direction. With the plugin `rtl()` in `configure`, the classes that hold both directions follow it: see [Right to left](right-to-left.md).

## A cache for a subtree

[`CacheProvider`](../packages/vue/src/CacheProvider.docs.md) gives the components in its slot their cache, as in React (see [The cache and server packages](cache-and-server.md)). What differs: `value` is read once, in `setup`, and Vue has no automatic style elements, so there is nothing to turn off on a server.

## Server rendering

In a Nuxt app, the module `@umber-style/nuxt` does what this section and the next show: see [Nuxt](nuxt.md).

`createSSRApp` and `renderToString` from `vue/server-renderer` work, and `extractPageStyles(cache, html, { context })` gives the CSS of a page, given the `context` that `renderToString(app, context)` ran with, which holds the root theme of that page: see [Server rendering](server-rendering.md). There is no second build for Vue.

## The theme the visitor chose, on a server

A server cannot read `localStorage`, so it renders the default theme. A cookie tells it the choice. `themeCookie()` writes the cookie and gives the providers the choices of the page, `withThemeCookies` of `@umber-style/server/request` runs a server render with the cookies of its request: the providers, `themeAttributes` and `themeScript` that are called inside it read them. What each part does, what the cookie holds and when not to use it: [The root theme and switching](root-theme.md#the-chosen-theme-from-a-server-theme-cookies).

```sh
pnpm add @umber-style/server
```

This is `packages/umber-style/readme-examples/server.cookie.vue.test.ts`, which renders the page, mounts it and switches it:

```ts
import { extractPageStyles } from '@umber-style/core'
import { themeCookie } from '@umber-style/server/cookie'
import { withThemeCookies } from '@umber-style/server/request' // in the server's module only
import {
  configure,
  createStyle,
  themeAttributes,
  themeScript,
  useSwitchTheme,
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

export const createApp = () =>
  createSSRApp({
    render: () =>
      h(ThemeProvider, { themes, defaultTheme: 'light' }, () => h(Main, null, () => h(Toggle))),
  })

// The server's own module, which the browser never loads: render each request with its Cookie header.
export function render(cookieHeader: string | undefined) {
  const options = { names: Object.keys(themes), defaultTheme: 'light' }
  // What renders with the cookies of this request is called inside: the providers, `themeAttributes` and
  // `themeScript` read them there.
  return withThemeCookies(cookieHeader, async () => {
    const context = {}
    const html = await renderToString(createApp(), context)
    const attributes = Object.entries(themeAttributes(options))
      .map(([name, value]) => ` ${name}="${value}"`)
      .join('')
    const style = extractPageStyles(cache, html, { context }).tag
    const script = `<script>${themeScript(options)}</script>`
    return `<!doctype html><html${attributes}><head>${style}${script}</head><body><div id="root">${html}</div></body></html>`
  })
}

// In the browser:
// createApp().mount('#root')
```

Nothing takes the choices as a prop or an option. `withThemeCookies` is Node only, so it stays in the server's module. The browser hydrates with what `themeAttributes` put on `<html>` (`data-umber-choices`). Send the page with `Cache-Control: private` or `Vary: Cookie`, since it differs from one visitor to the next.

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

- Examples use render functions. A template of a single-file component that names styled components and providers is compiled with `vue/compiler-sfc` in `packages/vue/src/template.node.test.ts` and gives the class names of the same tree written with `h`; that test renders it on a server. Single-file components with `<script setup>`, one of them with a `<style>` block, run in Chromium in the Nuxt fixture.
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

- The choices of a request are read once, in the `setup` of the outermost provider. A component that the browser mounts takes no name from them, which the binding tells by the context of a server render and by `vnode.el`: that is how Vue hydrates, not a documented API of it. The other limits of theme cookies are in [The root theme and switching](root-theme.md#limits).
- The `value` of `CacheProvider` is read once, in `setup`. `apply`, `themeClass` and `when` do not see a `CacheProvider`: read a sheet with `useStyle` under it.
- An element given a plain object in `style` gets a function ref of the binding, which counts the class. A `ref` you put on the styled component is not affected.
- Vue merges the objects of a `style` array by key before the binding sees them, so a sheet entry that appears twice in one array counts once, at its first place: `[a, b, a]` is the same class as `[a, b]`, and `b` wins over `a`, where in React the last `a` wins. Checked with Vue 3.5.45 in jsdom.
- A sheet entry given to the `style` of a plain element adds nothing to the attribute, on the client and on the server. That was observed in jsdom and in server output, not in a browser.
