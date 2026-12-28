import { REDUCED_MOTION, type ReduceMotion } from './reduce'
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
  /** A number of iterations, 0 or more, or `infinite`; `Infinity` is written as `infinite`. Default 1. */
  iterations?: number | 'infinite'
  /** Default `normal`. */
  direction?: AnimationDirection
  /** Default `none`, the default of CSS. */
  fill?: AnimationFill
  /** Default `replace`; any other value is written as `animation-composition`. */
  composition?: AnimationComposition
  /** The part of the timeline the animation plays over. Default `normal` to `normal`. */
  range?: AnimationRange
  /**
   * What a visitor who asked for less motion gets. `end` (the default) writes a block under
   * `prefers-reduced-motion: reduce` after the animation's declarations that shows the element as it
   * is when the motion is over: the end of an animation that holds it, else its own style. `none`
   * writes no block.
   */
  reduce?: ReduceMotion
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
/**
 * The longhands that the reduced-motion block of an animation overrides: `animationName` alone
 * (`none`) where the animation is removed, the other six where it is landed on its end. A list made
 * by `animations()` can hold both.
 */
export type ReducedAnimationStyle = {
  animationName?: string
  animationDuration?: MotionTime
  animationDelay?: MotionTime
  animationIterationCount?: number | string
  animationDirection?: string
  animationFillMode?: string
  animationTimeline?: string
}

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
  /** Written after the longhands, unless `reduce` is `none`: the animation landed on its end, or removed. */
  [REDUCED_MOTION]?: ReducedAnimationStyle
}

/** An animation with no trigger of its own: the style of `on('enter')` has the key, so it does not assign. */
type UntriggeredAnimation = AnimationStyle & { timelineTrigger?: never }

/**
 * The reduced-motion block of an animation with these longhands. One that holds its end (fill
 * `forwards` or `both`, a whole count) runs for no time, once, on the document's clock, towards the
 * keyframe it would have ended on. Any other is removed, so the element has its own style.
 */
export function reducedAnimation(
  fill: string,
  count: number | string,
  direction: string
): ReducedAnimationStyle {
  const holds = fill === 'forwards' || fill === 'both'
  if (!holds || typeof count !== 'number' || !Number.isInteger(count)) {
    return { animationName: 'none' }
  }
  const isReversed = direction.endsWith('reverse')
  // An even count of alternating passes ends where it began. A count of 0 never leaves its start.
  const isFlipped = direction.startsWith('alternate') && count % 2 === 0
  const endsOnFirst = count === 0 ? !isReversed : isReversed !== isFlipped
  return {
    animationDuration: '0s',
    animationDelay: '0s',
    animationIterationCount: 1,
    // One pass in this direction ends on the first keyframe reversed, on the last otherwise.
    animationDirection: endsOnFirst ? 'reverse' : 'normal',
    animationFillMode: 'both',
    animationTimeline: 'auto',
  }
}

/** The longhands a reduced-motion block can set, in the order they are written. */
const REDUCED_KEYS = [
  'animationName',
  'animationDuration',
  'animationDelay',
  'animationIterationCount',
  'animationDirection',
  'animationFillMode',
  'animationTimeline',
] as const

/**
 * The style that runs the animation `keyframes` over an element: the `animation-*` longhands as a
 * plain object, to spread into a style or to put alone on a template line. A number for the
 * duration or the delay is milliseconds.
 *
 * Throws a `TypeError` for a timeline name or a range that is not written as CSS takes it, and for
 * a document timeline given no duration, and a `RangeError` for a number of iterations that is
 * negative or `NaN`. Unless `reduce` is `none`, the style ends with a block under
 * `prefers-reduced-motion: reduce` that shows the element as it is when the motion is over (see
 * `reducedAnimation`). The block is worked out from the options: a longhand written over the result
 * does not change it.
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
    reduce = 'end',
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
  if (typeof iterations === 'number' && (iterations < 0 || Number.isNaN(iterations))) {
    throw new RangeError('animation(): iterations must be 0 or more, or infinite.')
  }
  // CSS and the React Native driver both spell an endless count `infinite`; `Infinity` is not CSS.
  const count = iterations === Infinity ? 'infinite' : iterations
  return {
    animationName: keyframes,
    animationDuration: duration,
    animationTimingFunction: easing,
    animationDelay: delay,
    animationIterationCount: count,
    animationDirection: direction,
    animationFillMode: fill,
    animationTimeline: timeline,
    animationRangeStart: start,
    animationRangeEnd: end,
    ...(composition !== 'replace' && { animationComposition: composition }),
    ...(reduce === 'end' && { [REDUCED_MOTION]: reducedAnimation(fill, count, direction) }),
  }
}

/**
 * The style that runs several animations at once: each longhand of the objects `animation()` made
 * is joined into a comma list, in the order given. When one of them has a composition and another
 * has none, the other counts as `replace`. The reduced-motion block is the same join over the
 * longhands that the blocks set, an item whose block does not set one counting as its own value: a
 * removed animation has `none` in its place of the names, and the others keep theirs.
 *
 * Takes what `animation()` or `animations()` returned. An `on('enter')` result is refused, by the types
 * and with a `TypeError`: the join keeps the longhands alone, so its trigger would be lost.
 */
export function animations(
  list: readonly [UntriggeredAnimation, ...UntriggeredAnimation[]]
): AnimationStyle {
  if (list.some((item) => 'timelineTrigger' in item)) {
    throw new TypeError(
      "animations(): an on('enter') result cannot be joined, its trigger would be lost. Write on('enter', animations([a, b]), options)."
    )
  }
  const join = (pick: (item: AnimationStyle) => MotionTime, isTime = false): string =>
    list.map((item) => (isTime ? formatTime(pick(item)) : String(pick(item)))).join(', ')
  const reducedKeys = REDUCED_KEYS.filter((key) =>
    list.some((item) => item[REDUCED_MOTION]?.[key] !== undefined)
  )
  const joinReduced = (key: (typeof REDUCED_KEYS)[number]): string => {
    const isTime = key === 'animationDuration' || key === 'animationDelay'
    return list
      .map((item) => {
        const value = item[REDUCED_MOTION]?.[key] ?? item[key]
        return isTime ? formatTime(value as MotionTime) : String(value)
      })
      .join(', ')
  }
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
    ...(reducedKeys.length > 0 && {
      [REDUCED_MOTION]: Object.fromEntries(reducedKeys.map((key) => [key, joinReduced(key)])),
    }),
  }
}
