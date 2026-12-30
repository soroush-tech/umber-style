# hooks/

One file for each motion hook, so that each hook has a path of its own (#267): `react-native-umber/motion/hooks/<hook>`. Every file only
re-exports the hook, by name, and the types of its signature; there is no default export. The `exports`
map has one pattern for the folder, so a new file is a new path. A test compares the files with the hooks
that the entry of motion exports, so that a new hook is not forgotten.

| File                     | Hook from                                 |
| ------------------------ | ----------------------------------------- |
| `useAnimate.ts`          | `@umber-style/motion/react-native`        |
| `useInView.ts`           | `@umber-style/motion/react-native`        |
| `useLayoutTransition.ts` | `@umber-style/motion/react-native/layout` |
| `useMotionValue.ts`      | `@umber-style/motion/react-native`        |
| `useScrollProgress.ts`   | `@umber-style/motion/react-native`        |
| `useSpringValue.ts`      | `@umber-style/motion/react-native`        |
| `useTimelineProgress.ts` | `@umber-style/motion/react-native`        |
| `useToggle.ts`           | `@umber-style/motion/react-native`        |
| `useTransformValue.ts`   | `@umber-style/motion/react-native`        |

```mermaid
flowchart LR
  app["import { useToggle } from '.../motion/hooks/useToggle'"] --> file["useToggle.ts"] --> motion["the entry of @umber-style/motion that has the hook"]
```
