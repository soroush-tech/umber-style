# index.ts

The Node entry: `umber()`, the Vite plugin for React. It holds no logic. It gives `createCompilePlugin` of [`compile/`](compile/README.md) the names that belong to React: the package of the binding, the entry with the run time, and the name that Vite prints before a warning. A package for another binding would be this file with other names.

It has no options, on purpose. `compiled()` in the `configure` of the app is the only connection: the build finds the module that has it ([`compile/findSetup.ts`](compile/findSetup.md)), and reads everything else from there (the prefix, the theme, the plugins) or decides by itself. An option with the path of that module would say the same thing twice.

```mermaid
flowchart LR
  config["vite.config.ts: umber()"] --> index
  index -->|"binding, runtime"| build["compile/plugin.ts"]
```

The run time is another entry (`runtime.ts`), so an app never loads Vite.
