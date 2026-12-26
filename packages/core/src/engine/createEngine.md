# createEngine.ts

## What it does

`createEngine(theme, options)` and `createLazyEngine(options)` make an `Engine`: the object a binding
builds on. An engine owns one cache and one base theme, and gives theme classes (`themeClass`, `themeId`,
`declareRoot`, `readThemeText`), theme views for style functions (`createThemeView`), sheets
(`createSheet`), the class logic of a styled component (`createStyler`), `keyframes`, global styles
(`resolveGlobal`, `insertGlobal`) and a second engine over another cache (`withCache`). The lazy engine has
no theme yet and takes one from `setTheme` or from the first theme it is asked about.

Since 0.10.0 (#98) the file keeps the engine itself, with its theme and its sheets, and three things moved out
with no change of behaviour: the types (`engineTypes.ts`), the development checks (`engineChecks.ts`) and the
styler (`engineStyler.ts`, whose logic and graph are in `engineStyler.md`; the flow below is kept here for the
reader of the whole engine). Only the styler is a function that takes what it reads of the engine: every such
seam adds code to the built core, which is not minified, so the theme and the sheets stay in the closure.

## Why it exists

The cache knows classes and rules but nothing about tokens or components. The engine joins them: it makes
the tokens of the base theme (`createTokens`), turns a theme into variables and a theme class, and decides
how a styled component's style list becomes classes. All three bindings need the same logic, so it lives in
core and the bindings stay thin. It is used by `css.ts`, `index.ts` and every binding.

## The logic

```mermaid
flowchart TD
  opts["createFamilyEngine(options, family)"] --> pre{"cache given with another prefix?"}
  pre -->|yes| err["throw TypeError"]
  pre -->|no| cache["selectCache: the given cache with style options (and the plugins of the family, withPlugins), or createPluginCache from options and those plugins"]
  cache --> checks["createEngineChecks: dev checks on? warner, view guard"]
  checks --> engine["engine; stored in family.engines by cache"]
  gc["styler.getClassName(props, extra, theme)"] --> extras{"anything comes in from outside?"}
  extras -->|"yes, and no layers"| merged["cache.css of all resolved styles and extras: one class"]
  extras -->|otherwise| plan["getPlan: base class and props styles for this theme view"]
  plan --> split{"base split on and the list has a function?"}
  split -->|no| fixed["fixed plan: list is the base, or the props part"]
  split -->|yes| lead["splitLeading: run of plain styles and functions that read only theme"]
  lead --> own["own classes: base class, then cssWith({ after: base }) of the props styles"]
  fixed --> own
  own --> over{"extras?"}
  over -->|yes| ov["cssWith in the overrides layer, labelled with the chain"]
  over -->|no| outc["own"]
  ov --> outc2["own + overrides"]
```

A function of app code that is given the theme gets it through `guardView` (the reference guard of
`../dev/referenceKeys.ts` with the development checks, the theme itself without them), under a label:

```mermaid
flowchart TD
  fnKind{"which function?"} -->|"a style function of a component"| argNode["resolveAll: one argument per render, made at the first function: { ...props, theme: guarded view }"]
  argNode --> checksQ{"development checks?"}
  checksQ -->|yes| frozen["Object.freeze; each call is callCheckedStyle naming the component; the result is checked"]
  checksQ -->|no| plainCall["each function called with the argument as it is"]
  fnKind -->|"a function of global styles"| globalNode["resolveGlobal: guarded theme or refs, label Global"]
  fnKind -->|"a function of keyframes"| kfNode["the cache's keyframes theme: refs guarded with the checks, label keyframes name"]
  fnKind -->|"a function sheet"| sheetNode["createThemedSheet: guarded view or refs, label StyleSheet"]
  fnKind -->|"a provider function, in a binding"| provNode["guardTheme(outer, 'ThemeProvider'), through resolveThemeInput"]
```

`sync()` is the key step for the theme: when the family's base theme differs from the one the engine's tokens
were made from, it takes the tokens of the family for it (`readFamilyTokens`: made once for each theme
object and prefix), empties the view caches, registers the `@property` rules and the token values (for value
repair), marks the always-declared variables as used and counts a new `version`.
Everything that depends on the base theme calls `readTokens()` first.

Theme classes and root rules are made once for each theme object and colour scheme (a `WeakMap` of
`Map`s): `themeId` adopts the theme as base if there is none, declares its variables, and calls
`createThemeClass`; `declareRoot` also calls `cache.insertRoot` on every call, so the last theme wins; the `options` it takes
(`isRendered`: a render declares it, so that only a page that carries it holds it) go to both calls. A
theme object that `declareRoot` has not seen shares the `Map` of the first object seen with the same
contents (`family.findSameTheme`, `../theme/sameTheme.ts`): the same declarations and the same id, without
declaring the tokens again.

`createThemeView(realTheme)` makes the view where each token is a `var(--name)` reference; a view equal to
one of the last 8 (`isSameView`) is that one, so a component does not render again when only variable
values changed. A theme object it has not seen first takes the view of the first object seen with the same
contents, when that view is still one of the last 8: the view that making it again would find. Otherwise
the view is made as before.

```mermaid
flowchart TD
  ask["createThemeView(realTheme) or declareRoot(theme)"] --> own{"this object seen?"}
  own -->|yes| kept["its view, its root rules"]
  own -->|no| sameContents["findSameTheme: the first object seen with these contents"]
  sameContents --> root{"declareRoot?"}
  root -->|yes| shared["the root rules of that object, shared with this one, made when it has none"]
  root -->|no| view{"that object has a view, still one of the last 8?"}
  view -->|yes| reuse["that view"]
  view -->|no| make["made as before: createView, the same recent view, or the new one"]
```

`createStyler` first rejects a handle of a sheet made from a function of the theme among the styles of
the component (`rejectThemedEntries`, a `TypeError` that starts with `styled()`): the styles of a component
have no theme to resolve it with. It builds, for one component: its label (`name-slot`, or the given `label`), the style list
(inherited without its label, own label, styles). The functions of an element in a render
get one argument, the props with the guarded theme view (`createStyleArgument`), made by `resolveAll` when it
meets the first function and never kept; the render that plans the base for a view makes one more, behind
the tracking of `splitLeading`. With the development checks the argument is frozen, each call goes through
`callCheckedStyle` (a write into the argument throws, naming the component), and each result is checked
(`checkStyleResult`: a string passes, a number, `true` or a function warns once and becomes `undefined`).
Without them a function is called with the argument as it is, which is all the work there is.

The theme given to every other function of app code goes through the same guard: global styles under the
label `Global`, the steps of `keyframes` under `keyframes <name>` (the cache reads the theme for the name),
a function sheet under `StyleSheet`, and, through `engine.guardTheme`, the function of a provider of a
binding under `ThemeProvider`. With the checks a write at any level throws, naming the path and the label.

## The data

- `EngineFamily`: `{ theme, givenTheme, engines: WeakMap<Cache, Engine>, tokens, findSameTheme }`, shared
  by the engines made with `withCache`, so `setTheme` of either is the base of both, and the engine of a
  fresh cache finds the themes of the same contents that the others saw. `findSameTheme` keeps, weakly, what
  each theme object was found to be, and the last 4 themes of distinct contents for the life of the family
  (`../theme/sameTheme.ts`). `givenTheme` is only what was given on
  purpose, never one adopted from a provider. `tokens` holds, for each prefix, the tokens last made with
  the theme object and the token options they were made from: one entry for each prefix, replaced when
  the base theme is another object, whatever the number of styles or caches.
- `Plan`: `{ baseClass, leading, propsStyles }`, one per theme view (`WeakMap`).
- `labelStyles` (`../sheet/styleList.ts`): a shared `WeakSet` (`core.label-styles@1`) of the `{ label }` objects a styler puts in its
  list (`createStyleList`, which a stand-in with no engine uses for its `_styles` too), so a wrapper finds the labels of the components it wraps, also from another copy of the core.
- Token signature: a hash of the as-is keys (`rawKeys`, read by `readAsIsKeys` and passed on by `toLegacyKeys`, both of `../theme/tokenOptions.ts`), `lengthKeys`, `timeKeys`, `modes`, `registered` and `alwaysDeclare`, `''` when
  none is set; it goes into the options stamp (`../cache/fingerprint.ts`).

## What it guarantees

- Nothing is written when an engine or a sheet is made: entries are lazy and a rule is written when first
  used; a keyframes name and a global handle exist before any theme.
- A lookup that needs the theme shape before there is a theme throws `NO_THEME_MESSAGE`.
- A prefix in the options that differs from the given cache's prefix throws a `TypeError`.
- `createEntries` and `adoptSheet` are lazy records; `adoptSheet` gives one record for each record given.
- With the checks off, a style function gets the view itself and no wrapper is made, and its argument is
  not frozen: a change to it is seen by the later functions of the same element in that render.
- The style functions of an element get the same object in a render; another element, or another render,
  gets another (`createEngine.argument.test.ts`).
- With the checks on, a write into the argument or into the theme, from any function of app code the
  engine calls, throws a `TypeError` that names the component (or `Global`, `keyframes <name>`,
  `StyleSheet`, `ThemeProvider`) and, for the theme, the path.
- `withCache(cache)` gives the same engine for the same cache (`family.engines`).
- A handle (`sheet.card` of a sheet made from a function of the theme) among the styles given to
  `createStyler` throws a `TypeError` when the styler is made, at the `styled()` call.

## Decisions

- `when(name)` (a string) is `createThemeNameKey(name)`; `when(theme, colorScheme)` is still the key of the
  theme class. A string can never be a theme object (a theme is an object), so the one function takes both.
  `registerThemeSet` comes from `themeSets.ts`: it gives the cache the set of the page, which the conditions
  compiled afterwards read (`../style/serialize.md`).
- A component's list is split by position into a base class (plain objects and functions that read only the
  theme, made once per view) and a props class (made for each render, written after the base). Reading is
  tracked by a proxy over the props (`callTracked` in `../sheet/styleBase.ts`). With no layers there is no order
  between classes, so anything that comes in is merged into one class.
