# configuration.ts

## What it does

Four things the default style of every binding shares about `configure`: the one configuration of the program
(`createConfiguration`, which keeps the options in the registry of `../state/sharedState.ts`, all but the cache,
which each style keeps from its own call), the rule for a second
call (compared in development and in test, the first call wins anywhere else), the comparison of two sets
of options by value (`isSameConfiguration`), and the theme of anything with no provider (`pickServerTheme`).
`resetConfiguration` clears it for tests.

## Why it exists

`configure` used to be callable until the style was used, and then threw. A hot reload runs the app's setup
module again, which calls `configure` again, and a bundler may run it twice for two entries: neither is a
mistake, and neither should throw. Next.js builds `instrumentation.ts` and the root layout as two bundles,
each minified on its own with its own copy of the theme module, and both call `setup()` in one process: the
same theme function has another source text in each, and an `engine` passed in is two objects, so in
production the two calls cannot be told to be the same, and the second must not throw. The rule is the same in React (both builds), React Native and Vue, so it
lives here and the bindings keep only what is theirs: what a bound style is, and how to drop it.

The options are the program's, not a style's. A server of server components has two builds of the React
binding in one process (the components build and the build that renders client components), and an app may
load a package twice: one `setup()` call from any entry has to configure them all, on the server and, in
the browser, the client build. So the options live under one key of the shared registry
(`core.configuration@1`), next to the hooks of every default style that was made (`isBound`, `replace`), and
each default style reads them when it binds.

One option is not the program's: the cache. The two builds of a server each write their own classes, and the
client build renders a client component on the server as it will in the browser only when its cache knows
what the browser's cache knows. A cache shared with the server components build knew more: a class that a
server file gave a client component was registered there, so the server render merged it into a class of the
component's own, which the browser never made (#376). So each default style keeps the cache that its own call
of `configure` gave, and the engine, which writes to one (`withOwnCaches`).

| What `read()` of a style gives | From                                                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `cache`, `engine`              | the call of that style, when it called `set` and its value has the prefix of the one that is kept; else the first call |
| every other option             | the first call of the program (or the one that replaced it, in development)                                            |

## The logic

```mermaid
flowchart TD
  make["createConfiguration(hooks)"] --> reg["add hooks to the shared styles; read and write the shared options"]
  read["read()"] --> mine{"this style called set() for the options that are kept?"}
  mine -->|no| all["the shared options"]
  mine -->|yes| merged["the shared options, with its own cache and engine of the same prefix (the same object for every read)"]
  set["set(options)"] --> first{"configured before, by any style?"}
  first -->|no| bound{"any style's isBound()?"}
  bound -->|yes| e1["throw: configure must be called before the default style is used. ... (and where it was first used, when noted)"]
  bound -->|no| keep["keep the options in the shared registry; setChoiceTakers(options.plugins)"]
  first -->|yes| compared{"isDevOrTestBuild()? NODE_ENV development or test, read in a try"}
  compared -->|no| noop["return: the first options stay (production, no NODE_ENV, no process and no replacement)"]
  compared -->|yes| same{"isSameConfiguration(kept, next)?"}
  same -->|yes| noop
  same -->|no| dev{"isDevBuild()?"}
  dev -->|no| e2["throw (test): configure was already called."]
  dev -->|yes| warn["warn once, replace() of every style that is bound, keep the new options and their takers"]
  reset["resetConfiguration()"] --> clear["options = {}, not configured, no takers, replace() of every style"]
  cmp["isSameValue(first, second)"] --> eq{"Object.is?"}
  eq -->|yes| t["same"]
  eq -->|no| fn{"two functions?"}
  fn -->|yes| src["same when their source text is"]
  fn -->|no| cont{"two arrays or plain objects of one kind?"}
  cont -->|no| f["not the same (identity)"]
  cont -->|yes| keys["the same own keys that hold something, symbols too, each member the same"]
```

## The data

