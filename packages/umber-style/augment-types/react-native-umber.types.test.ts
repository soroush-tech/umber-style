// An app or a library that extends `Theme` through `react-native-umber` types the theme of every name that
// hands out the same styling (#267). A module augmentation is global to its program, so each case is a
// program of its own (`react-native-umber.tsconfig*.json`). Compiled by `pnpm typecheck`.
import { describe, expectTypeOf, it } from 'vitest'
import { styled as styled0, useTheme as useTheme0 } from 'react-native-umber'
import { styled as styled1, useTheme as useTheme1 } from 'umber-style/react-native'

declare module 'react-native-umber' {
  interface Theme {
    augmented: { size: number }
  }
}

describe('the theme that each name gives', () => {
  it('react-native-umber', () => {
    expectTypeOf<ReturnType<typeof useTheme0>['augmented']['size']>().toEqualTypeOf<number>()
    expectTypeOf<ReturnType<typeof useTheme0>>().not.toHaveProperty('missing')
    styled0('div')(({ theme }) => {
      expectTypeOf(theme.augmented.size).not.toBeAny()
      expectTypeOf(theme).not.toHaveProperty('missing')
      return {}
    })
  })

  it('umber-style/react-native', () => {
    expectTypeOf<ReturnType<typeof useTheme1>['augmented']['size']>().toEqualTypeOf<number>()
    expectTypeOf<ReturnType<typeof useTheme1>>().not.toHaveProperty('missing')
    styled1('div')(({ theme }) => {
      expectTypeOf(theme.augmented.size).not.toBeAny()
      expectTypeOf(theme).not.toHaveProperty('missing')
      return {}
    })
  })
})
