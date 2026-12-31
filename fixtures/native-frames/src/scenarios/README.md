# scenarios/

Each scenario is a pair with the same visible result: `alone` is written with react-native-reanimated alone,
`engine` through `@umber-style/react-native` with its animated entry. What both share (the sizes, the counts,
the script that scrolls, the timer that renders again) is one code, so the difference is how the styles reach
the library. This file is the sidecar of every file of the folder.

```mermaid
flowchart LR
  index["index.ts: name to pair"] --> pair["alone, engine"]
  pair --> alone["Animated.View, css.keyframes, LinearTransition"]
  pair --> engine["styled(View), keyframes, useLayoutTransition"]
  alone --> lib["the library on the UI thread"]
  engine --> lib
```

| File             | Scenario     | What plays                                                                         |
| ---------------- | ------------ | ---------------------------------------------------------------------------------- |
| `loop.tsx`       | `loop`       | 60 boxes pulse while the screen renders each of them again, 10 times a second      |
| `transition.tsx` | `transition` | 16 boxes move and fade when a prop changes, twice a second                         |
| `list.tsx`       | `list`       | a list of 1000 rows with a pulsing box each, scrolled by a script on the UI thread |
| `layout.tsx`     | `layout`     | 8 rows, one grows after another; `useLayoutTransition` against `LinearTransition`  |
| `busy.tsx`       | `busy`       | 60 pulsing boxes, the JavaScript thread held 200 of every 250 ms                   |
| `fault.tsx`      | `fault`      | 150 pulsing boxes; the engine arm is mounted again every second, on purpose        |

`tiles.tsx` is the box of both arms, `engine.ts` the styling of the engine arms, `useTick.ts` the timer.