- A view is planned once with the props of the first call; a function that read no prop then takes the
  same path for every later call with that view.
- The plugins of `configure` are the family's (`createPluginEngine`, not public): every engine of the family
  writes through them, over the cache it makes, a cache it is given and the cache of a provider
  (`withCache`). `createEngine` and `createLazyEngine` make a family with none, so plugins reach no engine
  but the default style's.
- Engine options that only a cache holds (`CACHE_OPTIONS`: `suffix`, `hasLabels`, `hasLayers`, `hasPruning`,
  `hasScope`, `speedy`, `nonce`) are ignored, with a warning, when a cache is given: the cache decides.
  `hasStyleMemo` is set on a given cache (`setStyleMemo`) when the engine is made, and not at all when it is
  not given; a cache with no such method (one of an older copy of the core) is named in the same warning.
  The engine of a provider's cache (`withCache`) does not get it, so that cache keeps its own.
  `nonce` is passed to the cache the engine makes, for its style element and the tags made from it.
- `hasInputMemo` (default false, opt-in) is not one of them: it is read by the stylers of the engine (`createStylerFactory`, `engineStyler.md`) and is the
  engine's whatever cache it has; `withCache` passes it on to the engine of another cache.
- An options object that still has `hasRuleText` (renamed to `speedy` in 0.3.0, with the opposite meaning)
  is warned about once in development by `warnRenamedOption`, before the cache is chosen, with a cache or
  without; the engine passes its cache options to `createCache` one by one, so the cache never sees the old
  name and does not warn again.
