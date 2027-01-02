# CSS files from a Next.js build

After this page you can have `next build` with Turbopack write the static CSS of your styled components to CSS files, for server components and client components, and know what stays at run time.

A styled component is usually a base that never changes and a few styles that read props. The engine already gives the two a class each. `@umber-style/turbopack-next` writes the class of the base to a CSS file when the app is built, and tells the component its name. Next.js links the file on the routes that have the module. The server then sends no rule of that base in the HTML, and the browser does not work the class out. The class names, the rules and the components are the same. `next dev` is not changed.

```sh
pnpm add @umber-style/turbopack-next vite @umber-style/react
```

It needs Next.js 16.3 or later, the App Router and Turbopack, and `@umber-style/react`. The build also needs Vite 8, which runs your component modules: `vite` is an optional peer, so an app that calls `withUmber` installs it. An app that has this package through a component library and does not compile, one that uses `/runtime` alone, installs nothing for it. Turbopack has no plugins that can do this, which is why it is a package of its own and not the [plugin of a Vite build](vite.md).

The files of the example below are written to a folder and compiled by `packages/turbopack-next/readme-examples/turbopack-next.test.ts`, which compares the CSS file with the one on this page.

## Set-up

Wrap the config of Next.js. `withUmber` needs no options, and takes a config object or a config function:

```ts
// next.config.ts
import { withUmber } from '@umber-style/turbopack-next'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {}

export default withUmber(nextConfig)
```

Add `compiled()` to the plugins of `configure`, in a module of its own:

```ts
// app/setup.ts
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/turbopack-next/runtime'

const theme = { palette: { primary: 'teal' } }
type AppTheme = typeof theme

declare module '@umber-style/react' {
  interface Theme extends AppTheme {}
}

configure({ prefix: 'app', serverTheme: theme, plugins: [compiled()] })
```

Import it from the modules that call `styled`, so that it runs before them on the server and in the browser:

```ts
// app/Button.ts
import './setup'
import { styled } from '@umber-style/react'

export const Button = styled('button', { name: 'Button' })<{ size: number }>(
  ({ theme }) => ({ color: theme.palette.primary, border: 0 }),
  { '&:hover': { opacity: 0.8 } },
  ({ size }) => ({ padding: size * 4 })
)
```

```tsx
// app/page.tsx
import { Button } from './Button'

export default function Page() {
  return <Button size={2}>Save</Button>
}
```

