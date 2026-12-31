# useStyleValue()

A number that a style reads through a CSS variable, changed with no render and no new class. See [a value that changes without a render](../../../docs/writing-styles.md#a-value-that-changes-without-a-render).

## API

```text
import { useStyleValue } from '@umber-style/react'

useStyleValue(initial: number, unit?: string): [LiveValue, StyleValueSetter]
useStyleValue(initial: `${number}%`): [LiveValue<LivePercent>, StyleValueSetter<LivePercent>]
```

The value is a [live value](../../core/src/isLiveValue.docs.md): put it in a style, and `get()` reads it. The setter takes a number, or a function of the value before; for a percentage also text such as `'40%'`. `unit` is none by default. It throws a `TypeError` for a number that is not finite and for a unit that is not `%` or letters. In the server components build the page keeps the first value: the setter changes only what `get()` returns, with a warning in development.

`StyleValueHook` is the type of the hook.

## Examples

A width that grows at each click:

```tsx
const Bar = styled.button<{ width: unknown }>(({ width }) => ({ width: `${width}` }))

function Progress() {
  const [width, setWidth] = useStyleValue('10%')
  return (
    <Bar width={width} onClick={() => setWidth((now) => parseFloat(now) + 10)}>
      grow
    </Bar>
  )
}
```
