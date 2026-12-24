# react-hybrid-native.ts

Entry: `@umber-style/motion/react-hybrid` under the `react-native` condition.

## What it does

The React Native implementation of the hybrid hooks: each is `nativeValues.ts`, `nativeScroll.ts` or
`nativeLayout.ts` returning what it returns, typed as the hybrid shape (`react-hybrid.types.ts`). `useToggle` is the one of
`react-native.ts`. It imports nothing of the web (`useCache`, `@umber-style/react`).

## The model

- **A cast, not a conversion.** The shared value of the animation library already has `get()` and `set()`
  (Reanimated 4), the derived value has `get()`, and the scroll objects are what the types call opaque, so
  the adapters change nothing at run time. The casts are the whole file; the type assertions in its test
  check that the platform entry's declared shapes still fit the hybrid ones.
- **`useTransformValue` needs the worklets plugin.** `compute` is a worklet that reads `get()`: the same
  function the web runs as plain JavaScript.

```mermaid
flowchart LR
  hybrid["react-hybrid-native.ts"] --> values["nativeValues.ts"]
  hybrid --> scroll["nativeScroll.ts"]
  hybrid --> layout["nativeLayout.ts"]
  hybrid --> toggle["react-native.ts: useToggle"]
```
