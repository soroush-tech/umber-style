# react-hybrid-layout.ts

Entry: `@umber-style/motion/react-hybrid/layout`, the default condition (the web). Under the
`react-native` condition the subpath is `nativeLayout.ts`, and its types are this file's on both.

## What it does

`useLayoutTransition` of the web: one frozen empty object. A size that pushes content animates by the
`transition` of its style there, so there is nothing to put on the element, and the options are not read.

## Why it exists

The other hooks of `@umber-style/motion/react-hybrid` import the animation library on React Native, at
load. A library that needs only the layout transition imports it from here, and an app without
`react-native-reanimated` still bundles. `react-hybrid.ts` re-exports the web hook from this file.

It declares `HybridLayoutTransition` (the opaque type of `layout`: a shared source spreads it and never
reads it), `HybridLayoutTransitionOptions` and `HybridLayoutTransitionProps`, which
`react-hybrid.types.ts` takes from here, so that the declarations of this subpath name nothing of the core.
The option `prop` names the returned prop (#316), and the props type follows the name; the web returns
nothing under any name.

It has no `'use client'` directive: it calls no hook of React.

```mermaid
flowchart LR
  source["shared source: motion/react-hybrid/layout"] --> platform{"condition?"}
  platform -->|"default"| web["this file: one frozen {}"]
  platform -->|"react-native"| native["nativeLayout.ts: the driver's transition, or {}"]
```
