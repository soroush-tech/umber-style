# hooks/react/

The paths `umber-style/react/motion/hooks/<hook>` (#267): each file re-exports the file of
`react-umber` of the same name. `hooks.test.ts` compares the two folders.

| File                   | Re-exports                                   |
| ---------------------- | -------------------------------------------- |
| `useAnimate.ts`        | `react-umber/motion/hooks/useAnimate`        |
| `useInView.ts`         | `react-umber/motion/hooks/useInView`         |
| `useMotionValue.ts`    | `react-umber/motion/hooks/useMotionValue`    |
| `useSpringValue.ts`    | `react-umber/motion/hooks/useSpringValue`    |
| `useToggle.ts`         | `react-umber/motion/hooks/useToggle`         |
| `useTransformValue.ts` | `react-umber/motion/hooks/useTransformValue` |

```mermaid
flowchart LR
  a["umber-style/react/motion/hooks/useToggle"] --> file["useToggle.ts"] --> u["react-umber/motion/hooks/useToggle"]
```
