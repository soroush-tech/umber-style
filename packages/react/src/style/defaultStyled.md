# defaultStyled.ts

Build: both (it imports types of React only, and the core's helpers; `../serverGuard.test.ts` lists it among the files the server build reaches).

## What it does

`createDefaultStyled(readStyled, readVersion)` makes the `styled` of a default style, of either build.
`styled(tag, options)(...styles)` (and the tag shorthands, `styled.div`, and a template) returns a stand-in
component and calls nothing of the engine.

## Why it exists

A module that defines a component must not bind the default style: `configure` runs later (in the theme
module) and a bundler may load the component modules first. The stand-in makes the real component
(`readStyled()(tag, options)(...styles)`, the engine's own `styled`) when it first renders, and the real one
does all the work: this file adds no behaviour of its own to a component.

`styled` is typed `Styled<ThemeRefs<Theme>>`, the web style function's view of the theme (#11); the type is the only thing that changed.

## The logic

```mermaid
flowchart TD
  def["styled(tag, options)(...args)"] --> lazy["createLazyStyled of the core: a stand-in, given tag, options and arguments"]
  render["the stand-in renders"] --> real{"real component made for this version?"}
  real -->|no| make["readStyled()(tag, options)(...args), the options read from the definition now"]
  real -->|yes| callIt["call it with the props: its hooks are the stand-in's"]
  make --> callIt
  statics["_styles, _tag, _shouldForwardProp, _target read"] --> defined["worked out from tag, options and arguments: no engine"]
  selector["toString"] --> target{"options.target?"}
  target -->|yes| own["the selector of the target, no engine"]
  target -->|no| make
```

## The data

The stand-in is a function with four getters (`_styles`, `_tag`, `_shouldForwardProp`, `_target`, enumerable,
which `withTheme` and `withStyle` copy as getters) and its own `toString`. The getters give what the
definition was given (`packages/core/src/engine/lazyComponent.md`), never the real component's. `readVersion` is the count of times
the default style was bound again; the real component is made again when it changed (development: a hot
reload of the setup module).

The options are read from the definition when the real component is made, and again when it is made for another
version. So a tool that replaced them there, to add a key of its own, finds it in the engine: this file knows no such
key, and none reaches the element.

## What it guarantees

- Nothing is read or made until the component renders or a selector without a `target` is read. A static
  is read from the definition and makes nothing, so a wrapper that copies the statics when it is defined,
  and `styled(Wrapper)` over it, leave `configure` open.
- The tree has no level more than a component made by the engine's own `styled`: the stand-in calls the real
  function inside its render.
- `styled(Card)` of a stand-in reads `Card`'s statics, which are the recorded ones, with the engine's own
  rules for them: the same values the real component would give.

## Decisions

- The stand-in is not a wrapper element that renders the real component with `createElement`: that adds a
  component to every tree and adds a component level to every tree, which `useId` reads (`../styled/styled.ts`).

## Limits

- A component selector of a component with no `target` binds the default style.