- The tokens of the base theme are made once for each theme object and prefix, and shared by the engines
  of the family (`readFamilyTokens`): the engine of a fresh cache, a `CacheProvider`'s for one render,
  made them again from the same object with the same options, and gets the same names and references
  (`makes the tokens of the base theme once for a prefix`). It relies on what the engine assumes already,
  that a theme object is not changed after it is used. A cold render of 48 fixed elements went from 229 to
  172 us, of nested providers from 377 to 316 us (sandbox, five rounds); `refs` is one object for those
  engines.
- Warning about unmatched `modes`, `registered` and `alwaysDeclare` paths happens in `sync()`, with checks on. So does
  the check of the `$modes` of the base theme (`warnThemeModes`): a path that names no key of the theme, and an
  entry that is no mode (said once for each message, and the entry is ignored); `createThemeView` makes it for
  each other theme it makes a view of (a theme a provider merged).
- With checks on, the tokens are made with `reportMark` too: a mark (`val()` and the others) found in a theme
  that did not go through `defineTheme` is ignored, and warned about once for each path (`mark:<path>`), naming
  the path (or the theme, for the root) and saying to call `defineTheme` or to give the path its mode in `$modes`.
- With checks on, the tokens are made with `reportKeyword`: a token declared with a CSS-wide keyword as its
  value and a mode asked for it (`variable` or `fallback`, by `$modes` or `modes`) is warned about once for
  each path (the warner keys it `keyword:<path>`), naming the path, the keyword and the variable, and
  saying that it is written as itself. A keyword with no mode asked is written as itself with no warning.
  The tokens of a family are made once for each prefix, so the first engine of that prefix tells.
