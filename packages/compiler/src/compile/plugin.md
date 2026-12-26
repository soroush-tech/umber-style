# compile/plugin.ts

The Vite plugin. The outer plugin only decides where it works: in `vite build`, for an environment of the browser, in production. For each of those it returns a new plugin with its own state, so two environments of one build do not mix.

```mermaid
flowchart TD
  start["buildStart: the module graph opens and finds the setup module from the entries; an error stops the build"] --> transform
  transform{"transform: a module of the app that calls styled?"} -->|no| same["unchanged"]
  transform -->|yes| run["run in Node, the base of each exported component"]
  run -->|"throws"| warn["warning; stays at run time"]
  run --> plans["withPlan around each component that can have a plan; the others are noted"]
  plans --> added["its CSS files imported, a placeholder registered"]
  added --> load["load: the CSS, scoped to its export"]
  load --> shake["the bundler drops what is not used, and Vite its CSS"]
  shake --> render["renderChunk: the placeholder becomes the rendered exports"]
  render --> check["generateBundle: every registered name is in a CSS file that loads with its chunk, or the build fails"]
  check --> json[".vite/umber.json: what each CSS file holds, for leaveOut on a server"]
```

## The invariant

**A class is registered only if its CSS is in the files.** The run time writes no rule for a registered class, so a mistake here is an element with no style. Two things hold it:

1. The CSS file of a component has `cssScopeTo` its export, and Vite leaves it out when the export is not rendered in any chunk. `renderChunk` asks the same question of the same data (`renderedExports`). Vite writes CSS files for ES module output only, so another format registers nothing.
2. `generateBundle` runs after the other plugins and looks for each registered name in the CSS files that load with the chunk that registers it: those that Vite records for the chunk (`viteMetadata.importedCss`) and for the chunks it imports, read from the bundle. One that is missing fails the build. A file of a lazy chunk does not count, as it may never load. Two chunks with the same CSS share one file, which Vite records for both. Without `cssCodeSplit` there is one CSS file and Vite records none, so all the CSS is read.

## What each file holds

`generateBundle` also writes `.vite/umber.json`: for each CSS file, the classes, the animations and the variables of the bases it holds, in the shape that `registerCompiled` takes. A server gives it to `leaveOut` (`runtime.ts`). A base counts for a file when all its names are found in the text of that file (`findMissing`), the test that the invariant above rests on, so a server cannot leave out a rule that the file does not have. A base may be in two files. The file is written also when it is empty, so that a server can always read it, and it stands beside the manifest of Vite, but does not depend on `build.manifest`.

## The plans

`writePlans` puts `withPlan(...)` around what makes each component (`findComponent.ts`), so that the browser gets the class with the component. A component stays without one when `extractBase.ts` gives a reason, when its declaration is not a `const`, or when its module, or one it imports, reads where it runs (`environment.ts`). Those are told in one line at the end of the build (`this.info`): nothing is wrong with them, they only are as fast as before.

Both calls are marked as pure, `withPlan` always and the call inside only when it is the binding's own `styled`. A bundler keeps a call it knows nothing about, so before this an unused component stayed in the JavaScript although its CSS was left out. A plan needs no placeholder: when the component is not rendered the plan goes with it, and when its CSS is in no file the class is not registered and the engine does not believe the plan.

## Decided

- `enforce: 'post'`: the code it sees is the code that is bundled, after TypeScript and JSX.
- A module is a candidate when its code calls `styled`. The test is a plain expression: a false match costs a run in Node and finds no component, and a missed one stays at run time, which works.
- One CSS file for each component and not for each module, because the unit that the bundler drops is the export.
- `modules` and `files` are kept between the builds of a watch: a module that did not change is not transformed again, and its placeholder still has its number.
- Both changes of code have a source map. The class that edits the text is imported by name: the default export of its package is not the class in the CommonJS build of this package, which a `vite.config.ts` in a CommonJS folder loads.
- The graph closes in `buildEnd`, which also runs for a build that failed. Everything that needs it is done in `transform`.
