import { cancelFrame, frame, type FrameData } from './frame'
import { hasWindow, withDestroy, type DriverAxis } from './driver'
import { readScroll } from './scroller'
import { styleValue, type StyleValue, type StyleValueCacheOption } from './styleValue'

/** The milliseconds in which the velocity of a scroller that stopped halves. */
const HALF_LIFE_MS = 50

/** The velocity, in pixels per second, under which the value is 0 and sampling stops. */
const REST_VELOCITY = 1

/** The options of `scrollVelocityValue`. */
export interface ScrollVelocityValueOptions extends StyleValueCacheOption {
  /** The element that scrolls. Default: the page. */
  readonly container?: Element
  /** Which scroll to follow: `y` is vertical, `x` horizontal. Default `y`. */
  readonly axis?: DriverAxis
}

/**
 * A value of how fast the page or `container` scrolls on `axis`, in pixels per second (negative going
 * up or left). A `scroll` event starts sampling on the frame loop: each frame reads the position in the
 * `read` step, works the velocity out of the distance and the frame's time, and writes it in the
 * `render` step. When the position stops changing the velocity halves every 50 ms, and below 1 px/s it
 * is 0 and sampling stops, so a page at rest costs nothing. It starts at 0; where there is no window (a
 * server) it stays there. Setting it up reads no position, which would force a layout: the frame of
 * the first scroll reads where to measure from and leaves the value at 0. `destroy()` removes the
 * listener and the value.
 */
export function scrollVelocityValue(options: ScrollVelocityValueOptions = {}): StyleValue {
  const { container, axis = 'y', cache } = options
  const value = styleValue(0, { cache })
  if (!hasWindow()) return value
  const scroller = container ?? window
  // The position of the frame before: none until the first frame has read it.
  let last: number | undefined
  let velocity = 0
  let isSampling = false
  const write = () => value.set(velocity)
  const sample = ({ delta }: Readonly<FrameData>) => {
    const position = readScroll(container, axis)
    if (last === undefined) {
      last = position
      return
    }
    // Two frames can carry one timestamp: a delta of at least a millisecond keeps the division finite.
    velocity =
      position === last
        ? velocity * 0.5 ** (delta / HALF_LIFE_MS)
        : (position - last) / (Math.max(delta, 1) / 1000)
    last = position
    if (Math.abs(velocity) < REST_VELOCITY) {
      velocity = 0
      isSampling = false
      cancelFrame(sample)
    }
    frame.render(write, false, true)
  }
  const onScroll = () => {
    if (isSampling) return
    isSampling = true
    frame.read(sample, true)
  }
  scroller.addEventListener('scroll', onScroll, { passive: true })
  return withDestroy(value, () => {
    scroller.removeEventListener('scroll', onScroll)
    cancelFrame(sample)
    cancelFrame(write)
  })
}
