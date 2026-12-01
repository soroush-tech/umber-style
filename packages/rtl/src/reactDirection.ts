import { createElement, type ReactElement, type ReactNode } from 'react'
import { styled } from '@umber-style/react'

/** The props of `Direction`. */
export interface DirectionProps {
  /** The direction of what it holds: the `dir` attribute of its wrapper, which `:dir()` reads. */
  readonly dir: 'ltr' | 'rtl'
  /** What is in that direction. */
  readonly children?: ReactNode
}

/** The wrapper: a `div` whose class of the default style has `display: contents`, so it takes no space. */
const Wrapper = styled('div', { name: 'Direction' })({ display: 'contents' })

/**
 * What it holds in one direction (`<Direction dir="ltr">` in a right-to-left page, or around the whole
 * app): a wrapper with `dir`, which the classes that `rtl()` writes read through `:dir()`. It has no
 * context, so it renders the same in server components, a server render and the browser.
 */
export function Direction({ dir, children }: DirectionProps): ReactElement {
  return createElement(Wrapper, { dir }, children)
}
