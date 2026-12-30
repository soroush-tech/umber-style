# compile/packageFilter.ts

Whether a file belongs to one of the installed packages that the option `packages` names. An app can get `compiled` or `configure` through a component library. The build does not read `node_modules`, so the app says which packages take part.

```mermaid
flowchart TD
  id["the id of a module"] --> inside{"in a folder of node_modules?"}
  inside -->|no| no["no: it is of the app"]
  inside -->|yes| name["the name after the innermost one: kit, @scope/kit"]
  name --> listed{"does a name or a pattern of packages match it?"}
  listed -->|yes| yes["searched by findSetup.ts"]
  listed -->|no| no2["not searched"]
```

## Decided

- **The names mean what they mean in `ssr.noExternal` of Vite**, which gets the same list in `moduleGraph.ts`: the same filter of Vite, on the name of the package. A package is searched if and only if it runs in the graph.
- **The innermost `node_modules` counts.** A package manager that links packages from a store has two in a path, and a package can have packages of its own.
- **No name takes nothing.** The filter of Vite with no pattern takes everything, so that case does not reach it.
