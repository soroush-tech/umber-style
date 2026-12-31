# withTheme() and withStyle()

`useTheme()` and `useStyle(sheet)` as props, for a class component, which cannot call a hook.

## API

```text
import { withTheme, withStyle } from '@umber-style/react-native'

withTheme(Component): WrappedComponent<typeof Component, 'theme'>
withStyle(sheet)(Component): WrappedComponent<typeof Component, 'styles'>
```

The wrapper renders `Component` with `theme` set to `useTheme()` (`NativeTheme<T>`), or `styles` set to `useStyle(sheet)`, so it follows the providers, the window and the color scheme as the hook does. It takes the other props of the component, forwards `ref`, keeps the statics that React does not read, and is named `withTheme(Card)` or `withStyle(Card)`. Passing `theme` or `styles` to it is a type error. `StyleWrapper<Styles>` is what `withStyle(sheet)` returns. Make the sheet once, at module level.

## Examples

A class component with both:

```tsx
const sheet = StyleSheet.create((theme) => ({ card: { padding: theme.space[3] } }))

interface CardProps {
  title: string
  theme: NativeTheme<typeof theme>
  styles: { card: NativeSheetEntry }
}

class Card extends Component<CardProps> {
  render() {
    const { title, theme, styles } = this.props
    return (
      <View style={styles.card}>
        <Text style={{ color: theme.palette.primary }}>{title}</Text>
      </View>
    )
  }
}

// The props of Card without theme and styles, its ref, and its statics.
const ThemedCard = withTheme(withStyle(sheet)(Card))
```

## Limits

- That `withStyle` follows a rotation and the color scheme was checked with stand-ins of the platform, not on a device.
