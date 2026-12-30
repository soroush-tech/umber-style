# compile/compileApp.ts

Compiles a whole app before a bundler that takes no plugin builds it: Turbopack in `next build`. It does what `plugin.ts` does in the hooks of a Vite build, but ahead of time, into a folder that the loader (`../loader.ts`) reads from. For each module of components it writes a CSS file and the code of the module that imports it.

```mermaid
flowchart TD
  start["compileApp(options)"] --> folder["the output folder emptied, with a .gitignore of its own"]
  folder --> modules["config resolved for a production build; the module graph opens and finds the setup module"]
  modules --> late["findLate: what a page may load by import() alone"]
  late --> each{"each module of the app: not late, not the setup module, calls styled?"}
  each -->|no| skip["left as it is"]
  each -->|yes| bases["run in Node: the base of each exported component"]
  bases -->|none| skip
  bases --> code["plans written, CSS file imported, registerLinked at the end"]
  code --> setup["the setup module: its CSS file holds the order of the layers; it registers the variables of all files"]
  setup --> version["a hash of all that was written"]
```

## What is written

For a module of components, `<file name>-<hash of its id>.css` with the CSS of its bases, and the new code of the module under `nameOutput(id, source)`: the plans of `transformModule.ts`, an import of the CSS file, and `registerLinked` with the classes, the animations and the variables. The import is a relative path, and always starts with `./` or `../`: the name of the folder starts with a dot, and `.umber/x.css` would be the name of a package.

The unit is the module, and not the export as in the Vite plugin: no hook of the bundler says which exports it keeps, so all of a module is compiled and registered together.

## Decided

- **The CSS that the app imports is read with no PostCSS config.** The bundler writes that CSS, and here only the names of a CSS module are read. A config for Next.js may name its plugins as text, which Vite refuses.
- **The setup module has a CSS file of its own** with the order of the layers and nothing else. It is on every page, so its file is imported on every page, and Next.js puts its CSS links before the style elements of the engine. The same module registers the variables of all files: a browser never loads the modules of server components, and a theme class has to declare what their files read.
- **A `.js` file may have JSX** (`jsxInJs`), as in Next.js. Vite parses it as plain code, so a page that is one would import nothing that is known, and nothing of it would be compiled, with no message.
- **A module that a page may load by `import()` alone stays at run time** (late). Next.js links its CSS after the style elements of the engine, where a base would win over a class made from props. A module is late when any entry that leads to it does not lead to it, or to it through its parents, by static imports: one page that loads it at once does not help the page that loads it later, as there is one code and one CSS file of it.
- **The parents of an entry** (layouts, templates) load with it, so what they import is direct for it. Each parent has to be an entry itself too, as the graph follows the entries.
- **The run time is imported by its name where the module can resolve it, and by the path of its file where it cannot.** With a strict package manager, an app that gets `compiled` through a component library does not see the package of the run time. Both ways lead to one file, so to one module.
- **The version** is a hash of all that was written. The loader takes it as an option, or Turbopack would give the cached code of an earlier build.
- **The config is made here**, with no config file of the user: `define` is what the bundler puts in place of an expression, and `resolve.tsconfigPaths` reads the paths of the app's `tsconfig.json`.
- The folder is made new by each build, so it ignores itself with its own `.gitignore`.

## Limits

- A module that the graph cannot transform imports nothing that is known, and what it imports may count as late. They work as without the compiler.
- The path aliases of the app are those of `tsconfig.json`, for `.js` files only with `allowJs`, which Next.js sets. Those of a `jsconfig.json` are not read, so what is imported through one is not compiled.
- A module with another extension than `.ts`, `.tsx`, `.js` or `.jsx` may be compiled, but the rule of `turbopack-next` does not give it to the loader, so it stays at run time.
