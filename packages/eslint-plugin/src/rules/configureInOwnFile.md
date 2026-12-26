# configureInOwnFile.ts

## What it does

`configure-in-own-file` reports a file that calls `compiled` of `@umber-style/vite-react/runtime`,
`@umber-style/vite-vue/runtime` or `@umber-style/turbopack-next/runtime` and also mounts the app: it calls `createRoot` or `hydrateRoot` of
`react-dom/client`, or `mount` on an app of `createApp` or `createSSRApp` of `vue`. The report is at the first call of `compiled()`,
once for the file, and says to move `configure` to a file of its own and import it first in this one. In
`recommended` and `strict`, and in the oxlint preset.

## Why it exists

`umber()` of `@umber-style/vite-react` and of `@umber-style/vite-vue` runs the module that uses `compiled()` in Node during `vite build`,
and `withUmber()` of `@umber-style/turbopack-next` during `next build`. Node has no `document`, so a module that also mounts or hydrates the app stops the build. The rule says so
where the code is written.

```mermaid
flowchart TD
  callNode["each call"] --> runtime{"compiled from a /runtime entry that compiles?"}
  runtime -->|yes| first["keep the first such call"]
  callNode --> root{"createRoot, hydrateRoot, or mount of a Vue app?"}
  root -->|yes| flag["the file has a root"]
  first --> exit["end of the file"]
  flag --> exit
  exit --> both{"both?"}
  both -->|yes| report["report the compiled() call"]
  both -->|no| skip["no report"]
```

## Decisions

- **At `compiled()`, not at the root.** `configure` is what has to move, and one report is enough for a file
  with several roots.
- **Judged at the end of the file** (`Program:exit`), so the order of the two calls does not matter.
- **For Vue, `mount` and not `createApp`.** `createApp` and `createSSRApp` run in Node; a module that only
  makes the app and exports it, as for a server, builds. The app is followed through a chain of methods and
  a variable that is initialised with it, not through an assignment or a function.
- **The bindings decide, not the names.** A named import (renamed too), a namespace import, and for
  `react-dom/client` a default import (`ReactDOM.createRoot`) are read; a local function of the same name is
  not one of them. `compiled` is matched through `findImport`; `react-dom/client` is not an UmberStyle
  package, so the rule reads that binding itself.
- **Where the call is in the file does not matter.** A root made inside a function that the module never calls
  is reported too: the rule does not follow which functions run.
- **Not seen:** `compiled` passed on by a module of your own, `react-dom/client` loaded by `import()`, and
  `window` or `document` read by the module in other ways.
- No fix: the fix makes a file.
