# configuration.ts

## What it does

Three things the default style of every binding shares about `configure`: the rule for a second call
(`createConfiguration`), the comparison of two sets of options by value (`isSameConfiguration`), and the
theme a style with no provider reads (`pickServerTheme`).

## Why it exists

`configure` used to be callable until the style was used, and then threw. A hot reload runs the app's theme
module again, which calls `configure` again, and a bundler may run it twice for two entries: neither is a
mistake, and neither should throw. The rule is the same in React (both builds), React Native and Vue, so it
lives here and the bindings keep only what is theirs: what a bound style is, and how to drop it.

## The logic

```mermaid
flowchart TD
  set["set(options)"] --> first{"configure called before?"}
  first -->|no| bound{"hooks.isBound()?"}
  bound -->|yes| e1["throw: configure must be called before the default style is used."]
  bound -->|no| keep["keep the options"]
  first -->|yes| same{"isSameConfiguration(kept, next)?"}
  same -->|yes| noop["return: the first options stay"]
  same -->|no| dev{"a development build?"}
  dev -->|no| e2["throw: configure was already called."]
  dev -->|yes| warn["warn once, hooks.replace(), keep the new options"]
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
value. A key that holds `undefined` is the same as no key. Symbol keys count: that is where the mark of a
theme (`asIs()` and the others) is, so a theme marked another way is another theme.

## What it guarantees

- The first call keeps the options, or throws when the style is bound already, in every environment.
- The same options by value do nothing in every environment, bound or not.
- Other options throw `configure was already called.` unless `isDevelopment()` (`NODE_ENV` is
  `development`): in production and in `test` they throw, in development they replace the first ones with
  one warning, and the style binds again (`replace`). The test for development is written out in front of
  `isDevelopment()` as `devChecks.md` says, so a production bundle leaves the replacing and its text out.
- `pickServerTheme` gives `serverTheme`, else `theme` (the deprecated alias); with both, `serverTheme`
  and, in development, one warning.

## Decisions

- Functions are compared by source text, as the owner asked: two closures of the same source over other
  values are taken as the same. A theme module that gives the same function twice is the common case, and
  the other reading (identity) would throw for every hot reload.
- `test` throws like production. Only `development` replaces: a test of an app that configures twice with
  other options should hear about it.
- Rejected: replacing silently. A second configure with other options is a sign of two theme modules.

## Limits

- Two closures of the same source over other values are the same here.
- A class instance in the options (an engine, a map) is the same only when it is the same object.