The build finds the module that uses `compiled()`: it follows the imports, static and dynamic, from the files of the `app` folder (or `src/app`) that Next.js loads by itself, such as `page`, `layout` and `error`, with the `pageExtensions` of your config, and not into `node_modules`, but for the [packages you name](#a-set-up-through-a-component-library). Then it runs that module in Node. So:

- **Use `compiled()` in one module.** Two are an error that names both.
- **Keep `configure` in a file that can run in Node.**
- **The module calls `configure` when it is imported.** If it exports a `setup()` function that others call, call it at the end of the same file too.

The registry of a strict policy, the nonce source and the rest of a set-up of the App Router stay as they are: see [Next.js](nextjs.md).

## A set-up through a component library

A component library can pass `compiled` on to its apps, or wrap `configure`. The build does not read `node_modules`, so name the library:

```ts
withUmber(nextConfig, { packages: ['@acme/*'] })
```

It is the option of the [Vite plugin](vite.md#a-set-up-through-a-component-library), and has the same meaning. The components of the library are not compiled.

## What the build writes

Before Turbopack builds, `withUmber` runs the component modules of the app and writes into a folder `.umber` of the project, which holds a `.gitignore` of its own: no change to yours is needed. For each module with compiled components it writes a CSS file, and the code of the module that imports that file. A loader of the package gives Turbopack that code. The setup module gets a file too, with the order of the cascade layers.

For `app/Button.ts` the file is, with line breaks added for this page (`HASH` stands for the hash of the class):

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

The third style reads `size`: it is written when the button renders, as before, and it wins over the base.

- **The base is what the engine says it is**: the styles before the first one that reads a prop. Put the styles that read props last, and more of the component is in the file.
- **Server components and client components are both compiled.** On the server, a compiled component sends no rule for its base, with no call by the app (a Vite build has [`leaveOut`](vite.md#send-the-static-styles-once) for that). A component that is not compiled keeps its rule in the HTML, also when it has the same class as a compiled one, because its page may not link the file.
- **Static pages, pages rendered for each request and a static export** (`output: 'export'`) are all compiled.
- **Every theme class declares the variables that the files read**, also those of a component that is not on the page.
- **Every export of a module with a base is written**, also one that no page uses.

## What stays at run time

These work as they do without the package:

- A component that is not exported, or that is made in the setup module.
- A module that cannot run in Node, for example one that imports `server-only`. The build warns and names the module and the reason.
- A module that a page loads by `import()` or `next/dynamic` alone. Its CSS file would arrive after the style elements of the engine, where a base wins over a class made from props. This also holds when another page imports the same module statically.
- A component with no base, a base that depends on where or when it runs, and a component that is not a `const`: see [What stays at run time](vite.md#what-stays-at-run-time) of the Vite page, whose cases are the same.

For the last ones the build says in one line which classes the browser still works out although their CSS is in a file.

`next dev` writes nothing and works as without the package. A build with webpack (`next build --webpack`) gets no CSS files: Turbopack's rules are not used there.

## Content security policy

The CSS files are style sheets of your origin. Under a strict policy, `style-src` needs `'self'` next to the nonce:

```text
style-src 'self' 'nonce-...'
```

The nonce is still for the style elements of the engine: see [A strict content security policy](nextjs.md#a-strict-content-security-policy).

## Errors of the build

The errors are those of the [Vite plugin](vite.md#errors-of-the-build) about the setup module: no module uses `compiled()`, more than one does, it cannot run in Node, importing it does not configure the default style, and `hasLayers: false`. They stop `next build` while it reads the config.

So does a missing `vite`, with an error that says to add it. `next dev` and `next start` work without it.

## What it exports

<!-- readme:turbopack-api start -->

| Export                                   | What it is                                                                                                                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `withUmber(nextConfig, options)`         | For `next.config`: takes the config object or function of Next.js and returns a config function. `packages` names the installed libraries that pass `compiled` or `configure` on |
| `compiled()` of the `/runtime` entry     | The plugin of `configure({ plugins })`: takes the classes of the CSS files as written, and puts the others, and those a server sent, after those files                           |
| `registerLinked` of the `/runtime` entry | Internal to the build: the generated code calls it. An app does not                                                                                                              |
| `withPlan` of the `/runtime` entry       | Internal to the build: the generated code calls it. An app does not                                                                                                              |
| `/loader`                                | Internal to the build: the loader that `withUmber` gives Turbopack. An app does not name it                                                                                      |

<!-- readme:turbopack-api end -->

The signatures and options: [`withUmber()`](../packages/turbopack-next/src/withUmber.docs.md), [the `/runtime` entry](../packages/turbopack-next/src/runtime.docs.md) and [the loader](../packages/turbopack-next/src/loader.docs.md).

## Limits

<!-- readme:turbopack-limits start -->

- The App Router and Turbopack only. The Pages Router is not read, and a build with webpack gets no CSS files.
- A component that is not exported, that is in a module that cannot run in Node, or that a page loads by `import()` or `next/dynamic` alone stays at run time.
- Under a strict policy, `style-src` needs `'self'` next to the nonce, for the CSS files.
- A small page gains nothing, and the build takes longer.

<!-- readme:turbopack-limits end -->

- The modules are run by Vite, with your `tsconfig` paths and the `env` of your config, and not with `turbopack.resolveAlias`, `turbopack.rules` or a config of webpack. A module that needs one of those stays at run time, and a setup module that is only reached through one is not found. The path aliases of a `jsconfig.json` are not read.
- Components in a `.mts`, `.cts`, `.mjs` or `.cjs` file stay at run time.
- Files of other `pageExtensions` than those of JavaScript and TypeScript, such as MDX, are not followed.
- The modules that call `styled` run in Node during the build, with everything they import: an effect of an import happens there too.
- **A style function must give the browser what it gives the build**, as in a [Vite build](vite.md#limits).
- `styled` is found by its name: a component made by `styled` under another name in a module that has no call of `styled` stays at run time, and so do the modules of `node_modules`.
- A component that is not compiled can have the same class as a compiled one. Once the server process has rendered it, the HTML of a page with the compiled one holds the rule again, next to the CSS file. The page looks the same; only those bytes are sent twice.
- A `CacheProvider` whose cache has the prefix of the default style writes into a style element of its own, so the base of a file can win over a props class there.
- The order of the CSS files and the rules of the run time in the browser needs constructed style sheets (`adoptedStyleSheets`).
- Checked with Next.js 16.5.3, in Chromium only. The fixture `fixtures/next-compiled` is built with the package and without it, and end-to-end tests compare the classes and the computed styles (see [Testing](testing.md#tier-3-the-fixture-apps)). A component library in another folder of a monorepo is not covered by the fixture.

## Measurements

Measured with the packed packages of 0.29.0 (2027-01-02, Next.js 16.5.3, Chromium 161, one machine, median of 30 loads of each build in turn), on generated pages of 300 components, each with 12 declarations of its own and a `:hover` rule. "With a prop" has one more style, which reads a prop:

| 300 components                 | HTML              | HTML, gzip      | CSS files, gzip | Script          |
| ------------------------------ | ----------------- | --------------- | --------------- | --------------- |
| Client components              | 159.7 to 23.0 kB  | 17.4 to 5.6 kB  | 9.2 kB          | 28.4 to 20.2 ms |
| Client components, with a prop | 218.6 to 81.9 kB  | 24.9 to 12.3 kB | 9.2 kB          | 32.3 to 27.2 ms |
| Server components              | 382.2 to 55.4 kB  | 35.6 to 11.0 kB | 9.2 kB          | 20.5 to 13.7 ms |
| Server components, with a prop | 541.0 to 225.6 kB | 50.1 to 26.0 kB | 9.2 kB          | 23.6 to 19.7 ms |

Style calculation took up to 2 ms longer, and layout up to 1.4 ms less. The computed styles of the two builds were the same. The gain is in the size of the HTML and a little time of script, on pages with many components. A small page gains nothing: it gets a CSS file to load and saves a few rules.
