/** How a layout transition of the animation driver runs. */
export interface LayoutTransitionTiming {
  /** One change, in milliseconds. */
  readonly duration: number
  /** The progress at `t`, 0 to 1: a worklet. */
  readonly easing: (t: number) => number
  /** Milliseconds before it starts. */
  readonly delay: number
}

/** The part of the animation driver that animates a change of layout; `AnimatedDriver` extends it. */
export interface LayoutDriver {
  /** The library's layout transition with `timing`, for `useLayoutTransition` of `@umber-style/motion`. */
  layoutTransition(timing: LayoutTransitionTiming): object
}
