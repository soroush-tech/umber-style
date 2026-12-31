# StyleSheet, useStyle() and apply()

Named styles, registered with the platform once.

## API

```text
import { StyleSheet, useStyle, apply } from '@umber-style/react-native'

StyleSheet.create(styles)               // an object: the registered styles, at once
StyleSheet.create((theme) => styles)    // a SheetDefinition of the theme
useStyle(sheet)                         // the style objects
apply(...entries)                       // { style: [...] }
```

`StyleSheet` is the platform's, with another `create` (`NativeStyleSheet<T>`). Given an object (`NativeObjectSheet<K>`) it returns the registered styles, with no hook and no theme; they are registered when the first key is read. A `when()`, `whenScheme()`, `state()` or media key is not in a registered style: it applies where the entry is given to the `style` of a styled component. Given a function of the theme (`NativeSheetInput<K, T>` is either form), each name is also a [handle](../../../docs/react-native.md#handles-of-a-sheet-of-the-theme) (`sheet.card`), and `useStyle` resolves the sheet against the nearest provider and the window. A sheet of the theme is registered once for each theme object and set of matching queries.

`apply` returns the entries that are not falsy as `style`. It throws a `TypeError` for a handle. A sheet takes no `em`, which needs an element: it is left out, with a warning in development.

The types are `NativeSheetStyles` (a set of native styles), `NativeSheetEntry` (one entry) and `NativeSheetMark` (what marks it for the compiler; it does not exist at run time).

## Examples

A sheet of the theme on a styled component, and an object sheet on a `Text`:

```tsx
const sheet = StyleSheet.create((theme) => ({ card: { padding: theme.space[2] } }))
const plain = StyleSheet.create({ title: { fontSize: 18 } })
const Box = styled(View)({ borderRadius: 8 })

function Card() {
  const styles = useStyle(sheet)
  return (
    <Box style={styles.card}>
      <Text {...apply(plain.title)}>Plan</Text>
    </Box>
  )
}
```

## Limits

- On a plain `View`, a state or condition key of an entry is left out with no warning.
- A theme object that is made again on every render registers a new sheet every time.
