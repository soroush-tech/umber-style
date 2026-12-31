# useStyleValue()

A number that a style reads through a CSS variable, changed with no render and no new class. See [a value that changes without a render](../../../docs/writing-styles.md#a-value-that-changes-without-a-render).

## API

```text
import { useStyleValue } from '@umber-style/vue'

useStyleValue(initial: number, unit?: string): StyleValueRef
useStyleValue(initial: `${number}%`): StyleValueRef<LivePercent>
```

Call it in `setup`. The result is a [live value](../../core/src/isLiveValue.docs.md): put it in a style. It has the shape of a ref: `value` reads the number and setting it changes the variable; `get()` reads it too. It is not reactive: nothing renders when it changes. A value made from a percentage also takes text such as `'40%'`, and a number keeps its unit. `unit` is none by default. It throws a `TypeError` for a number that is not finite and for a unit that is not `%` or letters.

The rule of the variable is written while the component is mounted. A server render shows the first number.

## Examples

A width that grows at each click:

```ts
const Bar = styled.button(({ width }) => ({ width: `${width}` }))

const Progress = defineComponent({
  setup() {
    const width = useStyleValue('10%')
    const grow = () => {
      width.value = parseFloat(String(width.value)) + 10
    }
    return () => h(Bar, { width, onClick: grow }, () => 'grow')
  },
})
```
