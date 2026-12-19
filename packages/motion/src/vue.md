# vue.ts

Entry: `@umber-style/motion/vue`.

## What it does

The composables of this package for Vue, with the names of `react.ts`: `useMotionValue`, `useSpringValue`,
`useTransformValue`, `useInView`, `useToggle` and `useAnimate`. Each is called in `setup`, is thin over the
root API, and ends what it made when the component unmounts. The cache is `useCache()` of
`@umber-style/vue` (the nearest `CacheProvider`'s, else the default style's), or `options.cache`. The
variable is named from Vue's `useId` (Vue 3.5, the range this package's peer asks for), as `useStyleValue`
of the binding does. None writes a `style` attribute.

## Why it exists

Same reason as `react.ts`: a value in a component must agree between a server and a browser and must not
leak (`hosted.md` has the model).

## The logic

```mermaid
flowchart TD
  setup["a composable in setup"] --> made["useId and the cache: createHostedValue"]
  made --> mounted["onBeforeMount: mount, the rule is declared before the refs of the elements below are set"]
  mounted --> unmounted["onBeforeUnmount: unmount, value destroyed in a microtask"]
  view["useInView(target, options)"] --> watchv["watch(target, post flush, immediate)"]
  watchv --> listen["inView(element), cleaned when the element changes or the component unmounts"]
  toggle["useToggle(isOn)"] --> refs["[ref, flip, computed props]"]
  anim["useAnimate()"] --> scoped["createScopedAnimate; stopAll before unmount"]
```

## Decisions

- **Values are not refs.** They are `StyleValue`s that change a rule in place; making them reactive would
  be a render per frame, which is what they exist to avoid. `useInView` and `useToggle` return refs,
  because whether an element is in view and whether a toggle is on are what a template renders from.
- **`useInView` takes a ref or a getter**, watched after the render, so the element of a template ref is
  found once it exists, and found again if it changes.
- **`useToggle`'s props are a computed**: `v-bind="props"` or `{ ...props.value }` in a render function.
- **No `useStyleValue`-like setter function.** The value has `set`, as the root API does.

## What it guarantees

- A render on a server declares no rule and shows each value's first number (`vue.ssr.test.ts`).
- A server render and the hydration name a value alike (`vue.test.ts`).

## Limits

- `useTransformValue`'s `compute` is tracked through `get()` of values; a Vue ref it reads is not tracked.
- Peers: `vue` and `@umber-style/vue`, both optional for the package, needed by this entry.
