// The type tests of `umber-style/react`: the web binding with its own types, not the shared set of
// `umber-style/react-hybrid`. `pnpm typecheck` compiles this file with and without the `react-native` export
// condition, and both must pass: the entry has no `react-native` condition.
import { expectTypeOf } from 'vitest'
import { createStyle, styled, useStyleValue } from 'umber-style/react'

describe('umber-style/react types', () => {
  it('accepts a nested selector at the top level of a style', () => {
    const Box = styled('div')({ '&:hover': { opacity: 0.8 } })
    expect(Box).toBeDefined()
  })

  it('accepts display: grid', () => {
    const Box = styled('div')({ display: 'grid' })
    expect(Box).toBeDefined()
  })

  it('has useStyleValue and createStyle', () => {
    expectTypeOf(useStyleValue).toBeFunction()
    expectTypeOf(createStyle).toBeFunction()
    expect(typeof useStyleValue).toBe('function')
  })
})
