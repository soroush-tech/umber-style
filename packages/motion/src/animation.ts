import { formatTime, type MotionTime } from './time'
import {
  assertRangeValue,
  assertTimelineName,
  type AnimationRange,
  type AnimationTimeline,
} from './timeline'

/** The direction of the iterations of an animation. */
export type AnimationDirection = 'normal' | 'reverse' | 'alternate' | 'alternate-reverse'

/** What an animation applies before it starts and after it ends. */
export type AnimationFill = 'none' | 'forwards' | 'backwards' | 'both'

/** How an animation combines with the other animations and the style of the element. */
export type AnimationComposition = 'replace' | 'add' | 'accumulate'

interface AnimationBaseOptions {
  /** The name `keyframes()` returned, or the name of an `@keyframes` rule of your own. */
  keyframes: string
  /**
   * The easing between the keyframes: the default of each keyframe, not a curve over the whole
   * effect. CSS has no effect-wide easing, and the `easing` of a keyframe block wins over this one.
   * Default `linear`.
   */
  easing?: string
  /** A number of milliseconds, or a token or CSS time as text. Default 0. */
  delay?: MotionTime
  /** A number of iterations, or `infinite`. Default 1. */
  iterations?: number | 'infinite'
  /** Default `normal`. */
  direction?: AnimationDirection
  /** Default `none`, the default of CSS. */
  fill?: AnimationFill
  /** Default `replace`; any other value is written as `animation-composition`. */
  composition?: AnimationComposition
  /** The part of the timeline the animation plays over. Default `normal` to `normal`. */
  range?: AnimationRange
}

/**
 * What `animation()` takes. On the document timeline the duration is required; given another
 * timeline (`scroll()`, `view()`, a name) it defaults to `auto`, since the timeline sets the pace.
 */
export type AnimationOptions = AnimationBaseOptions &
  (
    | {
        /** The default, the document's. */
        timeline?: 'auto'
        /** A number of milliseconds, or a token or CSS time as text. */
        duration: MotionTime
      }
    | {
        /** `scroll()`, `view()` or a name from `viewTimeline()` or `scrollTimeline()`. */
        timeline: Exclude<AnimationTimeline, 'auto'>
        /** Default `auto`. */
        duration?: MotionTime
      }
  )

// A type alias, not an interface: an interface has no index signature, so it would not assign to a style.
/** The `animation-*` longhands of one animation, as a style object, in the order the design studio writes them. */
export type AnimationStyle = {
  animationName: string
  animationDuration: MotionTime
  animationTimingFunction: string
  animationDelay: MotionTime
  animationIterationCount: number | string
  animationDirection: string
  animationFillMode: string
  animationTimeline: string
  animationRangeStart: string
  animationRangeEnd: string
  /** Written only when it is not `replace`. */
  animationComposition?: string
}

/**
 * The style that runs the animation `keyframes` over an element: the `animation-*` longhands as a
 * plain object, to spread into a style or to put alone on a template line. A number for the
 * duration or the delay is milliseconds.
 *
 * Throws a `TypeError` for a timeline name or a range that is not written as CSS takes it, and for
 * a document timeline given no duration.
 */
export function animation(options: AnimationOptions): AnimationStyle {
  const {
    keyframes,
    easing = 'linear',
    delay = 0,
    iterations = 1,
    direction = 'normal',
    fill = 'none',
    composition = 'replace',
    timeline = 'auto',
    range = { start: 'normal', end: 'normal' },
  } = options
  const { start, end } = range
  const { duration = timeline === 'auto' ? undefined : 'auto' } = options
  if (duration === undefined) {
    throw new TypeError('animation(): give a duration, or a timeline other than the document.')
  }
  if (timeline.startsWith('--')) {
    assertTimelineName(timeline)
  }
  assertRangeValue(start)
  assertRangeValue(end)
  return {
    animationName: keyframes,
    animationDuration: duration,
    animationTimingFunction: easing,
    animationDelay: delay,
    animationIterationCount: iterations,
    animationDirection: direction,
    animationFillMode: fill,
    animationTimeline: timeline,
    animationRangeStart: start,
    animationRangeEnd: end,
    ...(composition !== 'replace' && { animationComposition: composition }),
  }
}

/**
 * The style that runs several animations at once: each longhand of the objects `animation()` made
 * is joined into a comma list, in the order given. When one of them has a composition and another
 * has none, the other counts as `replace`.
 */
export function animations(list: readonly [AnimationStyle, ...AnimationStyle[]]): AnimationStyle {
  const join = (pick: (item: AnimationStyle) => MotionTime, isTime = false): string =>
    list.map((item) => (isTime ? formatTime(pick(item)) : String(pick(item)))).join(', ')
  const hasComposition = list.some((item) => item.animationComposition !== undefined)
  return {
    animationName: join((item) => item.animationName),
    animationDuration: join((item) => item.animationDuration, true),
    animationTimingFunction: join((item) => item.animationTimingFunction),
    animationDelay: join((item) => item.animationDelay, true),
    animationIterationCount: join((item) => item.animationIterationCount),
    animationDirection: join((item) => item.animationDirection),
    animationFillMode: join((item) => item.animationFillMode),
    animationTimeline: join((item) => item.animationTimeline),
    animationRangeStart: join((item) => item.animationRangeStart),
    animationRangeEnd: join((item) => item.animationRangeEnd),
    ...(hasComposition && {
      animationComposition: join((item) => item.animationComposition ?? 'replace'),
    }),
  }
}
