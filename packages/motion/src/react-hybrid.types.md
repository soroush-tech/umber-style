# react-hybrid.types.ts

## What it does

The types of the entry `@umber-style/motion/react-hybrid`, and nothing else: no runtime. The `types`
condition of the export points here for both platforms, so a source for the web and React Native compiles
once against one declaration, and the implementation each platform loads (`react-hybrid.ts`,
`react-hybrid-native.ts`) is checked against it by the type assertions of their tests.

## The model

- **The rule of the entry: only what works on both platforms.** Every shape is the part that the two
  entries (`react.ts`, `react-native.ts`) have in common, or a new shape both adapters can give.
- **A value is `get()` and `set()`.** `HybridValue` extends `SharedStyleValue` of the core (the type a
  shared style takes as a property value), so a hybrid value goes straight into a style written for both
  platforms. There is no `.value`, `jump` or `on`: the shared value of the animation library has the first
  and not the others, the style value of the web the others and not the first, and a type that says
  neither keeps a source from reaching for what one platform lacks. `HybridReadonlyValue` is the same
  without `set`, for what is worked out.
- **Opaque props.** `ref`, `onScroll`, the `layout` of `useLayoutTransition` (none on the web) and the props of `useInView` are objects a source spreads or assigns
  and never reads: their types say what they are given to (`HybridRef`, `HybridScrollHandler` accept what
  an element takes), not what they hold. The `layout` of `useLayoutTransition` is the named
  `HybridLayoutTransition`, declared in `react-hybrid-layout.ts` with no member a source can use.
- **The core's types it names are re-exported** (`SharedPercent`, `SharedStyleValue`, and the three that
  `react.ts` re-exports), so a library that depends on this package alone can name them (#108).
- **Declared, not implemented.** The hooks are `export declare function`: this file compiles to no code.

```mermaid
flowchart LR
  types["react-hybrid.types.ts"] -->|types condition| source["a shared source"]
  web["react-hybrid.ts"] -.->|checked against| types
  native["react-hybrid-native.ts"] -.->|checked against| types
  source -->|default condition| web
  source -->|react-native condition| native
```

## Decisions

- `useMotionValue` takes a number or a percentage as text, with no `unit` and no `cache`: a unit is a
  percentage as text, and the web picks its cache as `react.ts` does.
- `useSpringValue` takes all three of `stiffness`, `damping` and `mass`: both platforms need them; `restDelta`
  and `restSpeed` are the web's.
- `useInView`'s `margin` is a number of pixels: CSS text is not the same on React Native.
- `useAnimate` is the value form only: the element form of the web's `animate` is not on React Native.
