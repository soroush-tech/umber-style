# styled.ts

## What it does

`createStyled(engine, useThemeView)` returns `styled` for Vue, with the tag shorthands (`styled.div`).
`styled(tag, options)(...styles)` makes a functional component that renders the tag, or another component,
with one class that the engine builds from the styles, the `style` attribute and the `class` attribute.

## Why it exists

A styled component must turn styles into one class, keep working when it is wrapped, work under a
`CacheProvider`, and in the browser let a class go when no element uses it any more. The engine builds
classes (`createStyler`); this file adapts that to Vue's rendering: attributes, slots, refs. `createStyle.ts`
is the only importer.

## The logic

```mermaid
flowchart TD
  def["styled(tag, options)(...styles)"] --> st["styler = engine.createStyler(options, styles, styles of the wrapped component)"]
  render["render of the component"] --> map["attrs = mapProps(attrs), when there is one"]
  map --> cache["injectCache"]
  cache --> loc{"CacheProvider above?"}
  loc -->|"no"| s1["the engine's styler"]
  loc -->|"yes"| s2["styler of the engine over that cache, made once for each engine"]
  s1 --> extra["extra: flattenStyle(style, findEntry, cache of the component) and the class attribute"]
  s2 --> extra
  extra --> handle["a handle, alone or merged by its key: useStyle(sheet)[key] of this render"]
  extra --> dyn{"styler is dynamic?"}
  dyn -->|"yes"| view["theme view from useThemeView"]
  dyn -->|"no"| nov["no theme read"]
  view --> doc{"browser and a style attribute?"}
  nov --> doc
  doc -->|"yes"| held["getHeldClass: a class and a hold function"]
  doc -->|"no"| plain["getClassName"]
  held --> cls["className, plus the target class"]
  plain --> cls
  cls --> el["element: as replaces a string tag, or a component when the filter rejects as"]
  el --> fwd["forward attributes, set class, set ref when holding"]
  fwd --> out["h(element, forwarded, slots)"]
```

## Live values

In the browser, `readLiveNames(cache, className)` (the core's `liveClass.ts`) gives the live values that the
classes of the element read. For a tag the element is given a function ref (`createElementRef`, the one that
holds the class as well) that attaches it to them, and detaches it before the next render attaches it to the
values of that render, and on unmount; for a component being rendered the same ref gets its instance (the root element of a functional component),
and the ref attaches its `$el` only if that is a DOM element that takes a style and carries a class of the
element (the ones that read a name); otherwise the values are rooted (their rule on `:root` is kept in step). The variable is written from script after mount, never as a `style` attribute of the
markup, and the server does nothing of this. The value is declared in `onBeforeMount` (`useStyleValue.ts`),
so that it is declared before the refs of the elements below are set.

## The data

A styled component is a function with static members (`StyledStatics`): `_styles` (every style, those of a
wrapped component first), `_tag`, `_shouldForwardProp`, `_target`, `_mapProps` and `toString`, the component as a
selector (`${Button}:hover &`). Styling a styled component again flattens into one element: the inner
component's tag and styles are used, not nested.

## What it guarantees

- `mapProps` runs first in the render, on the attributes the component received, and everything after it (the
  `style` and `class` attributes, the function styles, `as`, the filter, the forwarded attributes) reads what it
  returned. It composes with the one of a wrapped component, the component's own first, once, when it is
  defined; with none a render does one check of an undefined constant.
- Everything in the `style` attribute (entries and plain objects) joins the one class, after the styles; no
  `style` attribute is ever rendered. A string in `style` is an error (the comment in the code says so; the
  check is in the core's `flattenStyle`, which this file does not show).
- `flattenStyle` is given the cache the component writes to: a handle of a sheet made from a function of
  the theme is resolved with the theme of the render, alone or merged by Vue into one object, where it is
  found again by its key (`findEntry` is given, so nothing is taken for what a server component passed:
  `packages/core/src/sheet/sheetEntry.md`).
- The rule is the React binding's. `as` replaces the base when it is a string tag, or when it is a
  component and a given `shouldForwardProp` rejects `as`; a component with no filter, or a filter that
  keeps `as`, is always rendered and is given `as`. When replaced, `as` is consumed and the element is
  `as` or the base, whether a tag or another component.
- `theme`, `class` and `style` are never forwarded; other attributes go through a given
  `shouldForwardProp` whatever the element is, a component included (Vue has no default filter, so with
  none every attribute goes). This used to apply to a string tag only; the two bindings now agree.
- A `target` class is added after the engine's classes, and the wrapper keeps the wrapped one's.
- In the browser an element given a plain object in `style` holds that class (`ref` with a release function)
  so the class is removed when no element uses it; a server render keeps every class.
- `inheritAttrs` is false: attributes are forwarded once, by hand.
- The component is typed with `style` as a `StyleProp` and every other attribute `unknown`
  (`StyledComponent` in `types.ts`); the run-time code is the same as before: a string in `style` still
  throws.

## Decisions

- Functional component, with the engine's styler doing the work: nothing is cached in the component.
- A styler for another cache is made on first use, by engine, in a `WeakMap`.
- The held class is released after the new one is held (`createHoldRef`), so an element never has none.

## Limits

- Holding applies only when there is a `style` attribute; a class from fixed styles is never released.
