# hooks/vue/

The paths `umber-style/vue/motion/hooks/<hook>` (#267): each file re-exports the file of
`vue-umber` of the same name. `hooks.test.ts` compares the two folders.

| File                   | Re-exports                                 |
| ---------------------- | ------------------------------------------ |
| `useAnimate.ts`        | `vue-umber/motion/hooks/useAnimate`        |
| `useInView.ts`         | `vue-umber/motion/hooks/useInView`         |
| `useMotionValue.ts`    | `vue-umber/motion/hooks/useMotionValue`    |
| `useSpringValue.ts`    | `vue-umber/motion/hooks/useSpringValue`    |
| `useToggle.ts`         | `vue-umber/motion/hooks/useToggle`         |
| `useTransformValue.ts` | `vue-umber/motion/hooks/useTransformValue` |

```mermaid
flowchart LR
  a["umber-style/vue/motion/hooks/useToggle"] --> file["useToggle.ts"] --> u["vue-umber/motion/hooks/useToggle"]
```
