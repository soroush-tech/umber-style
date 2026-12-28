// One program with three bindings: a library that writes a theme for the web, for Vue and for a phone
// extends the `Theme` of each binding with a member of the same name and another type, and leaves the
// core's alone (#387). Compiled by tsc (tsconfig*.json here), apart from the rest: a module augmentation
// is global to the program.
import { describe, expectTypeOf, it } from 'vitest'
import type { Theme as CoreTheme } from '@umber-style/core'
import type { Theme as ReactTheme } from '@umber-style/react'
import type { Theme as NativeBindingTheme } from '@umber-style/react-native'
import type { Theme as VueTheme } from '@umber-style/vue'

interface Web {
  components: { card: string }
}

interface Phone {
  components: { card: number }
}

declare module '@umber-style/react' {
  interface Theme extends Web {}
}

declare module '@umber-style/vue' {
  interface Theme extends Web {}
}

declare module '@umber-style/react-native' {
  interface Theme extends Phone {}
}

// The checks run when the compiler reads this file (tsconfig*.json here).
describe('a theme of its own for each binding', () => {
  it('holds three types of one member in one program', () => {
    expectTypeOf<ReactTheme['components']>().toEqualTypeOf<Web['components']>()
    expectTypeOf<VueTheme['components']>().toEqualTypeOf<Web['components']>()
    expectTypeOf<NativeBindingTheme['components']>().toEqualTypeOf<Phone['components']>()
    expectTypeOf<CoreTheme>().not.toHaveProperty('components')
  })
})
