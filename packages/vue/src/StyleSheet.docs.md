# StyleSheet, useStyle() and apply()

Named styles, made once. How sheets and the `style` attribute work together is in [Style sheets and the style prop](../../../docs/style-sheets.md).

## API

```text
import { StyleSheet, useStyle, apply } from '@umber-style/vue'

StyleSheet.create(styles)               // an object: its entries, at once
StyleSheet.create((theme) => styles)    // a Sheet of the theme
useStyle(sheet)                         // the entries
apply(...entries)                       // { class }
```

`StyleSheet.create` with an object gives [entries](../../core/src/SheetEntry.docs.md), which need no theme. With a function of the theme it gives a `Sheet`: `useStyle`, called in `setup`, resolves it against the theme of the nearest provider, and each name is also a handle (`sheet.card`) that the `style` of a styled component resolves. `useStyle` returns an object sheet as it is, and under a `CacheProvider` entries of that cache.

`apply` takes entries, class names and falsy values, and returns the attributes of a plain element. `class` is undefined for none. It throws a `TypeError` for a handle of a sheet of the theme. Use it for a plain element: an entry in the `style` of a plain element adds nothing.

## Examples

A sheet of the theme on a styled component, and an object sheet on a plain element:

```ts
const sheet = StyleSheet.create((theme) => ({ card: { padding: theme.space[2] } }))
const plain = StyleSheet.create({ title: { fontSize: 18 } })
const Box = styled.div({ borderRadius: 8 })

const Card = defineComponent({
  setup() {
    const styles = useStyle(sheet)
    return () => h(Box, { style: styles.card }, () => h('h2', apply(plain.title), 'Plan'))
  },
})
```

## Limits

- Vue merges the objects of a `style` array by key before the binding sees them, so a sheet entry that appears twice in one array counts once, at its first place: `[a, b, a]` is the same class as `[a, b]`, and `b` wins over `a`, where in React the last `a` wins. Checked with Vue 3.5.45 in jsdom.
- Vue's server renderer writes `style=""` for any `style` of a plain element, even one with nothing in it.
- That an entry in the `style` of a plain element adds nothing was observed in jsdom and in server output, not in a browser.
- `apply` does not see a `CacheProvider`: read a sheet of the theme with `useStyle` under the provider.
