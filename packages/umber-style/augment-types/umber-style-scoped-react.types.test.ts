// An app or a library that extends `Theme` through `@umber-style/react` types the theme of every name that
// hands out the same styling (#267). A module augmentation is global to its program, so each case is a
// program of its own (`umber-style-scoped-react.tsconfig*.json`). Compiled by `pnpm typecheck`.
import { describe, expectTypeOf, it } from 'vitest'
import { styled as styled0, useTheme as useTheme0 } from 'umber-style/react'
import { styled as styled1, useTheme as useTheme1 } from 'react-umber'
import { styled as styled2, useTheme as useTheme2 } from 'umber-style/react-hybrid'
import { styled as styled3, useTheme as useTheme3 } from 'react-hybrid-umber'

declare module '@umber-style/react' {
  interface Theme {
    augmented: { size: number }
  }
}

describe('the theme that each name gives', () => {
  it('umber-style/react', () => {
    expectTypeOf<ReturnType<typeof useTheme0>['augmented']['size']>().toEqualTypeOf<number>()
    expectTypeOf<ReturnType<typeof useTheme0>>().not.toHaveProperty('missing')
    styled0('div')(({ theme }) => {
      expectTypeOf(theme.augmented.size).not.toBeAny()
      expectTypeOf(theme).not.toHaveProperty('missing')
      return {}
    })
  })

  it('react-umber', () => {
    expectTypeOf<ReturnType<typeof useTheme1>['augmented']['size']>().toEqualTypeOf<number>()
    expectTypeOf<ReturnType<typeof useTheme1>>().not.toHaveProperty('missing')
    styled1('div')(({ theme }) => {
      expectTypeOf(theme.augmented.size).not.toBeAny()
      expectTypeOf(theme).not.toHaveProperty('missing')
      return {}
    })
  })

  it('umber-style/react-hybrid', () => {
    expectTypeOf<ReturnType<typeof useTheme2>['augmented']['size']>().toEqualTypeOf<number>()
    expectTypeOf<ReturnType<typeof useTheme2>>().not.toHaveProperty('missing')
    styled2('div')(({ theme }) => {
      expectTypeOf(theme.augmented.size).not.toBeAny()
      expectTypeOf(theme).not.toHaveProperty('missing')
      return {}
    })
  })

  it('react-hybrid-umber', () => {
    expectTypeOf<ReturnType<typeof useTheme3>['augmented']['size']>().toEqualTypeOf<number>()
    expectTypeOf<ReturnType<typeof useTheme3>>().not.toHaveProperty('missing')
    styled3('div')(({ theme }) => {
      expectTypeOf(theme.augmented.size).not.toBeAny()
      expectTypeOf(theme).not.toHaveProperty('missing')
      return {}
    })
  })
})
