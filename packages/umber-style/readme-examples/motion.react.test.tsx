// readme start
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
// readme end

it('renders each item with the class of its own delay', () => {
  const classes = [...html.matchAll(/<li class="([^"]+)"/g)].map((match) => match[1])
  expect(classes).toHaveLength(3)
  expect(new Set(classes).size).toBe(3)
  expect([0, 1, 2].map((index) => delay(index, 3))).toEqual([0, 80, 160])
})
