// An app or a library that extends `Theme` through `@umber-style/react-hybrid` types the theme of every name that
// hands out the same styling (#267, #410). A module augmentation is global to its program, so each case is a
// program of its own (`scoped-react-hybrid-alone.tsconfig*.json`). Compiled by `pnpm typecheck`, never run.
import { styled as styled0, useTheme as useTheme0 } from '@umber-style/react-hybrid'

declare module '@umber-style/react-hybrid' {
  interface Theme {
    augmented: { size: number }
  }
}

export function useReads(): void {
  // @umber-style/react-hybrid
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
}
