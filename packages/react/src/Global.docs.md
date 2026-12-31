# Global

Writes global styles while it is rendered. `keyframes` and `globalStyles` make what it takes: see [`globalStyles`](../../core/src/globalStyles.docs.md), [`keyframes`](../../core/src/keyframes.docs.md) and [Animations and global styles](../../../docs/animations-and-global-styles.md).

## API

```text
import { Global, keyframes, globalStyles } from '@umber-style/react'

<Global styles={styles} />
```

`styles` (`GlobalProps<T>`) is a handle of `globalStyles`, a style object, a function of the theme, or a list of them, written in order into the `global` layer. A function reads the theme of the nearest provider. `Global` renders nothing of its own. In the browser the rules are removed when it unmounts and replaced when they change; on a server they are written and sent with the page.

The `keyframes` and `globalStyles` of a `createStyle` result type `theme` with its theme. Both need no engine, so a module can call them before `configure`.

## Examples

A color of the theme and an animation on `body`:

```tsx
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const base = globalStyles((theme) => ({
  body: { color: theme.palette.primary, animation: `${fade} 1s` },
}))

const page = <Global styles={base} />
```
