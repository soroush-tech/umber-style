# react.ts

Entry: `@umber-style/motion/react`. Starts with `'use client'`: every hook in it needs the client.

## What it does

The hooks of this package for React: `useMotionValue`, `useSpringValue`, `useTransformValue`, `useInView`,
`useToggle` and `useAnimate`. Each is thin over the root API of the package (`styleValue`, `springValue`,
`transformValue`, `inView`, `animate`) and adds what a component needs: a value made once, named from
`useId`, put in the cache the binding gives (`useCache()` of `@umber-style/react`: the nearest
`CacheProvider`'s, else the default style's), its rule declared while the component is mounted, and
everything ended when it unmounts. None writes a `style` attribute.

## Why it exists

The root API is for a module or a script. In a component the same values must agree between a server and
a browser, must not declare rules during render, and must not leak. The model is in `hosted.md`.

## The logic

```mermaid
flowchart TD
  render["a hook in render"] --> id["useId: the name, hashed"]
  render --> cachepick["useCache(), or options.cache"]
  id --> made["useState: createHostedValue, once"]
  cachepick --> made
  made --> effect["useInsertionEffect(mount)"]
  effect --> declared["the rule is declared"]
  declared --> cleanup["unmount: rule removed, value destroyed in a microtask unless mounted again"]
  view["useInView(ref, options)"] --> listen["useEffect: inView(ref.current)"]
  listen --> state["setIsInView(true) on enter, false on leave"]
  toggle["useToggle(isOn)"] --> props["[isOn, toggle, data-on or none]"]
  anim["useAnimate()"] --> scoped["createScopedAnimate once; stopAll in the cleanup of an effect"]
```

## Decisions

- **Always `useCache()`.** It is called whether or not `options.cache` is given, so the hooks of a
  component never change order.
- **The first render's arguments.** A value is made once: its first argument, its source and its compute
  function are those of the first render. `useTransformValue`'s `compute` reads values with `get()`, which
  is tracked; it must not close over props or state, which it would see as they were.
- **`useInsertionEffect` for the rule**, as `useStyleValue` of the binding does: the rule is there before
  layout.
- **The name is `--<prefix>-value-<hash of useId>`**, the binding's own form, so one component can use
  `useStyleValue` and these hooks and never collide (each `useId` is its own).
- **No `react-server` export condition.** The file's `'use client'` makes a server component's import of it
  a client reference, and nothing in it runs on the server except the first render of a client component,
  which the hooks support. The server build of `@umber-style/react` is what a server component gets from
  the root; here its `useCache` is never reached.
- **`useInView` returns state, so it renders.** Values are for what must not render; whether an element is
  in view is what a component renders from.

## What it guarantees

- A render with no document (a server) touches no browser global, declares no rule, and gives each value
  its first number as the fallback of its reference (`react.ssr.test.tsx`).
- A server render and the hydration name a value alike (`react.test.tsx`, "a server render and the browser").
- Strict mode keeps the value (`react.test.tsx`).

## Limits

- Peers: `react` and `@umber-style/react`, both optional for the package, needed by this entry.
