# styled.server.ts

Build: server (components build: no hook, no context). The client counterpart is `styled.ts`.

## What it does

`createStyled(engine, readTheme, readNonce, sendStyles)` makes `styled` for server components. The component
it returns resolves its class from its props with `prepareStyled`, and renders the style of that class
(`sendStyles` of the texts of `collectStyleTexts`, with the nonce of the request) followed by the element,
and by the component of each browser effect of its styles (`browserEffects.server.ts`, #394), one for each
element and most often none.
A function style reads the view of `readTheme()`; `styled` is typed `Styled<NoInfer<ThemeRefs<T>>>`, as in the
client build (#117).

## Why it exists

A server component has no hook, so no theme context and no cache context. The theme comes from `readTheme` (the
base theme, else the theme of the first provider of the request, else an empty one), and the rules go to the
engine's own cache. `../style/createStyle.server.ts` is the importer.

## A client component as the tag

A client reference (`$$typeof` `react.client.reference`) is all this build has of a component of a `'use client'`
module: no `_styles`, so the classes of the wrapper are of its own styles alone, and the browser, which renders
the component, only passes them through. In the `components` layer they would be in one layer with the
component's own classes, where the order of the rules decides, and the component's won (#376). So, with layers,
the classes of each render are merged by the cache into one class of the `overrides` layer, added after them
(`finishClass` of `prepareStyled`, before the `target`). The classes themselves stay: the component as a
selector (`${Wide}:hover &`) is the first of them. The layer is set by the server, which is the one side that
knows the styles, so the browser needs to know nothing. A component with a plan of a build (`findBase`) gets the
same: the cache makes its style when the merge reads it, from the styles this build has.

## The logic

```mermaid
flowchart TD
  made["styled(tag, options)(...styles)"] --> prep["prepareStyled: styler, resolve, statics"]
  prep --> render["Styled(props)"]
  render --> dyn{"styler.isDynamic?"}
  dyn -->|yes| empty{"readTheme() is the empty theme, development, not warned for this component?"}
  empty -->|yes| warnOnce["warn once: no base theme, and the two ways to give one"]
  empty -->|no| view["engine.createThemeView(readTheme())"]
  warnOnce --> view
  dyn -->|no| noview["no view"]
  view --> res["resolve(props, view)"]
  noview --> res
  res --> ref{"the tag is a client reference, the cache has layers, and there is a class?"}
  ref -->|yes| over["add one class of the overrides layer, merged from those"]
  ref -->|no| nonce
  over --> nonce{"readNonce(): the nonce of the request known?"}
  nonce -->|yes| els["sendStyles(collectStyleTexts(engine.cache, className), nonce)"]
  nonce -->|"no: a Promise"| later["a Promise of the same, once it settles"]
  els --> inline{"inline mode: a nonce in the request?"}
  inline -->|no| hoisted["style href precedence nonce elements, as in 0.6.0"]
  inline -->|yes| nonceStyles["one NonceStyles with the texts"]
  hoisted --> out["Fragment: the style, the element"]
  nonceStyles --> out
  res --> effects["findEffects: the browser effects of the styles"] --> out2["after the element, a component for each"]
  out --> out2
```

## What it guarantees

- No hook, no context: `../serverGuard.test.ts` checks it.
- Every element is sent with the style of its class, with the nonce of the request (`readNonce`,
  `../server/serverContext.ts`): the cache's, or what the source the app registered with `setNonceSource` gave for
  this request. Outside inline mode that is a `<style href precedence>` element for each text, which React
  sends once for each `href`; in a request with a nonce (from a source or the cache) it is one `NonceStyles`, which
  shows a text in place once in the request (`../server/inlineStyles.server.ts`). While a source has not
  answered, the component returns a Promise of its element, which the render awaits.
- A style with a browser effect renders its component after the element, which adds no DOM of its own.
- Looking for one writes no rule: the class of a compiled base is not read.
- Nothing is held or released: no `Hold`, and `resolve` is called without `canHold`.
- The statics are those of `styled.ts`, so a component of this build can be wrapped by `styled`.
- In development, a component whose style function would read the empty theme (no base theme given, and no
  provider of the request has rendered yet) is warned about once, before the function runs, so the warning
  is printed before the error the function throws when it reads a token of the empty theme. It names the
  component (its `label`, its `name`, the tag, or the `displayName` or name of the component it wraps) and
  the ways to give a base theme: `createStyle(theme)` or `configure({ theme })` before the first `styled`
  call, or `getEngine().setTheme(theme)` when the theme is known only later. In production nothing is said.

## Decisions

- One component for static and dynamic styles; there is no hook order to protect.
- The warning is for the empty theme, not for the lack of a base theme alone: with no base theme, the theme
  of the first provider of the request gives the view its shape, and a style function works.

## Limits

- No `CacheProvider`: the engine's cache is the only one.
- With `hasLayers: false` no class is added, and the order of the rules decides between a wrapper and the client
  component it wraps.
- The `overrides` class of a wrapper over a client component also beats what that component is given by a client
  component above it only as the order of the rules says, both being in that layer.
- The tag is what is asked, not `as`: a client reference given to `as` of a styled tag is not covered.
- The wrapper's rules are written twice, in the `components` and in the `overrides` layer.
