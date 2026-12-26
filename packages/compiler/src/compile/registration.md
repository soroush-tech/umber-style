# compile/registration.ts

The text side of a registration, with no state and no Vite. `compileApp.ts` uses `joinBases` and `toArguments` alone: it knows what a module registers when it writes it, so it needs no placeholder. A module that has compiled components gets a few lines at its end: an import of the CSS file of each, and one call of `registerCompiled`. The same import brings `withPlan`, under the name (`WITH_PLAN`) that `plugin.ts` writes around the components. What the call registers is not known when the module is transformed, because the build has not decided which exports it keeps. So the argument is a placeholder with the number of the module, and it is replaced when the chunk is rendered.

```mermaid
flowchart LR
  transform["createRegistration: imports and a placeholder"] --> chunk["the rendered chunk"]
  chunk --> find["findRegistrations: where, and which module"]
  find --> fill["toArguments: the lists of the exports that are rendered (joinBases)"]
  fill --> css["findMissing: the registered names with no rule in the CSS"]
  css --> file["joinBases: the same lists for each CSS file, for .vite/umber.json"]
```

## Decided

- The placeholder is a string literal, so it is valid code for every plugin and minifier between the two steps. It is found in any quotes, as a minifier may change them.
- The call has a side effect and stays also when nothing of the module is used; it then registers three empty lists.
- `findMissing` reads names out of the CSS and compares whole names, so `.a-1` is not found in `.a-10`. It works on minified CSS.
