# runtime.ts

The half of the package that is in the app: `compiled()`, which goes in `configure({ plugins })`, and `registerCompiled`, which only the generated code calls.

## The model

A cache writes the rules of an id once. `cache.insertOnce(id, [])` marks an id as written with no rule, so a class that a CSS file holds is never written again, and `getClassName` still gives its name. That is all a registration is: ids (class names, and `@keyframes:<name>` for the animations) and the CSS variables their rules read. The variables count because a theme class declares only the variables that some rule reads: without `markUsed`, a color that only a compiled class uses would be missing from every theme. A registered component that is never rendered has its variables declared too.

The two halves meet in either order. A module of components may run before `configure` makes the cache, and a lazy chunk registers long after. So both sides are kept, in two lists of the module that only grow: `caches` and `modules`.

```mermaid
flowchart TD
  register["registerCompiled (generated code)"] --> dom{"a document?"}
  dom -->|no| nothing["nothing: the server writes every rule"]
  dom -->|yes| keep["kept in modules"] --> mark["marked in every connected cache"]
  connect["connect(cache), when a cache is made"] --> dom2{"a document?"}
  dom2 -->|no| nothing
  dom2 -->|yes| keepCache["kept in caches"] --> marked["every kept module marked in it"]
```

## The sheet

`createSheet` gives the cache an adopted sheet (`adoptedSheet.ts`) in a production build where the page has `adoptedStyleSheets`. In every other case it returns undefined and the engine makes its own sheet: in development, so that nothing changes there, and in an older browser. The layers of the engine put the base and the props class in one layer, so the later sheet wins; a style element would lose to a CSS file that arrives after it.

## Decided

- `process.env.NODE_ENV` is read in a `try`: a bundler replaces it, and with no bundler there is no `process` in a browser.
- On a server nothing is registered, so a server's lists do not grow and its page has all its CSS. A page rendered on a server still has an open order problem, which `adoptedSheet.browser.test.ts` pins as KNOWN and [docs/vite.md](../../../docs/vite.md#limits) states.
- `declaration` returns undefined for everything: the type of a plugin needs it, and no declaration changes.
