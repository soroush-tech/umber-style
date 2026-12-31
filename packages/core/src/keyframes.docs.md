# keyframes()

Registers an animation and returns its name. The bindings' use of it is in [Animations and global styles](../../../docs/animations-and-global-styles.md).

## API

```text
import { keyframes } from '@umber-style/core'

keyframes(steps: KeyframesInput<T>, options?: KeyframesOptions): string
keyframes(steps: (theme: T) => KeyframesContent, options?: KeyframesOptions): string
keyframes`from { opacity: 0 } to { opacity: 1 }`
```

The name is `<label>-<hash>`, returned at once; `label` is `'keyframes'` by default. The `@keyframes` rule is written when a class that names it in `animation` or `animation-name` is inserted. Equal steps give the same name.

- `KeyframesSteps`: a `KeyframesStep` for each `from`, `to`, percentage or comma list of them. A step is flat: declarations only.
- `KeyframesBlocks`: a list of `KeyframesBlock`, a step with `offset` from 0 to 1, and optionally `easing` and `composition` (`KeyframesComposition`: `replace`, `add`, `accumulate`). Blocks of one offset stay apart.
- `KeyframesContent` is either form, and `KeyframesInput<T>` is that or a function of the theme that returns it.
- `Keyframes` is the returned name, a string.

It throws a `TypeError` for steps or a step that is not one, a nested style in a step, a bad offset, easing or composition, and a label that is not letters, digits, `-` and `_` starting with a letter or `_`.

## Examples

Both forms, used by one class:

```ts
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'fade' })
const pulse = keyframes([
  { offset: 0, opacity: 0.5, easing: 'ease-in' },
  { offset: 1, opacity: 1 },
])
const box = engine.css({ animation: `${fade} 1s, ${pulse} 2s infinite` })
```

## Limits

- A name used where no class of the engine shows it (CSS of your own, the Web Animations API) needs `insertKeyframes(name)` of the [cache](createCache.docs.md).
