# cache.ts

## What it does

`createCache(options)` makes the cache of an engine: it turns styles into class names, writes the rules of
each class once into a sheet, declares theme variables, holds global rules and `@keyframes`/`@property`
rules, and gives back the CSS of the whole sheet or of one page. The file itself only reads the options,
makes the state the parts share (its type is in `cacheState.ts`), makes each part and puts the members of the `Cache`
together; the work is in the parts, one file for each thing a cache does. The types of the cache API are
declared in `../cacheTypes.ts`, at the root of `src`.

## Why it exists

A runtime engine has three jobs that depend on one another: a class name must come from the style alone
(so the same style gives the same class on the server and in the browser), a rule must be written once,
and the CSS of a page must be knowable. They share state (what is written, which variables are used, what
the page already holds), so the parts are made over one `CacheState` and each takes the piece of it that it
works on. The engine (`../engine/createEngine.ts`) makes a cache and builds themes, sheets and stylers on it;
`../engine/css.ts`, `../server/extractStyles.ts`, `../sheet/sheetEntry.ts`, `../theme/theme.ts`, `../types.ts` and `../server/umberCache.ts` import its
types; `index.ts` exports it. Bindings and `@umber-style/cache` and `@umber-style/server` build on its
public members.

## The logic

```mermaid
flowchart TD
  opts["createCache(options)"] --> prefix{"prefix matches ^[a-z][a-z0-9-]*$?"}
  prefix -->|no| throwP["throw"]
  prefix -->|yes| suffix{"every character of suffix a name of CSS can hold as it is (isNameCode)?"}
  suffix -->|no| throwS["throw a TypeError"]
  suffix -->|yes| stamp["fingerprint of the options; with a page, readStampDifference (adoptPage.ts)"]
  stamp --> differs{"does the stamp of the server differ?"}
  differs -->|yes| refused["createRefusedCache (refusedCache.ts): nothing is read, asked or recorded"]
  differs -->|no| sheet["the sheet: the one in the options; else, with a page, the first a plugin gives (createSheet); else its own (sheets.ts)"]
  sheet --> state["the state the parts share: sheet, maps, own style options (cacheState.ts types)"]
  state --> writer["createRuleWriter: layers, themes, root, @property, @keyframes, global rules (writeRules.ts)"]
  writer --> maker["createClassMaker: the class of the values given to css, held classes, entries (makeClass.ts)"]
  writer --> extract["createExtractor: getFullRules, extractPage, extractPageParts (extractPage.ts)"]
  extract --> page{"a page?"}
  page -->|yes| adopt["adoptPage: read the page, watch it (adoptPage.ts)"]
  page -->|no| compilers
  adopt --> compilers["createCompilers(written): css, cssIn, cssWith, cssHeld, entries, global, keyframes"]
  maker --> compilers
  compilers --> self["self: the Cache; withStyleOptions makes a view with other style options, withPlugins one with other plugins too"]
  self --> reg{"the sheet is in a document?"}
  reg -->|yes| registry["registerCache (cacheRegistry.ts)"]
  reg -->|no| connected
  registry --> connected["connect(cache) of each plugin"]
```

The members that compile a style (`css`, `cssIn`, `cssWith`, `cssHeld`, `createEntry`, `adoptEntry`,
`compileGlobal`, `insertKeyframes`, `insertGlobal`) are made for a set of style options (`WrittenAs`): the
cache's own, and one for each view that `withStyleOptions` is asked for. A view is `{ ...self, ...compilers }`
over the same state, so it shares the sheet, the classes, the themes and the global rules, and the same
options give the same object.

**The memo of contents.** It is the one setting of a cache that changes after the cache is made:
`setStyleMemo` writes one variable that the compilers of the cache and of every view read at each call, so
the views have no setting of their own (the memo changes neither a class nor a rule, so a view has nothing to
differ in) and the stamp does not hold it. Off, a call takes `cssWith`, the path without the memo, after one
check of the variable. On, without the development checks, it takes `cssWithMemo`; the memo of a set of
style options (`WrittenAs.contents`) is made with the set when the setting is on then, else at its first
call with it on. Turned off, a memo is kept: what it holds stays true, and `registerValues` empties it with
value repair whether it is read or not. Rejected: a second view of the cache for the other setting, and
swapping the members of the cache, which a caller that holds `css` would not see.

