# React hooks

`@umber-style/motion/react` is the entry of the hooks. Each is thin over the root API, makes what it needs once for the component, ends it when the component unmounts, and writes no `style` attribute. It needs `react` and `@umber-style/react`, which are optional peers. The values go in the cache that the binding gives (`useCache()`: the nearest `CacheProvider`'s, else the default style's, see [Cache and server](../../../docs/cache-and-server.md#usecache-the-cache-of-a-component)), or in `options.cache`.

## API

| Name                                   | What it gives                                                                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `useMotionValue(initial, options?)`    | A `styleValue`, made once. A number, a percentage as text or CSS text; `options` are `unit` and `cache`                                     |
| `useSpringValue(source, options)`      | A `springValue` that follows `source` (a value, or a number as the first target)                                                            |
| `useTransformValue(compute, options?)` | A `transformValue`; `compute` reads values with `get()`                                                                                     |
| `useInView(ref, options?)`             | Whether the element is in view: state in React, a ref in Vue (`ref` is a template ref or a getter there). The options are those of `inView` |
| `useToggle(isOn?)`                     | `[isOn, toggle, props]`: `props` is `data-on` while on and nothing while off, so the block of `on('toggle')` applies                        |
| `useAnimate()`                         | The `animate` of the component: the same function, and each animation it starts stops when the component unmounts                           |

```text
useMotionValue(initial: number | string, { unit?, cache? }?): StyleValue
useSpringValue(source, { stiffness, damping, mass, restDelta?, restSpeed?, unit?, cache? }): StyleValue
useTransformValue(compute, { unit?, cache? }?): StyleValue
useInView(ref, { root?, margin?, amount? }?): boolean
useToggle(isOn?: boolean): [isOn, toggle, props]
useAnimate(): animate
```

The options, their defaults and what each throws are those of the function each is over: [`styleValue`](styleValue.docs.md), [`springValue`](springValue.docs.md), [`transformValue`](transformValue.docs.md), [`inView`](hover.docs.md) (`amount` is `'some'`, `margin` `'0px'`, `root` the viewport) and [`animate`](animate.docs.md). `useToggle` starts off (`isOn` is `false`) and throws nothing. `cache` defaults to the cache the binding gives.

**What a value does in a component.** It is made once, at the first render, so its first argument, its source and its `compute` are those of that render. Its variable is named from the framework's own id (`useId`, which React and Vue both have), so a server render and the browser name it alike and hydration keeps the markup. The rule is not declared during render: it is declared when the component mounts, with the number the value holds then, and removed when it unmounts, and the value is destroyed after that (so React's strict mode, which unmounts and mounts at once, keeps it). On a server nothing mounts, so no rule is declared and each reference falls back to the first number, as it does for `useStyleValue`. A value is not state: setting it changes one declaration in place and renders nothing. `useInView` and `useToggle` are state, because what a component renders depends on them.

The React file starts with `'use client'`: a hook cannot run in a server component, and a client component that uses one renders on the server too. There is no `react-server` condition for the entry, since the directive is what keeps it out of a server component's own code.

Types: `Cache`, `LivePercent`, `LiveValue`, `ToggleProps`.

## Examples

A bar that a button moves with a spring, in a card that knows it is in view and can be toggled, from `packages/motion/src/react.docs.test.tsx`:

```tsx
const Card = styled('section', { name: 'Card' })({
  ...on('toggle', { opacity: 0.6 }, { duration: 200 }),
})
const Bar = styled('div', { name: 'Bar' })({ height: 4, transformOrigin: 'left' })

function Meter() {
  const ref = useRef<HTMLElement>(null)
  const isInView = useInView(ref, { amount: 0.5 })
  const [, toggle, props] = useToggle()
  const target = useMotionValue(0)
  const eased = useSpringValue(target, { stiffness: 220, damping: 26, mass: 1 })
  return (
    <Card ref={ref} {...props}>
      <Bar style={{ transform: `scaleX(${eased})` }} />
      <button onClick={() => target.set(target.get() === 0 ? 1 : 0)}>move</button>
      <button onClick={toggle}>{isInView ? 'in view' : 'out of view'}</button>
    </Card>
  )
}
```

## Limits

- The hooks of `@umber-style/motion/react` and `/vue` were checked in jsdom (React 19 with strict mode and hydration, Vue 3.5 with hydration), and on a server with no document; they were not run in a framework's own dev server or in Chromium. A value is made at the first render: its first argument, its source and its `compute` are read once (a `compute` that reads props or state sees them as they were at first). A value of a subtree that React brings back after it was hidden (an offscreen subtree) is destroyed with the unmount and does not come back. A render that never commits leaves its value listening to its inputs until they are collected. `useAnimate` stops only what its own function started: an animation started with the root `animate` in the same component is not stopped.
