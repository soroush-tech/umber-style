# ThemeProvider.tsx

Build: client (`'use client'`).

## What it does

`createThemeProvider({ engine, contexts, hasServerStyleElements, getServerStyle })` makes the web
`ThemeProvider` of the client
build. It merges the theme it is given over the theme above, gives the merged theme and its view to the
contexts, and either declares the theme on `:root` (outermost), renders a wrapper with theme classes
(nested), or renders nothing of its own (`isRoot`).

## Why it exists

Components below need the real theme (`useTheme`), the view that function styles read, and a theme class
that scopes the variables. This file decides which of the three roles a provider has and writes the rules
for it. `../style/createStyle.ts` is the importer. The server-build counterpart is `ThemeProvider.server.ts`, and
both read the same marks from `ProviderScope.tsx`.

## The logic

```mermaid
flowchart TD
  props["theme, colorScheme, className, as, isRoot"] --> cache["useProvidedCache(): engine over cache or base engine"]
  cache --> above["marks.get(readMarkKey)"]
  above --> role{"isRoot, or provider above?"}
  role -->|isRoot| rootRole["no element, no rule"]
  role -->|none above| outer["outermost: declareRoot in insertion effect"]
  role -->|above| nested["nested: wrapper"]
  props --> given["given = resolveThemeInput(theme, outer theme, engine.guardTheme): a function gets the theme above guarded with the checks"]
  props --> outerTheme["outer = completeTheme(useHydratedContext(ThemeContext), engine, prefix) or engine.givenTheme"]
  outerTheme --> given
  given --> adopt["engine.adoptTheme(given)"]
  adopt --> merged["merged = mergeTheme(outer, given)"]
  above --> nestedTheme["nested = mergeTheme(above.nested, given) when nested, else above.nested"]
  nestedTheme --> classes
  nested --> classes["createScopeClassName: own theme class, class of the nested themes merged (when not the own one), scope class, className"]
  merged --> contexts["Marks, Theme, View context providers"]
  classes --> contexts
  contexts --> place{"a CacheProvider, or the classic mode (no style elements, no registry)?"}
  place -->|"yes"| marked{"outermost?"}
  marked -->|"yes: Fragment"| rootMarker["a server: the marker of its root, <meta name=key-root> (the key of the cache; the engine's own prefix in the classic mode); the browser: null; then the element"]
  marked -->|no| out
  place -->|"no: no style elements"| out["element"]
  place -->|"no: style elements"| server{"getServerStyle()?"}
  server -->|undefined: the browser| empty["Fragment: null, element"]
  server -->|parts: a server| styled["Fragment: one Fragment of the stamp and the style elements, element"]
  styled --> reg{"a StyleRegistry above? (useStyleRegistry)"}
  reg -->|yes| regTexts["no style element: the registry takes the texts, the stamp stays"]
  reg -->|no| elementsOut["the style elements"]
```

## The data

- `ThemeProviderParts<T>`: the engine, its contexts, `hasServerStyleElements` (the option of the style),
  and `getServerStyle()`, which is `undefined` in the browser and `{ createStyleElements, createStamp }` for
  a server render of the client build; `createStyleElements(className, registry)` gives none under a
  `StyleRegistry`, which takes their texts.
- A wrapper is `{ as, className }`; the mark below is `{ scope: wrapper ?? above?.scope ?? null, nested }`.
- `nested` is the themes of the nested providers from the one below the outermost provider down to this
  one, merged: undefined under the outermost provider, the theme given for a nested provider directly under
  it (the same object, so its class is the own class), and `isRoot` passes on the one above.

## What it guarantees

- The outermost provider renders no element and changes its `:root` rule in an insertion effect, so a change
  of theme renders no styled component. With no document it declares the root during the render.
- A nested provider's wrapper carries the theme class of its own theme and the class of `nested` (every
  variable of the nested themes that the page uses), so it is right in a portal outside the wrappers
  above. It never declares the theme of the outermost provider, which is on `:root` or on the class of
  `<html>`: a switch of that class reaches the tokens that no nested provider changes.
