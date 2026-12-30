# compile/findSetup.ts

Finds the setup module: the one module of the app that uses `compiled` of the run time entry. `umber()` needs no path because of it. The app says once, in `configure({ plugins: [compiled()] })`, that its default style is compiled, and the build looks for that place instead of being told its path a second time.

```mermaid
flowchart TD
  entries["the entries of the build"] --> kind{"a page?"}
  kind -->|yes| scripts["its module scripts: src, or what the inline code imports"] --> kind
  kind -->|no| visit["transformRequest in the graph; its code is kept"]
  visit --> next["each module it imports, static or dynamic"]
  next -->|"in a package that packages does not name, CSS, or seen"| stop["not followed"]
  next --> visit
  visit --> givers["givers: the export compiled of the run time entry"]
  givers --> importers["the modules that import a giver"]
  importers -->|"export it again"| givers
  importers -->|"use it, and are of the app"| users["users"]
  users -->|one| found["{ setupId, runtimeId, runtimeImporter }"]
  users -->|"none, or several"| error["an error that says what to change"]
```

## The model

**The search** goes through the module graph that runs the app afterwards (`moduleGraph.ts`), so the aliases and the plugins of the app apply, and what is transformed here is not transformed again when it runs. `transformRequest` transforms a module and records what it imports; it runs nothing. The whole app is searched, as a second use is an error. No module is loaded through the build itself, which waits for `buildStart` before it loads any.

**The use** is read from the syntax tree of the few modules that import a giver. The code is the one that `createSourceRecorder` kept: after the other plugins and before Vite rewrites it for its runner, so it is an ES module without types, and nothing here depends on how Vite writes the code of the runner. A module uses `compiled` when a statement that is not an import or a list of exports has its local name, or has the name of the whole module and the word `compiled`. A module that only exports it again is not a use: it becomes a giver, under the name it gives.

`runtimeImporter` is a module that can import the run time entry by its name. It is not always the setup module: that one may get `compiled` from another package, of the workspace or installed, and not have the entry itself.

## Decided

- **The entries are those that the build gives to `buildStart`**: Vite has put `index.html`, `rolldownOptions.input`, the entry of a library and what a plugin changed into one list there.
- **A module that cannot be read does not stop the search.** The build reads it for a browser and may well succeed. It is named in the error when no setup module was found, as the way to it may go through that module.
- **`node_modules` is not searched**, but for the packages that the option `packages` names (`packageFilter.ts`): the search would read every package. An app that gets `compiled` from a component library names the library.
- **A package is never the setup.** A listed one can only be a giver. What it does with `compiled` itself does not count: the build runs one module of the app, and the bundlers without plugins do not give the code of a package to the loader.
- **Words, not scopes**, as in `environment.ts`: the local name in a comment inside a statement counts as a use, only in a module that also imports it.

## Limits

- A package that passes `compiled` on has to export it again. A function of the package around it (`export const compiled = () => inner()`) is not a giver.
- A page is read as it is on the disk: a script that `transformIndexHtml` of a plugin adds is not seen. `configure` in the inline script of a page is not found, as only a module can be run.
- `const { compiled } = await import('@umber-style/vite-react/runtime')` (or of another binding's package) is not found.
- An entry that only a plugin knows which the graph does not have (Vike, see [docs/vite.md](../../../../docs/vite.md#vike)) cannot be followed.
- Vite remembers for the whole graph whether a package is loaded by Node, from the first module that imports it. The search meets the modules in another order than a run does, so a package that the app imports and cannot resolve is not loaded by Node for the others either. The build of such an app fails anyway, unless it leaves the package out as external.
