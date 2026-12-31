# css()

One style made once and passed around. See [`css()`](../../../docs/style-sheets.md#css).

## API

```text
import { css } from '@umber-style/vue'

css(...styles: CssArgument[]): SerializedStyles
css`color: red;`
```

It merges style objects, `css()` results, sheet entries and lists of them, the last winning, and drops falsy values. It returns a sheet entry that prints as its class name: give it to `style`, `apply`, another `css()` or `styled`. Equal styles give the same class. `name` and `styles` read it without writing its rule.

It throws a `TypeError` for a function, for a string and for an entry that is only a class name. `CssFunction` is its type.

## Examples

A style given to a styled component:

```ts
const rounded = css({ borderRadius: 8 }, { padding: 16 })
const Panel = styled.div({ margin: 0 })

const page = () => h(Panel, { style: rounded }, () => 'Plan')
```
