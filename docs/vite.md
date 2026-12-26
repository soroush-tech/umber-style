# CSS files from a Vite build

After this page you can have `vite build` write the static CSS of your styled components to CSS files, so that the browser does not make those rules at run time, and know what stays at run time.

A styled component is usually a base that never changes and a few styles that read props. The engine already gives the two a class each. `@umber-style/vite-react` writes the class of the base to a CSS file when the app is built, and tells the component its name. The browser then never works that class out: it does not merge its styles, compile them or name them, and only the styles that read props run there. The class names, the rules and the components are the same. Development is not changed: the plugin does nothing in `vite dev`.

```sh
pnpm add -D @umber-style/vite-react
```

It needs Vite 8 and `@umber-style/react`.

The files of the example below are built by `packages/vite-react/src/docs.test.ts`, which compares the CSS file with the one on this page.

## Set-up

Add the plugin, and name the module that configures the default style:

```ts
// vite.config.ts
import { umber } from '@umber-style/vite-react'

export default {
  plugins: [umber({ setup: 'src/setup.ts' })],
}
```

The path is relative to the root of Vite. The module calls `configure` when it is imported, with `compiled()` in its plugins:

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

If your app has a `setup()` function that calls `configure`, name a small module that imports and calls it. Import the module first in the entry:

```tsx
// src/main.tsx
import './setup'
import { createRoot } from 'react-dom/client'
import { Button } from './Button'

createRoot(document.getElementById('root')!).render(<Button size={2}>Save</Button>)
```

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
- **An unused component leaves the JavaScript too.** The build marks a call of `styled` from `@umber-style/react` or `umber-style/react` as free of effects, so a bundler can drop it. A function of your own called `styled` is left as it is.
- **The animations of a base** are written with it.
- **A class is never registered without its CSS.** The build fails when a class that the code registers is in no CSS file that loads with that code, for example because another plugin removed the file.

In a production build in a browser, `compiled()` also puts the rules that the run time writes into an adopted style sheet, which stands after every CSS file, whenever that file arrives. So a class made from props wins over the base of a chunk that loads later.

## What stays at run time

These work as they do without the plugin:

- A component that is not exported, or that is made in a call other than `styled`.
- A component whose first style reads a prop: it has no base.
- A module that cannot run in Node, for example one that reads `window` when it is imported, or that imports a CSS module (`*.module.css`). The build warns and names the module and the reason.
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
- **It is not a `const`**: a component declared with `let`, taken out of an object, or given by another function than `styled(...)(...)` as a copy.
- **Its styles hold a class name as text**, or a live value (`styleValue` of `@umber-style/motion`).

The same happens in the browser, with no message, under a nested theme that changes a value written into a rule, with another base theme or other options than the build had, in the cache of a `CacheProvider`, and with `hasDevChecks: true`.

## What it exports

<!-- readme:vite-api start -->

| Export                                                  | What it is                                                                                                              |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `umber({ setup })`                                      | The Vite plugin. `setup` is the module of the app that calls `configure`, relative to the root of Vite: the only option |
| `UmberOptions`                                          | The type of the argument of `umber`                                                                                     |
| `compiled()` of `@umber-style/vite-react/runtime`       | The plugin of `configure({ plugins })`: takes the classes of the CSS files as written, and writes after those files     |
| `registerCompiled` of `@umber-style/vite-react/runtime` | Internal to the build: the generated code calls it. An app does not                                                     |
| `withPlan` of `@umber-style/vite-react/runtime`         | Internal to the build: the generated code calls it. An app does not                                                     |

<!-- readme:vite-api end -->

## Errors of the build

| The build says                                   | What to do                                                                                                        |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| the setup module was not found                   | Give the path from the root of Vite, with its folder                                                              |
| the setup module cannot run in Node              | Move what needs a browser out of it, or behind `typeof window !== 'undefined'`                                    |
| must call `configure({ plugins: [compiled()] })` | Add `compiled()`, call `configure` at the top level of the module, and give it no `engine` or `cache` of your own |
| `hasLayers: false`, which is not supported       | Remove the option: without cascade layers the order of the files would decide which style wins                    |
| registers a class, but no CSS file has the rules | Find the plugin that removes or renames the CSS of the build                                                      |

