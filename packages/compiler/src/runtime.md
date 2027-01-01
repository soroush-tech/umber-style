# runtime.ts

The half of a compiler that is in the app: `compiled()`, which goes in `configure({ plugins })`, `leaveOut`, which the code of a server may call, and `registerCompiled`, `registerLinked` and `withPlan`, which only the generated code calls. Each package of a build tool gives what its build needs from its own `/runtime` entry (`packages/vite-react`, `packages/vite-vue`, `packages/turbopack-next`), which its app and the generated code import.

## The model

A cache writes the rules of an id once. `cache.insertOnce(id, [])` marks an id as written with no rule, so a class that a CSS file holds is never written again, and `getClassName` still gives its name. A class is marked with `mark` of `knownBases.ts`, which also notes that a CSS file holds it: only then may a component use the plan of the build. So a registration is class names, animations (`@keyframes:<name>`) and the CSS variables their rules read. The variables count because a theme class declares only the variables that some rule reads: without `markUsed`, a color that only a compiled class uses would be missing from every theme. A registered component that is never rendered has its variables declared too.

The two halves meet in either order. A module of components may run before `configure` makes the cache, and a lazy chunk registers long after. So both are kept, in lists that only grow: `tellers`, one for each cache, which marks it, and `modules`, with all the classes of a page in `compiledClasses`, beside the `sheets` made for the caches. A page and a server have a side each (`page`, and the one of `leaveOut`): in a process that has both, as a test is, what the page has loaded says nothing of the HTML of the server.

```mermaid
flowchart TD
  register["registerCompiled (generated code)"] --> dom{"a document?"}
  dom -->|no| nothing["nothing: the server writes every rule"]
  dom -->|yes| keep["kept in modules and compiledClasses"] --> mark["marked in every connected cache"]
  keep --> drop["dropCompiled of every sheet: a copied rule of a server that a file now holds goes"]
  connect["connect(cache), when a cache is made"] --> keepCache["a teller kept for its side: page, or server and linked"] --> marked["every kept module of that side told to it"]
  linked["registerLinked (generated code)"] --> dom3{"a document?"}
  dom3 -->|yes| register
  dom3 -->|no| shared["kept in the linked side on globalThis"] --> link["linked in every server cache, not marked; variables used"]
  leave["leaveOut(styles, files) (a server, once)"] --> dom2{"a document?"}
  dom2 -->|yes| ignored["nothing: a browser is told by registerCompiled"]
  dom2 -->|no| keepFile["what each named file holds, kept in the left-out side on globalThis"] --> mark
```

## A server

With `registerCompiled` alone a server registers nothing, so its list of `modules` is empty and it writes every rule. `leaveOut` gives it what the CSS files of the page hold, and the mark is the one of a browser: the class keeps its name and has no rule, so whatever reads the cache for the page, a style element for each class or the CSS of the whole page, leaves it out, and the core knows nothing of it. The variables are marked too, as a theme class of the HTML has to declare what the files read.

It is for the whole process and not for a request: a rule is written once in a cache, and all requests share the cache of the default style. That is why only files that every page links may be named. The tellers are those of the caches made with the plugin, which `configure` alone does: a cache made for a request has no plugins, so the list does not grow with the requests.

## A server whose modules link their CSS files

A build whose server runs the generated code too, and links the CSS file of a module on each page that has it, calls `registerLinked` (`next build`, `packages/turbopack-next`). On a page it is `registerCompiled`. On a server it links the classes (`link` of `knownBases.ts`) and marks the variables, and **does not mark a class as written**:

- A component with a plan gets its class name from `findBase`, so the cache never makes its rule, and the HTML has none.
- A component that is not compiled and has the same class still makes the rule and sends it, because its route may not link the CSS file of the compiled one. Routes link different files, and the state of a server is for the whole process.
- The animations are not marked either, for the same reason.

This differs from `leaveOut`, which marks, because there the app promises that every page links those files.

Both sides of a server are on `globalThis` (`Symbol.for('umber-style.linked')` and `Symbol.for('umber-style.left-out')`), and not in a list of the module like that of a page: a server may hold two copies of this file over one engine. The server components and the client components of Next.js load one each. In a Nuxt build the module of `packages/nuxt`, which calls `leaveOut`, is bundled, while a library that gives the app `compiled` may stay outside the bundle (#437). So a call of one copy reaches the cache of the other. A page has one copy, and its list stays in the module. `PLAN` is `Symbol.for` for the same reason.

## The plan

`withPlan(component, stamp, leading, propsFrom)` stands around the component in its module. It gives the component what the build worked out and returns it, so the browser does not merge, compile or name the base. The plan goes into a copy of the options in the component's definition, under a symbol of this package (`PLAN`): the binding gives those options to the engine when it makes the real component, and the engine hands them to `findBase` of the plugin, which is `find` of `knownBases.ts` ([`knownBases.md`](knownBases.md) says when the plan is believed). Neither the core nor the binding knows of the plan. It is separate from `registerCompiled` because it must go away with the component: a registration that named the components would keep all of them in the bundle.

The `modules` of the sides stay the only lists of what the CSS files hold.

## The sheet

`createSheet` gives the cache an adopted sheet (`adoptedSheet.ts`) in a production build where the page has `adoptedStyleSheets`. In every other case it returns undefined and the engine makes its own sheet: in development, so that nothing changes there, and in an older browser. The layers of the engine put the base and the props class in one layer, so the later sheet wins; a style element would lose to a CSS file that arrives after it.

`takeServerRules` gives the rules of the `components` layer that a server sent to the sheet, when it is one of `sheets`, and the sheet keeps a copy of them after the files. The cache already finds every style element of a server, now and later, and knows when one applies, so nothing here reads the page a second time. The set `compiledClasses` tells it which rules a file holds.

## Decided

- `process.env.NODE_ENV` is read in a `try`: a bundler replaces it, and with no bundler there is no `process` in a browser.
- On a server `registerCompiled` does nothing, so a server that does not call `leaveOut` sends all the CSS of a page. A module that runs there says nothing of which files the page links. Before a script runs, the order of the files and of that CSS is the app's: [docs/vite.md](../../../docs/vite.md#pages-rendered-on-a-server) says how.
- `declaration` returns undefined for everything: the type of a plugin needs it, and no declaration changes.
