import type { Easing } from './easing'

/** How a change of layout is animated on React Native. */
export interface HybridLayoutTransitionOptions {
  /** One change, in milliseconds. 0 or more. */
  duration: number
  /** A description or CSS text. Default `ease`, as `transition()` writes. */
  easing?: Easing | string
  /** Milliseconds before it starts. Default 0. */
  delay?: number
}

/** The props of an element whose change of layout is animated: spread them on it, and never read them. None on the web. */
export interface HybridLayoutTransitionProps {
  // oxlint-disable-next-line typescript/no-explicit-any
  readonly layout?: any
}

/** No props: what `useLayoutTransition` gives on the web. */
const NO_LAYOUT_PROPS: HybridLayoutTransitionProps = Object.freeze({})

/**
 * No props to spread on the web: a size that pushes content animates by the `transition` of its style
 * there, and the options are not read.
 */
export function useLayoutTransition(
  _options: HybridLayoutTransitionOptions
): HybridLayoutTransitionProps {
  return NO_LAYOUT_PROPS
}
