import { describe, expectTypeOf, it } from 'vitest'
import type { Register, Theme } from '@umber-style/core'
import type { IsExpected } from './check'

declare const theme: Theme

// The checks run when the compiler reads this file (tsconfig.*.json here); vitest does not run it.
describe('the registered theme of the core', () => {
  it('is the theme of the case', () => {
    expectTypeOf<IsExpected<typeof theme>>().toEqualTypeOf<true>()
    expectTypeOf(theme.palette.primary).toBeString()
    expectTypeOf<Register>().not.toBeAny()

    // @ts-expect-error a key that only one theme has, or none
    expectTypeOf(theme.onlyDark).toBeString()
  })
})
