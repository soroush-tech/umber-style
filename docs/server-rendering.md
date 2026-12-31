# Server rendering

After this page you can render a themed page on the server, send its CSS with it, hydrate it in the browser without repeating a rule, and use the server components build of the React binding.

There are four cases, and they use different parts of the engine:

| Case                                                    | What renders                            | How the CSS reaches the page                                                                        |
| ------------------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Static page                                             | `renderToStaticMarkup`, no client JS    | `extractPageStyles(cache, html).tag` in the head: see [The root theme and switching](root-theme.md) |
| Classic server render (Vike, Next.js Pages Router, Vue) | `renderToString`, then `hydrateRoot`    | `extractPageStyles(cache, html, { themes })`: the CSS of that page only, in the head                |
| Server components (Next.js App Router)                  | Server components and client components | Each element renders its own `<style href precedence>`, in both builds                              |
| Client only                                             | Nothing on the server                   | The browser's cache inserts rules; `index.html` holds the static background                         |

### Which to use

| Framework                                    | Use                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vike (React), prerendered                    | `extractPageStyles(style.cache, html, { themes: [lightClass, darkClass] })` in the render hook; the style elements of the client build are carried by the markup and are not written again                                                                                                                                                |
| Next.js, Pages Router                        | The same, in `getInitialProps` of the custom document, from `initial.html`                                                                                                                                                                                                                                                                |
| Next.js, App Router                          | Nothing to call: server components and client components both render style elements. Render the provider in both builds: its theme goes to `:root`, or with `isRoot` it is the class you put on `<html>` with `themeClass`. The set-up, file by file, is in [Next.js App Router](nextjs.md)                                               |
| Vue                                          | `extractPageStyles(cache, html, { themes, context }).tag` after `renderToString(app, context)`; Vue has no style elements of its own                                                                                                                                                                                                      |
| React, no server components, extraction only | `createStyle(theme, { hasServerStyleElements: false })` and `extractPageStyles`: one style element in the head and no other                                                                                                                                                                                                               |
| A registry of your own, or CSS in chunks     | `@umber-style/cache` and `@umber-style/server/create-instance`: `<style data-umber>` elements keyed by a cache. The App Router registry (a `'use client'` providers file with `useServerInsertedHTML`) and a Vike page built with `extractCriticalToChunks` run in the fixtures. See [The cache and server packages](cache-and-server.md) |

The rules of a `Global` reach the page that renders it in each of these cases, and no other page: its markup says which sets it rendered (the style elements it carries, or the marker that `Global` leaves where it sends none), and the rules that `engine.insertGlobal` writes for the app reach every page. See [On a server](animations-and-global-styles.md#on-a-server). A `@keyframes` rule reaches it once, with the first class or global rule of the page that uses it: see the same section.

`createStyleTag(cache)` and `cache.extract()` keep working as they did: they return every rule the cache holds, whatever page inserted it. Use them for a static site that renders one page per cache, or a script. A process that renders more than one page must use `extractPageStyles`.

## Classic server render and hydration

Put the style in one module that the server and the browser both import:

```tsx
// style.tsx: imported by the server and by the browser
import { createStyle } from '@umber-style/react'

export const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}

export const { styled, ThemeProvider, cache } = createStyle(theme, { prefix: 'umber' })

export const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  padding: theme.space[2],
}))

export const App = () => (
  <ThemeProvider theme={theme}>
    <Button>Save</Button>
  </ThemeProvider>
)
```

On the server, render, then ask the cache for the CSS of that page:

```tsx
import { renderToString } from 'react-dom/server'
import { extractPageStyles } from '@umber-style/core'
import { App, cache } from './style'

const html = renderToString(<App />)
// `themes`: the theme classes that no element of `html` has, such as the one on <html>.
const { tag } = extractPageStyles(cache, html, { themes: [] })

const page = [
  '<!doctype html><html><head>',
  tag,
  '</head><body><div id="root">',
  html,
  '</div><script src="/client.js"></script></body></html>',
].join('')
```

`extractPageStyles` returns `{ css, ids, options, tag }`. `tag` is one `<style>` element with the CSS of this page. The page below is shown with `hasServerStyleElements: false`; with the default, the same rules come as `<style data-precedence>` elements inside the markup (see "Client components" below), and `tag` holds only what the markup does not carry, such as the themes offered for switching. The provider is the outermost one, so it renders no wrapper, only the marker `<meta name="umber-root">` that names its root: its theme is declared on `:root`, and that rule is part of the CSS of the page. The page:

```text
<!doctype html>
<html>
  <head>
    <style data-style="umber" data-options="p=umber;x=;l=1;y=1;r=1;b=1;s=1;f=1;t=">@layer umber-theme,umber-global,umber-components,umber-overrides;@layer umber-theme{:where(:root){--umber-palette-primary:#1b5fd1;--umber-palette-on-primary:#ffffff;--umber-space-2:8px;}}@layer umber-components{.umber-button-root-jiompv{background-color:var(--umber-palette-primary);color:var(--umber-palette-on-primary);padding:var(--umber-space-2);}}</style>
  </head>
  <body>
    <div id="root"><meta name="umber-root" content="umber-root-b2oxy9" /><button class="umber-button-root-jiompv">Save</button></div>
    <script src="/client.js"></script>
  </body>
</html>
```

(The markup of the root and the CSS are asserted in `packages/react/src/theme/providers.docs.ssr.test.tsx`; the markup is shown with line breaks, the CSS as the engine writes it.)

**The root theme of a page.** With the default `hasServerStyleElements` the outermost provider sends its root theme as a style element in its own markup, keyed `umber-root-<hash>`, and `extractPageStyles` leaves it out of the CSS. That element is also what tells `extractPageStyles` which page the root theme belongs to: a prerender that renders pages with different outermost providers on one engine (one given `themes`, one with `isRoot`, one with a theme, one with none) gives each page its own root rules and none of another page's, whatever the order of the renders and even when they interleave. The root theme that the app declares itself (`engine.declareRoot` outside a provider) is in every page. Under a `CacheProvider`, and with `hasServerStyleElements: false` (the classic mode, with no `CacheProvider` and no `StyleRegistry`), no style element is sent, so the outermost provider renders a marker in its place, `<meta name="<key>-root" content="umber-root-<hash>">` (the key of the cache, or the prefix of the style's own cache in the classic mode, as the marker of a `Global` has), which React moves to the head and `extractPageStyles` reads: the page holds the root theme its markup names, found by id, and each page of a prerender that shares one cache gets its own, in any order and even when the renders interleave. The browser renders nothing in that place, and a hydration skips the marker the server sent. A page with no outermost provider has no marker and no root. Under a `StyleRegistry` no element or marker stands for the outermost provider, so `extractPageStyles` cannot find its theme in the markup. It takes the root theme that the cache declared last, the one of the render that just ran: render a page and extract its CSS before the next page renders, as above (`renderToString` is synchronous), and give every page an outermost provider.

In the browser, hydrate with the same module:

```tsx
// client.tsx
import { hydrateRoot } from 'react-dom/client'
import { App } from './style'

hydrateRoot(document.getElementById('root') as HTMLElement, <App />)
```

The cache of the browser reads the page when it is created: the rules of `style[data-style="umber"]` and of every `style[data-precedence="umber"]` (the elements React hoists). From their text it learns which classes have a rule, which theme classes are written with which variables, which `@property` rules are there, which layer order statement, and which variables the rules use. It inserts none of those again. Nothing is read from a list of ids: `data-ids` is no longer written.

The `:root` rule of the server is the one exception. The outermost provider declares its theme again in the browser, at hydration (in an insertion effect), and the cache then removes the root rules of the page and writes its own, with the same declarations: from then on a change of the theme rewrites the cache's rule, and no rule of the page stands in its way. Hydration does not change the markup or warn: `packages/react/src/theme/themeProvider.hydrate.test.tsx` checks both builds of the page (one style element, and style elements in the markup), with `console.error` watched, the markup compared and the elements kept.

**Where the browser writes.** The classes that the browser makes go into a style element in the head. On a page whose style elements from the server are in the body, as `renderToString` with the default `hasServerStyleElements` leaves them, it is at the end of the body, so that a class made from props still comes after its base class (`packages/react/src/style/serverOrder.browser.test.tsx`). The place is chosen when the first rule is written: a style element that a server sends into the body later comes after it.

**How it notices rules that arrive later.** Streamed content and a client-side navigation in the App Router add style elements to the head after the cache was made. The cache watches the children of `<head>` with one `MutationObserver` (`childList` only, no subtree) and reads each matching element once as it arrives. A lazy re-scan on a class it does not know would cover the elements that a client component inserts, but not a navigation that renders only server components: no engine call follows, and the theme class that the browser made (the dark one) would lack the variables that the new rules use. The observer's callback runs only when the head changes. Reading 400 rules at start-up took about 1 ms in Chromium (`packages/core/src/dev/page.browser.test.ts`).

