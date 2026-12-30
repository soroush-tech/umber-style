// An app or a library that extends `Theme` through `umber-style/vue` types the theme of every name that
// hands out the same styling (#267). A module augmentation is global to its program, so each case is a
// program of its own (`umber-style-vue.tsconfig*.json`). Compiled by `pnpm typecheck`, never run.
import { styled as styled0, useTheme as useTheme0 } from 'umber-style/vue'
import { styled as styled1, useTheme as useTheme1 } from 'vue-umber'
import { styled as styled2, useTheme as useTheme2 } from '@umber-style/vue'

declare module 'umber-style/vue' {
  interface Theme {
    augmented: { size: number }
  }
}

export function useReads(): void {
  // umber-style/vue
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
  // vue-umber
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
  // @umber-style/vue
  const entry2: number = useTheme2().value.augmented.size
  // @ts-expect-error a key that no theme has: the theme is not `any`
  void useTheme2().value.missing
  styled2('div')(({ theme }) => {
    void theme.augmented.size
    // @ts-expect-error a key that no theme has
    void theme.missing
    return {}
  })
  void entry2
}
