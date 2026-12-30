// An app or a library that extends `Theme` through `vue-umber` types the theme of every name that
// hands out the same styling (#267). A module augmentation is global to its program, so each case is a
// program of its own (`vue-umber.tsconfig*.json`). Compiled by `pnpm typecheck`, never run.
import { styled as styled0, useTheme as useTheme0 } from 'vue-umber'
import { styled as styled1, useTheme as useTheme1 } from 'umber-style/vue'

declare module 'vue-umber' {
  interface Theme {
    augmented: { size: number }
  }
}

export function useReads(): void {
  // vue-umber
  const entry0: number = useTheme0().value.augmented.size
  // @ts-expect-error a key that no theme has: the theme is not `any`
  void useTheme0().value.missing
  styled0('div')(({ theme }) => {
    void theme.augmented.size
    // @ts-expect-error a key that no theme has
    void theme.missing
    return {}
  })
  void entry0
  // umber-style/vue
  const entry1: number = useTheme1().value.augmented.size
  // @ts-expect-error a key that no theme has: the theme is not `any`
  void useTheme1().value.missing
  styled1('div')(({ theme }) => {
    void theme.augmented.size
    // @ts-expect-error a key that no theme has
    void theme.missing
    return {}
  })
  void entry1
}
