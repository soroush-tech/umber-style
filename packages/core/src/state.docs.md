# state() and at()

Computed keys of a style. State keys work on web and React Native, see [interaction states](../../../docs/writing-styles.md#interaction-states).

## API

```text
import { state, readState, STATE_SELECTORS, at } from '@umber-style/core'

state(name: StateName): StateKey
readState(key: string): StateName | undefined
at<K extends NestedKey>(key: K, style: WebNested): Record<K, WebNested>
```

`StateName` is `hovered`, `pressed`, `focused` or `disabled`, and `STATE_SELECTORS` gives the web selector of each: `&:hover`, `&:active`, `&:focus-visible`, and `&:disabled, &[aria-disabled="true"]`. `state` warns in development for another name, whose key matches nothing. `readState` returns the state a key names.

`at` is `{ [key]: style }` typed to spread into a style; a `NestedKey` is a selector with `&`, a key that starts with `:`, or an at-rule.

`ThemeKey` and `SchemeKey` are the keys that `when()` and `whenScheme()` of an [engine](createEngine.docs.md) give, and `SchemeName` is `'light'` or `'dark'`. See [Theme conditions](../../../docs/theme-conditions.md).

## Examples

A state key and a media query in one style:

```ts
const cache = createCache({ sheet: createMemorySheet() })
const name = cache.css({
  [state('pressed')]: { opacity: 0.8 },
  ...at('@media (min-width: 40em)', { padding: 16 }),
})
const read = readState(state('pressed')) // 'pressed'
```
