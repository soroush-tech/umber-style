import {
  createEndlessError,
  type AnimateControls,
  type AnimateElementKeyframes,
  type AnimateOptions,
} from './animateOptions'
import { toCss } from './easingCss'

/**
 * Runs the browser's animation of `element` (`element.animate`) with the options of motion: milliseconds
 * as they are, an easing description as its CSS text. It never calls `commitStyles()` and writes no
 * `style` attribute, so the end state is the element's class unless `fill` keeps the effect. The caller
 * has checked the options and that the element animates.
 */
export function animateElement(
  element: Element,
  keyframes: AnimateElementKeyframes,
  options: AnimateOptions
): AnimateControls {
  const { duration, delay, endDelay, easing, iterations, direction, fill } = options
  const animation = element.animate(keyframes, {
    duration,
    delay,
    endDelay,
    easing: typeof easing === 'object' ? toCss(easing) : easing,
    iterations,
    direction,
    fill,
  })
  return {
    play: () => animation.play(),
    pause: () => animation.pause(),
    stop: () => animation.cancel(),
    complete() {
      if (iterations === Infinity) throw createEndlessError()
      animation.finish()
    },
    get time() {
      return Number(animation.currentTime ?? 0)
    },
    set time(next: number) {
      animation.currentTime = next
    },
    get speed() {
      return animation.playbackRate
    },
    set speed(next: number) {
      animation.playbackRate = next
    },
    // A stop rejects the animation's own promise; this one settles either way.
    finished: animation.finished.then(
      () => undefined,
      () => undefined
    ),
  }
}
