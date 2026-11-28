import { createComponentWrappers } from '@umber-style/core/internal'
import { createElement } from 'react'

/**
 * Makes `withTheme` and `withStyle` over the `useTheme` and `useStyle` of one style, with the
 * `createElement` of React: the hooks in the client build, the plain functions of the same names in the
 * server components build.
 */
export function createWrappers(useTheme: () => unknown, useStyle: (sheet: never) => unknown) {
  return createComponentWrappers({ useTheme, useStyle, createElement })
}
