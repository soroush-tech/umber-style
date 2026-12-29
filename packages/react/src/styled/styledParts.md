# styledParts.ts

Build: both (no hook, no context; the server guard lists it).

## What it does

`prepareStyled(engine, tag, options, styles)` does what both `styled` builds share. It prepares the component with
`prepareStyled` of the core (`packages/core/src/engine/styledParts.ts`: the tag, the filter, the `target`, the composed `mapProps`, the `Styler` and
the statics), and returns `{ styler, resolve, statics }`. `resolve(props, theme, canHold, cache)`
gives `{ element, forwarded, className, isHeld, hold }` for one render: the element to render, the props that
reach it, the class, whether the `style` prop holds a plain object, and the hold of the class made from it.

## Why it exists

The client `styled.ts` and the server `styled.server.ts` differ in hooks and in how they send style elements,
and not in how a class and the forwarded props are decided. Keeping that in one file keeps the two builds
equal.

## The logic

```mermaid
flowchart TD
  tag["tag, options, styles"] --> inner{"tag is a styled component?"}
  inner -->|yes| flat["baseTag = its _tag; styles joined after its _styles"]
  inner -->|no| plain["baseTag = tag"]
  flat --> mapped
  plain --> mapped["mapProps: the own one, then the inner one, composed once"]
  mapped --> replaced{"as replaces the base?"}
  replaced --> styler["engine.createStyler(options, styles, inner styles)"]
  styler --> resolve["resolve(props, theme, canHold, cache)"]
  resolve --> mp{"mapProps?"}
  mp -->|yes| mapnow["props = mapProps(given), before anything else"]
  mp -->|no| keep["props = given: one undefined check"]
  mapnow --> own{"cache given?"}
  keep --> own
  own -->|yes| other["styler of engine.withCache(cache), made once"]
  own -->|no| main["the styler"]
  other --> flatten
  main --> neither{"style and className both undefined?"}
  neither -->|yes| none["no extras: one empty list for every render"]
  none --> cls
  neither -->|no| flatten["flattenStyle(style, undefined, cache or engine.cache)"]
  flatten --> handle["a handle: useStyle(sheet)[key] of this render"]
  flatten --> leftover["what a server component passed: a development warning, no CSS"]
  handle --> cls["class from props and style prop entries"]
  leftover --> cls
  cls --> plain["isHeld: a plain object among the values of style"]
  plain --> hold{"canHold and isHeld?"}
  hold -->|yes| held["getHeldClass: className + hold"]
  hold -->|no| get["getClassName"]
  held --> filter["element, filter, forward props"]
  get --> filter
```

## The data

- `StyledStatics`: `_styles`, `_tag`, `_shouldForwardProp`, `_target`, `_mapProps`, `toString` (a selector made by
  `createComponentSelector`).
- Stylers for other caches live in a `WeakMap` from an engine to a `Styler`, made on first use.

## What it guarantees

- `mapProps` is the first thing `resolve` does, on the props the component received: the function styles, `style`,
  `className`, `as`, the filter and the element all read what it returned. It is a plain function with no
  hook, which is why the server components build, which shares this file, gets it too. With none, a render
  does one check of an undefined constant; the composed function is worked out when the component is
  defined (outer first, then the one of the wrapped component), never per render.
- `as` always replaces a string tag. For a component it replaces only when `shouldForwardProp('as')` is
  false (the comment in the file); otherwise the component gets `as` as a prop.
- The props are read with `Object.keys` and each value by its key, in the order of `Object.entries`, so that
  a render makes no array of pairs.
- `theme`, `className` and `style` are never forwarded; `as` is not when it replaces the element.
- The filter is: the one given; else, for a string tag, `isPropValid` of `@umber-style/is-prop-valid/react`
  (a tag with a hyphen forwards every prop); none for a component.
- Everything in `style` (entries, plain objects) and `className` joins the one class, after the styles. No
  `style` attribute is ever rendered.
- `flattenStyle` is given the cache the component writes to (the provider's, else the engine's): a handle of
  a sheet made from a function of the theme is resolved there with the theme of this render. With that
  cache and no `findEntry`, what an entry or a handle becomes when a server component passes it to a
  client component (an object of one `--umber-entry-` or `--umber-themed-` key, with no CSS) is warned
  about in development, with the prefix of the cache (`packages/core/src/sheet/sheetEntry.md`). A component given neither does no
  more than before: one check of each value.
- `target` classes of wrapped components and of this one are joined and added after the engine's classes.
- `finishClass`, when given, replaces the class of the render before the `target` is added: the server build's,
  for a wrapper of a client component (`styled.server.md`). `baseTag`, which it asks about, is returned too.
- `forwarded.className` is `undefined` when empty.
- `isHeld` depends on the props only, so a server and the browser agree on it: `styled.ts` renders a place
  after the element on both sides when it is true (the browser's `Hold`, `null` on a server). A plain object
  is an object that is not a sheet entry, the same test as `getHeldClass` of the core.
- `styled.ts` reads the `_tag` of a styled element below an element with `isStyledTag` of the core, to know whether
  a component is below it.

## Decisions

- Wrapping a styled component flattens: the new component has the base tag and the styles of both.
- The styler over another cache is made lazily, for a component used under a `CacheProvider`.

## Limits

- A custom element receives every prop, valid or not (the hyphen rule).
