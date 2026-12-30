// An app or a library that extends `Theme` through `@umber-style/react` types the theme of every name that
// hands out the same styling (#267). A module augmentation is global to its program, so each case is a
// program of its own (`umber-style-scoped-react.tsconfig*.json`). Compiled by `pnpm typecheck`, never run.
import { styled as styled0, useTheme as useTheme0 } from 'umber-style/react'
import { styled as styled1, useTheme as useTheme1 } from 'react-umber'
import { styled as styled2, useTheme as useTheme2 } from 'umber-style/react-hybrid'
import { styled as styled3, useTheme as useTheme3 } from 'react-hybrid-umber'

declare module '@umber-style/react' {
  interface Theme {
    augmented: { size: number }
  }
}

export function useReads(): void {
  // umber-style/react
  const entry0: number = useTheme0().augmented.size
  // @ts-expect-error a key that no theme has: the theme is not `any`
  void useTheme0().missing
  styled0('div')(({ theme }) => {
    void theme.augmented.size
    // @ts-expect-error a key that no theme has
    void theme.missing
    return {}
  })
  void entry0
  // react-umber
  const entry1: number = useTheme1().augmented.size
  // @ts-expect-error a key that no theme has: the theme is not `any`
  void useTheme1().missing
  styled1('div')(({ theme }) => {
    void theme.augmented.size
    // @ts-expect-error a key that no theme has
    void theme.missing
    return {}
  })
  void entry1
  // umber-style/react-hybrid
  const entry2: number = useTheme2().augmented.size
  // @ts-expect-error a key that no theme has: the theme is not `any`
  void useTheme2().missing
  styled2('div')(({ theme }) => {
    void theme.augmented.size
    // @ts-expect-error a key that no theme has
    void theme.missing
    return {}
  })
  void entry2
  // react-hybrid-umber
  const entry3: number = useTheme3().augmented.size
  // @ts-expect-error a key that no theme has: the theme is not `any`
  void useTheme3().missing
  styled3('div')(({ theme }) => {
    void theme.augmented.size
    // @ts-expect-error a key that no theme has
    void theme.missing
    return {}
  })
  void entry3
}
