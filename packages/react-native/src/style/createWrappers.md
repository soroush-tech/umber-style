# createWrappers.ts

`createStyle.ts` (`bindHolder`) and `defaultStyle.ts` call it with their `useTheme` and `useStyle`.

## What it does

`createWrappers(useTheme, useStyle)` returns `withTheme` and `withStyle`: it calls
`createComponentWrappers` of `@umber-style/core/internal` with them and React's `createElement`, as the
React binding does.

- `withTheme(Component)` renders `Component` with every prop it is given and `theme` set to `useTheme()`:
  the real theme of the nearest provider, lengths as numbers.
- `withStyle(sheet)(Component)` is the same with `styles` set to `useStyle(sheet)`: the registered style
  objects of the sheet.

The wrappers' rules (`ref` passed on, the value set over a prop of the same name, the statics kept, the
display names) are in the core's sidecar, `packages/core/src/engine/createComponentWrappers.md`.

## Why it exists

A class component cannot call a hook. The wrapper calls it for the component, so a class component gets what
`useTheme` and `useStyle` give, and follows what they follow: `useStyle` subscribes to the window and the
system color scheme for the media and `whenScheme()` keys of the sheet, and reads the providers for its
`when()` keys, so the wrapper renders the component again on a rotation or a change of the scheme. The
logic is in the core, once for both bindings; this file gives it React's `createElement`.

## The logic

```mermaid
flowchart LR
  callers["createStyle (bindHolder), defaultStyle"] --> create["createWrappers(useTheme, useStyle)"]
  create --> core["createComponentWrappers({ useTheme, useStyle, createElement of React })"]
  core --> out["withTheme, withStyle"]
  window["window or color scheme change"] --> hook["useStyle in the wrapper's render"]
  out --> hook
```

## What it guarantees

- `theme` is the object `useTheme()` returns and `styles` the entries `useStyle(sheet)` returns, the same
  objects, under nested providers and after a resize and a change of the system color scheme
  (`createWrappers.test.tsx`, which also checks `ref`, the statics and the display names on this binding).

## Limits

- The window and the color scheme were changed through the stand-ins of the tests, not on a device.
