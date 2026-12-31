# styled()

Makes a component from a component and its styles. A string such as `'div'` is not a component here.

## API

```text
import { styled } from '@umber-style/react-native'

styled(component, options?)(...styles)
```

There are no tag shorthands and no template form. A style is a native style object or a function of the props and `theme`, which gets the real theme values and runs on each render. Object styles are registered with the platform `StyleSheet` once, when the component is made; one with media query keys, once for each set of matching queries. The component receives a `style` list: its styles, then yours. A string tag throws a `TypeError`.

| Option of `StyledOptions`                                                 | Default                              |
| ------------------------------------------------------------------------- | ------------------------------------ |
| `name`: the component in development warnings                             | the display or function name         |
| `slot`, `label`                                                           | accepted and ignored for class names |
| `inputMemo`: remember what the style functions gave                       | `hasInputMemo` of the style          |
| `shouldForwardProp(prop)`: which props reach the component                | every prop but `theme` and `style`   |
| `mapProps(props)`: the props the component uses, computed once per render | none                                 |

`as` renders another component with the same styles: see [`as`](../../../docs/react-native.md#as). `mapProps` calls no hook. A styled component made from a styled one is one component: the inner styles first.

Where the styles or the `style` prop name a `state()` key, `pressed`, `hovered` and `focused` (`StateProps`) are read and not forwarded, unless `shouldForwardProp` returns true for them: see [Interaction states](../../../docs/react-native.md#interaction-states). What else a style may hold: [values with CSS units](../../../docs/react-native.md#values-with-css-units), [media queries](../../../docs/react-native.md#media-queries), [text inheritance](../../../docs/react-native.md#text-inheritance).

`style` takes a `StyleProp`: style objects, sheet entries, handles of a sheet of the theme and lists of them. A value of a `NativeLiveStyleObject` may be a [shared value](useStyleValue.docs.md). How it is resolved is in [The `style` prop](../../../docs/react-native.md#the-style-prop). `SheetStyleProp<S>` is the narrower type for a prop that takes sheet entries and handles only.

### Types

- `Styled<T>`: the type of `styled`. `StyledComponent<C, P>`: what it makes. With a component in `as`, it also takes the props of that component.
- `NativeStyleObject`: the keys of the platform's view, text and image styles. `NativeElementStyle` is that of a styled component, where an `em` is also taken. `NativeMotionStyle`: the animation and transition keys.
- `NativeStyleFunction<T, P>`, `NativeStyleResult` and `NativeStyleInput<T, P>`: a function style, what it returns, and either form.
- `NativeTheme<T>`: the theme as React Native holds it. `NativeLength<V>`: a theme value under a length key.

## Examples

A pressable with a prop of its own, styled again:

```tsx
const Button = styled(Pressable, {
  shouldForwardProp: (prop) => prop !== 'isActive',
})<{ isActive?: boolean }>({ padding: 8 }, ({ isActive, theme }) => ({
  backgroundColor: isActive ? theme.palette.primary : 'transparent',
  ...at(state('pressed'), { opacity: 0.6 }),
}))

const Wide = styled(Button)({ alignSelf: 'stretch' })
const page = <Wide isActive />
```

## Limits

- `as` replaces a component by comparing it with the built-in components of the platform, by identity: a component of the app that wraps one is not one, so it gets `as` as a prop unless `shouldForwardProp` rejects it.
