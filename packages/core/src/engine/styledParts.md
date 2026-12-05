# styledParts.ts

## What it does

What a web binding's `styled(tag, options)(...styles)` prepares before it makes the component, and the
small steps after it that every binding repeats.

- `prepareStyled(engine, tag, options, styles)` gives the tag that is finally rendered (`baseTag`), the
  filter of props (`shouldForward`), the `mapProps` it composes and the `target` it inherits from a styled component it wraps, the
  styler of the engine, `readStyler(local)` (the styler of the engine over another cache, made on first
  use), and the statics that styling the component again reads.
- `forwardProps(props, filter, isReplaced, classKey)` is the loop that picks the props the element is given.
- `addTarget(className, target)` puts the `target` after the class.
- `composeMapProps(outer, inner)` is the `mapProps` of a component that wraps one: the component's own runs
  first, then the inner one's, on what the outer gave. Neither is undefined, one is that function itself.
- `joinTargets(inner, own)` and `isStyledTag(tag)` are what `prepareStyled` and `lazyComponent.ts` both read.

## Why it exists

`packages/react/src/styled/styledParts.ts` and `packages/vue/src/styled.ts` each worked out `inner`,
`baseTag`, `shouldForward`, `target` and the styler, kept the styler of each cache in a map, joined the
target, and looped over the props the same way. `lazyComponent.ts` wrote the statics a third time for the
stand-in of a styled component. The element and the props of a render are the binding's, because they
differ (a hook in React, attributes and a ref in Vue, a native component in React Native); what leads up to
them is here.

## The logic

```mermaid
flowchart TD
  prep["prepareStyled(engine, tag, options, styles)"] --> inner{"isStyledTag(tag)?"}
  inner -->|yes| take["its _tag, _shouldForwardProp, _target and _styles"]
  inner -->|no| own["the tag and the options as given"]
  take --> parts["baseTag, shouldForward, target = joinTargets(inner, own)"]
  own --> parts
  take --> mp["mapProps = composeMapProps(options.mapProps, inner._mapProps)"]
  own --> mp
  mp --> parts
  parts --> styler["styler = engine.createStyler(options, styles, inner styles)"]
  styler --> other["readStyler(local): the styler for the engine over another cache"]
  other --> same{"local is the engine?"}
  same -->|yes| styler
  same -->|no| memo["made once, kept by engine"]
  styler --> statics["statics: _styles, _tag, _shouldForwardProp, _target, _mapProps, toString"]
  render["a render, in the binding"] --> fp["forwardProps(props, filter, isReplaced, classKey)"]
  render --> at["addTarget(class, target)"]
```

## What it guarantees

- A styled component wrapping another keeps its tag and its filter unless it is given its own, and the
  targets are joined inner first.
- `mapProps` is the one thing that is composed and not replaced: the outer component's runs first, then the
  inner one's (the order of a component that wraps the inner one and renders it, and the order React Native
  has because it does not flatten). The composition is made once, when the component is defined, so a
  render calls one function or none.
- The styler for another cache is made once for each engine over it (`withCache` gives the same engine for
  the same cache), and the styler of the engine itself is the one made first.
- `forwardProps` leaves out `theme`, `style`, the class attribute it was told and, where `isReplaced`,
  `as`; of the rest it lets through what `filter` does.

## Decisions

- Whether `as` replaces the base, and the filter of an element, are not here: React replaces a component
  whose filter keeps `as` off, Vue only a string tag, and the default filter of a string tag is React's.
  `isReplaced` is the binding's to work out.
- Where `mapProps` runs is the binding's: it must be the first thing a render does, before the styles read the
  props, so the preparation only gives the composed function and the binding calls it.
- `isStyledTag` is generic in the tag, so the `_tag` of a styled component has the type of the tag a binding
  takes.

## Limits

- React Native's `styled` has no styler, no inner component, no `target` and no `_mapProps`: it does not
  flatten, so each styled component runs its own `mapProps` as the inner one renders, and it does not use
  this file.
