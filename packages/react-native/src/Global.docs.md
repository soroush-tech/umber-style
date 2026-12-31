# Global

The names of the web's global styles, so that one source runs on both. React Native has no global styles.

## API

```text
import { Global, keyframes, globalStyles } from '@umber-style/react-native'

<Global styles={styles} />
keyframes(steps, options?): string
globalStyles(styles): GlobalStyles
```

`Global` renders nothing and does nothing with `styles` (`GlobalProps<T>`), and `globalStyles` returns a handle for it. `keyframes` returns the name of the animation, as on the web; it runs with [the animated entry](animated.docs.md), and without it the `animation*` keys are dropped from a style. Their arguments are those of the core's [`keyframes`](../../core/src/keyframes.docs.md) and [`globalStyles`](../../core/src/globalStyles.docs.md).

## Examples

A module shared with the web:

```tsx
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const base = globalStyles({ body: { margin: 0 } })

// Nothing is rendered, and nothing is written.
const page = <Global styles={base} />
```

## Limits

- Steps given to `keyframes` as a function of the theme are resolved against the base theme, once.
