// What one operation is, in this file: one synchronous re-render of 50 sibling elements with the same
// props and the same theme, in a document of jsdom, with production React and the built binding. The
// parent makes its elements again every time, so React renders all 50 and each styled component asks the
// engine for its class again with an input that did not change.
//   plain                  50 `div`s with a class name
//   fixed                  50 styled `div`s with object styles
//   function of a prop     the style is a function of a prop (a new object each render, one of a few contents)
//   function of a prop, memo   the same over a cache with `hasStyleMemo`
//   function of a prop, input memo   the same with the input memo turned on (`inputMemo: true`); the cases above it leave it off, its default
//   function of the theme  the style reads the theme alone
// The gap between `fixed` and `function of a prop` is the cost an unchanged input pays today (#254).
import type { ElementType } from 'react'
import type { BenchConfig } from '@soroush.tech/bench'
import { createElement, createSetup, mount, render } from './dom'

const COUNT = 50
const props = { role: 'progressbar', 'aria-valuenow': 40 } as const

/** The case that renders `Component` 50 times with the same props, into a root of its own. */
function prepare(Component: ElementType, extra: Record<string, unknown> = {}) {
  const { root } = mount()
  const items = Array.from({ length: COUNT }, (_, index) => index)
  return () =>
    render(
      root,
      createElement(
        'div',
        null,
        items.map((index) => createElement(Component, { key: index, ...props, ...extra }))
      )
    )
}

/** A set of components over a cache with `options`. */
function components(options: Parameters<typeof createSetup>[0] = {}) {
  const { style } = createSetup(options)
  const filter = { shouldForwardProp: (prop: string) => prop !== 'tone' }
  return {
    fixed: style.styled('div', { name: 'Fixed' })({ position: 'relative', width: 100, height: 8 }),
    byProp: style.styled('div', { name: 'ByProp', ...filter })<{ tone: number }>(
      { position: 'relative' },
      ({ tone }) => ({ opacity: tone / 4, width: 100, ':hover': { opacity: 1 } })
    ),
    byPropInput: style.styled('div', { name: 'ByPropInput', inputMemo: true, ...filter })<{
      tone: number
    }>({ position: 'relative' }, ({ tone }) => ({
      opacity: tone / 4,
      width: 100,
      ':hover': { opacity: 1 },
    })),
    byTheme: style.styled('div', { name: 'ByTheme' })({ position: 'relative' }, ({ theme }) => ({
      color: theme.palette.text,
      width: 100,
    })),
  }
}

const plain = components()
const memo = components({ hasStyleMemo: true })

export default {
  name: 'react: 50 styled elements re-rendered with an unchanged style input',
  cases: {
    'plain elements': prepare('div', { className: 'bar' }),
    'styled, fixed styles': prepare(plain.fixed),
    'styled, function of a prop (memo off, default)': prepare(plain.byProp, { tone: 2 }),
    'styled, function of a prop (memo off), hasStyleMemo': prepare(memo.byProp, { tone: 2 }),
    'styled, function of a prop, inputMemo: true': prepare(plain.byPropInput, { tone: 2 }),
    'styled, function of the theme': prepare(plain.byTheme),
  },
} satisfies BenchConfig
