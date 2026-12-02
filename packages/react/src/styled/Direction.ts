import { createElement, type ReactElement, type ReactNode } from 'react'
import type { Styled, Theme, ThemeRefs } from '../types'

/** The props of `Direction`. */
export interface DirectionProps {
  /** The direction of what it holds: the `dir` attribute of its wrapper, which `:dir()` reads. */
  readonly dir: 'ltr' | 'rtl'
  /** What is in that direction. */
  readonly children?: ReactNode
}

/**
 * `Direction` over the `styled` of a default style: what it holds in one direction (`<Direction dir="ltr">`
 * in a right-to-left page, or around the whole app), as a wrapper with `dir`, which the classes that
 * `rtl()` writes read through `:dir()`. It has no context and no hook, so one function serves both builds
 * and it renders the same in server components, a server render and the browser.
 */
export function createDirection(styled: Styled<ThemeRefs<Theme>>) {
  // A `div` whose class of the default style has `display: contents`, so it takes no space.
  const Wrapper = styled('div', { name: 'Direction' })({ display: 'contents' })
  return function Direction({ dir, children }: DirectionProps): ReactElement {
    return createElement(Wrapper, { dir }, children)
  }
}
