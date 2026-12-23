// What one operation is, in this file: one synchronous re-render of an outermost `ThemeProvider` around 10
// styled `div`s whose style is a function of a prop that changes every time, and of the theme, in a
// document of jsdom, with production React and the built binding. It is the page of a design system that
// ticks: the provider renders again, and so does every component under it, with a new value.
//   function of a prop, memo off      the default: the render must allocate what it did in 0.20.1 (#277)
//   function of a prop, input memo    the same with `inputMemo: true` on the components
//   fixed                             10 styled `div`s with object styles, the floor of the tree
// Read `alloc/iter`: the case with the memo off must stay near the one with the memo on, and a rise in
// what it allocates for a component is a rise of this column (about 70 bytes a component was #277).
import type { ElementType } from 'react'
import type { BenchConfig } from '@soroush.tech/bench'
import { createElement, createSetup, mount, render } from './dom'

const COUNT = 10

type Style = ReturnType<typeof createSetup>['style']

/** The case that renders the provider around `COUNT` of the component `define` makes, the prop `value` changing every time. */
function prepare(define: (style: Style) => ElementType) {
  const { style } = createSetup()
  const Component = define(style)
  const { root } = mount()
  const items = Array.from({ length: COUNT }, (_, index) => index)
  let tick = 0
  return () => {
    tick += 1
    render(
      root,
      createElement(
        style.ThemeProvider,
        { theme: { palette: { primary: '#d1531b', text: '#222222' } } },
        items.map((index) =>
          createElement(Component, {
            key: index,
            role: 'progressbar',
            value: (tick * 7 + index) % 100,
          })
        )
      )
    )
  }
}

/** A function of the prop `value` and of the theme, with the input memo as `inputMemo` says. */
const byProp = (inputMemo: boolean) => (style: Style) =>
  style.styled('div', {
    name: 'Bar',
    inputMemo,
    shouldForwardProp: (prop: string) => prop !== 'value',
  })<{
    value: number
  }>({ position: 'relative' }, ({ value, theme }) => ({
    width: `${value}%`,
    color: theme.palette.text,
    ':hover': { opacity: 1 },
  }))

export default {
  name: 'react: an outermost provider re-rendered around 10 styled elements with a changing prop',
  cases: {
    'styled, function of a prop (memo off, default)': prepare(byProp(false)),
    'styled, function of a prop, inputMemo: true': prepare(byProp(true)),
    'styled, fixed styles': prepare((style) =>
      style.styled('div', { name: 'Fixed' })({ position: 'relative', width: 100 })
    ),
  },
} satisfies BenchConfig
