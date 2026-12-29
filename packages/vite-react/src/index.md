# index.ts

The Node entry: `umber()`, the Vite plugin for React. It holds no logic. It is `createUmber('react', options)` of the internal package `@umber-style/compiler` (`packages/compiler/src/vite.ts`), which holds the build and the run time of every binding. The build of this package puts the code of the compiler in `dist`, as the compiler is not published: it is a `devDependency`, and what its code imports is a `dependency` or a peer of this package. The `include` of `tsconfig.json` names the two entries of the compiler that are bundled, so that the build can emit their declarations.

It needs no options, on purpose. `compiled()` in the `configure` of the app is the only connection: the build finds the module that has it (`packages/compiler/src/compile/findSetup.ts`), and reads everything else from there (the prefix, the theme, the plugins) or decides by itself. An option with the path of that module would say the same thing twice. `packages` is the one option, for what the build cannot see: `compiled` or `configure` that an app gets through an installed component library, as `node_modules` is not searched.

```mermaid
flowchart LR
  config["vite.config.ts: umber()"] --> index
  index -->|"createUmber('react')"| build["@umber-style/compiler/vite"]
```

The run time is another entry (`runtime.ts`), so an app never loads Vite. `vite` is an optional peer for that reason: a component library that passes `compiled` on depends on this package, and its apps may be built with another tool.
