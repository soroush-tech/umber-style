# defaultStyled.ts

Build: both (it imports types of React only, and the core's helpers; `serverGuard.test.ts` lists it among the files the server build reaches).

## What it does

`createDefaultStyled(readStyled, readVersion)` makes the `styled` of a default style, of either build.
`styled(tag, options)(...styles)` (and the tag shorthands, `styled.div`, and a template) returns a stand-in
component and calls nothing of the engine.

## Why it exists

A module that defines a component must not bind the default style: `configure` runs later (in the theme
module) and a bundler may load the component modules first. The stand-in makes the real component
(`readStyled()(tag, options)(...styles)`, the engine's own `styled`) when it first renders, and the real one
does all the work: this file adds no behaviour of its own to a component.

## The logic

```mermaid
flowchart TD
  def["styled(tag, options)(...args)"] --> lazy["createLazyStyled of the core: a stand-in, the target of the options"]
  render["the stand-in renders"] --> real{"real component made for this version?"}
  real -->|no| make["readStyled()(tag, options)(...args)"]
  real -->|yes| callIt["call it with the props: its hooks are the stand-in's"]
  make --> callIt
  statics["_styles, _tag, _shouldForwardProp, _target read"] --> make
  selector["toString"] --> target{"options.target?"}
  target -->|yes| own["the selector of the target, no engine"]
  target -->|no| make
```

## The data

The stand-in is a function with four getters (`_styles`, `_tag`, `_shouldForwardProp`, `_target`, enumerable,
which `withTheme` and `withStyle` copy as getters) and its own `toString`. `readVersion` is the count of times
the default style was bound again; the real component is made again when it changed (development: a hot
reload of the setup module).

## What it guarantees

- Nothing is read or made until the component renders, a static is read, or a selector without a `target` is
  read.
- The tree has no level more than a component made by the engine's own `styled`: the stand-in calls the real
  function inside its render.
- `styled(Card)` of a stand-in reads `Card`'s statics when the outer one is made, at its first render, when
  the style is bound anyway.

## Decisions

- The stand-in is not a wrapper element that renders the real component with `createElement`: that adds a
  component to every tree and adds a component level to every tree, which `useId` reads (`styled.ts`).

## Limits

- A component selector of a component with no `target`, and code that reads the statics at module level,
  bind the default style.
