# configure()

The options of the default style, the one behind the direct imports of `@umber-style/react-native`. Where an app calls `configure`, and what a second call does, is in [Configure once](../../../docs/react.md#configure-once-at-the-top-of-the-app): the rules are those of the web.

## API

```text
import { configure, createDefaultStyle } from '@umber-style/react-native'

configure(options: DefaultStyleOptions): void
createDefaultStyle()
```

`configure` takes the [options of `createStyle`](createStyle.docs.md) and:

| Option                                                                          | Default |
| ------------------------------------------------------------------------------- | ------- |
| `serverTheme`: the theme of anything with no provider above it                  | none    |
| `theme` (deprecated): the same as `serverTheme`, which wins when both are given | none    |
| `plugins`: the `NativePlugin`s of the default style                             | none    |

Call it once for the program, before the default style is used, and before the theme module calls `rem()`: in development it warns when a later `remBase` differs from the one `rem()` ran with. A second call with the same options does nothing. With other options it throws after first use and in tests; in development it replaces them, with a warning. A definition such as `styled(View)(...)` does not use the style yet.

`createDefaultStyle` makes one more default style, with its own `configure`; the direct imports are made with it. There is no `getEngine`: React Native has no engine, and no `engine` or `cache`.

A `NativePlugin` has a `name` and, optionally, `native(style, context)`, which gives the style for a `NativePluginContext`: `dir`, a `NativeDirection` (`'ltr'` or `'rtl'`), that of the nearest [`Direction`](Direction.docs.md), or of the app where there is none, and `isAlignMirrored`, whether the platform swaps `left` and `right` of `textAlign` itself under a right-to-left layout (false for a `TextInput` only). It runs over each native style that a styled component or `useStyle` resolves, and over each step of an animation. An optional `nativeSides(style, context)` runs over each object of the `style` prop instead: what it changes must stay as it is when it runs again, as a style is often passed on as a prop. `rtl()` of `@umber-style/rtl` is one. Only `configure` takes plugins.

`Theme` is the theme type of the default style. It extends the core's [`Theme`](../../core/src/Theme.docs.md): add members with `declare module '@umber-style/react-native'`, or `declare module '@umber-style/core'` for a theme that every binding shares.

## Examples

The one call of an app:

```tsx
configure({ remBase: 16 })
```
