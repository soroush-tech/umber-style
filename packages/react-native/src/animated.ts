// The entry `@umber-style/react-native/animated`: the one module of the package that imports the animation
// library, which throws when it is imported where its native part is not built in. The rest of the binding
// never imports this file; an app turns it on by passing `animated` to `createStyle` or `configure`.
import Animated, {
  createAnimatedComponent,
  css,
  cubicBezier,
  isSharedValue,
  linear,
  LinearTransition,
  steps,
  useSharedValue,
} from 'react-native-reanimated'
import { createAnimatedDriver, type AnimationLibrary } from './motion'
import type { AnimatedDriver } from './types'

/**
 * Runs the `animation*` and `transition*` keys of styles on React Native, through react-native-reanimated:
 * `createStyle(theme, { animated })` or `configure({ animated })`.
 */
export const animated: AnimatedDriver = createAnimatedDriver({
  createAnimatedComponent,
  animatedComponents: [
    Animated.View,
    Animated.Text,
    Animated.ScrollView,
    Animated.Image,
    Animated.FlatList,
  ],
  keyframes: css.keyframes,
  cubicBezier,
  linear: linear as AnimationLibrary['linear'], // the library types an input as `${number}%`; it also takes a fraction
  steps,
  useSharedValue,
  isSharedValue,
  linearTransition: LinearTransition as unknown as AnimationLibrary['linearTransition'], // the library types `duration` as its base builder
})

export type { AnimatedDriver } from './types'
