# CSS files from a Vite build

After this page you can have `vite build` write the static CSS of your styled components to CSS files, so that the browser does not make those rules at run time, and know what stays at run time.

A styled component is usually a base that never changes and a few styles that read props. The engine already gives the two a class each. `@umber-style/vite-react`, for React, and `@umber-style/vite-vue`, for Vue, write the class of the base to a CSS file when the app is built, and tell the component its name. The browser then never works that class out: it does not merge its styles, compile them or name them, and only the styles that read props run there. The class names, the rules and the components are the same. Development is not changed: the plugin does nothing in `vite dev`. The two packages do the same; the page is written for React, and [Vue](#vue) has what differs.

```sh
pnpm add -D @umber-style/vite-react
```

It needs Vite 8 and `@umber-style/react`. `vite` is an optional peer: only the plugin loads it, so a component library can depend on the package for its `/runtime` entry and not bring Vite into its apps.

## Set-up

Add the plugin. It needs no options:

```ts
// vite.config.ts
import { umber } from '@umber-style/vite-react'

export default {
  plugins: [umber()],
}
```

Add `compiled()` to the plugins of `configure`:

```ts
// src/setup.ts
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'

const theme = { palette: { primary: 'teal' } }
type AppTheme = typeof theme

declare module '@umber-style/react' {
  interface Theme extends AppTheme {}
}

configure({ prefix: 'app', serverTheme: theme, plugins: [compiled()] })
```

Import that module first in the entry:

```tsx
// src/main.tsx
import './setup'
import { createRoot } from 'react-dom/client'
import { Button } from './Button'

createRoot(document.getElementById('root')!).render(<Button size={2}>Save</Button>)
```

The build finds the module that uses `compiled()`: it follows the imports, static and dynamic, from the entries of the build (`index.html`, or `build.rolldownOptions.input`), with your aliases and plugins, and not into `node_modules`, but for the [packages you name](#a-set-up-through-a-component-library). Then it runs that module in Node. So:

- **Keep `configure` in a file of its own.** A file that also has `createRoot(document.getElementById('root')!)` cannot run in Node, and the build stops.
- **Use `compiled()` in one module.** Two are an error that names both.
- **The module calls `configure` when it is imported.** If it exports a `setup()` function that others call, call it at the end of the same file too:

  ```ts
  export function setup() {
    configure({ prefix: 'app', serverTheme: theme, plugins: [compiled()] })
  }

  setup()
  ```

  The other calls can stay: in production the first `configure` wins, and in development a second one with the same options changes nothing.

## A set-up through a component library

A component library can pass `compiled` on to its apps, or wrap `configure`. The build does not read `node_modules`, so name the library:

```ts
umber({ packages: ['@acme/*'] })
```

`packages` takes names and patterns, as `ssr.noExternal` of Vite does. The build then finds `compiled` through these packages, and runs them with the engine of your app. The rest stays as above: a module of your app calls `compiled()` and `configure`, and the library exports `compiled` again as it is:

```ts
export { compiled } from '@umber-style/vite-react/runtime'
```

The components of the library are not compiled. They work at run time, as before.

## What the build writes

```ts
// src/Button.ts
import { styled } from '@umber-style/react'

export const Button = styled('button', { name: 'Button' })<{ size: number }>(
  ({ theme }) => ({ color: theme.palette.primary, border: 0 }),
  { '&:hover': { opacity: 0.8 } },
  ({ size }) => ({ padding: size * 4 })
)
```

The first two styles read no prop but `theme`: they are the base. The CSS file of the build, not minified, with line breaks added for this page (`HASH` stands for the hash of the class):

```css
@layer app-theme, app-global, app-components, app-overrides;
@layer app-components {
  .app-button-root-HASH {
    color: var(--app-palette-primary);
    border: 0;
  }
}
@layer app-components {
  .app-button-root-HASH:hover {
    opacity: 0.8;
  }
}
```

The third reads `size`: the browser makes its class when the button renders, as before, and it wins over the base.

- **Only what is used is written.** An export that the build drops has no CSS, and a component of a lazy module has its CSS in the file of that chunk.
- **The base is what the engine says it is**: the styles before the first one that reads a prop. Put the styles that read props last, and more of the component is in the file.
- **The class is known to the component.** The build puts the name of the base in the code, next to the component, so the browser reads none of the styles of the base when the component renders. A nested theme that changes only tokens uses the same class, because a token is a variable in the rule. When something needs the styles themselves, for example a `className` that is merged into another component, they are read then, once.
- **An unused component leaves the JavaScript too.** The build marks a call of `styled` from the binding (`@umber-style/react`, `@umber-style/vue`) or its entry of `umber-style` as free of effects, so a bundler can drop it. A function of your own called `styled` is left as it is.
- **The animations of a base** are written with it.
- **A class is never registered without its CSS.** The build fails when a class that the code registers is in no CSS file that loads with that code, for example because another plugin removed the file.

In a production build in a browser, `compiled()` also puts the rules that the run time writes into an adopted style sheet, which stands after every CSS file, whenever that file arrives. So a class made from props wins over the base of a chunk that loads later.

## Vue

Install the plugin of Vue instead:

```sh
pnpm add -D @umber-style/vite-vue
```

It needs Vite 8 and `@umber-style/vue`. Everything on this page holds with `vue` where it says `react`. The CSS file is the one in [What the build writes](#what-the-build-writes).

```ts
// vite.config.ts
import { umber } from '@umber-style/vite-vue'
import vue from '@vitejs/plugin-vue'

export default {
  plugins: [vue(), umber()],
}
```

```ts
// src/setup.ts
import { configure } from '@umber-style/vue'
import { compiled } from '@umber-style/vite-vue/runtime'

const theme = { palette: { primary: 'teal' } }
type AppTheme = typeof theme

declare module '@umber-style/vue' {
  interface Theme extends AppTheme {}
}

configure({ prefix: 'app', serverTheme: theme, plugins: [compiled()] })
```

```ts
// src/main.ts
import './setup'
import { createApp } from 'vue'
import App from './App.vue'

createApp(App).mount('#root')
```

```ts
// src/Button.ts
import { styled } from '@umber-style/vue'

export const Button = styled('button', { name: 'Button' })(
  ({ theme }) => ({ color: theme.palette.primary, border: 0 }),
  { '&:hover': { opacity: 0.8 } },
  ({ size }) => ({ padding: (size as number) * 4 })
)
```

```vue
<!-- src/App.vue -->
<script setup lang="ts">
import { Button } from './Button'
</script>

<template>
  <Button :size="2">Save</Button>
</template>
```

- **Export the components from a `.ts` file.** A template that uses one gets the compiled class. A component that `styled` makes inside `<script setup>` is made again for each instance, so it stays at run time: its styles are written when it renders.
- **A page rendered on a server** has one style element, which your app takes from `extractPageStyles`. It has to stand after the links of the CSS files: see [Pages rendered on a server](#pages-rendered-on-a-server).

## Pages rendered on a server

The plugin works on a page that is prerendered, rendered for each request or streamed. The server needs nothing of its own: the setup module runs there too, with `compiled()` in its plugins, and the server sends the whole CSS of the page in style elements, as it does without the plugin (see [Server rendering](server-rendering.md)), unless you tell it which files the page links ([Send the static styles once](#send-the-static-styles-once)). The build of the server is not changed.

One thing is yours: **the CSS files of the build stand before the style elements of the server.** Both hold the base classes, in one cascade layer, so the later one wins. A file that stands after the style elements puts a base after the class made from props, and the page has the wrong style until its script has run, and always with scripts off. How to get the order depends on where the style elements are:

- **In the markup of the root** (`renderToString`, or `prerender`, of an app that is put into an HTML file; the default). The style elements are in the body and Vite links the files in the head: nothing to do.
- **In the head, with `extractPageStyles(...).tag`**, which is what a Vue app always does. Vite adds its links at the end of the head of the HTML file, so a placeholder in that head is too early. Put the tag at the end of the built file's head:

  ```js
  const page = template.replace('</head>', () => `${tag}</head>`)
  ```

- **In a document that React renders** (`renderToPipeableStream` of `<html>`). React moves the style elements of the engine to the start of the head, in front of a plain `<link>`. It writes what has a `precedence` in the order in which it first meets each precedence. So give the files to `preinit` of `react-dom`, with a `precedence` of their own, in the component that renders `<html>`, and do not render a `<link>` for them: React writes it.

  ```tsx
  // The document of fixtures/ssr-compiled, shortened
  import { preinit } from 'react-dom'

  export function Document({ css }: { css: readonly string[] }) {
    for (const href of css) preinit(href, { as: 'style', precedence: 'files' })
    return (
      <html lang="en">
        <head />
        <body>
          <App />
        </body>
      </html>
    )
  }
  ```

  The call has to run before the first component of the engine renders. A `ThemeProvider` around `Document` renders first and turns the order around: put it inside `<body>`. A `<link precedence>` in `<head>` in place of the call gives the wrong order on React 19.1, which renders what is in `<head>` after the body. The files of an entry are in the manifest of Vite (`build.manifest`): those of its chunk and of every chunk that it imports.

In the browser the order is no longer yours to keep. `compiled()` copies the rules of the `components` layer that the server sent into an adopted style sheet, those of a boundary that is streamed later too, except the classes that a CSS file holds. So the file of a lazy chunk, which arrives after everything else, does not win over a class that the server made from props. The style elements stay as they are: React owns them. The copy stands before the rules that the run time writes.

A page hydrates with the class names the server sent, and every theme gets the variables that the CSS files read, also those that the server left out because the page did not use them.

### Send the static styles once

The server sends every style in the HTML, so a base is there twice: in the HTML and in the CSS file that the page links. `leaveOut` of the `/runtime` entry leaves the styles of the files you name out of the HTML. It is for the code of a server, or of a script that prerenders pages, and it is optional: without it a page looks the same and its HTML is larger.

`vite build` writes `.vite/umber.json` beside the CSS files of the browser build. It says which classes, animations and variables each file holds. Give it to `leaveOut` with the names of the CSS files, once, when the server starts:

```ts
// The entry of the server
import './setup'
import { readFileSync } from 'node:fs'
import { leaveOut } from '@umber-style/vite-react/runtime'

if (import.meta.env.PROD) {
  const read = (file: string) => JSON.parse(readFileSync(`dist/client/.vite/${file}`, 'utf8'))
  // The manifest needs `build: { manifest: true }` in vite.config.ts.
  leaveOut(read('umber.json'), read('manifest.json')['index.html'].css)
}
```

- **Name only the files that every page links.** A component has no static style on a page that does not link its file, until the script has run, and never with scripts off. The file of a lazy chunk is not one of them: Vite links it from the script, so its styles have to stay in the HTML.
- Call it in the process that renders the pages. A script beside the bundle of the server may call it too: another copy of the `/runtime` entry reaches the cache of the app.
- What stays in the HTML: the classes made from props, the theme classes with every variable that the files read, and each base that is in none of the files.

On the pages of the fixtures (2026-12-26) the HTML went from 8,759 to 6,526 bytes for the prerendered page of React (gzip: 1,827 to 1,576), from 11,289 to 9,056 for the streamed one (2,971 to 2,725), and from 6,153 to 4,784 for the prerendered page of Vue (1,742 to 1,530). On the page of 300 components with a base and a function of props (2027-01-02, [Limits](#limits)) it went from 212.6 to 75.1 kB (gzip: 23.0 to 10.1 kB).

### Vike

Vike puts the CSS files first in the head, so its pages have the right order with every set-up of [Server rendering](server-rendering.md#vike). Three things need configuration:

- The setup module has to call `configure` when it is imported. Call the `setup()` that `+onCreateGlobalContext.ts` calls at the end of its own file too, as in [Set-up](#set-up).
- `umber()` runs your modules in Node with your Vite config, resolved as for a development server in production mode, and Vike 0.5 refuses to be resolved for both in one process. Leave its plugin out of that config.
- The entries of Vike are modules that only its plugin knows, so `umber()` cannot follow them. Add the setup module to the entries of the browser build. Vike keeps its own, and the setup module becomes a chunk of its own.

  ```ts
  // The vite.config.ts of a Vike app
  export default defineConfig(({ command, mode, isPreview }) => {
    // How umber() resolves this config to run the modules of the app.
    const isCompiling = command === 'serve' && mode === 'production' && !isPreview
    return {
      plugins: [react(), ...(isCompiling ? [] : [vike()]), umber()],
      environments: {
        client: { build: { rolldownOptions: { input: { setup: 'src/setup.ts' } } } },
      },
    }
  })
  ```

Tried by hand with Vike 0.5.1 on a copy of `fixtures/vike-ssg` (2026-12-26): the build, the prerendered page of the default style after hydration in Chromium, and the same page on the development server. No test in the repository covers it.

## What stays at run time

These work as they do without the plugin:

- A component that is not exported, or that is made in a call other than `styled`.
- A component whose first style reads a prop: it has no base.
- A component that is made inside `<script setup>` of a Vue file.
- A module that cannot run in Node, for example one that reads `window` when it is imported. The build warns and names the module and the reason.
- A component whose styles throw with no props before a base was found, and one with a `url()` or `image-set()` that a CSS file would change (a relative or root address). The build warns and names the component.
- A base under a nested theme that changes a value written into a rule, as a breakpoint is: it has another class name, which the run time makes.
- The class of a component whose base could be another one in a browser, although its CSS is in the file: see below.
- Everything in a build that is not for production, and the server build of an app.

### When the browser still works a class out

The build runs your styles in Node. When a base may be different in a browser, the browser makes the class itself, as without the plugin, and the build says so in one line:

```text
[plugin umber-style:react] the browser still works out the class of 1 compiled export(s), whose CSS is in a file: Sided of src/sided.ts (it depends on typeof window in src/side.ts).
```

Nothing is wrong with such a component; it is only not faster. The reasons are:

- **It depends on where or when it runs**: `typeof window`, `navigator`, `import.meta.env.SSR`, `import.meta.hot`, `import.meta.url`, a date, a random number, a module of Node (`node:os`) and the like, in the code that the component uses in its module, or anywhere in a module of yours that this module imports. An event handler in the same file does not count. The setup module does not count either, unless the module of the component imports it.
- **Its styles use a value of a CSS file**: a class name of a CSS module (`*.module.css`), or a file imported with `?inline` or `?url`. A module of yours that takes such a value counts for the modules that import it. A plain `import './card.css'`, or a class name that is only given to `className` where the component is rendered, does not count.
- **It is not a `const`**: a component declared with `let`, taken out of an object, or given by another function than `styled(...)(...)` as a copy.
- **Its styles hold a class name as text**, or a live value (`styleValue` of `@umber-style/motion`).
- **Its base is a function and holds a value that has to run in the browser**, as `on('enter')` of `@umber-style/motion` does in `({ theme }) => on('enter', ...)`.
- **It has a rule for a theme name or a color scheme** (`when('dark')`, `whenScheme('dark')`) in its base: the rule depends on the themes that your `ThemeProvider` is given, which the build does not see. `when(theme)` with a theme object is not one of them.

The same happens in the browser, with no message, under a nested theme that changes a value written into a rule, with another base theme or other options than the build had, in the cache of a `CacheProvider`, and with `hasDevChecks: true`.

## What it exports

<!-- readme:vite-api start -->

| Export                                            | What it is                                                                                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `umber(options)`                                  | The Vite plugin. It finds the module of the app that uses `compiled()`. `packages` names the installed libraries that pass `compiled` or `configure` on |
| `compiled()` of the `/runtime` entry              | The plugin of `configure({ plugins })`: takes the classes of the CSS files as written, and puts the others, and those a server sent, after those files  |
| `leaveOut(styles, files)` of the `/runtime` entry | For a server: leaves the static styles of the CSS files `files` out of the HTML. `styles` is the content of `.vite/umber.json`                          |
| `registerCompiled` of the `/runtime` entry        | Internal to the build: the generated code calls it. An app does not                                                                                     |
| `withPlan` of the `/runtime` entry                | Internal to the build: the generated code calls it. An app does not                                                                                     |

<!-- readme:vite-api end -->

The `/runtime` entry is `@umber-style/vite-react/runtime` or `@umber-style/vite-vue/runtime`, the one of the package the app installs. The signatures and options: [`umber()`](../packages/vite-react/src/umber.docs.md) and [the `/runtime` entry](../packages/vite-react/src/runtime.docs.md).

## Errors of the build

| The build says                                    | What to do                                                                                                                                                                                                                                      |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| no module uses `compiled()`                       | Add `compiled()` to the plugins of `configure`, and import that module from the entry. The error names what could not be read on the way. When it comes from an installed library, name the library in `packages`; with Vike, see [Vike](#vike) |
| more than one module uses `compiled()`            | Call `configure` in one module, and import that one                                                                                                                                                                                             |
| the setup module cannot run in Node               | Move `configure` to a file of its own, away from `createRoot` (or `mount`) and anything else that needs a browser                                                                                                                               |
| importing it does not configure the default style | Call your `setup()` at the end of its own file, or `configure` at the top level, and give it no `engine` or `cache` of your own. When `configure` comes from an installed library, name the library in `packages`                               |
| `hasLayers: false`, which is not supported        | Remove the option: without cascade layers the order of the files would decide which style wins                                                                                                                                                  |
| registers a class, but no CSS file has the rules  | Find the plugin that removes or renames the CSS of the build                                                                                                                                                                                    |

## Limits

<!-- readme:vite-limits start -->

- On a page rendered on a server, the CSS files of the build have to stand before the style elements of the server, or the page has the wrong style until its script has run. The CSS of a base is sent twice, in the HTML and in the file, unless the server calls `leaveOut`.
- The order of the files needs constructed style sheets (`adoptedStyleSheets`). In a browser with cascade layers and without them, the base of a lazy chunk can win over a props class.
- `hasLayers: false` stops the build. Server components (the App Router of Next.js) are not covered: the plugin is for Vite, and [`@umber-style/turbopack-next`](turbopack.md) is for `next build`.

<!-- readme:vite-limits end -->

- A `CacheProvider` whose cache has the prefix of the default style writes into a style element of its own, so the base of a lazy chunk can win over a props class there too.
- The modules that call `styled` run in Node during the build, with everything they import: an effect of an import happens there too. The other plugins of your config apply to them, except those with `apply: 'build'`; a plugin given inline has its `configResolved` called a second time.
- `styled` is found by its name: a component made by `styled` under another name (`import { styled as s }`) in a module that has no call of `styled` stays at run time, and so do the modules of `node_modules` and those imported with a query.
- A package in `node_modules` that calls `styled` or `configure` and that your modules import needs to be in `packages` of the plugin, or in `ssr.noExternal`, or it uses another copy of the engine while the plugin compiles.
- `packages` is for that compile step alone. It does not change how the server build or the development server of your app loads these packages: where your app needs them bundled there, set `ssr.noExternal` yourself.
- The JavaScript does not get smaller, unless it held components that nothing uses: the styles stay in it, for the nested themes and for what merges them, and each component also has the name of its class. The CSS files come on top.
- **A style function must give the browser what it gives the build.** The build looks for code that asks where it runs, but it does not see two things: a value that your app changes before the first render and that a style function reads from its module, and a package in `node_modules` that answers differently in Node. A base that depends on one of them has the class, and so the style, of the build. The same goes for a function in the theme. Put such a style in a function that reads a prop.
- A component that adds only props to a static component (`styled(Title)(({ size }) => ...)`) has the class of that component in its CSS as well, so the same rule may be written twice.
- A theme class declares the variables of every component whose code has loaded, also of one that is not rendered.
- Two components with rules of the same strength on one element are ordered by the CSS file, which may differ from the order in which they render.
- A library that calls `compiled()` itself, or exports a function of its own around it, is not found: it has to export `compiled` again.
- The setup module is not found through a script that a plugin adds to `index.html`, in an inline script, or when `compiled` comes from `await import(...)`.
- To find the setup module the build reads every module of your app once more, so it takes longer. On one machine (2026-12-26) an app with 1000 small modules took about 0.7 s with the plugin and 0.2 s without it.
- `import './setup'` uses nothing of the module, so a bundler drops it in a package whose `package.json` says `"sideEffects": false`: `configure` then does not run in the browser. List the module in `sideEffects`.
- A content security policy has to allow the CSS files, as any file (`style-src 'self'` next to a nonce for the style elements). The adopted style sheets need no nonce, and a style element that the policy refused is not copied. Checked with a nonce on a prerendered page only.
- Copying the rules of a server takes time once, when the page starts: about 2 ms for 300 rules (measured on one machine, 2026-12-24, Chromium). A class that a CSS file holds is not copied.
- A class that something holds in the `components` layer (`cache.cssHeld` called by hand) and that the server sent stays in the copy when it is let go. The plain objects in `style` are in the `overrides` layer, which is not copied.
- An exported component of a style of its own (`createStyle`) is written to the CSS files as one of the default style, under a class that no element has. It works as without the plugin.
- With an entry that is not an HTML file, link the CSS files of the build yourself, as with any CSS that Vite writes.
- `speedy` has no effect on the adopted style sheet: the rules are always inserted, not text in the page.
- Checked with Vite 8.0.0 and 8.4.5, in Chromium only. The fixture `fixtures/spa-compiled` is built with the plugin and without it, and so is `fixtures/ssr-compiled`, for a prerendered and a streamed page, and `fixtures/vue-compiled`, for a browser-only, a prerendered and a server-rendered page; end-to-end tests compare the classes and the computed styles (see [Testing](testing.md#tier-3-the-fixture-apps)).
- A small app gains little. Measured on one machine (2027-01-02, the packed packages of 0.29.0, Vite 8.4.6, React 19.3.1, Chromium 161, a local server, production builds, median of 30 loads of each build in turn), a generated page of 300 components, each with 12 declarations of its own and a `:hover` rule, under one `ThemeProvider`:

  | 300 components                 | Build              | First render | Render again, same props | Render again, new props | JavaScript, gzip | CSS, gzip |
  | ------------------------------ | ------------------ | ------------ | ------------------------ | ----------------------- | ---------------- | --------- |
  | Static                         | without the plugin | 20.9 ms      | 2.3 ms                   | 0.9 ms                  | 127.2 kB         | none      |
  | Static                         | with the plugin    | 11.3 ms      | 2.4 ms                   | 0.9 ms                  | 133.8 kB         | 9.1 kB    |
  | A base and a function of props | without the plugin | 23.8 ms      | 3.0 ms                   | 3.1 ms                  | 127.4 kB         | none      |
  | A base and a function of props | with the plugin    | 16.3 ms      | 3.5 ms                   | 3.5 ms                  | 134.0 kB         | 9.1 kB    |

  The first render is the time of the render itself; the style calculation and the layout after it took 12 to 13 ms more with and without the plugin. The JavaScript is that of the whole page, React included. The times follow the machine: later the same day every one was about 1.8 times as long, and the plugin still took a third off the first render of the second page. The plugin makes the first render faster and a later one no faster: a render with the same props runs the functions of props again. [`hasInputMemo`](options.md) is the option for that: with it, that render of the second page took about a quarter less time, and one with new props about a sixth more.