## Limits

<!-- readme:vite-limits start -->

- **A page rendered on a server is not supported yet.** The server sends the base and the class made from props in style elements; a CSS file that is linked after them holds the base again and wins over the props class. Use the plugin for apps that render in the browser only.
- The order of the files needs constructed style sheets (`adoptedStyleSheets`). In a browser with cascade layers and without them, the base of a lazy chunk can win over a props class.
- `hasLayers: false` stops the build. React only: there is no plugin for Vue yet.

<!-- readme:vite-limits end -->

- A `CacheProvider` whose cache has the prefix of the default style writes into a style element of its own, so the base of a lazy chunk can win over a props class there too.
- The modules that call `styled` run in Node during the build, with everything they import: an effect of an import happens there too. The other plugins of your config apply to them, except those with `apply: 'build'`; a plugin given inline has its `configResolved` called a second time.
- `styled` is found by its name: a component made by `styled` under another name (`import { styled as s }`) in a module that has no call of `styled` stays at run time, and so do the modules of `node_modules` and those imported with a query.
- A package in `node_modules` that calls `styled` or `configure` and that your modules import needs to be in `ssr.noExternal`, or it uses another copy of the engine in the build.
- The JavaScript does not get smaller, unless it held components that nothing uses: the styles stay in it, for the nested themes and for what merges them, and each component also has the name of its class. The CSS files come on top.
- **A style function must give the browser what it gives the build.** The build looks for code that asks where it runs, but it does not see two things: a value that your app changes before the first render and that a style function reads from its module, and a package in `node_modules` that answers differently in Node. A base that depends on one of them has the class, and so the style, of the build. The same goes for a function in the theme. Put such a style in a function that reads a prop.
- A component that adds only props to a static component (`styled(Title)(({ size }) => ...)`) has the class of that component in its CSS as well, so the same rule may be written twice.
- A theme class declares the variables of every component whose code has loaded, also of one that is not rendered.
- Two components with rules of the same strength on one element are ordered by the CSS file, which may differ from the order in which they render.
- `import './setup'` uses nothing of the module, so a bundler drops it in a package whose `package.json` says `"sideEffects": false`: `configure` then does not run in the browser. List the module in `sideEffects`.
- With an entry that is not an HTML file, link the CSS files of the build yourself, as with any CSS that Vite writes.
- `speedy` has no effect on the adopted style sheet: the rules are always inserted, not text in the page.
- Checked with Vite 8.0.0 and 8.4.5, in Chromium only. The fixture `fixtures/spa-compiled` is built with the plugin and without it, and end-to-end tests compare the classes and the computed styles (see [Testing](testing.md#tier-3-the-fixture-apps)).
- A small app gains little. Measured once on one machine (2026-12-23, Chromium, a local server, production builds, median of 30 loads of each build in turn), a generated page of 300 components, each with 12 declarations and its own class, under one `ThemeProvider`:

  | 300 components                 | Build              | First render | Render again, same props | Render again, new props | JavaScript, gzip | CSS, gzip |
  | ------------------------------ | ------------------ | ------------ | ------------------------ | ----------------------- | ---------------- | --------- |
  | Static                         | without the plugin | 23.5 ms      | 1.2 ms                   | 0.8 ms                  | 128.6 kB         | none      |
  | Static                         | with the plugin    | 7.2 ms       | 1.0 ms                   | 0.6 ms                  | 132.7 kB         | 11.4 kB   |
  | A base and a function of props | without the plugin | 28.4 ms      | 3.6 ms                   | 6.1 ms                  | 128.7 kB         | none      |
  | A base and a function of props | with the plugin    | 14.0 ms      | 3.5 ms                   | 5.8 ms                  | 132.8 kB         | 11.4 kB   |

  The JavaScript is that of the whole page, React included. The plugin makes the first render faster and changes a later one little: a render with the same props runs the functions of props again. [`hasInputMemo`](options.md) is the option for that: with it, that render of the second page took 1.7 ms.