The options are whatever a binding's `DefaultStyleOptions` holds. For the comparison a `cache` is replaced by
its `prefix`: a module that runs again makes a new cache of the same key, and that is the same cache by
value. A key that holds `undefined` is the same as no key. Symbol keys count (a mark that `defineTheme` has
not read is one), and so does the `$modes` of a theme, an ordinary key: a theme with other modes is another
theme.

`readConfigurationUse()` (#222) is a record next to the options, cleared with them by `resetConfiguration`,
that a helper with no style to ask writes what it did into: `rem()` of React Native keeps the base of its first
call there, so that `configure` can say it came too late. It is shared by every copy, as the options are.
`createStyle` of React Native also notes its animation driver there (`layoutDriver`, #314), which
`useLayoutTransition` of motion reads when the options have no `animated`, so that a test reset forgets it.

`noteFirstUse()` (#388) writes one more string into that record, `firstUse`: the stack of the code that bound a
default style for the first time, which `getStyle` of `./deferredStyle.ts` asks for right before it binds. It is
read in development only, and the first one stays, whichever binding or copy used its style first.

## What it guarantees

- The first call keeps the options, or throws when any default style of the program is bound already, in
  every environment. A call before every first binding always applies, whichever binding or copy makes it.
- The error says how to hold the order (the call in a module of its own, imported first in the entry), and in
  development gives the stack of the first use, so the import to move can be found. Anywhere else, `test`
  included, no stack is read and nothing is kept.
- Every default style reads the same options but the cache and the engine: a call through the server build
  configures the client build, React Native and Vue, and a style made after the call (a second copy of a
  package) reads them at its first binding.
- A style that called `configure` itself reads the `cache` and the `engine` of its first call for the kept
  options, when they have the prefix of the kept ones. No option is added or taken away: a call with a cache
  after a first call with none, or the other way round, changes nothing. A style that never called reads
  those of the first call. A program with one default style reads the very object its first call gave.
- Other options that replace the first ones (development) and `resetConfiguration` drop what each style kept.
- A later call is compared only when `NODE_ENV` is `development` or `test`, read in a `try` like
  `isDevelopment()`: a bundler that writes the text in place of `process.env.NODE_ENV` and defines no
  `process` object (Vite and Vike in a browser) counts. There, the same options by
  value do nothing, bound or not; other options throw `configure was already called.` in `test`, and in
  development they replace the first ones with one warning, and every style that is bound binds again
  (`replace`).
- Anywhere else (`production`, no `NODE_ENV`, no `process` at all and no replacement, as in a browser bundle
  with none) a later call does nothing, whatever its options: the first call wins, with no comparison, no throw and no warning. The
  tests for development and test are written out in front as `../dev/devChecks.md` says, so a bundler that writes
  `"production"` for `process.env.NODE_ENV` leaves the comparison, the replacing and the warning text out.
- `pickServerTheme` gives `serverTheme`, else `theme` (the deprecated alias, now a pure alias); with both,
  `serverTheme` and, in development, one warning for each set of options, however often a style reads them.
- `readConfigurationOptions` reads the options of the program with no `createConfiguration` and no hook, so
  that a helper that is no component can read `configure`'s `remBase`; it gives `{}` before `configure`.
- `resetConfiguration` (the `resetForTests` of `../testing.ts`) forgets the options and unbinds every style, so
  the next `configure` is a first call.

The plugins of the options kept that take theme choices go to `../theme/choiceListeners.ts`, from where a
theme switch tells them: whichever style the app renders with, a plugin given to `configure` is told of every
switch of the program.

## Decisions

- The cache is kept on the style that was given it, not in the shared record: a style is a module instance,
  which is what tells the two builds apart. Rejected: a cache for each build named in the record, which the
  core would have to know the builds for.
- An `engine` option is treated as a cache: it holds one. In development and test two engines are other
  options (below), so this reaches an engine in production only.
- The first use is kept as its stack, not as a name: the reader has to find an import, and the name of a
  component or a sheet does not say which module reached it, nor does the core know one. It is read with a
  `stackTraceLimit` of 50, put back at once: ten frames can all be those of a framework that renders.
- The string is in the shared record, not on the style: the first use of the program is the one to move, and
  the record is cleared by `resetConfiguration` already.

- `NODE_ENV` is read in a `try`, not behind `typeof process === 'object'`. Vite and Vike replace
  `process.env.NODE_ENV` in the code of a dependency and define no `process` in the browser, so a `typeof`
  test sent a hot reload there down the production path (the first call won, with no warning). The `try`
  keeps the cases that matter: the replaced text counts, and no `process` and no replacement still means
  "not development or test". Both functions keep the comparison written out in front of `isDevelopment()`, so a
  production bundle still folds it to false and drops the comparison and the warning text.

- Functions are compared by source text, as the owner asked: two closures of the same source over other
  values are taken as the same. A theme module that gives the same function twice is the common case, and
  the other reading (identity) would throw for every hot reload.
- A plugin is compared by its `name`, not by its code: the entries of an app that each configure (the
  server, the browser, a root layout) are bundles of their own, each compiling the plugin into a function of
  other source text, which would read as other options and replace the first ones in development. The name
  is also what the stamp of the cache writes, and a plugin with options says them in it (`rtl:urls=true`).
- The plugins reach a cache made by another copy of the core: the view of a cache with plugins is found in
  the shared state `core.plugin-views@1` (`../cache/cache.md`), so `createConfiguredEngine({ cache, plugins })`
  from a bundle with its own copy of the engine writes the same classes as the copy that made the cache. A
  cache that no copy made gets no plugins (a development warning, once): see `withPlugins`.
- Production does not compare. Values cannot be compared across two bundles of one app: each minifies the
  theme module on its own, so the same function has two source texts, and a class instance (an `engine`)
  is two objects. The first call wins, which is deterministic: the options a style binds with never change
  under it.
- `test` throws. Only `development` replaces: a test of an app that configures twice with other options
  should hear about it.
- Rejected: replacing silently. A second configure with other options is a sign of two setup modules, so
  development warns.
- Rejected: taking two functions at the same path as the same, in every environment. A class instance (an
  `engine`) would still throw in production, and a hot reload of an edited function would be ignored in
  development.
- The cost: a real conflict of two setup modules lets the last win in development, with a warning, and the
  first win silently in production.
- The configuration is shared, not per style. Rejected: one for each build, which made an app call
  `configure` once for server components and once for the client build, in two modules that each build
  loaded.
- The styles that registered stay in the registry for the life of the program, as a module's own state
  does: a test that makes many default styles keeps their hooks, and `resetConfiguration` unbinds them all.

## Limits

- A build that does not call `configure` itself writes to the cache of the first call. An app of server
  components calls it in a module that both builds load.
- A style that was used before its own call (it read the options of another build's call) stays bound to the
  cache it took then.
- Two default styles that are not two builds (a package loaded twice in one bundle) and that each call
  `configure` with a cache of one key write to two caches, so a browser may hold a rule twice.
- The stack is what the platform gives: a use from work that runs later (an effect, a scheduled render) holds
  no frame of the module that started it, and a bundle without source maps names the bundle's files.

- The registry is the program's: two apps in one program (two bundles on one page, two servers in one
  process) share one configuration. Each runs its own `configure`; in production the first one wins and the
  other is ignored with no warning, in development the last one wins with a warning, in test the second
  throws.
- A production app with two setups that really differ keeps the first silently. Only development warns.
- An edge runtime has a `globalThis` of its own for each sandbox, so it is configured on its own.
- Two closures of the same source over other values are the same here (development and test).
- A class instance in the options (an engine, a map) is the same only when it is the same object, so in
  development and test two bundles that each make one compare as other options.
