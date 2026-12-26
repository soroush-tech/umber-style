# runtime.ts

The half of the package that is in the app: `compiled()`, which goes in `configure({ plugins })`, and `registerCompiled` and `withPlan`, which only the generated code calls.

## The model

A cache writes the rules of an id once. `cache.insertOnce(id, [])` marks an id as written with no rule, so a class that a CSS file holds is never written again, and `getClassName` still gives its name. A class is marked with `markCompiled` of the core, which also notes that a CSS file holds it: only then may a component use the plan of the build. So a registration is class names, animations (`@keyframes:<name>`) and the CSS variables their rules read. The variables count because a theme class declares only the variables that some rule reads: without `markUsed`, a color that only a compiled class uses would be missing from every theme. A registered component that is never rendered has its variables declared too.

The two halves meet in either order. A module of components may run before `configure` makes the cache, and a lazy chunk registers long after. So both sides are kept, in lists of the module that only grow: `caches`, with the `sheets` made for them, and `modules`, with all their classes in `compiledClasses`.

```mermaid
flowchart TD
  register["registerCompiled (generated code)"] --> dom{"a document?"}
  dom -->|no| nothing["nothing: the server writes every rule"]
  dom -->|yes| keep["kept in modules and compiledClasses"] --> mark["marked in every connected cache"]
  keep --> drop["dropCompiled of every sheet: a copied rule of a server that a file now holds goes"]
  connect["connect(cache), when a cache is made"] --> dom2{"a document?"}
  dom2 -->|no| nothing
  dom2 -->|yes| keepCache["kept in caches"] --> marked["every kept module marked in it"]
```

## The plan

`withPlan(component, stamp, leading, propsFrom)` stands around the component in its module. It gives the component what the build worked out and returns it, so the browser does not merge, compile or name the base ([the core's `knownPlan.md`](../../core/src/engine/knownPlan.md) says when the engine believes it). It is separate from `registerCompiled` because it must go away with the component: a registration that named the components would keep all of them in the bundle.

`modules` stays the one list of what the CSS files hold.

## The sheet

`createSheet` gives the cache an adopted sheet (`adoptedSheet.ts`) in a production build where the page has `adoptedStyleSheets`. In every other case it returns undefined and the engine makes its own sheet: in development, so that nothing changes there, and in an older browser. The layers of the engine put the base and the props class in one layer, so the later sheet wins; a style element would lose to a CSS file that arrives after it.

The sheet is also given the rules of the `components` layer that a server sent (`takeSentRules` of the core), of which it keeps a copy after the files. The set `compiledClasses` tells it which rules a file holds.

## Decided

- `process.env.NODE_ENV` is read in a `try`: a bundler replaces it, and with no bundler there is no `process` in a browser.
- On a server nothing is registered, so a server's lists do not grow and its page has all its CSS. Before a script runs, the order of the files and of that CSS is the app's: [docs/vite.md](../../../docs/vite.md#pages-rendered-on-a-server) says how.
- `declaration` returns undefined for everything: the type of a plugin needs it, and no declaration changes.
