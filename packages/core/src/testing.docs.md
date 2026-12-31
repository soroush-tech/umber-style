# resetForTests()

Lets each test file configure its own default style. See [configuring in a test](../../../docs/testing.md#configuring-in-a-test).

## API

```text
import { resetForTests } from '@umber-style/core/testing'

resetForTests(): void
```

It clears what `configure` holds, unbinds every default style, forgets the names that theme switches hold, and has every cache forget its root theme and theme sets. It throws an `Error` in production.

## Examples

After each test:

```ts
afterEach(() => resetForTests())
```
