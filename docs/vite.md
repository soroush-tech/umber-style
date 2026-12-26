# CSS files from a Vite build

After this page you can have `vite build` write the static CSS of your styled components to CSS files, so that the browser does not make those rules at run time, and know what stays at run time.

A styled component is usually a base that never changes and a few styles that read props. The engine already gives the two a class each. `@umber-style/vite-react` writes the class of the base to a CSS file when the app is built, and tells the run time that the class is there. The class names, the rules and the components are the same; only the place of the rules is another. Development is not changed: the plugin does nothing in `vite dev`.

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
- **The animations of a base** are written with it.
- **A class is never registered without its CSS.** The build fails when a class that the code registers is in no CSS file that loads with that code, for example because another plugin removed the file.

In a production build in a browser, `compiled()` also puts the rules that the run time writes into an adopted style sheet, which stands after every CSS file, whenever that file arrives. So a class made from props wins over the base of a chunk that loads later.

## What stays at run time

These work as they do without the plugin:

- A component that is not exported, or that is made in a call other than `styled`.
- A component whose first style reads a prop: it has no base.
- A module that cannot run in Node, for example one that reads `window` when it is imported. The build warns and names the module and the reason.
- A component whose styles throw with no props before a base was found, and one with a `url()` or `image-set()` that a CSS file would change (a relative or root address). The build warns and names the component.
- A base under a nested theme that changes a value written into a rule, as a breakpoint is: it has another class name, which the run time makes.
- Everything in a build that is not for production, and the server build of an app.

## What it exports

<!-- readme:vite-api start -->

| Export                                                  | What it is                                                                                                              |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `umber({ setup })`                                      | The Vite plugin. `setup` is the module of the app that calls `configure`, relative to the root of Vite: the only option |
| `UmberOptions`                                          | The type of the argument of `umber`                                                                                     |
| `compiled()` of `@umber-style/vite-react/runtime`       | The plugin of `configure({ plugins })`: takes the classes of the CSS files as written, and writes after those files     |
| `registerCompiled` of `@umber-style/vite-react/runtime` | Internal to the build: the generated code calls it. An app does not                                                     |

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
- The JavaScript does not get smaller: the styles stay in it, for the props classes, the nested themes and the names of the classes. The CSS files come on top.
- A theme class declares the variables of every component whose code has loaded, also of one that is not rendered.
- Two components with rules of the same strength on one element are ordered by the CSS file, which may differ from the order in which they render.
- `import './setup'` uses nothing of the module, so a bundler drops it in a package whose `package.json` says `"sideEffects": false`: `configure` then does not run in the browser. List the module in `sideEffects`.
- With an entry that is not an HTML file, link the CSS files of the build yourself, as with any CSS that Vite writes.
- `speedy` has no effect on the adopted style sheet: the rules are always inserted, not text in the page.
- Checked with Vite 8.0.0 and 8.4.5, in Chromium only. The fixture `fixtures/spa-compiled` is built with the plugin and without it, and end-to-end tests compare the classes and the computed styles (see [Testing](testing.md#tier-3-the-fixture-apps)).
- The gain is small, and a small app has none. Measured once on one machine (2026-12-23, Chromium, a local server, median of 30 loads of each build): a generated page of 300 components had its first contentful paint at 92 ms with the plugin and 98 ms without, with 42 ms and 52 ms of script, and 11 kB more to load (gzip: 2.7 kB of JavaScript, 8.3 kB of CSS). The fixture, with 9 components, painted at 64 ms in both.
