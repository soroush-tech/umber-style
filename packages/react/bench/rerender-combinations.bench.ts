// What one operation is, in this file: one synchronous re-render of 48 sibling elements with unchanged
// props, in a document of jsdom, with production React and the built binding, of a component whose
// style is a function of one prop. The elements hold 8 distinct values of it, as many inputs as the
// input memo keeps, or 48, more than it keeps; each with the memo off (the default) and on
// (`inputMemo: true`). With more inputs than the memo keeps, no call is ever answered from it, so the
// memo stops recording after several misses in a row and the last case pays what the memo off pays (#296).
import type { BenchConfig } from '@soroush.tech/bench'
import { createElement, createSetup, mount, render } from './dom'

const COUNT = 48

/** The case that renders 48 elements holding `combinations` values of the prop, into a root of its own. */
function prepare(inputMemo: boolean, combinations: number) {
  const { style } = createSetup()
  const Bar = style.styled('div', {
    name: 'Bar',
    inputMemo,
    shouldForwardProp: (prop: string) => prop !== 'tone',
  })<{ tone: number }>({ position: 'relative' }, ({ tone }) => ({
    opacity: tone / 100,
    width: 100,
    ':hover': { opacity: 1 },
  }))
  const { root } = mount()
  const items = Array.from({ length: COUNT }, (_, index) => index)
  return () =>
    render(
      root,
      createElement(
        'div',
        null,
        items.map((index) => createElement(Bar, { key: index, tone: index % combinations }))
      )
    )
}

export default {
  name: 'react: 48 styled elements re-rendered, a function of a prop, by the number of inputs',
  cases: {
    '8 combinations, memo off': prepare(false, 8),
    '8 combinations, inputMemo: true': prepare(true, 8),
    '48 combinations, memo off': prepare(false, 48),
    '48 combinations, inputMemo: true': prepare(true, 48),
  },
} satisfies BenchConfig
