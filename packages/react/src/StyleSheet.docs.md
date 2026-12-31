# StyleSheet, useStyle() and apply()

Named styles, made once. How sheets and the `style` prop work together is in [Style sheets and the style prop](../../../docs/style-sheets.md).

## API

```text
import { StyleSheet, useStyle, apply } from '@umber-style/react'

StyleSheet.create(styles)               // an object: its entries, at once
StyleSheet.create((theme) => styles)    // a sheet of the theme, a SheetDefinition
useStyle(sheet)                         // the entries
apply(...entries)                       // { className }
```

`StyleSheet.create` with an object gives [entries](../../core/src/SheetEntry.docs.md), which need no hook and no theme. With a function of the theme it gives a `SheetDefinition`: `useStyle` resolves it against the theme of the nearest provider, and each name is also a handle (`sheet.card`) that the `style` of a styled component resolves. `useStyle` returns an object sheet as it is, and under a `CacheProvider` entries of that cache.

`apply` takes entries, class names and falsy values, and returns the props of a plain element. `className` is undefined for none. It throws a `TypeError` for a handle of a sheet of the theme.

## Examples

A sheet of the theme on a styled component, and an object sheet on a plain element:

```tsx
const sheet = StyleSheet.create((theme) => ({ card: { padding: theme.space[2] } }))
const plain = StyleSheet.create({ title: { fontSize: 18 } })
const Box = styled.div({ borderRadius: 8 })

function Card() {
  const styles = useStyle(sheet)
  return (
    <Box style={styles.card}>
      <h2 {...apply(plain.title)}>Plan</h2>
    </Box>
  )
}
```

## Limits

- `apply` is not a hook and does not see a `CacheProvider`: read a sheet of the theme with `useStyle` under the provider.
