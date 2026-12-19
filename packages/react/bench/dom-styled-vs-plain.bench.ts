// What one operation is, in this file: one synchronous re-render of 50 sibling elements with the same
// props, in a document of jsdom, with production React and the built binding (`flushSync` around
// `root.render`). The element is made again every time, as a parent that renders again makes it, so
// React renders all 50 and finds nothing to change in the DOM.
//   plain           50 `div`s with a class name and three attributes
//   styled          50 styled `div`s with fixed styles and the same three attributes
//   styled, prop    50 styled `div`s whose style is a function of a prop, the prop unchanged
// jsdom computes no style, so the figure is the CPU cost of a render and nothing a browser does after it.
import type { BenchConfig } from '@soroush.tech/bench'
import { createElement, createSetup, mount, render } from './dom'

const COUNT = 50
const { style } = createSetup()
const Styled = style.styled('div', { name: 'Bar' })({ position: 'relative', width: 100, height: 8 })
const ByProp = style.styled('div', {
  name: 'BarProp',
  shouldForwardProp: (prop) => prop !== 'tone',
})<{
  tone: number
}>({ position: 'relative' }, ({ tone }) => ({ opacity: tone / 4, width: 100 }))

const attributes = { role: 'progressbar', 'aria-valuenow': 40, 'data-id': 'x' } as const

/** The case that renders `make(index)` for 50 indexes, into a root of its own. */
function prepare(make: (index: number) => ReturnType<typeof createElement>) {
  const { root } = mount()
  const items = Array.from({ length: COUNT }, (_, index) => index)
  return () => render(root, createElement('div', null, items.map(make)))
}

export default {
  name: 'react: 50 styled elements re-rendered against 50 plain ones',
  cases: {
    'plain elements': prepare((index) =>
      createElement('div', { key: index, className: 'bar', ...attributes })
    ),
    'styled elements, fixed styles': prepare((index) =>
      createElement(Styled, { key: index, ...attributes })
    ),
    'styled elements, style from a prop': prepare((index) =>
      createElement(ByProp, { key: index, tone: 2, ...attributes })
    ),
  },
} satisfies BenchConfig