**Options must match.** The server stamps its options on its output (`data-options` on the style element of `extractPageStyles` and `createStyleTag`, a `<meta name="<prefix>-options">` from the providers of the React builds) and the browser compares them with its own: prefix, suffix, `hasLabels`, `hasLayers`, `hasPruning`, `hasBaseClass`, `hasScope`, `hasColorFallbacks` and a hash of the token options. With one difference the cache takes nothing from the page, and its first use (a class, a global rule, an engine or a provider that writes through it) throws one error that names the options that differ and both values; an engine throws it at the call that makes it. A cache that nothing uses, such as one that a library makes when its module loads, throws nothing. A cache that is given to an engine does not know the token options of that engine, so its stamp has none.

**Order.** The CSS of a page is written in an order that depends on its classes only: the layer order, the `@property` rules, the rule of the root theme, the theme classes by name, then the classes by name, and last the classes made from props, by the name of their base class. So a class made from props comes after the base class of its component and after the class of a component that it wraps, whatever their names are. It is not the order in which the cache first saw them, because that depends on which pages were rendered before: the same page gets the same CSS in every order, and from pages rendered at the same time.

**What the scan reads.** `extractPageStyles` reads the values of the `class` and `className` attributes in one linear pass. It skips the content of `script`, `style`, `textarea` and `title`, and comments other than the marker of a `Global`, and it never looks at a class name in another attribute. The markers name the sets of global rules that a `Global` rendered with no style element: the `content` of a `<meta name="<prefix>-global">` (React, with `hasServerStyleElements: false` or under a `CacheProvider`) and the words after the first of a comment `<!--<prefix>-global ...-->` (Vue). Under a `CacheProvider`, and with `hasServerStyleElements: false`, the outermost `ThemeProvider` renders one more, `<meta name="<prefix>-root">`, whose `content` is the id of its root theme. Only a set that the page carries or names, or that `engine.insertGlobal` wrote for the app, is in its CSS. A class name that only appears in text is not written. A theme class that no element of the markup has (the one on `<html>`, a theme offered for switching) goes in `themes`; it gets the same variables as the others, the ones the page uses. A style element that the markup carries (its `data-href`) is left out, with the variables that it uses still counted.

The same works on Vue with `createSSRApp` and `renderToString` from `vue/server-renderer`:

```ts
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { extractPageStyles } from '@umber-style/core'
import { createStyle } from '@umber-style/vue'

const theme = { palette: { primary: '#1b5fd1', onPrimary: '#ffffff' }, space: [0, 4, 8, 16] }
const { styled, ThemeProvider, cache } = createStyle(theme, { prefix: 'umber' })

const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
}))

const app = createSSRApp({
  render: () => h(ThemeProvider, { theme }, () => h(Button, null, () => 'Save')),
})

// The context of this render: the provider records its root in it.
const context = {}
const html = await renderToString(app, context)
const styleTag = extractPageStyles(cache, html, { context }).tag
```

