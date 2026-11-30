# configuration.ts

## What it does

Four things the default style of every binding shares about `configure`: the one configuration of the program
(`createConfiguration`, which keeps the options in the registry of `sharedState.ts`), the rule for a second
call, the comparison of two sets of options by value (`isSameConfiguration`), and the theme of anything with
no provider (`pickServerTheme`). `resetConfiguration` clears it for tests.

## Why it exists

`configure` used to be callable until the style was used, and then threw. A hot reload runs the app's setup
module again, which calls `configure` again, and a bundler may run it twice for two entries: neither is a
mistake, and neither should throw. The rule is the same in React (both builds), React Native and Vue, so it
lives here and the bindings keep only what is theirs: what a bound style is, and how to drop it.

The options are the program's, not a style's. A server of server components has two builds of the React
binding in one process (the components build and the build that renders client components), and an app may
load a package twice: one `setup()` call from any entry has to configure them all, on the server and, in
the browser, the client build. So the options live under one key of the shared registry
(`core.configuration@1`), next to the hooks of every default style that was made (`isBound`, `replace`), and
each default style reads them when it binds.

## The logic

```mermaid
flowchart TD
  make["createConfiguration(hooks)"] --> reg["add hooks to the shared styles; read and write the shared options"]
  set["set(options)"] --> first{"configured before, by any style?"}
  first -->|no| bound{"any style's isBound()?"}
  bound -->|yes| e1["throw: configure must be called before the default style is used."]
  bound -->|no| keep["keep the options in the shared registry"]
  first -->|yes| same{"isSameConfiguration(kept, next)?"}
  same -->|yes| noop["return: the first options stay"]
  same -->|no| dev{"a development build?"}
  dev -->|no| e2["throw: configure was already called."]
  dev -->|yes| warn["warn once, replace() of every style that is bound, keep the new options"]
  reset["resetConfiguration()"] --> clear["options = {}, not configured, replace() of every style"]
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

## What it guarantees

- The first call keeps the options, or throws when any default style of the program is bound already, in
  every environment. A call before every first binding always applies, whichever binding or copy makes it.
- Every default style reads the same options: a call through the server build configures the client build,
  React Native and Vue, and a style made after the call (a second copy of a package) reads them at its
  first binding.
- The same options by value do nothing in every environment, bound or not.
- Other options throw `configure was already called.` unless `isDevelopment()` (`NODE_ENV` is
  `development`): in production and in `test` they throw, in development they replace the first ones with
  one warning, and every style that is bound binds again (`replace`). The test for development is written out in front of
  `isDevelopment()` as `devChecks.md` says, so a production bundle leaves the replacing and its text out.
- `pickServerTheme` gives `serverTheme`, else `theme` (the deprecated alias, now a pure alias); with both,
  `serverTheme` and, in development, one warning for each set of options, however often a style reads them.
- `resetConfiguration` (the `resetForTests` of `testing.ts`) forgets the options and unbinds every style, so
  the next `configure` is a first call.

## Decisions

- Functions are compared by source text, as the owner asked: two closures of the same source over other
  values are taken as the same. A theme module that gives the same function twice is the common case, and
  the other reading (identity) would throw for every hot reload.
- `test` throws like production. Only `development` replaces: a test of an app that configures twice with
  other options should hear about it.
- Rejected: replacing silently. A second configure with other options is a sign of two setup modules.
- The configuration is shared, not per style. Rejected: one for each build, which made an app call
  `configure` once for server components and once for the client build, in two modules that each build
  loaded.
- The styles that registered stay in the registry for the life of the program, as a module's own state
  does: a test that makes many default styles keeps their hooks, and `resetConfiguration` unbinds them all.

## Limits

- The registry is the program's: two apps in one program (two bundles on one page, two servers in one
  process) share one configuration. Each runs its own `configure`, and a different one throws.
- An edge runtime has a `globalThis` of its own for each sandbox, so it is configured on its own.
- Two closures of the same source over other values are the same here.
- A class instance in the options (an engine, a map) is the same only when it is the same object.
