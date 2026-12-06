import { describe, expectTypeOf, it } from 'vitest'
import type { ComputedRef } from 'vue'
import {
  globalStyles,
  keyframes,
  StyleSheet,
  styled,
  useStyle,
  useTheme,
  type Interpolation,
} from '@umber-style/vue'
import type { Expected } from '#case'
import type { IsExpectedRefs, Same } from './check'

// Every API of the default style of the Vue binding reads the theme of the case.

export const Box = styled('div')(({ theme }) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  expectTypeOf(theme.palette.primary).toBeString()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { color: theme.palette.primary }
})

export function useRead() {
  const theme = useTheme()
  expectTypeOf<Same<typeof theme, ComputedRef<Expected>>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.value.onlyDark).toBeString()
  return theme.value.palette.primary
}

export const sheet = StyleSheet.create((theme) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { box: { color: theme.palette.primary } }
})

export function useSheet() {
  return useStyle(sheet)
}

export const text: Interpolation = ({ theme }) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  return { color: theme.palette.primary }
}

export const globals = globalStyles((theme) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { body: { color: theme.palette.primary } }
})

export const spin = keyframes((theme) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { from: { color: theme.palette.primary }, to: { color: theme.palette.primary } }
})

// The checks above run when the compiler reads this file (tsconfig.*.json here); vitest does not run it.
describe('the registered theme in every API of Vue', () => {
  it('gives the APIs of this file their types', () => {
    expectTypeOf(spin).toBeString()
    expectTypeOf(sheet).not.toBeAny()
  })
})
