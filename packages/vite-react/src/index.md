# index.ts

The Node entry: `umber({ setup })`, the Vite plugin for React. It holds no logic. It gives `createCompilePlugin` of [`compile/`](compile/README.md) the names that belong to React: the package of the binding, the entry with the run time, and the name that Vite prints before a warning. A package for another binding would be this file with other names.

`setup` is the only option, on purpose. The plugin has to know one thing that it cannot find: which module configures the default style. Everything else it reads from there (the prefix, the theme, the plugins) or decides by itself.

```mermaid
flowchart LR
  config["vite.config.ts: umber({ setup })"] --> index
  index -->|"binding, runtime, setup"| build["compile/plugin.ts"]
```

The run time is another entry (`runtime.ts`), so an app never loads Vite.
