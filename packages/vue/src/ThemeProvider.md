# ThemeProvider.ts

## What it does

Makes the three theme-related members of a style over one engine: the injection keys (`createThemeKeys`), the
`ThemeProvider` component (`createThemeProvider`), and `ThemeScope` with `useThemeClass` (`createThemeScope`).
A provider merges its theme over the one above and provides the real theme, its view, the scope wrapper and
the engine to the subtree.

## Why it exists

The theme decides CSS (variables on `:root` or on a wrapper element) and values for components. One provider
must do both and also work in nested, rooted and cache-scoped forms. The keys are made per style so that two
styles in one app do not read each other's providers. `createStyle.ts` builds all three and passes the keys to
`styled.ts` (through `useThemeView`) and `Global.ts`. `Global.ts` imports the `ThemeKeys` type.

## The logic

```mermaid
flowchart TD
  setup["ThemeProvider setup"] --> late["above: the theme and nested themes, held at the server's while this provider hydrates late (holdRenderedTheme)"]
  late --> eng["engine: base engine, or its engine over the CacheProvider's cache"]
  setup --> keep["hydrating under a switch: provideRenderedTheme keeps theme, nested and wrapper for late parts"]
  eng --> sc{"nearest provider above has this engine?"}
  sc -->|"yes"| inh["inherit its scope"]
  sc -->|"no"| none["no scope: this one is outermost for its cache"]
  inh --> nest{"scope exists and isRoot is false?"}
  none --> nest
  nest -->|"yes"| wrap["nested: renders a wrapper element with its classes"]
  nest -->|"no"| bare["renders only the slot"]
  setup --> giv["given = resolveThemeInput(theme, theme above or base, engine.guardTheme): a function gets it guarded with the checks"]
  giv --> adopt["engine.adoptTheme(given): the first provider gives the token shape"]
  giv --> mer["merged = mergeTheme(outer, given)"]
  mer --> prov["provide engine, theme, view, scope, nested"]
  giv --> nst["nested = mergeTheme(nested above, given) when nested, else the nested above"]
  nst --> prov
  none --> root{"isRoot is false?"}
  root -->|"yes"| decl["declareRoot(merged, colorScheme) now and when either changes"]
  decl --> ctx{"a server render context (ssrContextKey)?"}
  ctx -->|"yes"| rec["recordRenderedRoot(context, id): the page's extraction finds its root by id"]
  root -->|"no"| skip["no rule, no element: the app uses themeClass"]
```

The wrapper's classes (`createScopeClassName` of the core, `packages/core/src/engine/styleParts.ts`) are the class of the theme as given, the class of `nested`, the themes of the nested
providers above it and its own merged (dropped when the first already starts with it, as it does directly
under the outermost provider), and the scope class (`display: contents`).

## The data

`ThemeKeys<T>` is seven injection keys (the seventh, `rendered`, is what a provider that hydrated under a
switch kept, `hydratedTheme.md`; the sixth, `set`, is the theme set of the nearest provider that has `themes`): `theme` and `view` (a `ComputedRef<T>` each), `scope`
(`ComputedRef<ThemeScopeValue | null>`, with `{ as, className }`), `nested` (`ComputedRef<T | undefined>`:
undefined under the outermost provider, read only from a provider of the same engine) and `engine`. `scope` is `null` under the
outermost provider and absent with no provider at all.

## Theme sets and switches

With `themes` the provider holds a switch when it is the outermost one (the page's, key `PAGE_SWITCH_KEY`) or has a `switchKey`; otherwise it follows the switch above through CSS only.

```mermaid
flowchart TD
  sets["themes given"] --> held{"outermost, or switchKey?"}
  held -->|no| follow["follower: class with :not attribute and scope rules, no store"]
  held -->|yes| ctl{"theme is a name?"}
  ctl -->|yes| name["current = that name; the store is ignored"]
  ctl -->|no| mount["onMounted: register with the store, adopt the stored choice (with a named default, the attribute), subscribe"]
  mount --> cur["current = the store's readChosen(key), 'system' while following, undefined until mounted or with nothing chosen"]
  cur --> device["while 'system': watch the device's scheme"]
  name --> shown["shown = readShownName(current, isDeviceDark)"]
  cur --> shown
  device --> shown
  shown --> theme["useTheme reads mergedByName of shown; the view stays the default's"]
  cur --> attr{"nested?"}
  attr -->|yes| wrap["wrapper attribute = readSwitchAttribute, script first, data-allow-mismatch"]
  attr -->|no| html["watch: write the chosen name on html, else the default; for 'system' remove it (system default) or write system"]
```

- The server and the first client render use `current` undefined, or, with `choices`, the choice of the request
  (`themeChoices.md`), so the markup is the server's. A part that hydrates after the provider has mounted (a
  lazy component, an `async setup` under `Suspense`) reads the same through `useTheme`, `useThemeClass` and
  `ThemeScope`, then the current theme once mounted (`hydratedTheme.md`). `stored` starts from it and `startSwitch` overwrites it
  with what the store holds, also with nothing, in `onMounted`, before the paint. The script sets the stored
  name on the wrapper before hydration, and `data-allow-mismatch="attribute"` (Vue 3.5) keeps that out of the warnings.