- The three reports (`keyword`, `mark`, and `bare`, #222) come from `createTokenReports` of `engineChecks.ts`, and
  `warnDeprecatedKeys` tells with the checks that `lengthKeys` or `timeKeys` is given (both go in 1.0; both
  still work). Both are in `engineChecks.ts` so that this file stays under its size.
- The engine keeps no memory of modes. `createTokens` reads the `$modes` of each theme it walks (`../theme/tokens.md`),
  so a theme that went through JSON, `structuredClone` or a merge of string keys reads the same modes, and what
  a server sends to the browser is the theme, with its `$modes`. The tokens of a base theme are made once for
  each theme object and prefix; another theme is read with the base's `$modes` and its own.
- A theme is recognised by its contents for the root rule and the view only, the work of every render of a
  provider. `themeId` and `findThemeIds` stay by object: `findThemeIds` answers which classes were made for
  that very object, and sharing them between objects of the same contents would change what it answers.
  On a design system's home page, whose provider made its theme in each render, the root rule and the view
  were made in every render (about half of its time on a server); now a new object of the same contents
  costs a comparison (`../theme/sameTheme.md`).

- One argument for the style functions of an element in a render, not a copy for each function (0.7.0):
  on a design system's every-component page each function had made its own copy in each render. It is made
  inside the render and never kept, so two renders, and two requests, never share it. The checks freeze it
  rather than wrap it, so production does nothing more than make it.

## Limits

- `useTheme()` is not guarded: it gives app code the theme itself, the same object from render to render,
  which a component may compare or keep. A write into it is not seen.
- A provider function that returns a part of the theme above as it is (`(outer) => ({ ...outer })`) puts
  the guard's wrappers of those parts in its theme, in development only: they read the same, and refuse a
  write, wherever that theme goes.
- `checkStyleResult` writes its warning with `console.warn` and a module-level set, not through the engine's
  warner, so it does not use the `[prefix]` of `createWarner` the same way (the prefix is added in the
  message by hand) and the set is shared by every engine.
- A wrapped component with function styles has no single class, so it cannot be a selector (`css.ts`).
