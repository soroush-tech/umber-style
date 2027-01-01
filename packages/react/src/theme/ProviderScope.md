# ProviderScope.tsx

Build: client (`'use client'`). The server build reaches `ProviderScope` by reference, from
`ThemeProvider.server.ts`. The marks, the contexts, the registry of prefixes and `completeTheme` are in
`providerState.ts` (`providerState.md`), which the client build imports, so the client entry does not carry
this component (#187); this file re-exports them.

## What it does

It holds what every provider shares: the marks (which provider is above, for each engine), the theme
contexts of one prefix, the registry of styles by prefix, the themes given with no base theme under them
(`completeTheme`), and the functions that write the text of a root rule and of a theme class from plain data. It also defines `ProviderScope`, the component that is the browser
part of a server-build `ThemeProvider`: it decides in the tree whether it is nested or outermost, renders the
style elements and the wrapper, and fills the contexts below it.

## Why it exists

A server component cannot see the providers above it, and a server render of one segment of a page (a
client-side navigation) does not render the layouts above it. So the server build decides nothing; it hands
this component the theme and the data of both outcomes, and this component decides as the tree renders, the
same way on the server (first HTML) and in the browser. The marks and contexts are in this file because the
client `ThemeProvider.tsx`, `ThemeValue.tsx`, `../style/defaultStyle.ts` and `../style/createStyle.ts` must read the same ones.

## The logic

```mermaid
flowchart TD
  props["prefix, given theme, theme data"] --> marks["use(MarksContext), above = marks.get(prefix)"]
  marks --> hasTheme{"theme data given?"}
  hasTheme -->|no, isRoot| passScope["scope = scope of above, or null; no rules"]
  hasTheme -->|yes| nested{"above exists, or theme partial with no base?"}
  nested -->|yes| nestedOut["wrapper + style of the theme class + its other classes"]
  nested -->|no| rootOut["style of the root rule on :root, no element"]
  nestedOut --> mark["addMark(prefix, scope, nested)"]
  rootOut --> mark
  passScope --> mark
  mark --> outerTheme["outer = completeTheme(ThemeContext, holder, prefix) or holder base"]
  outerTheme --> based{"outer defined, and not marked unbased?"}
  based -->|yes| merge["merged = mergeCrossed(outer, given): the hidden members of outer only where the raw values are the same"]
  based -->|no| unbasedTheme["merged = a copy of mergeTheme(outer, given), marked unbased"]
  merge --> ctx["ThemeContext = merged, ViewContext = undefined"]
  unbasedTheme --> ctx
  reader["a reader: useTheme, useThemeView, a client ThemeProvider"] --> complete{"completeTheme(theme, its engine, prefix): theme marked unbased?"}
  complete -->|yes| over["mergeCrossed(its base, theme)"]
  complete -->|no| same["the theme itself"]
  rootOut --> keep["layout effect: keepRootRule"]
  ctx --> inline{"ScopeTheme.isInline?"}
  inline -->|no| hoisted["style href precedence elements of the list"]
  inline -->|yes| nonceStyles["one NonceStyles with the list"]
  hoisted --> out["Fragment: the style, then wrapper or content"]
  nonceStyles --> out
```

`outer` is the `ThemeContext` of the prefix, else the base theme of the `holder` (the engine of the client
build, once one exists). The holder is set when the first style of the client build of the prefix is
loaded, and a provider can render before that: on the first request of a server, at hydration (React
renders the provider before the module of a client component below it is evaluated), and when a
client-side navigation brings a page whose client components load that style. With no theme above and no
holder, the theme it gives is a copy of the given theme, marked in a shared `WeakSet`
(`react.unbased-themes@1`): it has no base theme under it. A nested provider over a marked theme marks
its own too, unless the holder has appeared since, in which case `completeTheme` merges the base under the
marked theme first. Every reader of the client build completes a marked theme with the base theme of its
own engine (`completeTheme`), so it reads what it would have read had the style been loaded first.

Both merges of a crossed theme over a theme of the browser (`merged` over `outer`, and `completeTheme` over
the base theme) go through `mergeCrossed` (`crossedTheme.md`): `given` is plain data, so the hidden members
of a design system's theme (helpers on `breakpoints`, made with `Object.defineProperty`) come from the theme
below it, and only where the raw values of `given` are the same as there. Where one differs, the member of
the theme below is taken with its enumerable members only, with a development warning that names the path,
both values and the fix (#81).

In the render of a hydration it reads the mark, the theme and the set above as the server rendered them,
and it keeps what it gives at its first render for what hydrates below it later (`hydratedContext.md`, #424).

## The data

- `ProviderMarks`: a `Map` from a key (the cache prefix, or a `Cache` when a `CacheProvider` gave another)
  to `{ scope, nested, rendered }`, where `rendered` is the `scope` and `nested` of its provider's first render,
  `scope` is `{ as, className }` of the nearest nested wrapper, or `null`,
  and `nested` the themes of the nested providers down to the nearest one, merged (undefined when none is
  above). A nested `ProviderScope` adds its given theme to the `nested` above, the outermost one adds
  nothing, and one with no rules (`isRoot`) passes the one above on. It makes no class of it: a nested
  provider of the client build below reads it for the class of the nested themes merged.
- `PrefixStyle`: `{ contexts, holder? }`, one for each prefix, in `readPrefixStyle`'s map. The holder is a
  `CrossingHolder`: `{ givenTheme, tokenOptions }`, the engine of the first style of the client build of the
  prefix (or the default style's getters), whose token options say which values of a crossed theme are raw.
- The unbased themes: a `WeakSet` of the theme objects a `ProviderScope` gave its `ThemeContext` with no
  base theme under them. `mergeTheme` keeps each merge of a pair of objects, so `completeTheme` gives the
  same object for the same theme and base each time, and the view the engine keeps for it is reused.
- `ScopeTheme`: everything the server build computed for either outcome: `as`, `className`, `classId`,
  `rootId`, `layerOrder`, `tokens` (the token options of the engine and the `$modes` of its base theme, `SentTokens`), `properties`, `isWhole`, optional `base`, `styles`, the optional `nonce`
  (the cache's, or the request's in inline mode), which every style element rendered here carries as its
  `nonce` prop, and `isInline`: the request had a nonce (from a source or the cache), so the style texts go to
  `NonceStyles`.
- A style element as data is a `StyleText`: `{ href, text }`.

## What it guarantees

- The marks and prefix registry are shared by every copy of the binding (`readSharedState` keys
  `react.marks@1` and `react.prefix-styles@1`), so a provider of one copy is seen by a style of another.
- The marks context is made on first use, and no React API is called when the module loads, so loading it
  under the server build of React works.
- `ViewContext` is set to `undefined` below this component, so what reads it builds the view from
  `ThemeContext`.
- A client component below reads the theme merged over the base theme of its style whether or not that
  style was loaded when the provider rendered: its class is the same on the first request of a server, on
  a later one, at hydration and after a client-side navigation (#71). A theme with a base under it is not
  marked, and `completeTheme` gives it back as it is: where the holder was there when the provider
  rendered, nothing changes.
- A client component below reads a hidden helper of the base theme of its style (`theme.breakpoints.up`)
  when the provider's raw values are those of the base theme, whichever came first, and never a helper of a
  theme whose raw values differ. Where the theme below has no hidden member, the merge is `mergeTheme`'s, as
  before.
- `keepRootRule` skips a style element that has no sheet: one that a content security policy refused
  (its nonce is not the page's) holds no rule, and reading it threw and took the page down.
- `keepRootRule` leaves one root rule of the prefix in the style elements React keeps and in those a
  `StyleRegistry` wrote (`data-umber-registry`, found by `data-umber`), which stand for React's under a
  registry, and touches no element of the browser's cache or of a registry an app writes itself.
- The server and the browser write the same text from the same props, with the core's tokens and no engine.
  The modes of the theme cross with the theme: the `$modes` of a theme is plain data under a string key, so
  it is a part of the plain theme the provider sends, and `declareValues` reads it as the engine does, so a
  part with the mode `asIs` in the server's theme has no variable in the first HTML and none in the browser.
  A theme that the provider gives is read with the `$modes` of the base theme as well, which
  `tokens.themeModes` carries (the server's engine reads a nested theme with them): `declareValues` puts them
  under the `$modes` of the theme it walks, the theme's own entries over them, so the browser writes the text
  the server wrote. A client component below reads the same modes, which are a part of the theme it reads.
- Every style element it renders has the `nonce` of `ScopeTheme`, so under a policy that allows style
  elements by nonce React keeps their rules on the server and the browser lets in the ones it adds.
- With `isInline` it renders no `<style href precedence>` element: one `NonceStyles` with its list (the root
  rule, or the theme class and the other classes), which is a `<style nonce>` in place in the first HTML and
  writes into the head with the document's nonce in the browser (`../server/NonceStyles.md`). `keepRootRule` then
  finds the element of `rootId` that `NonceStyles` wrote, as it has `data-precedence` and `data-href`.

## Decisions

- The choice between nested and outermost is made here, not in the server build (the comment on
  `createThemeProvider` in `ThemeProvider.server.ts` gives the reason: the server cannot see the layouts).
- A provider with a partial theme and no base theme to put under it is nested, not outermost
  (`!isWhole && base === undefined`).
- `claimPrefixStyle`: the default style makes its contexts before its engine and prefix exist, so it claims
  the prefix it will have, read on demand. The `holder` it gives reads the `serverTheme` of the shared
  configuration (`pickServerTheme`) as the base theme before the engine exists, so the order of a client
  component and a server provider in the tree does not decide what the browser part of the provider merges
  over.
- The base theme is completed where it is read, not where the provider renders: the provider cannot wait
  for a module that only a component below it loads. Rejected: sending the base theme with every provider
  of the server build (it would add the base theme to the payload of every page, which today holds it only
  for the first provider of a request whose theme is partial); rendering the provider again when the
  holder appears (the first render of the component below would still be wrong). Only a marked theme is
  completed, so a theme a provider of the client build or an app put in the context is read as before.

## Limits

- `keepRootRule` matches the root rule by a pattern on `cssText` and does nothing when the element of
  `rootId` is not yet in the document.
- A marked theme is completed with the base theme of the engine of the reader. Two styles of one prefix
  with different base themes, loaded after the provider rendered, each read their own; a provider of the
  client build whose engine has no base theme, below a marked theme, gives a theme that is not marked.

## Themes (a set)

With `theme.set` the browser part makes the style elements of the set from plain data (`setStyles.ts`), checks
a `switchKey` on the outermost provider (the one error only the tree can tell), merges each name over the theme
above, and gives `SetContext` the set. A set whose `defaultTheme` the server left open (a provider given none) is completed here (`resolveScopeSet.ts`), a follower with the default and the `system` pair of `SetContext` above and the outermost one with `readImplicitDefault`: the settings, the default's plain theme (the server sent the first name's as `given`), and a class id named by the default too, since the same props under another default are other rules and a `<style href>` is told by its id. With nothing above to take it from, it is a `TypeError`. For the outermost provider with a set it also calls `holder.registerThemeSet`
(the engine of the client build, when there is one) in the render, so the conditions that the styles of the
prefix compile below it read the attribute, the schemes and the default of the page. `keepRootRule` (in `keepRootRule.ts`) knows the first block of a set in every form.

A provider that holds a switch (the page's, or a nested one with a `switchKey`) reads its name with
`useSwitchName`: the `controlled` prop (the `theme` the server provider was given), else the store. `ThemeContext`
is then the merged theme of the shown name (the device's choice while it follows the device, `useDeviceDark`); `ViewContext` stays undefined. The wrapper of a switch has the
attribute of the shown name (the default at the first render), `suppressHydrationWarning` for that attribute
only, a ref for the store to read the attribute the script set, and the inline script as its first child
(`themeSwitchScript`, with the nonce of the theme), which is there only in a server render and in the hydration of
one (`useIsServerHtml`): a provider mounted by a client-side navigation has none. Its class is made from every name's whole merged theme and the
themes the provider above can show (`createNestedSetStyles`).

The theme choices of a request are read as the client provider reads them (`useProviderChoices`,
`../choices/themeChoices.md`): from above (`StyleRegistry` of Next.js), else from the plugin of `configure`.
