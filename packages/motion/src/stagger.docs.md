# stagger()

The delay of each child of a list, in a line or a grid.

## API

| Name      | What it is                    |
| --------- | ----------------------------- |
| `stagger` | Builds `(index, count) => ms` |

```text
stagger({ step, from?, startDelay?, ease?, grid? }): (index: number, count: number) => number
```

`stagger()` builds the function that gives each child of a list its delay in milliseconds: `(index, count) => ms`. It is pure, so it fits a style function over a list; a number in `animationDelay` is written as ms.

- `step`: milliseconds between one order and the next, 0 or more. Required.
- `from`: where the wave starts: `'first'` (the default), `'last'`, `'center'`, or the index of a child.
- `startDelay`: milliseconds every child waits first. Default 0.
- `ease`: an easing (CSS text or a description) that the delays are spread along. The first and the last keep their delay; the easing moves the ones between. Default: even steps.
- `grid`: `[columns, rows]`, for children laid out in a grid and filled row by row. The order is then the straight-line distance in cells from the start cell, so the wave ripples. Default: a line.

The orders of a line are the design studio's, so a stagger drawn there has the same numbers here.

`stagger()` throws a `RangeError` for a `step` that is not a finite number of 0 or more, and for `grid` columns or rows that are not integers of 1 or more. The function it returns throws a `RangeError` for a `count` that is not an integer of 1 or more and an `index` outside `0..count-1`, and, with `ease`, a `TypeError` for text that is not an easing.

Types: `StaggerDelay`, `StaggerFrom`, `StaggerOptions`.

## Examples

A line of delays from the first child and from the middle, and a style function over a list:

```ts
const delay = stagger({ step: 80 })
;[0, 1, 2, 3].map((index) => delay(index, 4)) // [0, 80, 160, 240]

const fromCentre = stagger({ step: 80, from: 'center' })
;[0, 1, 2, 3, 4].map((index) => fromCentre(index, 5)) // [160, 80, 0, 80, 160]

// In a style function over a list: the number is written in milliseconds.
const item = ({ index, count }: { index: number; count: number }) => ({
  ...animation({ keyframes: fade, duration: 400, fill: 'both' }),
  animationDelay: stagger({ step: 80, startDelay: 100 })(index, count),
})
```

A grid that ripples from its middle, and delays spread along an easing:

```ts
const ripple = stagger({ step: 100, grid: [3, 2], from: 'center' })
;[0, 1, 2, 3, 4, 5].map((index) => ripple(index, 6)) // the distance from the middle of the grid

const eased = stagger({ step: 100, ease: easeInOut })
;[0, 1, 2, 3].map((index) => eased(index, 4)) // the first and the last keep their delay
```

In React, a list whose items rise one after another:

```tsx
import { animation, easeOut, on, stagger } from '@umber-style/motion'
import { keyframes, styled } from '@umber-style/react'
import { renderToString } from 'react-dom/server'

const rise = keyframes(
  { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
  { label: 'rise' }
)
const delay = stagger({ step: 80 })

// Each item rises 80 ms after the one before it, and the hovered one grows.
const Item = styled('li', { name: 'Item' })<{ index: number; count: number }>(
  ({ index, count }) => ({
    ...animation({ keyframes: rise, duration: 400, easing: easeOut, fill: 'both' }),
    animationDelay: delay(index, count),
    ...on('hover', { scale: 1.05 }, { duration: 150 }),
  })
)

const items = ['One', 'Two', 'Three']
const html = renderToString(
  <ul>
    {items.map((label, index) => (
      <Item key={label} index={index} count={items.length}>
        {label}
      </Item>
    ))}
  </ul>
)
```
