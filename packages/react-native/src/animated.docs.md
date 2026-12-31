# animated

The one entry that imports react-native-reanimated: given to a style, the `animation*` and `transition*` keys run. Installing the library and what is translated are in [Animations](../../../docs/react-native.md#animations).

## API

```text
import { animated } from '@umber-style/react-native/animated'

configure({ animated })
createStyle(theme, { animated })
```

`animated` is an `AnimatedDriver`. The import throws where the library's native part is not built in; the rest of the binding never imports it. An app needs nothing below: it is for a driver written by hand, such as a stand-in in tests. The types are exported by `@umber-style/react-native`.

| `AnimatedDriver` member    | What it does                                                                                                                                                                                                                                 |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bind(context)`            | Makes the `Motion` of one styling. `context` (`MotionContext`) has `remBase` and `readTheme()`, the base theme                                                                                                                               |
| `layoutTransition(timing)` | A new layout transition for `useLayoutTransition()` (`LayoutDriver`): `timing` (`LayoutTransitionTiming`) is `{ duration, easing, delay }`, times in milliseconds and `easing` a worklet from 0 to 1 to the progress. A new object each call |

| `Motion` member          | What it does                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------- |
| `translate(style, name)` | Changes, in place, the motion keys of one level of a style into what the library takes  |
| `reduce(style)`          | The style for a user who asked for less motion                                          |
| `wrap(component)`        | The animated form of a component, the same one each time                                |
| `isAnimated(component)`  | Whether it is animated already, so that it is not wrapped for a layout transition alone |
| `useValue(initial)`      | A hook: a shared value that starts at a number or a percentage                          |
| `isValue(value)`         | Whether `value` is a shared value of the library, told without reading its number       |

## Examples

A skeleton that pulses:

```tsx
const { styled, keyframes } = createStyle(theme, { animated })
const pulse = keyframes({ from: { opacity: 0.4 }, to: { opacity: 1 } })
const Skeleton = styled(View)({ animation: `${pulse} 1s infinite alternate` })
```

## Limits

- The entry was seen on an iPhone only; the tests run it over the library's mock, which runs no animation. See [Limits](../../../docs/react-native.md#limits).