(Asserted in `packages/vue/src/serverRender.docs.node.test.ts`.) Vue gives each server render its own context object, `renderToString(app, context)`. The outermost provider records the root theme it declared in that context, and `extractPageStyles(cache, html, { context })` (and `extractPageStyleParts`, and `createInstance`'s functions) hold exactly the roots of that render, found by id. Pages rendered one after the other on one engine, with different outermost providers, each get their own root rules and none of another page's, in any order of extraction and even when the renders interleave (`packages/vue/src/rootPerPage.node.test.ts`). Without `context` Vue keeps the old way: the root that the cache declared last is in every page, so render and extract one page before the next.

Without a `document`, the cache keeps its rules in memory (`createMemorySheet`), and `extract()` returns them. With a `document` it writes to a real style element, and `extract()` still returns the same text. `extractPageStyles` does not change the cache, so one cache can serve many requests, at the same time.

With the CSS files of `@umber-style/vite-react` or `@umber-style/vite-vue`, the files stand before the style elements of the server (in a Vue app, the tag of `extractPageStyles` goes after the links of the files): see [Pages rendered on a server](vite.md#pages-rendered-on-a-server).

### Vike

A Vike app that uses the default style (`import { styled } from '@umber-style/react'`) configures it in `+onCreateGlobalContext.ts`, a hook that Vike runs once when the server starts (the development server and the prerender) and once in the browser, before any page renders. The hook calls the app's `setup()` ([Configure once, at the top of the app](react.md#configure-once-at-the-top-of-the-app)):

```ts
// pages/+onCreateGlobalContext.ts, from fixtures/vike-ssg/src/pages/+onCreateGlobalContext.ts
import { setup } from '../setup'

export function onCreateGlobalContext(): void {
  setup()
}
```

The page that uses it (`pages/config`) has a render hook of its own, as the other pages of the fixture do: `renderToString` on the server, which carries the style elements of the client build in its markup (see below), and `hydrateRoot` in the browser. The build prerenders it; the development server renders it for each request. Both give the first HTML the prefix, the theme and the variables of `configure`, a component with no provider above it reads `serverTheme`, and the hydrated page has the same classes and the same declarations, with no console error (`e2e/tests/vike-ssg.config.spec.ts` on the build, `e2e/dev-tests/config.spec.ts` on the development server).

### The theme the visitor chose

A server renders the default theme, since it cannot read `localStorage`. With `themeCookie()` in the app's `configure` it reads the choice from the request instead: [theme cookies](root-theme.md#the-chosen-theme-from-a-server-theme-cookies) has the model, the limits, and a whole page for any server that has the `Cookie` header. In Vike the header is `pageContext.headers?.cookie`. The page `/themes-cookie` of the Vike fixture is in `fixtures/vike-ssg/src/pages/themes-cookie` (its `configure` is in `src/setup.ts`). `+config.ts` renders the page for each request:

```ts
// +config.ts
import type { Config } from 'vike/types'

export default {
  prerender: false,
} satisfies Config
```

```tsx
// +onRenderHtml.tsx
import { PAGE_DEFAULT, pageThemes } from '@umber-fixtures/shared/pageThemes'
import { style } from '@umber-fixtures/shared/style'
import { extractPageStyles } from '@umber-style/core'
import { themeAttributes, ThemeScript } from '@umber-style/react'
import { readThemeChoices } from '@umber-style/server/cookie'
import { withThemeCookies } from '@umber-style/server/request'
import { StrictMode } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { dangerouslySkipEscape, escapeInject } from 'vike/server'
import type { OnRenderHtmlAsync } from 'vike/types'

export const onRenderHtml: OnRenderHtmlAsync = async (pageContext) => {
  const { Page } = pageContext
  const choices = readThemeChoices(pageContext.headers?.cookie)
  const options = { names: Object.keys(pageThemes), defaultTheme: PAGE_DEFAULT, choices }
  // The one line that gives the providers the cookies of this request.
  const html = withThemeCookies(pageContext.headers?.cookie, () =>
    renderToString(
      <StrictMode>
        <Page />
      </StrictMode>
    )
  )
  const { tag: styleTag } = extractPageStyles(style.cache, html)
  // The names and the values are checked by themeAttributes.
  const attributes = Object.entries(themeAttributes(options))
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('')
  const script = renderToStaticMarkup(<ThemeScript {...options} />)
  const documentHtml = escapeInject`<!doctype html>
<html lang="en"${dangerouslySkipEscape(attributes)}>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Themes</title>
    <link rel="icon" href="data:," />
    ${dangerouslySkipEscape(styleTag)}
    ${dangerouslySkipEscape(script)}
  </head>
  <body>
    <div id="root">${dangerouslySkipEscape(html)}</div>
  </body>
</html>`
  return { documentHtml }
}
```

```tsx
// +onRenderClient.tsx
import { StrictMode } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import type { OnRenderClientSync } from 'vike/types'

let root: Root | undefined

export const onRenderClient: OnRenderClientSync = (pageContext) => {
  const { Page } = pageContext
  const page = (
    <StrictMode>
      <Page />
    </StrictMode>
  )
  const container = document.getElementById('root')!
  if (pageContext.isHydration) {
    root = hydrateRoot(container, page)
  } else {
    root ??= createRoot(container)
    root.render(page)
  }
}
```

The browser needs nothing handed to it: the plugin reads what the server rendered with from `<html>`. A Vike app that sends these pages through a shared cache sets `Cache-Control: private` or `Vary: Cookie` on the response.

## Server components

To write the static CSS of styled server and client components to files in `next build`, see [CSS files from a Next.js build](turbopack.md).

This section is how the server components build works. The files of a Next.js App Router app that uses it, copied from the fixture, are in [Next.js App Router](nextjs.md).

`@umber-style/react` has two builds. The package picks one by the `react-server` export condition. In this repository the targets are TypeScript source, so each target is also the types of its build:

```json
"exports": {
  ".": {
    "react-server": "./src/index.server.ts",
    "default": "./src/index.ts"
  }
}
```

```json
".": {
  "react-server": { "types": "./src/shared.server.ts", "default": "./src/index.server.ts" },
  "react-native": { "types": "./src/shared.native.ts", "default": "./src/index.native.ts" },
  "types": "./src/shared.ts",
  "default": "./src/index.ts"
}
```

The second map is that of `@umber-style/react-hybrid`: under the `react-server` condition, the compiler and the bundler both take the server entry, and the compiler reads the server declarations. The first was traced with `tsc --traceResolution`: with `customConditions: ["react-server"]` it resolves to `index.server.ts`, without to `index.ts`. The published packages have the same shape, with the built files: the `publishConfig` of `@umber-style/react` maps the `react-server` condition to `dist/index.server.mjs` and `dist/index.server.cjs`, with their own declaration files (`index.server.d.mts`, `index.server.d.cts`), ahead of the client build, and that of `@umber-style/react-hybrid` maps its root under `react-server` to `dist/index.server.*` with the declarations of `shared.server`.

| Build                   | `useTheme()` gives                                 | Style elements                                                             | Hooks                                         |
| ----------------------- | -------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------- |
| Client (the default)    | The theme of the nearest provider, of either build | In the browser none: the cache inserts rules. On a server, yes (see below) | `useTheme`, `useStyle`                        |
| Server (`react-server`) | The base theme, the same in every render           | `<style href precedence>` per element                                      | None: `useTheme` and `useStyle` are functions |

Both builds export `configure`, `getEngine`, `styled`, `StyleSheet`, `useStyle`, `useTheme`, `ThemeProvider`, `apply`, `themeClass`, `when`, `whenScheme`, `createStyle`, `at`, the arithmetic helpers and `alpha`, and the style types. A component that calls `useTheme()` is written once and runs unchanged as a server component and as a client component. The server build also has `readTheme`, another name of its `useTheme`, and has no `ThemeContext`: it holds no context. It also exports `useMediaQuery`, `useSwitchTheme`, `useSelectTheme`, `CacheProvider`, `ThemeScope` and `useThemeClass` as client references: each is a `'use client'` module, so a server component that imports one gets a reference to it, not its code, and renders it or has a client component call it (a server component cannot call a hook). `ThemeScope` and `useThemeClass` read the default style of the client build when they render, so the client build of `@umber-style/react` must be in the bundle of the client components, as it is when they use `styled` or `ThemeProvider`; one that renders without it throws a message that says so (`packages/react/src/theme/DefaultThemeScope.test.tsx`). The client build has no `readTheme`: a hook under a name that does not start with `use` would hide from the rules of hooks that it is one.

### `useTheme()`: one name, one rule

- **In a client component** it gives the real theme of the nearest provider, merged over the ones above, whichever build rendered them: a provider of a server component puts its theme into the same context as a provider of a client file (see [What crosses to the browser](#what-crosses-to-the-browser)).
- **In a server component** it gives the base theme: the theme given to `createStyle(theme)` or `configure({ serverTheme })` (`theme` is its deprecated name; client components with no provider above read the same theme). It is the same value in a full render and in a partial render (a client-side navigation renders only the segment that changed), whatever providers render in the request, and never the theme of a provider. With no base theme it returns an empty object, and warns once in development that the theme should be given to `createStyle` or `configure`.
- **A component that needs the nearest provider's values in a server tree** is marked `'use client'`, its code unchanged.

The same component as both (`packages/react/src/theme/vitest.themeProbe.tsx`, which `packages/react/src/theme/useTheme.server.test.tsx` renders as a server component and `packages/react/src/theme/useTheme.test.tsx` as a client component):

```tsx
export function createThemeProbe(style: { useTheme(): typeof probeTheme }) {
  return function ThemeProbe({ id }: { id: string }) {
    const theme = style.useTheme()
    return <code data-id={id}>{`${theme.palette.surface} ${theme.breakpoints[0]}`}</code>
  }
}
```

Under `<ThemeProvider theme={{ ...probeTheme, breakpoints: ['900px'] }}>` and a nested `<ThemeProvider theme={{ palette: { surface: '#fff4d6' } }}>`, both of the server build, the server component prints `#ffffff 600px` (the base theme) and the client component prints `#fff4d6 900px` (the nearest provider's theme over the outer one's). The App Router fixture renders one component both ways on its brand page (`fixtures/next-app/app/(scheme)/theme-probe.tsx`).

A server component page:

```tsx
import { createStyle } from '@umber-style/react'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
  breakpoints: ['600px', '900px'],
}

const { styled, ThemeProvider, useTheme, themeClass } = createStyle(theme, { prefix: 'umber' })

// The class for <html>, which the layout puts there. Asking for it makes the rule that the root provider sends.
export const htmlClass = themeClass(theme)

const Hero = styled('section', { name: 'Hero' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  padding: theme.space[3],
}))

function FirstBreakpoint() {
  const { breakpoints } = useTheme()
  return <code>{breakpoints[0]}</code>
}

const Page = () => (
  <ThemeProvider theme={theme} isRoot>
    <Hero>
      <FirstBreakpoint />
    </Hero>
    <ThemeProvider theme={{ breakpoints: ['300px'] }}>
      <FirstBreakpoint />
    </ThemeProvider>
  </ThemeProvider>
)
```

Without `isRoot` the outermost provider declares its theme on `:root` instead, and sends that rule (see below); nothing goes on `<html>`.

What this renders, and what each part means:

- **The base theme.** A server component has no React context, and in a partial render the providers of the layouts above it do not render, so a server component cannot know the providers above it. `useTheme()` there returns the base theme: both `FirstBreakpoint` components read `600px`, not the nested provider's `300px`. A nested provider still changes the variables below it, through its theme class, and the theme that client components below it read.
- **The outermost provider.** The outermost provider is the one with no provider of its engine above it in the page, of either build. The server cannot see that: a client-side navigation renders only the segment that changed, so the provider of a layout above is mounted in the browser and does not render in that request. The server provider decides nothing. It renders `ProviderScope`, a client component of the package (an app never writes it), with the data of its theme as plain props. That component reads a context that each provider of either build fills for the ones below, and renders one of two outcomes. It renders on the server as any client component does, so the first HTML already holds the choice, and a page without script is right on a full load.
  - Outermost (nothing above): no element, and the rule that declares its theme on `:root`, a style element keyed `umber-root-<hash>` with every variable: the base theme, then the theme it was given, which wins where both declare a variable.
  - Nested: its wrapper, with the theme class of the theme it was given (only those variables: it cannot know the providers between it and the root), the markers and `umber-scope`, and their style elements.
- **`themes`.** A provider given `themes` (several named themes: [The root theme and switching](root-theme.md#several-themes-themes)) sends one style element for the whole set, keyed `umber-root-<hash>` when it is outermost: the default theme on `:where(:root)`, each name under the attribute, and for `'system'` the media rule, each with the base theme under the theme it was given. A nested one sends one for its class (with a `switchKey`, the rule of each name under its own attribute, and the inline script that sets the stored name goes with its wrapper, with the nonce of the request). It always sends the base theme with the set when a name does not declare all of it, whether or not it is the first provider of its request, since the set must be whole where it lands. Every build throws a `TypeError` for a set that cannot be one; a `switchKey` on the outermost provider is thrown by the browser part, which is where the tree is known. A classic server render has the same set in `extractPageStyles`, pruned to the page, and the style elements of the React builds carry the whole set.
- **A function theme** (`theme={(outer) => ...}`) of a provider in a server component is called with the base theme, in every render, outermost or nested: no server component can see the provider above it.
- **What is sent.** The theme the provider was given (after a function theme was called) goes once, as plain data: the values, not the declarations. With it go the token options of the engine (one object for the engine), the ids of both rules, the layer order, the `color-scheme`, the `@property` rules of its registered variables, and the style of the other classes of the wrapper. `ProviderScope` makes the declarations from the values with the tokens of the core, which name the variables from the token options alone: the text is the one the engine of the server writes for that theme, and the server's render of it and the browser's are the same text, so hydration does not mismatch and a page without script is right. It needs no engine of the client build. A theme that does not declare every variable of the base theme needs the base theme under it for a root rule: the first provider of a request sends the values of the base theme, as one object for each base theme, which a payload holds once however many providers name it. A provider that renders after another one in the same request is below or beside it, and sends none; if nothing is above it in the page (a second provider beside the outermost one), it renders its wrapper.
- **What a server component gets.** A function style gets the tokens as variables everywhere, and the real values (breakpoints, functions, your own settings) of the base theme. `useTheme()` returns the base theme, and an empty object if there is none. Read the real values of the nearest provider in a client component.
- **Style elements.** Each styled element and each provider renders `<style href precedence>` elements for its classes. React 19 moves them to the head and renders each `href` once. The `precedence` is the cache prefix. Each one starts with the layer order statement, so it is right on its own. For the page above the elements are `umber-theme-b2oxy9` (the theme class with every variable), `umber-hero-root-1gepzxb` (the Hero rule) and `umber-scope`.
- **`isRoot`.** A root provider renders no wrapper element and makes no theme class. It sends the `<style>` of the theme classes that `themeClass(theme, colorScheme)` already made for its `theme` (one for each colour scheme you asked with), so call `themeClass` for the class you put on an ancestor you control, in a component that renders before the provider (the layout that renders `<html>`), as in [The root theme and switching](root-theme.md). Without that call nothing is sent for the root theme.
- **`apply()` and sheets.** They make classes and rules, but nothing renders those rules: `apply(entry)` and `entry.className` give a class name and no `<style>` element comes with it, so a plain element of a server component is unstyled, also after the scripts have run. Give the entry or the handle to a styled component in `style`, and the rules of `body` and `html` to `Global`: [A plain element in a server component](nextjs.md#a-plain-element-in-a-server-component) (and [`apply`](style-sheets.md#apply)). `createStyleTag` is no way around it: it gives every rule the cache holds, of any page.

The element of a theme class carries every variable of that theme (`cache.getFullRules`), because it is sent before the elements below it render, so a provider cannot know which variables they will use. Only the classic server render and the browser get the smaller, pruned classes: see [Tokens](tokens.md).

### Client components

A client component uses the client build, which reads the theme from a React context. A provider of a server component fills that context too: `ProviderScope`, its browser part, merges the theme it was given over the theme of the provider above it in the page (of either build), else over the base theme of the client bundle, and gives it to the context that every style of its prefix shares. So `useTheme()` and a function style of a client component below a provider of the server build read that provider's theme, on a full load and after a client-side navigation, and a provider of a client file below it merges over it and carries the class of its whole merged theme.

#### The default style and a cache of your own

Call `configure` in a module that both builds load: a server file (the root layout) and a client file import it. Each build keeps the cache that its own call gave and shares the other options with the first call, so the server render of a client component writes to a cache that knows what the browser's knows, and gives its elements the same classes:

```ts
import createCache from '@umber-style/cache'
import { configure } from '@umber-style/react'

configure({ cache: createCache({ key: 'app' }) })
```

(`fixtures/next-app/app/(client-reference)/setup.ts`.) The same holds for an `engine` passed to `configure`, in production; in development two engines are other options, which replace the first ones with a warning.

#### Styling a client component from a server file

`styled()` over a component of a `'use client'` module works in a server file:

```tsx
import { styled } from '@umber-style/react'
import { Button } from './button'

const Wide = styled(Button)({ fontSize: 13 })
```

The server cannot read the styles of `Button`: it holds a reference to it. It gives the element its own class and one more of the same styles in the `overrides` layer, so `Wide` wins over the styles of `Button` on the server and in the browser. With `hasLayers: false` there is one class and the order of the rules decides. (`packages/react/src/styled/clientReference.ssr.test.tsx` and `e2e/tests/next-app.client-reference.spec.ts`.)

#### What crosses to the browser

Only plain data crosses from a server component to a client component: a function, a class instance and a symbol do not (the framework throws for a function). A provider of a server component sends the part of its theme that is plain data: strings, numbers, booleans, `null`, lists and plain objects, deeply. A member that is a function, a symbol or an object that is not plain (a class instance, a `Date`, a `Map`) is left out, and the provider warns once in development with the paths it left out. A theme's tokens are plain values, so no variable is affected; what can be left out are members under raw keys (helpers of `breakpoints`, `components` with style functions). A client component below reads such a member from the theme above: the provider above it in the page, else the base theme of the client bundle, which holds it when the same `createStyle(theme)` module is loaded in the browser. A raw key that a provider of a server component changed with a function or a class instance cannot reach a client component: there it keeps the value of the theme above.

A provider in a client file is the way to give client components a theme whose own functions they read:

```tsx
// providers.tsx
'use client'

import type { ReactNode } from 'react'
import { createStyle } from '@umber-style/react'
import { theme } from './theme'

const { styled, ThemeProvider, useTheme } = createStyle(theme, { prefix: 'umber' })

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider theme={theme} isRoot>
      {children}
    </ThemeProvider>
  )
}

export const Pill = styled('span', { name: 'Pill' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  padding: theme.space[1],
}))

export function Breakpoint() {
  return <code>{useTheme().breakpoints[0]}</code>
}
```

The file imports the theme itself instead of receiving it as a prop. Use the same `prefix` and options as in the server file: classes are named from the hash of the rules and the prefix, so the two builds then make the same class name for the same style (a test compares the two). Every style of one prefix in the client build (the default style, each `createStyle`) shares one theme context, as they share the marks that say which provider is above.

##### Modes of the theme

The modes of a theme are written in it, under `$modes` (see [Tokens](tokens.md#modes-in-the-theme)): a plain object of dotted paths to mode names, so it crosses with the theme as any other part of it, and a theme with marks (`asIs()`, `val()`, `fallback()` and `variable()`) goes through `defineTheme` first, which turns them into `$modes` (a symbol key does not cross, and a mark that `defineTheme` has not read is ignored, with a warning in development). The browser part of the provider writes the same variables as the server did, a client component reads the same modes (`$modes` is a part of the theme it reads), and the first HTML and the hydrated page have the same classes. A theme that a provider gives is read with the `$modes` of the base theme as well, since the server reads it that way, so the provider sends those with the token options (`tokens.themeModes`, one object for each `$modes` of the base theme, which a payload holds once). A `$modes` is no hidden member of a theme: a base theme with an `asIs` part is merged with no comparison and no warning (`packages/react/src/theme/crossedTheme.md`). It is checked by `packages/react/src/theme/ProviderScope.test.tsx` (the server build rendered, then hydrated, with a theme that went through `defineTheme`) and by `/config` of the App Router fixture.

##### Hidden members: helpers on `breakpoints`

A design system often puts helpers on its theme as members that are not enumerable, closures over the sizes:

```ts
const sizes = { sm: '600px', md: '840px' }
const breakpoints = { ...sizes }
Object.defineProperty(breakpoints, 'up', {
  value: (key: keyof typeof sizes) => `@media (min-width:${sizes[key]})`,
  enumerable: false,
})
export const theme = { palette: { primary: '#8a4b2a' }, breakpoints }
```

Such members (not enumerable, or under a symbol) are not data. A provider of a server component sends a copy of each object that has them, with its enumerable members only, and says nothing about them: the development server prints no "Only plain objects can be passed to Client Components" for the theme. A function under an enumerable key is still left out with the warning above.

In the browser, the theme of that provider is merged over the theme below it: the base theme of the client bundle, or the theme of a provider above in the page. The hidden members come from there, built by the app's own code, as long as the provider's raw values are the same. A raw value is one a class depends on: a value under `breakpoints` or `components`, any path whose mode is `raw` or `inline` (see [Tokens](tokens.md)), and a value that is not a string or a number. Tokens are variables and are never compared. So with the same theme registered on the client (the `createStyle(theme)` module that client components import, `configure({ theme })` or `getEngine().setTheme(theme)`), a client component below the provider calls `useTheme().breakpoints.up('md')` and gets what it gets below a provider of a client file:

```tsx
'use client'

import { useTheme } from './style'

export function Query() {
  return <code>{useTheme().breakpoints.up('md')}</code>
}
```

Where a raw value of the provider differs (the server provider was given a theme the client bundle does not have), the hidden members of that top-level member are not taken: `breakpoints.up` is `undefined` below that provider rather than a helper built from other sizes, and in development the browser warns once for each such path:

```
[umber] The theme of a server ThemeProvider has breakpoints.md = "900px", but the base theme of the client build has "840px": the client build does not have this theme. Register the same theme in a module the client loads, with getEngine().setTheme(theme), createStyle(theme) or configure({ theme }).
```

The fix is the one it names: register the theme you give the server provider in a module the client loads. Where the theme below is that of a provider above, the message names it (`but the theme of the provider above it has "840px"`) and gives the other fix: a provider in a client file, which passes its own theme object, helpers included. In production the theme is the same, with no message: the merge still compares the raw values, once for each pair of themes, and only where the theme below has hidden members. A theme with no hidden member is merged as before.

The fixture page `/csp-server/helpers` of the App Router fixture renders this, and scenario x of `e2e/helpers/cspServer.ts` checks it on the production build and on the development server: the media query in the first HTML and after hydration, and no "Only plain objects" message in the browser console, where the development server replays what it printed. The unit tests are in `packages/react/src/theme/crossedTheme.test.ts` and `packages/react/src/theme/ProviderScope.test.tsx`.

#### The server render of a client component

A client component is also rendered on the server for the first HTML, by the client build. Where there is no `document`, that build renders the same `<style href precedence>` elements for its classes as the server components build does (one implementation, `packages/react/src/server/styleElements.ts`), and its theme providers send the style of their theme classes, and the outermost one the style of its root theme. React moves them to the head and renders each `href` once, so a class that a server component and a client component both use is sent once. In the browser the client build keeps inserting into its sheet and renders none; the cache recognises the rules that arrived as style elements, so it does not insert them again. A theme class that only the browser made (the dark one) gets, from the rules of the page, every variable that the page uses.

React treats these elements as resources and moves them out of the markup, so rendering them on the server and not in the browser raises no hydration warning of its own. This was checked in two places: a test in the development build of React (`packages/react/src/server/hydrateStyleElements.test.tsx`: `renderToString` with no `document`, then `hydrateRoot`, no `console.error`, the same DOM node kept), and the Next.js fixture, whose end-to-end run fails on any console error or hydration warning.

They are still places in the tree for `useId`, which makes an id from the place of a component: a component below an element with style elements in front of it on the server, and none in the browser, would get another id in the browser, and React keeps the attribute of the server, so an `aria-labelledby` or an `htmlFor` could name an element that has another id. So each side renders the same tree:

- Outside a `CacheProvider`, with `hasServerStyleElements` on, a styled element renders one place in front of it: on a server the style elements of its class, in the browser an empty fragment. The outermost `ThemeProvider` does the same with its stamp and its style elements (empty in the browser).
- Only a component calls `useId`, and only the ids below an element depend on its place. A styled element of a tag with no component below it (text, tags, and styled elements of tags, down to the leaves) is alone in the browser: no id below it can differ.
- An element given a plain object in `style` has a place after it on both sides: in the browser its `Hold`, which holds the class; on a server an empty one.
- Under a `CacheProvider`, or with the option off, an element with no plain object in `style` is the element alone on both sides, as it was.

The HTML of a server render is the same, byte for byte, as before these places were added (only the ids of `useId` below such an element change, to the ones the browser makes). `packages/react/src/hooks/useIdHydration.test.tsx` renders on a server and hydrates, with and without a `CacheProvider`, in strict mode and not, with `console.error` watched; scenario N of the end-to-end suite checks the id that the browser made under a styled element given a plain object, on the Vike, App Router and Pages Router fixtures.

In a Next.js App Router app, `apply()` and `.className` render no style element and hand `StyleRegistry` nothing, so the rule of a class they put on a plain element is not in the first HTML: [A class of `apply()` and `.className`](cache-and-server.md#a-class-of-apply-and-classname) has the two ways that send it.

**One story for classic server renders.** The option `hasServerStyleElements` (default `true`) is what turns this on, because the first HTML of a client component in an App Router app needs it without any configuration. A classic server render with the default gets the style elements of the client build inside its markup, and `extractPageStyles` leaves them out of its own element (it reads their `data-href`), so no rule is sent twice. The element it writes then holds the offered themes and the stamp. Choose `hasServerStyleElements: false` if you want the whole page in one element in the head. Either way is correct; use the default for Next.js and Vike, the option for a page that must not have style elements in its markup. The `<meta name="<prefix>-options">` stamp is rendered by each provider build, so an App Router app has up to two of them with the same content: the browser reads the first.

### Types

`useTheme` is typed in both builds. A server component file needs the `react-server` custom condition in its TypeScript configuration to see `readTheme`, and to have `ThemeContext` reported as missing:

```json
{
  "compilerOptions": {
    "customConditions": ["react-server"]
  }
}
```

The condition applies to the whole program, so a project that also type-checks client components uses the condition only for the server files: a second `tsconfig` that extends the first and includes the server component files. Without the condition the types are those of the client build: `readTheme` is reported as missing, and `ThemeContext` is typed although it does not exist there. `@umber-style/react` follows it (its exports map names its types under `react-server`): under it, the package types `useTheme` and `readTheme`. `readTheme` is typed in that entry only under the condition, because the React Native binding has no `readTheme` and no server build: shared code calls `useTheme`.

## Content security policy

The engine renders no `style` attribute (see [No inline styles](no-inline-styles.md); the variable of a live value is set on an element from script after mount, through the CSSOM, which a policy allows), but it writes CSS into `<style>` elements, and a policy whose `style-src` has no `'unsafe-inline'` blocks a style element unless it carries the policy's nonce. Give the nonce once, and every style element the engine makes carries it. It is never written into a rule, a class name or the stamp of the options, so the class names and the hydration are the same with it or without, and in a tag it is escaped (`&`, `"`, `<`, `>`).

| Where the element is made                                                              | Where its nonce comes from                                                                                                                                                                        |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The style element of the cache in the browser (`createDomSheet`, both ways of writing) | `createStyle(theme, { nonce })`, `configure({ nonce })`, `createCache({ nonce })`, `createDomSheet(key, container, { nonce })`; with none given, the cache's own element takes the page's (below) |
| `createStyleTag(cache)` and the `tag` of `extractPageStyles(cache, html)`              | `options.nonce` of the call, else the cache's                                                                                                                                                     |
| The `<style data-umber>` tags of `@umber-style/server/create-instance`                 | The cache's: `createCache({ key, nonce })` of `@umber-style/cache`                                                                                                                                |
| The `<style href precedence>` elements of React, in both builds                        | The cache's, as their `nonce` prop                                                                                                                                                                |
| Server components in a request with a nonce (from `setNonceSource` or from the cache)  | The request's on the element of `StyleRegistry` or in place, the document's on what the browser writes (below)                                                                                    |
| Vue on a server                                                                        | Vue makes no style element: the `tag` of `extractPageStyles`                                                                                                                                      |

In the browser the element is made when the cache writes its first rule, never when the cache or the style is made, so a cache that writes nothing adds no element; the nonce is set before the element goes into the document. From `packages/react/src/server/nonce.test.tsx`:

```tsx
const { styled } = createStyle(
  { palette: { primary: '#0000ff' } },
  {
    prefix: 'nb',
    nonce: 'n0nce',
  }
)
const Box = styled('div', { name: 'Box' })(({ theme }) => ({ color: theme.palette.primary }))
render(<Box />)
document.head.querySelector('style[data-style="nb"]')?.getAttribute('nonce') // 'n0nce'
```

A nonce made for each request cannot be put in a bundle made once, so in the browser a cache given no nonce takes the nonce of the page for the style elements it makes for itself, and for the element of its live values: the `.nonce` of a style element that the policy let in (it has a sheet), else that of the first script that carries one, read once, when the first element is made. A nonce given to the cache always wins, and a sheet of `createDomSheet` carries only what it is given. On a page with no nonce nothing changes, and on a server there is no page to read. A style element that the policy refused is never read, so an element injected with a nonce of its own lends it nothing, and only the engine's own rules go into the element. Every class made in the browser, after a client-side navigation, a change of props or state, a component that mounts after a click, or a theme switched at run time, goes into that element. From `packages/react/src/server/nonce.test.tsx`:

```tsx
const script = document.createElement('script')
script.setAttribute('nonce', 'page')
document.head.append(script)
const { styled } = createStyle({ palette: { primary: '#0000ff' } }, { prefix: 'np' })
const Box = styled('div', { name: 'Box' })(({ theme }) => ({ color: theme.palette.primary }))
render(<Box />)
document.head.querySelector('style[data-style="np"]')?.getAttribute('nonce') // 'page'
```

With the development checks, when the policy refuses the element the cache made (it has no sheet right after its first rule), the cache warns once: with no nonce given and none on the page,

```text
[np] The policy of this page refused a style element: no nonce was found on the page. Give one with createCache({ nonce }), or with setNonceSource for server components.
```

and with a nonce given that the page does not allow (the engine keeps it, and tries no other),

```text
[np] The policy of this page refused a style element with the nonce given to the cache: it is not the nonce of this page. Give the cache the nonce of the request that sent the page.
```

and with no nonce given, no applied style element on the page, and the nonce of a script taken instead (a page may give its scripts and its styles different nonces, `script-src 'nonce-AAA'; style-src 'nonce-BBB'`),

```text
[np] The policy of this page refused a style element with the nonce of a script of the page: the page may give its scripts and its styles different nonces. Give the style nonce with createCache({ nonce }), or with setNonceSource for server components.
```

In production nothing is checked and nothing is said (`packages/core/src/cache/nonce.browser.test.ts`, under a real policy in Chromium).

A page can also give the browser its nonce in a place of its own, read where it makes its style. The Vue fixture puts it on a `<meta property="csp-nonce" nonce="...">` (`fixtures/vue-ssr/src/style.ts`):

```ts
const readPageNonce = (): string | undefined =>
  typeof document === 'undefined'
    ? undefined
    : document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]')?.nonce

export const style = createStyle(lightTheme, { prefix: 'umber', nonce: readPageNonce() })
```

A server that renders many requests with one cache gives the nonce of each request to the call that writes its tag. From `packages/core/src/cache/cache.nonce.test.ts`:

```ts
const shared = createCache({ hasLayers: false, prefix: 'u', sheet: createMemorySheet() })
const name = shared.css({ color: 'red' })
const page = extractPageStyles(shared, `<p class="${name}"></p>`, { nonce: 'request1' })
page.tag // `<style data-style="u" data-options="${shared.fingerprint}" nonce="request1">.${name}{color:red;}</style>`
page.css // `.${name}{color:red;}`
```

The Vue fixture does this in its render, `extractPageStyles(style.cache, html, { themes: [lightClass, darkClass], context, nonce })`, with a new nonce for each request, sent with `Content-Security-Policy: style-src 'nonce-<n>'; script-src 'self' 'nonce-<n>'` (`fixtures/vue-ssr/server.mjs`). A cache made for each request (a registry, `createInstance`) holds the nonce itself: `createCache({ key: 'app', nonce })`, and its tags are `<style data-umber="app-global ..." nonce="...">` (`packages/server/src/createInstance.test.ts`).

React merges the `<style href precedence>` elements of one precedence into one element, and writes on it the style nonce of its own render, not the prop: give the render the same nonce. React keeps the rules of an element only when its `nonce` prop is that nonce, and in the browser it sets the prop on the element it adds after a client-side navigation. From `packages/react/src/server/nonce.ssr.test.tsx`:

```tsx
const { styled, Global, ThemeProvider, keyframes } = createStyle(theme, {
  prefix: 'ns',
  nonce: 'n0nce',
})
const stream = await renderToReadableStream(page, { nonce: { script: 'n0nce', style: 'n0nce' } })
// <style nonce="n0nce" data-precedence="ns" data-href="ns-root-... ns-global-... fade-... ns-box-root-...">
```

Rendered with no style nonce, React sends the element with no `nonce` and logs:

```text
React encountered a style tag with `precedence` "%s" and `nonce` "%s". When React manages style rules using `precedence` it will only include a nonce attributes if you also provide the same style nonce value as a render option.
```

### Server components: a nonce for each request

The server components build renders every request with the engine's own cache, made once, so its nonce is the same in every request. Register where the nonce of a request comes from instead, once, at the top of a module of the app: the build calls the source once in each request (it keeps the answer in `React.cache`, which React scopes to the request), and every style element that request renders, of a styled server component, of `Global` and of a provider, carries the answer as its `nonce` prop. It is read in every request, whatever part of the tree renders: the request of a client-side navigation renders only the changed segment, and not the layout that holds the provider. From `fixtures/next-app/app/(csp-server)/nonce.ts`:

```ts
import { setNonceSource } from '@umber-style/react'
import { headers } from 'next/headers'

setNonceSource(async () => {
  const requestHeaders = await headers()
  if (requestHeaders.get('x-csp-control') === 'no-source') return undefined
  return requestHeaders.get('x-nonce') ?? undefined
})
```

A source may answer at once or with a Promise. The components that render before a Promise has settled wait for it (each returns a Promise of its element, as an async server component does); those that render after get the nonce at once. A source that answers `undefined` gives the nonce of the cache, and with no source registered the nonce is the cache's, as before. Set on both, the source wins in the server components build. The name is exported by every binding; only the server components build of React reads it: a classic server render of the client build takes the nonce of a cache made for its request (above), and Vue and React Native render no server components.

A nonce as a prop is not enough on Next.js 16.4.6. It gives React the nonce as a string, which React takes as the script nonce only, so the one `<style data-precedence>` element into which React's server render merges the hoisted elements has no `nonce`, whatever the props carry; and the request of a client-side navigation gets a nonce of its own, which the policy of the document does not allow, so the elements React inserts for it would be refused. So, in the server components build, styles are sent in place whenever the request has a nonce, from `setNonceSource` or from the cache: such a request gets no `<style href precedence>` element. A styled component, `Global`, a provider with `isRoot` and the browser part of a provider render `NonceStyles` instead, a client component of the binding, with their style texts in order and the nonce of the request. The app writes nothing more than the source above, or, with one nonce for the whole app, only the `nonce` on its cache (the fixed-nonce case below), and, on the Next.js App Router, `StyleRegistry` once in its root layout.

**With `StyleRegistry`** (`@umber-style/next`, the set-up of the App Router: see [A registry for the Next.js App Router](cache-and-server.md#a-registry-for-the-nextjs-app-router), whose root layout is copied from the fixture): `NonceStyles` hands its texts to the registry of the request in the server render and renders nothing, in the first HTML and at hydration. The registry writes them with `useServerInsertedHTML`, each once, with the nonce of the request: in the head for the first piece of the stream, at the top of the body before each later piece. No style element is among the elements of the page, so with JavaScript on or off nothing shifts what `:first-child`, `:nth-child` and `+` match, and every rule comes before the first element that uses it in the HTML as sent. After a client-side navigation the page's `NonceStyles` write what the document does not hold with its nonce, after the last style element of the engine in document order. Hydration leaves the elements of the later pieces where they are, and prints no warning. In a request with no nonce the registry leaves the server components to React's hoisting, the same as without it.

**Without a registry** the styles are in place:

- **In the first HTML**, with JavaScript on or off, it is a `<style nonce>` in place, before what it styles. React does not hoist a style element with no `precedence`, so it keeps its nonce, and the policy lets it in with no script. A text is shown in place once in a request: a component that needs a class shown earlier in the request shows only what is new.
- **At hydration** it writes every text into an element of the head, in the form React gives its own (`data-precedence`, `data-href`), with the nonce of the document, after the last element of the prefix, and then renders nothing, so the element in place goes. The computed styles of the first HTML before any script runs are those after hydration.
- **After a client-side navigation** the page's `NonceStyles` render nothing, so React inserts no element with the nonce of the navigation's request, and they write the texts the head does not hold yet into the head with the nonce of the document, before the browser paints.

In the first HTML of the streaming page of the fixture without a registry (`app/(csp-inplace)/csp-inplace/stream/page.tsx`), the element in place of the first chip starts with this tag (its nonce cut short here), and holds the rules of the chip's base class and props class, in order:

```text
<style nonce="NGUx..." data-umber-inline="cspsrv cspsrv-csp-server-chip-root-quwg0m cspsrv-csp-server-chip-root-1vmo7zj">
```

The nonce of the document is the one that the payload of the document's own request carried, recorded at hydration; where no element was hydrated, the `nonce` of a style element that the policy let in, else of a script. When none is found, nothing is written: the elements of the first HTML stay in place, so the page keeps its styles, and the classes that only a navigation brings are unstyled, with no violation reported. The text of an element written into the head comes from the props only, the app's own payload, never from an element of the page; and a class counts as present in the head only when its element has a sheet, so an element that the policy refused (one injected with no nonce) is neither applied again nor taken for a rule that is there. The engine writes new `<style>` elements rather than rules through `insertRule`: the CSP3 specification gates CSSOM insertion on `'unsafe-eval'`; browsers do not enforce it today, and the engine does not rely on that.

A request with no nonce at all (a source that gives none, or none registered, and a cache with none) renders the `<style href precedence>` elements of 0.6.0, unchanged. A source that gives no nonce for a request where the cache has one gives that request the cache's nonce, and so the elements above.

**A fixed nonce on the cache, with no source.** An app whose policy names one nonce for every response (a value it keeps, or one set when the server starts) gives it to the cache with `createStyle(theme, { nonce })`, `configure({ nonce })` or `createCache({ key, nonce })`, and registers no source. Every request then has a nonce, the cache's, and the server components build sends the styles in place with it, exactly as with a source: a page under `style-src 'nonce-<that value>'` is styled with JavaScript on and off and after a client-side navigation (`app/(csp-fixed)` of the App Router fixture, `/csp-fixed`, in the scenarios of `e2e/helpers/cspServer.ts`). The same holds for an app with a source that answers `undefined` for a request: it gets the cache's nonce.

A page that streams works the same way. Without a registry, with JavaScript on, the late chunk brings the `NonceStyles` of what it renders: in place in the chunk, then written into the head when its boundary hydrates, after what the first flush wrote, so a props class still comes after the base class it shares with the first flush. With JavaScript off React never moves the late chunk into its boundary (that takes its script): the fallback stays and the late content stays hidden, as on the page with no policy; its elements in place hold its rules, in order.

The end-to-end tests run this on the production build and on the development server (`e2e/helpers/cspServer.ts`). Without a registry (`/csp-inplace`): the first load, styled as the page with no policy, every style element with the nonce and no violation (h); the same with JavaScript off (h2); no computed style changed by hydration (h3); a client-side navigation to a page with classes and an animation of its own (i); the HTML as sent (j); the nonce of each element of the payload, in a full render and in the render of a navigation (l); a style element injected with no nonce, which stays refused and unapplied before and after a navigation (m); the negative control with no nonce from the source, refused as before (k); and a page that streams, with JavaScript on (n) and off (o). With `StyleRegistry` (`/csp-server`, `/csp-fixed`): the HTML as sent and the payload (j, l), the negative controls (m, k), the fixed nonce (p, p2, q); in the HTML as sent, read as bytes, no style element inside an element of the page, every rule before the first element with its class, one rule per class, each with the nonce (r); the computed styles of the page with no policy, JavaScript on and off, with the `:first-child`, `:nth-child(2)` and `& + &` items of a list (s), and on a page with three boundaries, one nested (s2); a client component that reads a token, on its own page, its class in the first HTML, with the token, on a later request, at hydration and after a navigation (s3), and on the first request of a server started for the test; the same component styled after a client-side navigation, nothing refused (s4: the browser writes the rule of its class with the page's nonce, #71); a class first shown in a fallback, watched from the first byte with a `MutationObserver`: no element is shown before its rule (t); a navigation after that page, whose props class is written after the base class a late piece put at the top of the body (u); and a request with no nonce, whose server components React hoists as without the registry (w).

A strict nonce policy on a page rendered on a server needs React 19.2 or later: before 19.2 React writes no nonce on the style elements it hoists, and the browser refuses them. React 19.2.0 added it ("Allow `nonce` to be used on hoistable styles", react#32461). On React 19.0.9 and 19.1.10 a page of one styled element under a provider, rendered with `renderToReadableStream` and `nonce: { script: 'n0nce', style: 'n0nce' }`, starts its merged element with this tag, with no `nonce`, and React logs nothing; a render with no style nonce logs nothing either:

```text
<style data-precedence="ns" data-href="ns-root-1ng4qi4 ns-box-root-1uxksf5">
```

`packages/react/src/server/nonce.ssr.test.tsx` reads the React it runs on: on 19.2 and later it checks the nonce and the warning, and on 19.0 and 19.1 the same two tests are known failures, so a React that starts to write the nonce fails the run. The tags the engine writes as text (`createStyleTag`, `extractPageStyles`, the tags of `createInstance`) do not go through React and carry the nonce on every React 19.

In the App Router a registry with a nonce for each request is verified end to end, on the production build and on the development server: the proxy that makes the nonce and the policy, the layout that reads it from the request and gives it to the providers file as a prop, the cache and the registry's element that take it, and the style of the components that reads the page's nonce in the browser. See [With a nonce, under a strict policy](cache-and-server.md#with-a-nonce-under-a-strict-policy). The set-up with a nonce source, its proxy and what each scenario covers are in [A strict content security policy](nextjs.md#a-strict-content-security-policy) of the Next.js page.

The server components build puts the cache's nonce on every style element it renders: a styled class, its animation, a `Global`, and both outcomes of a provider (`packages/react/src/server/nonce.server.test.tsx`, `packages/react/src/theme/ProviderScope.test.tsx`).

The end-to-end suite loads a page of the Vue fixture under that policy (`e2e/tests/vue-ssr.csp.spec.ts`): its computed styles are those of the page with no policy, it hydrates with no console error, every style element holds the request's nonce, and after a client-side navigation to a page with classes the first HTML did not have, its styles are those of that page loaded with no policy and the browser reports no violation. With the nonce left out of the server's tag, the same test fails with 284 differences and `Applying inline style violates the following Content Security Policy directive`.

## Limits

- Under a `StyleRegistry`, `extractPageStyles` takes the root theme that the cache declared last: two pages rendered at the same time with different root themes, or a page with no outermost provider rendered after one that had one, need the style elements, or a render and an extraction that do not interleave.
- Vue has no style elements, so the root theme of a page is told by the context of its render: give `extractPageStyles` the object that `renderToString(app, context)` ran with. Without it the first paragraph holds for Vue. With it, a root theme that the app declared itself (`engine.declareRoot` outside a provider) is not part of the page unless a provider of that render declared it too. Only the outermost provider of a Vue render records its root; one with `isRoot` declares none.
- That the root theme of a page is told by its style element or its marker was checked with `renderToString` of the React client build (`packages/react/src/theme/rootPerPage.ssr.test.tsx`) and in the prerender of the Vike fixture (scenario E); a stream that sends the outermost provider after the first chunk is extracted for each chunk by its own markup, so a chunk without the element holds no root.

- `useTheme()` of a server component never gives the theme of a provider, by design: in a partial render the providers above it do not render. Read the nearest provider's values in a client component.
- With no base theme (the default style without `configure({ serverTheme })`) the server build has none to give: a provider never makes its theme the base theme there, so what a request reads does not depend on which request came first. A function style, a function sheet and `Global` then read the shape of the theme of the first provider that renders in the request (tokens are references either way, and the real values are that theme's); in a request where no provider renders before them (a partial render of a page with no provider) they get an empty theme, and one that reads a token throws a `TypeError`. In development a style function of the server components build that would read that empty theme is warned about first, once for each component, with the ways to give a base theme: `createStyle(theme)` or `configure({ theme })` before the first `styled` call, or `getEngine().setTheme(theme)` when it is known only later. `themeClass` and `when` still make their theme the base theme when there is none, as the engine does in every build: give the base theme to `createStyle` or `configure`.
- A provider of a server component sends the plain data of its theme only (see [What crosses to the browser](#what-crosses-to-the-browser)). Members that are not enumerable, and members of a list other than its items, are not read.
- Hidden members reach a client component only from the theme below the provider in the browser, and only where the provider's raw values are the same (see [Hidden members](#hidden-members-helpers-on-breakpoints)). A helper hidden on the root of the theme is always taken from below, whatever the sizes. A list is replaced whole by a merge, so a helper hidden on a list (`breakpoints: ['600px']` with an `up`) never reaches a client component below a provider that gives that list. A token whose value is its own reference (`var(--umber-palette-primary)` for `palette.primary`) is compared as a raw value; such a variable is invalid in CSS anyway. The server's output of the development server was read for the message by hand (a script that starts it and loads the page: two messages before the change, none after); the end-to-end scenario reads the browser console.
- A payload in which the first provider that renders has a theme that does not declare every variable of the base theme (the page provider of a client-side navigation) holds the values of the base theme once: about 0.3 kB with the fixture's theme of 22 variables, about 10 kB with a theme of 500 variables, before compression. A full render whose outermost provider has the whole theme sends none.
- The first HTML holds the theme of each provider of the server build twice: as values in the payload of server components that the framework puts in the page, and as declarations in the style element of the outcome chosen.
- The server components build runs in the Next.js App Router fixture (Turbopack, production build) and the end-to-end suite checks it. Other frameworks with server components were not run.
- The six client references (`useMediaQuery`, `useSwitchTheme`, `useSelectTheme`, `CacheProvider`, `ThemeScope`, `useThemeClass`) are checked to be `'use client'` modules that the server build reaches and that load under the `react-server` condition in Node (`packages/react/src/serverGuard.test.ts`, `index.server.test.ts`, `smoke:packed`). No bundler of server components renders them in a fixture: that a bundler turns them into references is what its `'use client'` handling does, not something this repository observes.
- A wrapper over a client component is in the `overrides` layer, as what a client file gives that component in `style` or `className` is: between those two the order of the rules decides. A client component given to `as` of a styled tag gets no class of that layer.
- A build of a server that does not call `configure` itself writes to the cache of the first call: with a `cache` option, a set-up module that only server files import leaves the two builds sharing one cache.
- `React.cache` keeps nothing outside a render: called elsewhere it makes a new slot each time, so each provider called there is the first of its request and sends the stamp.
- The rules are read from the text of the style elements. A class name that a hand-written rule of yours puts after the first class of a selector marks that class as present; an engine class used only as a descendant of another is the one case that could make the cache skip a rule it needs. The engine writes no such rule.
- A style element that is added to the body, or whose text is added after the element is, is not read by the observer; React's elements are complete when they are inserted into the head.
- `hasServerStyleElements` does not know the framework: it is on wherever the client build runs with no `document`.
- The server and the browser render the same tree only when they are given the same `hasServerStyleElements` and the same `CacheProvider` above each component: with the option on one side only, or a provider on one side only, the ids of `useId` below a styled element differ. The ids were checked with the development build of React in jsdom (`packages/react/src/hooks/useIdHydration.test.tsx`) and with production builds in Chromium (scenario N).
- The browser reads the page when its cache is created. The style elements must be in the document before the module that creates the cache runs; those that come later are read by the observer.
- The nonce of the engine's own cache is fixed when the engine is made. The style elements of React's builds read it from that cache, so a server that renders every request with one engine (a module-level `createStyle`, the server components build) sends the same nonce in each. A nonce for each request needs a cache for each request (under a `CacheProvider`, which renders no style element, with a registry that writes its own), or the `nonce` option of `extractPageStyles` for a classic render. The server components build takes the nonce of each request from a source the app registers (`setNonceSource`, above); with no source it sends that fixed nonce, in place, which a policy that names one nonce for every response accepts.
- With a nonce in the request (from a source or the cache) and no `StyleRegistry`, the styles of server components are elements in place in the first HTML (see [Server components: a nonce for each request](#server-components-a-nonce-for-each-request)). With JavaScript off they stay there: as children among the app's elements they shift what `:first-child`, `:nth-child` and `+` match (with JavaScript on, until hydration). Inside a `<select>` the HTML parser of the specification drops a `<style>`, so a styled `<option>` can be unstyled with JavaScript off; Chromium 158 keeps it there and applies it, other browsers were not run.
- With JavaScript off, a page of server components that streams under the policy, with a registry or not, shows the fallback of a `Suspense` boundary and never its late content, as with no policy: that takes React's script.
- Without `StyleRegistry`, a text is shown in place once in a request, in the order the request renders. A class first shown inside a `Suspense` fallback is not shown again by the content that replaces it: when React's script swaps the content in before the boundary hydrates, that class has no rule until it does. Seen in the fixture while the registry was built, with the watch of scenario (t), on each of three loads; 22 to 30 ms on the prototype of the registry. With `StyleRegistry` the rule is in the piece of the fallback, and (t) sees no element before its rule.
- With a nonce in the request, a page whose first HTML hydrated no `NonceStyles` and holds no applied style element and no script with a nonce has no nonce to write with after a navigation: the classes only the navigation brings are unstyled, with no violation reported.
- The first HTML holds each text of the server components twice, in the element in place (or of the registry) and in the payload of server components, as the hoisted elements of 0.6.0 did. With `StyleRegistry`, against the same pages in place (the layout without the registry, production build): 21,058 bytes against 21,696 for the home page with its list (measured when it also held the client badge that is now on its own page) (3,773 against 3,789 gzipped), 21,900 against 22,585 for the other page, 30,788 against 31,524 for the page with three boundaries (4,895 against 4,890 gzipped); on pages of the same content, the server time of a request was about 0.25 to 0.3 ms longer with the registry (median 2.38 against 2.15 ms, 1000 requests each, two runs, the server on one CPU), the same as a page with one `useServerInsertedHTML` callback that inserts nothing: Next.js renders the callbacks once for each flush of the stream (12 for these pages) even when they return nothing, and the registry's own work is about 10 microseconds. In place, measured before the registry on the fixture's pages under the policy, against the same pages with the source answering nothing: +751 bytes and +648 bytes of HTML for the two plain pages (+1 and +3 bytes gzipped), and 559 bytes less for the page that streams (600 bytes less gzipped), whose late elements React sends for its script to place.
- `StyleRegistry` and the server components build run in the Next.js App Router fixture on Next.js 16.3.8, 16.4.6 and 16.5.0, the whole suite of the fixture on the production build and on the development server; CI runs the newest patch of 16.3, of 16.4 and of 16.5 (see [Testing](testing.md#on-the-nextjs-16-minors)). The peer range of `next` is `^16.3.0`. Below it nothing was made to pass: 16.0.11, 16.1.7 and 16.2.12 cannot build the fixture with the TypeScript 7 of the repository (16.0 and 16.1 fail to load `next.config.ts`, 16.2 refuses the compiler for its type check). Built with TypeScript 6.0.3, 16.0.11 passes the production build whole; on its development server the development build of the React it bundles (`19.3.0-canary-52684925-20251110`) reports a hydration mismatch for the `nonce` of every style element sent in place (server components under a nonce with no `StyleRegistry`), because it compares the attribute, which the browser hides, where the React of 16.3 and later reads the `nonce` property; and one comparison of computed styles differs only by the place of the route announcer among the scripts of the body. The React of 16.1.7 and 16.2.12 has the same comparison; those versions were not run past their build.
- The edge runtime (`export const runtime = 'edge'` in a root layout, deprecated by Next.js 16 and still built) runs on Next.js 16.4.6 and 16.3.8, production build and development server: the routes under `/edge` of the App Router fixture, the server components of `/csp-server` with the nonce of a source, `StyleRegistry` and a client component, under the strict policy. Every page is rendered by the edge runtime; the first load with JavaScript on and off, the HTML as sent, a client-side navigation and a page that streams are styled as with no policy, with the nonce on every style element and nothing refused (`e2e/helpers/edge.ts`).
- Partial prerendering (`cacheComponents: true`, with `partialPrefetching`) is a switch of the whole app, so it has a fixture of its own, `fixtures/next-ppr`, run on Next.js 16.4.6 only, production build and development server, with `StyleRegistry` from `@umber-style/next`. A page with a static shell prerendered at build time and a part that waits for the request is styled on the first load with JavaScript on (the shell and the part streamed) and off (the shell and the fallback; the part streamed stays hidden, as with any boundary and no script), every rule of the shell is in the HTML before the first element that uses it, a client-side navigation and back keep both pages styled, and the shared scenarios run on its pages (`e2e/helpers/ppr.ts`). What does not work there:
  - A nonce source (`setNonceSource`) is one for the whole server. Once a module registers it, every styled server component of every route reads the request through it, which under partial prerendering waits for the request: the build of a route whose styled server components are not inside a `Suspense` boundary fails (`Route "/": Next.js encountered uncached or runtime data during prerendering`, seen on the home page of the fixture, which renders no policy at all), and inside one they leave the static shell. The policy route of the fixture uses a cache with the nonce of the request instead, and client components only.
  - Under a strict nonce policy every style element of the engine carries the nonce and none is refused, but the static shell is prerendered at build time, with no request and no nonce, so the policy refuses the scripts of the framework in it and the page never hydrates. The framework documents partial prerendering as incompatible with a nonce policy. On the development server, which prerenders nothing, the same page hydrates and nothing is refused.
  - On Next.js 16.3 and 16.4 the registry writes the rules of the client components of the static shell at build time, and the render of the request renders those components again and writes them again: their rule is in the head twice. Only bytes; the rule is the same. From 16.5 each rule is sent once.
  - Next.js keeps the page that a client-side navigation leaves in the document, hidden by a React `Activity`, instead of unmounting it. React does not clean up the insertion effect of a `Global` while its page is hidden, so the global rule of the page left stays on the page reached (scenario M), until the page left is removed. The page reached also shares the document with the hidden page, which the comparison of scenarios B and C reads. The three are marked as known failures of that fixture.
- The server components build and `NonceStyles` run in the Next.js App Router fixture (Turbopack, production build and development server), in Chromium only. Another framework of server components is not covered.
- React's own render writes the nonce of the merged `<style href precedence>` element (its `nonce: { style }` option). A framework that gives React no style nonce (or a string, which React takes as the script nonce only) sends that element with no nonce; whether a framework passes one is the framework's.
- A strict nonce policy on a page rendered on a server needs React 19.2 or later: before 19.2 React writes no nonce on the style elements it hoists, and the browser refuses them. What was observed is the HTML React writes on 19.0.9 and 19.1.10 (above, in Node); a browser refusing that page was not watched: it follows from the policy. What the React of 19.0 and 19.1 sets on an element it adds in the browser after a client-side navigation was not observed either.
- An element that the browser's cache finds instead of making one (written with `insertRule` it uses the server's element) keeps the nonce it has: the cache neither sets nor checks it. Rules added with `insertRule` are not checked by a style policy.
- In production the browser's cache adds rules with `insertRule` into an element that carries the nonce. CSP Level 3 (section 6.1.13, `style-src`) says that inserting a rule through the CSSOM needs `'unsafe-eval'`; no browser enforces it (Chromium, Firefox and WebKit were probed), and every library that writes styles at run time relies on the same. If a browser starts enforcing it, styles built in the browser after load (a state change, a panel opened, a theme switch) are refused under a nonce policy without `'unsafe-eval'`; the styles of the first HTML are not affected. Writing rules as the text of elements that carry the nonce stays within the specification, and three ways were measured in Chromium (issue #72): every rule appended to one element (the browser parses the whole element again on each rule: about 42 s for 10,000 rules, against 16 ms for `insertRule`), one element per rule (about 200 ms for 10,000, and as many elements as rules), and one element per batch of rules (React gives no moment between inserting the styles of a commit and its layout effects, so a batch written after them is too late for a component that measures itself, and one written during them is the first way again). None is built: the engine keeps `insertRule`, and issue #72 is the place to start from if a browser refuses `insertRule` into an element that carries the nonce.
- The end-to-end tests of a policy run on the Vue fixture (production build) and on the registry of the App Router fixture (production build and development server, `e2e/tests/next-app.csp.spec.ts`, `e2e/dev-tests/csp.spec.ts`), in Chromium only. The Vue fixture has no development server in the development tier; a Vite development server can send a strict policy (its `html.cspNonce` option), which was not run. The `<style href precedence>` elements of React were not on the policy pages: they are tested at the unit tier (what React's server render writes, in Node, and what the client build adds, in jsdom), and a page of server components with styled components under a policy runs in the App Router fixture (`/csp-server`, `e2e/tests/next-app.csp-server.spec.ts` and `e2e/dev-tests/csp-server.spec.ts`), where it is let in with a nonce source, as said above, and with a fixed nonce on the cache and no source (`/csp-fixed`, `fixtures/next-app/app/(csp-fixed)`; the source of the fixture answers `undefined` there, so it is the case of a source with no answer, not of an app with no source registered, which the unit tests cover).
- Under a strict policy the development server of Next.js reports violations of its own: its development tools write style elements with no nonce. The suite tells them apart by their script; they are not the engine's.
- An element that a cache finds instead of making one keeps the nonce it has (above). A style made at the top of a module, with no nonce, makes its element in the browser when it writes its first rule there (a `themeClass` at the top of a module does), with the page's nonce when the page has one by then, and a cache of the same key with a nonce then writes into that element. A style that writes nothing into its own cache in the browser, because every component renders under a `CacheProvider`, makes no element and needs no nonce.
- The nonce of the page is read once, when the cache makes its first element: a page with no applied style element and no script that carries a nonce by then gives that cache none, and its elements are refused. A refused element made with the page's nonce is not warned about, unless that nonce is a script's (above).
- A cache that stores the HTML of a page apart from its policy header (a CDN, a service worker) serves an old nonce under a new policy, and every element with that nonce is refused, scripts included. Cache the HTML and its policy header together, or inject a fresh nonce on every response.
- A policy that allows styles by hash (`style-src 'sha256-...'`) cannot allow a style made at run time: its text is not known when the page is sent. Under a strict policy the classes made in the browser need a nonce (or `'unsafe-inline'`).
- The development warnings look at the first element a cache makes, once, and only with the development checks. Whether an element was refused is read right after its first rule is in the document, when Chromium has already decided; Firefox and WebKit were not run.
- On a static build served with a nonce injected into its tags on the way out (`e2e/tests/vike-ssg.csp.spec.ts`, the Vike fixture), the browser's cache in production writes with `insertRule` into the `<style data-style>` element of the static HTML, which carries the injected nonce: it makes no element of its own there, so that fixture passes with or without the nonce of the page. Injecting the nonce into every tag of a file trusts every tag of it: do it only for a build that holds no content of a visitor.
- On a server, global rules are never removed from the cache; a page extracted from it carries the sets it rendered and those written for the app. See the Limits of [Animations and global styles](animations-and-global-styles.md).
- The registry of `@umber-style/cache` runs in the App Router fixture and the chunk functions of `@umber-style/server` on a page of the Vike fixture. Under a registry the styled components of client components go through it; those of server components still send their own style elements, and a page that does both was not run. See the Limits of [The cache and server packages](cache-and-server.md).
