# configure() and getEngine()

The options of the default style, the one behind the direct imports of `@umber-style/react`. Where an app calls `configure`, and what a second call does, is in [Configure once](../../../docs/react.md#configure-once-at-the-top-of-the-app).

## API

```text
import { configure, getEngine, createDefaultStyle } from '@umber-style/react'

configure(options: DefaultStyleOptions): void
getEngine(): Engine<Theme>
createDefaultStyle()
```

`configure` takes the [options of `createStyle`](createStyle.docs.md) and:

| Option                                                                              | Default |
| ----------------------------------------------------------------------------------- | ------- |
| `serverTheme`: the theme of anything with no provider above it                      | none    |
| `theme` (deprecated): the same as `serverTheme`, which wins when both are given     | none    |
| `plugins`: [cache plugins](../../core/src/CachePlugin.docs.md) of the default style | none    |

Call it once for the program, before the default style is used. It throws `configure must be called before the default style is used.` after that, and in tests `configure was already called.` for a second call with other options.

`getEngine` returns the engine of the default style, and binds the style when it was not: call `configure` first.

`createDefaultStyle` makes one more default style, with its own `configure`; the direct imports are made with it.

## Examples

The one call of an app:

```tsx
configure({ prefix: 'app', hasLabels: false })

const { prefix } = getEngine().cache // 'app'
```

## Limits

- In production a second call with other options is ignored with no warning.