- `useTheme()`, the contexts and the view are the whole merged theme (`merged`), as before.
- What is above (the mark, the theme, the set) is read as the server rendered it in the render of a
  hydration, and what this provider gives at its first render is kept for what hydrates below it later
  (`hydratedContext.md`, #424). So a provider or a reader in a `Suspense` boundary agrees with the HTML, then
  renders with the current theme.
- Under a `CacheProvider` it uses the engine over that cache, sends no style element, and is outermost when
  no provider of that cache is above. The outermost one declares its root `isRendered` in a server render and
  renders the marker of it, `<meta name="<key>-root" content="<root id>">` (`createRootMarkerElement`), in front of
  its content, so that the CSS of the page whose markup has the marker holds that root, and the CSS of another page
  that the same cache serves does not.
- A provider of the server build above counts: the marks are the same. Its theme is the theme above; when it
  was given with no base theme under it (it rendered before any style of the client build of the prefix was
  loaded), it is merged over the base theme of this engine first (`completeTheme`, `ProviderScope.md`).
- A server and the browser render the same tree: outside a cache provider, with `hasServerStyleElements`,
  the stamp and the style elements are one place in front of the content, and in the classic mode and under a
  cache provider the marker of the root is that place; the browser renders it as
  `null`. React's `useId` makes an id from the place of a component in the tree, and the whole app is under
  the outermost provider (`../hooks/useIdHydration.test.tsx`). The HTML is the same as before the place was added.
  Under a `CacheProvider` the outermost provider has the same place: the marker of its root on a server,
  `null` in the browser, and a hydration skips the marker (`themeProvider.hydrate.test.tsx` checks the ids of
  `useId`). A provider that is not the outermost has no such place, and a tree with no `CacheProvider` has no
  marker at all: the earlier attempt to put one in the default markup changed documented markup.

## Decisions

- The first provider calls `engine.adoptTheme(given)` so the engine learns the shape of the tokens. The
  comment says this is not a base theme: a tree with no provider never reads it.
- The class of `nested` is left out when the own class already starts with it (always directly under the
  outermost provider).
- The outermost theme is left out of `nested` (it used to be in the merged class): it reaches every
  element from `:root` or `<html>`, and declared again on a wrapper it hid a switch of the class on
  `<html>` from the tokens a nested provider did not change.
- The wrapper of a nested provider with `themes` is made by `createSetWrapper` beside the component, and the key
  of the switch it holds by `readSwitchKey` of the core, which the other bindings use too.
- The work of the component's memos is in named functions beside it: `resolveGivens` (what each name was
  given, resolved against the theme above), `mergeByName` (the whole theme of each name),
  `createSetValue` (what the set context holds) and `createSwitchScript` (the script of a provider with a
  switch). The component keeps the hooks and the order they run in. Where it sits (`readPlace`: the
  outermost provider or a nested one) and whether it holds a switch (`holdsSwitch`) are named functions
  too, so the component stays under the complexity limit of the code analysis. What comes after the
  render (the marker under a cache provider, the stamp and style elements on a server, nothing in the
  browser) is `addStyle`, made once beside the component; it reads the classes to send through a function,
  so they are worked out only where a server sends them.

## Limits

- Hooks are `use`, `useContext`, `useMemo`, `useInsertionEffect`; this file cannot be in the server build.
- With `isRoot` and the class of the theme on an ancestor other than `<html>` (a `<div>`), a provider in
  portal content outside that ancestor does not see the root theme: neither `:root` nor its wrapper
  declares it.

## Themes (a set)

With `themes` the provider reads its props through `readThemeSet` of the core (a `TypeError` for what cannot be a
set, in every build) and resolves each name's theme against the theme above. The outermost provider declares
the whole set (`engine.declareRootSet`, in the insertion effect, or in the render without a document) and the
nested one gets the class of its set (`engine.declareThemeSet`): following the page, or with a `switchKey` having a
switch of its own, whose wrapper renders the attribute of the shown name (`ThemeScopeValue.attributes`), a ref,
`suppressHydrationWarning` for that attribute and the inline script (`themeSwitchScript`, with the nonce of the cache)
as its first child. The script (and with it `suppressHydrationWarning`) is there only in a server render and in the
hydration of one (`useIsServerHtml`): a provider that the browser rendered first has neither. The shown name comes from `useSwitchName` (the `theme` prop, else the store) for the outermost
provider and one with a switch; the outermost one writes it, else the default, on `<html>`, and removes the
attribute while a `'system'` default follows the device. A follower given no `system` takes that of the set above
(`inheritedSystem`). `ThemeContext` has the theme of the shown name for such a provider (for `'system'` the choice of the
device, `useDeviceDark`), so `useTheme()` readers render again; `ViewContext` has the default's, so no styled
component does. `SetContext` has the set with the whole merged theme of each name. A follower given no `defaultTheme` takes the
default of `SetContext` above it (`readThemeSet`'s `inheritedDefault`): the page's, or a switch area's, since a
provider's own set carries the default it resolved. A provider given `theme` (an
object) takes none of these paths. A `theme` that is a name takes the paths, and controls the provider.

The outermost provider's root declaration in a server render (no document) is `isRendered` when the render names
its root in the page: it sends its style elements (the default `hasServerStyleElements`, with no cache provider and
no style registry), or it is under a cache provider, or in the classic mode (`hasServerStyleElements: false`, no style registry), where it renders the marker (the cache of the provider, or the engine's own). The element or the marker of the
root theme is then in the page's markup, and `extractPageStyles` holds the root rule in the page that has it and in no
other page that the same engine or cache renders. In the browser, in the insertion
effect, it is the app's, as before. Without them (a style registry) nothing in the markup names the root, so it is not
`isRendered` and the last one declared is in every page.

The outermost provider with a set also tells the engine the set in the render itself (`engine.registerThemeSet`),
before any child renders: the root rule is written in an insertion effect, which runs after the children, and a
style with `when(name)` or `whenScheme()` that a child compiles while it renders reads the set (the attribute,
the scheme of each name, the default) to write its rules. A style compiled before keeps its rules.

## Theme choices of a request

A provider takes no prop for them. `useProviderChoices` (`../choices/themeChoices.md`) takes them from above,
else from the plugin of `configure`, gives the choice of the switch it holds to `useSwitchName` as its server
snapshot, passes the choices to the providers and hooks below, and gives `createSwitchScript` the choices, so
that the script of a panel corrects a stale attribute.

```mermaid
flowchart LR
  source["from above, else the plugin of configure"] --> use["useProviderChoices"]
  use --> given["given: useSwitchName"]
  use --> context["context for what is below"]
  use --> script["themeSwitchScript({ ...set, choices })"]
```
