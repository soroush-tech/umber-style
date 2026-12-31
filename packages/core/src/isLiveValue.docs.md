# Live values

A value that a style reads through a CSS variable, so that it changes with no new class. `useStyleValue` of a binding makes one, see [a value that changes without a render](../../../docs/writing-styles.md#a-value-that-changes-without-a-render).

## API

```text
import { isLiveValue, type LiveValue } from '@umber-style/core'

isLiveValue(value: unknown): value is AnyLiveValue
```

`LiveValue<V>` has `get()`, what it holds now, and `toString()`, the reference `var(--<name>, <first value>)`. `V` is `number`, `LivePercent` (`'40%'`) or `string`. `AnyLiveValue` is a `LiveValue` of any of them.

## Examples

`add` and the other [arithmetic](add.docs.md) take a live value as its reference.
