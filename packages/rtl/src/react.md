# react.ts

## What it does

The entry `@umber-style/rtl/react`: `Direction` (`reactDirection.ts`) and its props `DirectionProps`.
`react` and `@umber-style/react` are optional peers of the package: only an app that imports this entry needs
them.

## Why it exists

The component of a direction depends on a framework, and the root entry (`rtl()`, `dir()`) must not: each
framework has a subpath of its own, as `@umber-style/is-prop-valid` has.

## The logic

```mermaid
flowchart LR
  entry["@umber-style/rtl/react"] --> direction["Direction: a div with dir and a class of display: contents"]
  direction --> binding["@umber-style/react: the client build, or the server build under react-server"]
```

## Limits

- One entry for both builds of React: `Direction` has no hook, so the `react-server` condition needs no file of
  its own; the binding it imports picks its build by that condition.
