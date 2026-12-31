# withTheme() and withStyle()

`useTheme()` and `useStyle(sheet)` as props, for a class component, which cannot call a hook.

## API

```text
import { withTheme, withStyle } from '@umber-style/react'

withTheme(Component): WrappedComponent<typeof Component, 'theme'>
withStyle(sheet)(Component): WrappedComponent<typeof Component, 'styles'>
```

The wrapper renders `Component` with `theme` set to `useTheme()`, or `styles` set to `useStyle(sheet)`. It takes the other props of the component (passing `theme` or `styles` is a type error, and the wrapper's value wins), forwards `ref`, keeps the statics that React does not read, and is named `withTheme(Card)` or `withStyle(Card)`. A component whose `theme` or `styles` has another type is a type error.

`StyleWrapper<Styles>` is what `withStyle(sheet)` returns. Make the sheet once, at module level.

Both work in the server components build, with its plain `useTheme` and `useStyle`.

## Examples

A class component with both:

```tsx
import { Component } from 'react'
import { createStyle, type SheetEntry } from '@umber-style/react'

const lightTheme = { palette: { primary: '#1b5fd1', surface: '#ffffff' }, space: [0, 4, 8, 16] }

const { StyleSheet, apply, withStyle, withTheme } = createStyle(lightTheme, { prefix: 'doc' })

const sheet = StyleSheet.create((theme) => ({
  card: { padding: theme.space[3], background: theme.palette.surface },
}))

interface CardProps {
  title: string
  theme: typeof lightTheme
  styles: { card: SheetEntry }
}

class Card extends Component<CardProps> {
  static variant = 'outlined'

  render() {
    const { title, theme, styles } = this.props
    return (
      <section {...apply(styles.card)} data-accent={theme.palette.primary}>
        {title}
      </section>
    )
  }
}

// The props of Card without theme and styles, its ref, and its statics.
export const ThemedCard = withTheme(withStyle(sheet)(Card))
```

`<ThemedCard title="Plan" ref={ref} />` renders the section with the class of `styles.card` and `data-accent="#1b5fd1"`, and `ref.current` is the instance of `Card`.

## Limits

- A static that a library adds to a component at run time is kept, but not typed.
