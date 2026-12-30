# hooks/

One file for each motion hook, so that each hook has a path of its own (#267): `react-hybrid-umber/motion/hooks/<hook>`. Every file only
re-exports the hook, by name, and the types of its signature; there is no default export. The `exports`
map has one pattern for the folder, so a new file is a new path. A test compares the files with the hooks
that the entry of motion exports, so that a new hook is not forgotten.

| File                     | Hook from                                 |
| ------------------------ | ----------------------------------------- |
| `useAnimate.ts`          | `@umber-style/motion/react-hybrid`        |
| `useInView.ts`           | `@umber-style/motion/react-hybrid`        |
| `useLayoutTransition.ts` | `@umber-style/motion/react-hybrid/layout` |
| `useMotionValue.ts`      | `@umber-style/motion/react-hybrid`        |
| `useScrollProgress.ts`   | `@umber-style/motion/react-hybrid`        |
| `useSpringValue.ts`      | `@umber-style/motion/react-hybrid`        |
| `useTimelineProgress.ts` | `@umber-style/motion/react-hybrid`        |
| `useToggle.ts`           | `@umber-style/motion/react-hybrid`        |
| `useTransformValue.ts`   | `@umber-style/motion/react-hybrid`        |

```mermaid
flowchart LR
  app["import { useToggle } from '.../motion/hooks/useToggle'"] --> file["useToggle.ts"] --> motion["the entry of @umber-style/motion that has the hook"]
```
