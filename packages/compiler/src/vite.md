# vite.ts

The entry of the Vite plugin: `createUmber(binding, options)`. It holds no logic. It gives `createCompilePlugin` of [`compile/`](compile/README.md) the names that follow from the binding: the name that Vite prints before a warning, the package of the binding and the entry with the run time. The entries that `styled` may come from follow from the package of the binding (`compile/packageNames.ts`). The one option, `packages`, goes through as it is: it is in the type `UmberOptions`, which the packages export. The package of each binding (`packages/vite-react`, `packages/vite-vue`) is `umber()`, which calls it.

```mermaid
flowchart LR
  binding["createUmber(binding)"] --> names["umber-style:binding, @umber-style/binding, @umber-style/vite-binding/runtime"]
  names --> build["compile/plugin.ts"]
```

The run time is another entry (`runtime.ts`), so an app never loads Vite.
