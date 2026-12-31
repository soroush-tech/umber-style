# transition() and transitions()

The `transition` shorthand of one or several properties, as a style object.

## API

| Name          | What it is                      |
| ------------- | ------------------------------- |
| `transition`  | The transition of one property  |
| `transitions` | Several transitions in one list |

```text
transition(options: TransitionOptions): TransitionStyle
transitions(list: TransitionStyle[]): TransitionStyle
```

`transition()` returns the `transition` shorthand as a style object, and `transitions()` joins several into one list. The order is fixed, `<property> <duration> <easing> [<delay>] [allow-discrete]`, so the two times cannot be mistaken for each other.

- `property`: the CSS property. Default `all`.
- `duration`: milliseconds, or a time as text. Required, since a transition with no duration does not run.
- `easing`: CSS text. Default `ease`.
- `delay`: milliseconds, or a time as text. Default 0; the delay is left out when it is 0.
- `behavior`: `'normal'` or `'allow-discrete'`. Default `'normal'`; it is written only when it is `allow-discrete`.
- `list`: what `transition()` returned.

Both return `{ transition }`. Neither throws.

Types: `TransitionOptions`, `TransitionStyle`.

## Examples

One transition, and two joined into one list, with the style each returns:

```ts
const one = transition({ property: 'opacity', duration: 300 })
// { transition: 'opacity 300ms ease' }
const list = transitions([
  transition({ property: 'opacity', duration: 300 }),
  transition({ property: 'transform', duration: 200, easing: easeOut, delay: 50 }),
])
// { transition: 'opacity 300ms ease, transform 200ms cubic-bezier(0, 0, 0.58, 1) 50ms' }
```
