# deferredStyle.ts

## What it does

`createDeferredStyle(bind)` is the default style that every binding shares: one style, bound on first use
with the options `configure` gave, and the members that stand in for it before then. It returns
`getStyle` (bind on first use), `peekStyle` (the bound style, or undefined), `readVersion`, `readOptions`,
`configure`, `forward(key)`, `css` and `createSheet(methods, entries)`. `createConfiguredEngine(options)` is
the engine that a binding that has one binds: the one the options give, else a new one, with the base theme,
whose caches write each declaration through the `plugins` of the options (`createPluginEngine`): the only
way plugins reach a cache.

## Why it exists

An app imports `styled` before it can call `configure`, and a bundler may load every component module
before the module that holds the theme, so nothing a module does at its top level may make the engine. The
four default styles of the bindings (`packages/react/src/style/defaultStyle.ts`,
`packages/react/src/style/defaultStyle.server.ts`, `packages/vue/src/defaultStyle.ts` and
`packages/react-native/src/style/defaultStyle.ts`) each wrote the same machinery: the `bound` and `version`
pair, the hooks of `createConfiguration`, the bind on first use, the forwarding of each member and the deferred
`StyleSheet.create`. It is written once here, and a binding keeps its adapter: what it binds, and the members
that only it has (a stand-in component, a context, a hook of its own).

## The logic

```mermaid
flowchart TD
  start["createDeferredStyle(bind)"] --> cfg["createConfiguration(isBound, replace)"]
  use["forward(key)(...args), getStyle()"] --> bound{"bound?"}
  bound -->|no| note["noteFirstUse(): in development, the stack of this use"]
  note --> make["bind(options, isConfigured)"]
  bound -->|yes| reuse["the bound style"]
  make --> reuse
  reuse --> member["style[key](...args)"]
  cfg --> repl["replace: drop the bound style, version + 1"]
  repl --> bound
  sheet["createSheet(methods, entries)(styles)"] --> kind{"a function of the theme?"}
  kind -->|no| rec["a deferred record: made when a key is read"]
  kind -->|yes| stand["a stand-in sheet: handles at once, its methods make the real sheet"]
  entries{"entries given?"} --> stand
  css["css(...args)"] --> obj["a deferred object: made on first use"]
  engine["createConfiguredEngine(options)"] --> own{"options.engine?"}
  own -->|yes| eng["that engine"]
  own -->|no| lazy["createPluginEngine(options, options.plugins)"]
  eng --> theme{"pickServerTheme(options)?"}
  lazy --> theme
  theme -->|yes| set["engine.setTheme"]
```

## The data

`bound` is the style once made, `version` counts the times it was dropped for other options, and the options
live in the shared configuration of the program (`configuration.ts`), not here: one `configure` of any binding
configures every default style. `bind` is given the options and whether `configure` was ever called (the
React client warns, in development, for a style that never was).

`createSheet(methods, entries)`: `methods` are the functions of a sheet made from a function of the theme
(`resolve`, and `prepare` on React Native); `entries` is given where a handle (`sheet.card`) reads its entry
through the `useStyle` of the bound style, and says whether the binding merges the objects of a list into
one (`isMerged`). Without `entries` a handle has no entry of its own (React Native).

## What it guarantees

- Nothing binds until a member is called, a key of an object sheet is read, or `css()` is used.
- The first binding is noted for the error of a late `configure` (`noteFirstUse`, `configuration.md`): once, in
  development only, and nothing on the path of a style that is bound.
- `forward(key)` is a function named `key`, so a component or a hook of it keeps its name in a message.
- The same rule for a second `configure` for every binding: it is the configuration's (`configuration.md`).
- After the style was replaced (development, or `resetForTests`) the next call binds again, and `readVersion`
  has changed, which is what makes the stand-ins of `styled` make their real components again.

## Decisions

- One function with a binding adapter, not one for each platform family: what differs between the bindings
  is what they bind and the members only one of them has, and those stay in the binding.
- The members are forwarded by name, not wrapped one by one, so a binding lists its members and nothing
  casts each of them: `forward` gives back the type of the member of the style it was made for.
- `ServerThemeOptions`, the two fields `serverTheme` and `theme` with one doc comment, is not shared: a type
  of the core named by the declarations of a binding has to be exported by it, and that would add a name to
  the public API. Each binding still declares the two fields.
- `readConfiguredPrefix`, the prefix a style will have before it is bound, is not here: only the React client
  asks, so it stays beside its `claimPrefixStyle`.

## Limits

- The members `styled`, `ThemeProvider`, `ThemeScope` and `Global` of Vue, and `styled` of React Native, are
  stand-ins that only the binding can write (a component of its framework), so they are not forwarded here.
