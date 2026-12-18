'use client'

// No import of the client build: the server build exports this module as a client reference, and a
// server that loads that build with no bundler (which would make this module a reference) still loads
// it, with the server build of React. The default style is read when a function is called, from the
// state that the client entry made.
import type { ReactElement } from 'react'
import { readSharedState } from '@umber-style/core/internal'
import type { ThemeScopeProps } from '../types'

/** The two members of the default style that this module forwards to. */
interface DefaultScope {
  ThemeScope(props: ThemeScopeProps): ReactElement
  useThemeClass(): string | undefined
}

/** The default style of the client entry, which has been made by the time a component renders. */
function readDefaults(): DefaultScope {
  return readSharedState<DefaultScope>('react.default-style@1', () => {
    throw new Error(
      '[umber-style] ThemeScope and useThemeClass need the client build of @umber-style/react in this bundle: import it (for example `styled` or `ThemeProvider`) in a client module.'
    )
  })
}

/** `ThemeScope` of the default style: the wrapper of the nearest nested provider again around its children. */
export function ThemeScope(props: ThemeScopeProps): ReactElement {
  return readDefaults().ThemeScope(props)
}

/** `useThemeClass` of the default style: the class string of the wrapper of the nearest nested provider. */
export function useThemeClass(): string | undefined {
  return readDefaults().useThemeClass()
}
