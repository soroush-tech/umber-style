# layoutDriver.ts

## What it does

The types of the one thing `useLayoutTransition` of `@umber-style/motion` asks of the animation driver:
`layoutTransition(timing)`, which gives the library's layout transition. `AnimatedDriver` (`../types.ts`)
extends `LayoutDriver`, so the value `animated` of the entry has it, and a driver written by hand must too.

## Why it is apart

The hook imports nothing of the animation library, so the transition comes from the driver that
`configure({ animated })` or `createStyle` was given. The member needs no styling, so it is on the driver
and not on the `Motion` a styling binds: `configure` binds on first use, which can be after the hook runs.

```mermaid
flowchart LR
  option["configure({ animated })"] --> options["the stored options"]
  own["createStyle(theme, { animated })"] --> noted["layoutDriver, beside the options"]
  options --> hook["useLayoutTransition: easing as a worklet"]
  noted -->|"configure gave none"| hook
  hook --> make["driver.layoutTransition(timing)"]
```
