import { formatTime, type MotionTime } from './time'

/** What `transition()` takes. */
export interface TransitionOptions {
  /** The property that transitions, or `all`. Default `all`. */
  property?: string
  /** A number of milliseconds, or a token or CSS time as text. */
  duration: MotionTime
  /** Default `ease`, the default of CSS. */
  easing?: string
  /** A number of milliseconds, or a token or CSS time as text. Default 0, which is left out. */
  delay?: MotionTime
  /** `allow-discrete` lets a property that cannot be interpolated (`display`) switch at the middle. Default `normal`, which is left out. */
  behavior?: 'normal' | 'allow-discrete'
}

/** The style of a transition: the `transition` shorthand, which is a comma list for several. */
export type TransitionStyle = {
  transition: string
}

/**
 * The style that transitions `property`: `{ transition: 'opacity 300ms ease' }`, to spread into a
 * style or to put alone on a template line. The delay is written only when it is not 0, the
 * behavior only when it is `allow-discrete`.
 */
export function transition(options: TransitionOptions): TransitionStyle {
  const { property = 'all', duration, easing = 'ease', delay = 0, behavior = 'normal' } = options
  const parts = [property, formatTime(duration), easing]
  if (delay !== 0) {
    parts.push(formatTime(delay))
  }
  if (behavior === 'allow-discrete') {
    parts.push(behavior)
  }
  return { transition: parts.join(' ') }
}

/** The style that runs several transitions: the `transition` of each, joined into one list. */
export function transitions(list: readonly TransitionStyle[]): TransitionStyle {
  return { transition: list.map((item) => item.transition).join(', ') }
}
