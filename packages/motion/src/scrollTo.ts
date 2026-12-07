import {
  createFinishedControls,
  type AnimatableValue,
  type AnimateControls,
} from './animateOptions'
import { animateValue } from './animateValue'
import { hasWindow, prefersReducedMotion, type DriverAxis } from './driver'
import type { Easing } from './easing'
import { clamp } from './interpolate'
import { readEdge, readMaxScroll, readScroll, writeScroll } from './scroller'
import type { StyleValueControl } from './styleValue'

/** What `scrollTo` scrolls to: a position in pixels, an element, or a selector of one. */
export type ScrollTarget = number | Element | string

/** The options of `scrollTo`. */
export interface ScrollToMotionOptions {
  /** How long the scroll takes, in milliseconds. 0 or more. */
  duration: number
  /** The easing of the scroll: a description or CSS text. Default `linear`. */
  easing?: Easing | string
  /** Pixels added to the position of the target: a negative one stops short of it. Default 0. */
  offset?: number
  /** Which scroll: `y` is vertical, `x` horizontal. Default `y`. */
  axis?: DriverAxis
  /** The element that scrolls. Default: the page. */
  container?: Element
}

/** What the visitor does that takes the scroll back: the wheel, a touch, a press and a key. */
const INPUT_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/** The position, on `axis`, at which the scroller shows `target`: the number itself, or where the element's edge is. */
function readTargetPosition(
  target: ScrollTarget,
  container: Element | undefined,
  axis: DriverAxis,
  from: number
): number {
  if (typeof target === 'number') return target
  let element: Element
  if (typeof target === 'string') {
    const found = (container ?? document).querySelector(target)
    if (found === null) throw new TypeError(`scrollTo(): no element matches "${target}".`)
    element = found
  } else {
    element = target
  }
  const origin = container === undefined ? 0 : readEdge(container, axis)
  return from + readEdge(element, axis) - origin
}

/**
 * Scrolls the page, or `container`, to `target` over `duration` milliseconds on the frame loop, with
 * motion's easing, and returns the controls of `animate()` (`pause`, `time`, `speed`, `finished`...).
 * It writes the position with `scrollTo` of the scroller, never a `style` attribute, and always at
 * once, so a `scroll-behavior: smooth` of the page does not slow it. The target is held between 0 and
 * the furthest the scroller can scroll, `offset` included.
 *
 * The visitor wins: a `wheel`, `touchstart`, `pointerdown` or `keydown` on the scroller stops it where
 * it is, as `stop()` does (`finished` resolves, nothing completes). Under `prefers-reduced-motion:
 * reduce` it jumps to the target at once and the controls are done. Where there is no window (a
 * server) it does nothing and the controls are done. A `TypeError` for a selector that matches nothing,
 * a `RangeError` for a duration that is not 0 or more.
 */
export function scrollTo(target: ScrollTarget, options: ScrollToMotionOptions): AnimateControls {
  const { duration, easing, offset = 0, axis = 'y', container } = options
  if (!Number.isFinite(duration) || duration < 0) {
    throw new RangeError('scrollTo(): duration must be a number of milliseconds, 0 or more.')
  }
  if (!hasWindow()) return createFinishedControls()
  const from = readScroll(container, axis)
  const to = clamp(
    0,
    readMaxScroll(container, axis),
    readTargetPosition(target, container, axis, from) + offset
  )
  if (prefersReducedMotion()) {
    writeScroll(container, axis, to)
    return createFinishedControls()
  }
  const scroller = container ?? window
  let position = from
  let halt!: () => void
  const stopOnInput = () => halt()
  const removeListeners = () => {
    for (const type of INPUT_EVENTS) scroller.removeEventListener(type, stopOnInput)
  }
  // The position of the scroller as a value, with the hooks `animateValue` needs to start and stop it.
  const scrolled = {
    get: () => position,
    set(next: number) {
      position = next
      writeScroll(container, axis, next)
    },
    jump: () => halt(),
  }
  const control: StyleValueControl = {
    start(stopper) {
      halt = () => {
        removeListeners()
        stopper()
      }
      for (const type of INPUT_EVENTS)
        scroller.addEventListener(type, stopOnInput, { passive: true })
    },
    complete: removeListeners,
  }
  return animateValue(scrolled as unknown as AnimatableValue, control, [from, to], {
    duration,
    easing,
  })
}
