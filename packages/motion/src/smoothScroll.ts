import { hasWindow, prefersReducedMotion, type DriverAxis } from './driver'
import { cancelFrame, frame, type FrameData } from './frame'
import { clamp } from './interpolate'
import { readMaxScroll, readScroll, writeScroll } from './scroller'

/** The milliseconds in which the scroll covers 63% of what is left to its target. */
const DEFAULT_SMOOTHING = 120

/** The pixels a line of a wheel that counts lines is worth. */
const LINE_HEIGHT = 16

/** The distance, in pixels, under which the scroll has arrived. */
const REST_DISTANCE = 0.5

/** How far, in pixels, the scroller may be from where the last frame left it before something else is taken to have moved it. */
const MOVED_BY_OTHER = 1

/** The options of `smoothScroll`. */
export interface SmoothScrollOptions {
  /** The element that scrolls. Default: the page. */
  readonly container?: Element
  /** Which scroll: `y` is vertical, `x` horizontal. Default `y`. */
  readonly axis?: DriverAxis
  /** The time constant of the glide, in milliseconds: the larger, the softer. More than 0. Default 120. */
  readonly smoothing?: number
}

/** Whether `node`, below the scroller, has an ancestor before the scroller that scrolls on `axis`: the wheel belongs to that one. */
function isInsideNestedScroller(
  node: EventTarget | null,
  container: Element | undefined,
  axis: DriverAxis
): boolean {
  const isY = axis === 'y'
  let element = node instanceof Element ? node : null
  while (
    element !== null &&
    element !== container &&
    element !== document.body &&
    element !== document.documentElement
  ) {
    const style = getComputedStyle(element)
    const overflow = isY ? style.overflowY : style.overflowX
    const room = isY
      ? element.scrollHeight - element.clientHeight
      : element.scrollWidth - element.clientWidth
    if ((overflow === 'auto' || overflow === 'scroll') && room > 0) return true
    element = element.parentElement
  }
  return false
}

/** The size of one page of the scroller along the axis: `isY` is the height, otherwise the width. */
function readPageSize(container: Element | undefined, isY: boolean): number {
  if (container === undefined) return isY ? window.innerHeight : window.innerWidth
  return isY ? container.clientHeight : container.clientWidth
}

/** How many pixels a wheel event asks for on `axis`: lines and pages are turned into pixels. */
function readWheelDelta(
  event: WheelEvent,
  container: Element | undefined,
  axis: DriverAxis
): number {
  const isY = axis === 'y'
  const page = readPageSize(container, isY)
  const scale = [1, LINE_HEIGHT, page][event.deltaMode] as number
  return (isY ? event.deltaY : event.deltaX) * scale
}

/**
 * Starts smooth scrolling of the page, or of `container`, and returns what stops it and gives native
 * scrolling back. It is off until called. A wheel moves a target position and the scroll glides to it on
 * the frame loop, closing the distance with a time constant of `smoothing` milliseconds (`scrollTo` of
 * the scroller, never a `style` attribute). It leaves to the browser: a wheel over a nested scrollable
 * element, `ctrl` + wheel (zoom), a wheel the page already handled, a wheel at the end of the scroll
 * (so the scroll passes to what holds the page), touch, keyboard, the scrollbar and anchors. When
 * something else moves the scroller during a glide, the glide stops and the next wheel starts from where
 * it is. With `prefers-reduced-motion: reduce`, or where there is no window (a server), it does nothing.
 * A `RangeError` for a `smoothing` that is not more than 0.
 */
export function smoothScroll(options: SmoothScrollOptions = {}): () => void {
  const { container, axis = 'y', smoothing = DEFAULT_SMOOTHING } = options
  if (!Number.isFinite(smoothing) || smoothing <= 0) {
    throw new RangeError('smoothScroll(): smoothing must be a number of milliseconds, more than 0.')
  }
  if (!hasWindow() || prefersReducedMotion()) return () => undefined
  const scroller = container ?? window
  let target = 0
  let written = 0
  let isRunning = false
  const stop = () => {
    isRunning = false
    cancelFrame(tick)
  }
  // One read then one write, in this order, once a frame.
  const tick = ({ delta }: Readonly<FrameData>) => {
    if (Math.abs(readScroll(container, axis) - written) > MOVED_BY_OTHER) return stop()
    const next = written + (target - written) * (1 - Math.exp(-delta / smoothing))
    const isArrived = Math.abs(target - next) < REST_DISTANCE
    written = isArrived ? target : next
    writeScroll(container, axis, written)
    if (isArrived) stop()
  }
  const onWheel = (event: Event) => {
    const wheel = event as WheelEvent
    if (
      wheel.defaultPrevented ||
      wheel.ctrlKey ||
      isInsideNestedScroller(wheel.target, container, axis)
    )
      return
    const base = isRunning ? target : readScroll(container, axis)
    const next = clamp(
      0,
      readMaxScroll(container, axis),
      base + readWheelDelta(wheel, container, axis)
    )
    if (next === base) return
    wheel.preventDefault()
    if (!isRunning) {
      written = base
      isRunning = true
      frame.render(tick, true)
    }
    target = next
  }
  scroller.addEventListener('wheel', onWheel, { passive: false })
  return () => {
    scroller.removeEventListener('wheel', onWheel)
    stop()
  }
}
