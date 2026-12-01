# motion/

The animation side that needs no animation library: the shorthands, the steps and the text of a transition, and the driver that the animated entry gives the library's functions. Imports `native`, `styled` and `window`. No file of this folder imports `react-native-reanimated`; the `animated` entry at the root of `src` is the one that does.

`index.ts` re-exports the one name the entry uses. Each file has its sidecar `.md` and its tests beside it.

| File                 | What it is for                                                                  |
| -------------------- | ------------------------------------------------------------------------------- |
| `animatedDriver.ts`  | `createAnimatedDriver`: the driver over the functions of the animation library. |
| `motionShorthand.ts` | Splits the `animation` and `transition` shorthands into their longhand parts.   |
| `motionSteps.ts`     | Turns keyframes and transitions into the steps the library runs.                |
| `motionText.ts`      | Reads the text of durations, delays, easings and lists that motion keys hold.   |
