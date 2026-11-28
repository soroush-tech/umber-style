import { createComponentWrappers } from '@umber-style/core/internal'
import { createElement } from 'react'

/** Makes `withTheme` and `withStyle` of React Native over the `useTheme` and `useStyle` of one style. */
export function createWrappers(useTheme: () => unknown, useStyle: (sheet: never) => unknown) {
  return createComponentWrappers({ useTheme, useStyle, createElement })
}