**Plugins.** `createCache` is `createPluginCache(options, [])`. `createPluginCache` is not public: the engine
of the default style calls it with the plugins of `configure` (`../engine/deferredStyle.ts`), and their names
are part of the fingerprint (`fingerprint.ts`). The plugins are put on the context of each set of style
options (`plain`, and so `naming` and `reported`) only when there is one, so a cache without them compiles
with the context it always had. With plugins of two conditions or more, the context also reads the value
of an `animation` under each condition (`addAnimationReader`): the names of each animation under the
conditions, compiled once and forgotten with the declared values when value repair is on. `withPlugins(cache,
options, plugins)` is the view of a cache with other style options and plugins, made once for each list of
plugins and style options: the engine of the default style works over a cache it is given, or that a
`CacheProvider` gives, through it. The makers of the views are kept in the shared state `core.plugin-views@1`
(a `WeakMap` keyed by the cache, read when used, not when the module loads), not in a table of the module:
a cache made by one copy of the core is configured with plugins by another (an app that bundles the engine
into one entry and leaves it external in another), and a table of one copy would not know it, so the plugins
were dropped without a word (#264). A shared state, not a `Symbol.for` key on the cache, because that is
how the repository shares everything between copies and the cache object gains no member. A cache that no
copy made (a plain object that looks like one) gets the style options alone (`withStyleOptions`); in
development `withPlugins` warns once for it, with the names of the plugins, instead of dropping them
silently. In production it is the same fallback, with no warning.

A plugin may also give the cache its sheet (`createSheet`, asked by `createOwnSheet` when the options have none and
there is a page) and be told of the cache (`connect`, the last thing `createPluginCache` does, on a server too, after
the page was read and the cache was registered). Both belong to the making of a cache: a view made by `makeView`
shares the sheet of its cache, and neither is called for it, nor for a cache that `withPlugins` is given. The same
holds for `takeServerRules`: `adoptPage` is given the plugins that the cache was made with.

**Other options than the server's.** With a stamp on the page that differs from the cache's own, `createPluginCache`
returns early with the cache of `refusedCache.ts`: it takes nothing from the page and throws at its first use, not
when it is made (`refusedCache.md`). Its maker of views is recorded, so that `withPlugins` throws the same error.

## The data

`CacheState` (`cacheState.md`) holds everything the parts share. The cache's members read it and the views
share it.

## What it guarantees

- Without plugins (`createCache`, or an empty list) the rules, the class names and the stamp are those of a
  cache before plugins existed (`cache.plugins.test.ts`).

- A class's rules are written once; the same style gives the same class; a class made in two layers or
  after two classes is two classes.
- Rules with the same text are never written twice (`@property` rules are keyed by name and text hash).
- The layer order statement is the first rule written, once.
- `extractPage` reads the cache and changes nothing, so pages rendered in any order get the same CSS, apart
  from the root theme, which is the one inserted last.
- Without a document nothing browser-specific runs: the sheet is in memory and nothing is watched. Nothing
  touches a browser global at module top level (`document` appears only as a default read when called).
- A cache over a sheet in a style element is recorded in `cacheRegistry` for its prefix.
- A prefix that does not match `^[a-z][a-z0-9-]*$` throws.
- A suffix with a character outside `A-Z a-z 0-9 _ -` and the characters past ASCII throws a `TypeError`: a
  rule's selector is written with no escape, so such a suffix would give selectors that match no element
  (#300). The rule is wider than the prefix's (upper case, `_`, other alphabets, a hyphen first), since a
  suffix follows the hash and only has to need no escape.

## Decisions

- One closure became several files in 0.10.0 (#98), with no change of behaviour: the closure's variables
  moved to one `CacheState` object, built in `createCache`, and each group of functions that called one another
  moved to a file named for what it does, as a function that takes the state and returns its members. Three
  factories, not one for each concern: every factory costs bytes in the built core (it is not minified), so
  `writeRules.ts` also holds the global rules and `makeClass.ts` the held classes and the entries. The sheets,
  the page helpers and the reports are plain functions and cost nothing.
- The sheet decides removal: without `remove` every class is permanent and global rules stay.
- Keyframes live outside every layer (an at-rule that is not a layer's to hold).
- `registerThemeSet(scope)` sets `themeSet` on the `Scoping` that every compile context of the cache
  shares: the conditions compiled afterwards read the set of the page (`../style/serialize.md`). It writes
  nothing and is not part of the stamp: a class made before keeps its rules. When the set differs from the
  one before, the memos of classes are emptied (of merged class names, and of contents), so that a style
  seen before is compiled with the set; a provider declares its set at every render, so the same set empties
  nothing. It compares the sets as JSON text, once for each call.
- Pruning is the default: a theme class holds only variables a rule uses, so a page does not carry tokens it
  never reads. Without pruning every variable is declared.

## Limits

- `connect` of a plugin is not called for a view, nor for a cache given to the engine (`../style/plugins.md`).
- A sheet without `remove` cannot release held classes or global rules; they stay and count as written.
- The other limits are those of the part that has the thing: `sheets.md`, `adoptPage.md`, `makeClass.md`.
