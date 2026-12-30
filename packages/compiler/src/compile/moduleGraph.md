# compile/moduleGraph.ts

Runs the modules of the app in Node, as Vite would for a server in development, and gives their exports. One graph for the whole build: the setup module configures the default style in it, and every module of components that runs afterwards finds that style, because they share one copy of the engine.

```mermaid
flowchart TD
  open["openModuleGraph(config)"] --> resolve["the user's config resolved for serve, in production"]
  resolve --> environment["a runnable environment"]
  environment --> find["findSetup: the module that uses compiled()"]
  find --> isolated["with no registry of the engine on globalThis: import setup, then the binding"]
  isolated --> engine["getEngine() of the binding"]
  engine --> checks{"compiled() among its plugins, and layers on?"}
  checks -->|no| error["closed, and an error that says what to change"]
  checks -->|yes| moduleGraph["{ engine, setupId, runtimeId, runtimeImporter, canImportRuntime, listModules, listImports, run, findImportedRead, close }"]
```

## Decided

- **The setup module is found, not named** (`findSetup.ts`), before anything runs.
- **It has to configure when it is imported.** The build runs that one module, and not what calls it: the caller is the entry, which needs a browser, or a hook that only a framework calls. A `setup()` function that nothing calls in the file is an error that says to call it there. The call in the entry can stay: in production the first `configure` wins, and in development the same options change nothing.
- **The config is resolved for `serve`.** A build config has no module runner. For `serve` Vite leaves out the plugins with `apply: 'build'`, this one among them, so the graph does not start another build of itself.
- **Every plugin is started for the graph** (`server.perEnvironmentStartEndDuringDev`). Vite calls `buildStart` in the `client` environment alone, unless a plugin asks for more, and the graph is an `ssr` one. Vite's plugin for CSS makes its cache there, so without this a module that imports a CSS file could not run (#367). It holds for the plugins of the app too: each is started once for the graph, as a development server starts it once.
- **The engine is not external.** Loaded by Node it would be one copy for the process, and a second build would find the style of the first. `noExternal` for every package that leads to the engine (`ENGINE_PACKAGES` of `packageNames.ts`) makes it a module of the graph.
- **The packages of the option `packages` are not external either.** A component library that wraps `configure`, loaded by Node, would configure the copy of the engine that Node has. In the graph it gets the one the build reads.
- **The registry is set aside.** Copies of the engine share their state through a symbol on `globalThis`, which each copy reads once, when it is first used. The import of the setup module and of the binding runs with that place empty, and it is put back afterwards. So a process that builds an app and then renders pages, or builds two apps, keeps the styles apart. The imports take turns (`lastRun`), as there is one place.
- **`compiled()` is found in `cache.fingerprint`**, which lists the plugins by name. That is the cache that is really in use, so it also catches a `configure` with an engine or a cache of its own, which ignores `plugins`.
- **The binding is resolved from the run time entry**, which depends on it: an app that uses the umbrella package may not be able to resolve the binding itself.
- **`findImportedRead(id)`** follows the imports that the graph recorded when it ran the module, and asks `environment.ts` about each module it meets. A module of Node (`node:os`) counts as a read by itself, as a browser has nothing like it. It leaves out `node_modules`, and the modules of the engine and the binding, which ask for a document everywhere (`family`: what the run time entry and the binding import). A module that takes a value of a CSS file (`isStyleValue`) counts as well; an import of a plain CSS file gives nothing and does not, and what the module `id` itself takes is judged for each component (`findStyleValue` in `environment.ts`). The setup module is read only when a module of components imports it: what it decides is in the stamp of each plan.
- A plugin of the app that refuses to be resolved for `serve` in a process that builds has to be left out of that config by the app: Vike 0.5 is one ([docs/vite.md](../../../../docs/vite.md#vike)).
- **`listModules()`** is every module that the entries lead to and that holds code of the app: not a module of `node_modules`, a virtual one, one with a query, or a style. It is read after `findSetup` and before anything runs, so the engine and the binding are in it only when the app imports them from outside `node_modules`, as a workspace does.
- **`listImports(id)`** splits the imports of such a module into those it has at once (`direct`) and those of `import()` alone (`lazy`), from the list of static imports of its transform. An import that is both is direct. `compileApp.ts` needs this; the Vite plugin asks its bundle instead. A module that could not be transformed has no such list, so all that the graph recorded of it counts as lazy.
- The environment is closed when a check fails. Otherwise the caller closes it.
