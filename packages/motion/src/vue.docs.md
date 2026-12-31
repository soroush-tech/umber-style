# Vue composables

`@umber-style/motion/vue` is the entry of the composables, with the names of [`motion/react`](react.docs.md). Call them in `setup`. It needs `vue` and `@umber-style/vue`, which are optional peers.

## API

| Name                                                                                            | What it is                                                                                    |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `useMotionValue`, `useSpringValue`, `useTransformValue`, `useInView`, `useToggle`, `useAnimate` | As the hooks of the same names; `useInView` gives a ref, and takes a template ref or a getter |

```text
useMotionValue(initial: number | string, { unit?, cache? }?): StyleValue
useSpringValue(source, { stiffness, damping, mass, restDelta?, restSpeed?, unit?, cache? }): StyleValue
useTransformValue(compute, { unit?, cache? }?): StyleValue
useInView(ref or getter, { root?, margin?, amount? }?): Ref<boolean>
useToggle(isOn?: boolean): [Ref<boolean>, toggle, ComputedRef<props>]
useAnimate(): animate
```

The options, their defaults, what each does and what each throws are those of the [React hooks](react.docs.md#api). `useToggle` starts off.

Types: `Cache`, `LivePercent`, `LiveValue`, `ToggleProps`.

## Examples

The same meter as in React, with refs, from `packages/motion/src/vue.docs.test.ts`:

```ts
const Card = styled('section', { name: 'Card' })({
  ...on('toggle', { opacity: 0.6 }, { duration: 200 }),
})
const Bar = styled('div', { name: 'Bar' })({ height: 4, transformOrigin: 'left' })

const Meter = defineComponent({
  setup() {
    const root = ref<Element | null>(null)
    const isInView = useInView(root, { amount: 0.5 })
    const [, toggle, props] = useToggle()
    const target = useMotionValue(0)
    const eased = useSpringValue(target, { stiffness: 220, damping: 26, mass: 1 })
    return () =>
      h('div', { ref: root }, [
        h(Card, { ...props.value }, () => [
          h(Bar, { style: { transform: `scaleX(${eased})` } }),
          h('button', { onClick: () => target.set(target.get() === 0 ? 1 : 0) }, 'move'),
          h('button', { onClick: toggle }, isInView.value ? 'in view' : 'out of view'),
        ]),
      ])
  },
})
```

## Limits

- The composables behave as the hooks of React: see [the limits of the React hooks](react.docs.md#limits).
