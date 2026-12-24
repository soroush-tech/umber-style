import { hasWindow, type DriverAxis } from './driver'
import { cancelFrame, frame, type FrameData } from './frame'
import { clamp } from './interpolate'
import { listen, noop } from './listen'
import { readMaxScroll, readScroll } from './scroller'
import { registerCleanup } from './scope'

/** Where a scroller is on one axis. */
export interface ScrollAxisInfo {
  /** The scroll position, in pixels. */
  readonly current: number
  /** How far it has scrolled, from 0 to 1: 0 where there is nothing to scroll. */
  readonly progress: number
  /** The furthest it can scroll, in pixels. */
  readonly scrollLength: number
  /** How fast it moves, in pixels per second: 0 at rest and in the first call, negative going up or left. */
  readonly velocity: number
}

/** Where a scroller is on both axes, and when. */
export interface ScrollInfo {
  readonly x: ScrollAxisInfo
  readonly y: ScrollAxisInfo
  /** The time of the frame, in milliseconds. */
  readonly time: number
}

/** The options of `scrollInfo`. */
export interface ScrollInfoOptions {
  /** The element that scrolls. Default: the page. */
  readonly container?: Element
}

const AXES: readonly DriverAxis[] = ['x', 'y']

/**
 * Calls `fn` with where the page or `container` is on both axes, once per frame while it scrolls, and
 * once more in the frame where it is seen at rest (velocity 0). It measures in the `read` step. It
 * listens to `scroll`, starts sampling the frames with it, and stops when the position has not changed
 * for a frame, so a page at rest costs nothing. Setting it up reads no position and no size, which
 * would force a layout: the first reading is in the frame of the first scroll, and its velocity is 0,
 * with no position before it to measure from. Returns what stops it. Where there is no window (a
 * server) it listens to nothing.
 */
export function scrollInfo(
  fn: (info: ScrollInfo) => void,
  options: ScrollInfoOptions = {}
): () => void {
  if (!hasWindow()) return noop
  const { container } = options
  // The position of the frame before, on each axis: none until the first frame has read it.
  const last: Partial<Record<DriverAxis, number>> = {}
  let isSampling = false
  const sample = ({ delta, timestamp }: Readonly<FrameData>) => {
    let isMoving = false
    const read = (axis: DriverAxis): ScrollAxisInfo => {
      const current = readScroll(container, axis)
      const scrollLength = readMaxScroll(container, axis)
      const previous = last[axis]
      // Two frames can carry one timestamp: a delta of at least a millisecond keeps the division finite.
      const velocity =
        previous === undefined ? 0 : (current - previous) / (Math.max(delta, 1) / 1000)
      // With nothing to compare with, it counts as moving: the next frame tells.
      if (current !== previous) isMoving = true
      last[axis] = current
      return {
        current,
        progress: scrollLength > 0 ? clamp(0, 1, current / scrollLength) : 0,
        scrollLength,
        velocity,
      }
    }
    const [x, y] = AXES.map(read)
    if (!isMoving) {
      isSampling = false
      cancelFrame(sample)
    }
    fn({ x, y, time: timestamp })
  }
  const stopListening = listen(
    container ?? window,
    'scroll',
    () => {
      if (isSampling) return
      isSampling = true
      frame.read(sample, true)
    },
    { passive: true }
  )
  return registerCleanup(() => {
    stopListening()
    cancelFrame(sample)
  })
}