- A switch's class has a rule for each name with every variable that is not the same in all names and in every state
  of the provider above (`inherited`: the themes of the set above, or its theme).
- There is no `mode`: an area that stays on one name is a follower whose themes give that one theme for every name.

## What it guarantees

- The outermost provider renders no element; its theme is declared on `:root`, in `setup` and again when the
  merged theme or the color scheme changes.
- A nested provider renders its wrapper (`as`, default `div`) with the attributes of the component merged in
  (`inheritAttrs` is false, so the wrapper gets them once).
- With `isRoot` nothing is rendered or written.
- Whether a provider is outermost and the `isRoot` flag are read once, in `setup`. The string `theme` of a
  provider with `themes` is not: it is a computed, and when it changes `startSwitch` takes the old
  registration back and registers the new name (when the prop goes, the stored choice or the attribute is
  taken as on mount, as in React).
- A provider of another engine (under a `CacheProvider` that changes the engine) starts its own scope and is
  outermost for its cache.
- `ThemeScope` renders the wrapper of the nearest nested provider again around its slot (for a teleport);
  with none it renders the slot alone. `useThemeClass` is the same class string, reactive.
- The theme a provider gives the engine through `adoptTheme` is not a base theme: code with no provider above
  never reads it (the comment says so).

## Decisions

- The view is a separate computed over the merged theme. The comment on `ThemeKeys` says the view is the same
  object while only the values of variables change; that is what `engine.createThemeView` gives.
- The wrapper carries the class of the nested themes merged as well, for use where it is not inside the
  wrappers above it. It leaves out the theme of the outermost provider, which is on `:root` or on the class
  of `<html>`, so a switch of that class reaches the tokens that no nested provider changes. The real theme
  (`theme`, `view`) is still the whole merged one.
- `createSetWrapper` makes the wrapper of a nested provider with `themes`, and `startSwitch` registers the
  switch of a mounted provider (with its `controlled` name, so `useSwitchTheme` shows what the provider shows; a watcher on that name registers again when it changes) and returns what undoes it; the key comes from `readSwitchKey` of the core.

## Limits

- A client-only mount restores the stored choice before the first paint without a layout-phase hook: `startSwitch` runs in `onMounted` and takes the stored name into `stored`, and the watcher on `current` writes `<html>` at once; the re-render that `stored` causes is a job of the same microtask checkpoint, so it too is before the paint. `setup` and the first render keep `undefined`, which is what keeps a hydration equal to the server's HTML.
- `isNested` is fixed in `setup`: a later change of `isRoot` does not turn a nested provider into a rooted one.
- With `isRoot` and the class of the theme on an ancestor other than `<html>`, a provider in teleported
  content outside that ancestor does not see the root theme: neither `:root` nor its wrapper declares it.

## Themes (a set)

`theme` is no longer a required prop: with `themes` the provider reads the set once in `setup` (`readThemeSet`)
and does what the React provider does, with the whole theme of each name in a computed value and the set in
the `set` key. Neither `theme` nor `themes` is a `TypeError`. The wrapper of a provider that stays on a name has
the attribute, and `ThemeScope` repeats it.

A follower given no `defaultTheme` takes the default of the set above (`inject(keys.set)`), which `readThemeSet` checks; the outermost provider given none has the implicit one, and one with a `switchKey` needs its own. `followDevice` keeps `isDeviceDark` while the switch shows `'system'`, and `writePageAttribute` writes or removes the attribute of the page.
On a server render Vue gives each render a context object (`renderToString(app, context)`, read here with `inject(ssrContextKey)`). The outermost provider records the id of the root it declared in it (`recordRenderedRoot` of the core), and `extractPageStyles(cache, html, { context })` holds exactly those roots: Vue renders no style element that would name the root in the markup, so pages rendered one after the other on one engine, with different outermost providers, each get their own. The root is declared as the app's, not `isRendered`, so without the context nothing changes: the root declared last is in every page. Only the first declaration of `setup` is recorded; a later change of the theme is a client matter.

The outermost provider declares its set in `setup` (`engine.declareRootSet`, which also tells the cache the set for the
conditions `when(name)` and `whenScheme()`), before its children render, so no other call is needed.
