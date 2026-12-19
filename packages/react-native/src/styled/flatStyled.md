# flatStyled.ts

## What it does

Holds what makes `styled(StyledX)(...)` one component on React Native, as it is on the web, and the rule of
`as`. A module `WeakMap` maps each styled component (and the stand-in of the default style) to its parts:
`{ base, styles, options }`, the component at the end of the chain, the styles in order, and the options in
effect. `flattenStyled(tag, options)` is what `styled` starts from: the parts of the tag when it is registered,
else the tag itself. `registerStyled(component, parts)` records a finished component. `isReplaced` and
`assertNativeAs` are the two halves of the `as` rule.

## Why it exists

Two elements, the outer passing `as` down to the inner one, made two filters run in sequence, threw away the
inner styles when `as` replaced the inner component, and hid the inner `Pressable` from the outer component, so
a wrapper's `pressed` parts never followed the press. The web already flattens (`prepareStyledParts` of the
core: `_tag`, `_styles`, `_shouldForwardProp`, `_mapProps`); this does the same with the same
`composeMapProps`, so the two bindings answer alike.

## The logic

```mermaid
flowchart TD
  start["styled(tag, options)"] --> reg{"tag registered?"}
  reg -->|"yes"| merge["base of the tag; its styles first; options: name, filter (the outer's, else the tag's), mapProps composed outer first"]
  reg -->|"no"| own["the tag itself, no styles, the options as given"]
  merge --> done["styles: the inner ones, then the new ones"]
  own --> done
  done --> made["the component is made over the base and registered with its parts"]
  made --> render["a render with props.as"]
  render --> rep{"isReplaced: the base is a built-in component of the platform, or the filter rejects as?"}
  rep -->|"no"| fwd["as is forwarded like any prop"]
  rep -->|"yes"| str{"as is a string?"}
  str -->|"yes"| err["TypeError naming the component and the tag"]
  str -->|"no"| swap["as is rendered in place of the base, and is not forwarded"]
```

## What it guarantees

- A styled component over a styled one has the base of the end of the chain, so `as`, the pressable check
  and the filter all see that base.
- The styles are the inner ones first, then the outer ones: the same order the web's class has.
- The filter in effect is the outer one's, else the inner one's; the `mapProps` of the two run outer first,
  then inner (`composeMapProps` of the core).
- The set of built-in components is read on the first render that is given `as`, and kept: importing the
  binding loads none of them early.

## Decisions

- Flatten, as the web does. Rejected: keeping two elements and passing `as` down (two filters in sequence,
  the inner styles lost under `as`), and mapping tag strings to components (a hidden table).
- `isReplaced` compares by identity with the components `@umber-style/is-prop-valid/react-native` covers
  (`readPlatformElements` of `../native/platform.ts`). A component of the app has the default filter of a
  component, which forwards everything, so `as` is a prop of it unless its filter says otherwise; that is the
  web's rule for a component that is not a string tag.
- A string in `as` throws only where `as` replaces: where it is forwarded, the component that takes it
  decides what it means.
- The stand-in of the default style is registered with its parts at definition, with no engine, so a
  wrapper defined before `configure` flattens; the real component is made later over the base.
