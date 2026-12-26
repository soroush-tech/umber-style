# runtime.ts

The half of a compiler that is in the app: `compiled()`, which goes in `configure({ plugins })`, `leaveOut`, which the code of a server may call, and `registerCompiled` and `withPlan`, which only the generated code calls. The package of each binding gives the four from its own `/runtime` entry (`packages/vite-react/src/runtime.ts`, `packages/vite-vue/src/runtime.ts`), which its app and the generated code import.

## The model

A cache writes the rules of an id once. `cache.insertOnce(id, [])` marks an id as written with no rule, so a class that a CSS file holds is never written again, and `getClassName` still gives its name. A class is marked with `mark` of `knownBases.ts`, which also notes that a CSS file holds it: only then may a component use the plan of the build. So a registration is class names, animations (`@keyframes:<name>`) and the CSS variables their rules read. The variables count because a theme class declares only the variables that some rule reads: without `markUsed`, a color that only a compiled class uses would be missing from every theme. A registered component that is never rendered has its variables declared too.

The two halves meet in either order. A module of components may run before `configure` makes the cache, and a lazy chunk registers long after. So both are kept, in lists of the module that only grow: `caches`, with the `sheets` made for them, and `modules`, with all their classes in `compiledClasses`. A page and a server have a `caches` and a `modules` each (`page`, `server`): in a process that has both, as a test is, what the page has loaded says nothing of the HTML of the server.

```mermaid
flowchart TD
  register["registerCompiled (generated code)"] --> dom{"a document?"}
  dom -->|no| nothing["nothing: the server writes every rule"]
  dom -->|yes| keep["kept in modules and compiledClasses"] --> mark["marked in every connected cache"]
  keep --> drop["dropCompiled of every sheet: a copied rule of a server that a file now holds goes"]
  connect["connect(cache), when a cache is made"] --> keepCache["kept in the caches of its side: page or server"] --> marked["every kept module of that side marked in it"]
  leave["leaveOut(styles, files) (a server, once)"] --> dom2{"a document?"}
  dom2 -->|yes| ignored["nothing: a browser is told by registerCompiled"]
  dom2 -->|no| keepFile["what each named file holds, kept in the modules of the server"] --> mark
```

## A server

A server registers nothing by itself, so its list of `modules` is empty and it writes every rule. `leaveOut` gives it what the CSS files of the page hold, and the mark is the one of a browser: the class keeps its name and has no rule, so whatever reads the cache for the page, a style element for each class or the CSS of the whole page, leaves it out, and the core knows nothing of it. The variables are marked too, as a theme class of the HTML has to declare what the files read.

It is for the whole process and not for a request: a rule is written once in a cache, and all requests share the cache of the default style. That is why only files that every page links may be named. `caches` holds the caches made with the plugin, which `configure` alone does: a cache made for a request has no plugins, so the list does not grow with the requests.

## The plan

`withPlan(component, stamp, leading, propsFrom)` stands around the component in its module. It gives the component what the build worked out and returns it, so the browser does not merge, compile or name the base. The plan goes into a copy of the options in the component's definition, under a symbol of this package (`PLAN`): the binding gives those options to the engine when it makes the real component, and the engine hands them to `findBase` of the plugin, which is `find` of `knownBases.ts` ([`knownBases.md`](knownBases.md) says when the plan is believed). Neither the core nor the binding knows of the plan. It is separate from `registerCompiled` because it must go away with the component: a registration that named the components would keep all of them in the bundle.

`modules` stays the one list of what the CSS files hold.

## The sheet

`createSheet` gives the cache an adopted sheet (`adoptedSheet.ts`) in a production build where the page has `adoptedStyleSheets`. In every other case it returns undefined and the engine makes its own sheet: in development, so that nothing changes there, and in an older browser. The layers of the engine put the base and the props class in one layer, so the later sheet wins; a style element would lose to a CSS file that arrives after it.

`takeServerRules` gives the rules of the `components` layer that a server sent to the sheet, when it is one of `sheets`, and the sheet keeps a copy of them after the files. The cache already finds every style element of a server, now and later, and knows when one applies, so nothing here reads the page a second time. The set `compiledClasses` tells it which rules a file holds.

## Decided

- `process.env.NODE_ENV` is read in a `try`: a bundler replaces it, and with no bundler there is no `process` in a browser.
- On a server `registerCompiled` does nothing, so a server that does not call `leaveOut` sends all the CSS of a page. A module that runs there says nothing of which files the page links. Before a script runs, the order of the files and of that CSS is the app's: [docs/vite.md](../../../docs/vite.md#pages-rendered-on-a-server) says how.
- `declaration` returns undefined for everything: the type of a plugin needs it, and no declaration changes.
