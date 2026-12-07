import { withDestroy, hasWindow, type DriverAxis } from './driver'
import { cancelFrame, frame } from './frame'
import { clamp } from './interpolate'
import { styleValue, type StyleValue, type StyleValueCacheOption } from './styleValue'

/** Where the value is before the pointer has moved, and on a server: the middle. */
const INITIAL = 0.5

/** The options of `pointerValue`. */
export interface PointerValueOptions extends StyleValueCacheOption {
  /** The element whose box the position is within. Default: the window. */
  readonly element?: Element
  /** Which coordinate to follow: `x` is left to right, `y` top to bottom. Default `x`. */
  readonly axis?: DriverAxis
}

/** Where the box starts on `axis`, in client coordinates, and how long it is: the element's, else the window's. */
function readBox(element: Element | undefined, axis: DriverAxis): { start: number; size: number } {
  const isX = axis === 'x'
  if (element === undefined) return { start: 0, size: isX ? window.innerWidth : window.innerHeight }
  const rect = element.getBoundingClientRect()
  return isX ? { start: rect.left, size: rect.width } : { start: rect.top, size: rect.height }
}

/**
 * A value from 0 to 1 for where the pointer is within the box of `element` (the window by default) on
 * `axis`: 0 at the start edge, 1 at the end edge, held there outside the box. It listens to `pointermove`
 * on the window, measures in the `read` step of the frame loop and writes once in the `render` step, so
 * many moves in a frame are one write. It starts at 0.5; where there is no window (a server) it stays
 * there and listens to nothing. `destroy()` removes the listener and the value.
 */
export function pointerValue(options: PointerValueOptions = {}): StyleValue {
  const { element, axis = 'x', cache } = options
  const value = styleValue(INITIAL, { cache })
  if (!hasWindow()) return value
  let client = 0
  let fraction = INITIAL
  let isQueued = false
  const write = () => value.set(fraction)
  const measure = () => {
    isQueued = false
    const { start, size } = readBox(element, axis)
    fraction = size > 0 ? clamp(0, 1, (client - start) / size) : INITIAL
    frame.render(write, false, true)
  }
  const onMove = (event: PointerEvent) => {
    client = axis === 'x' ? event.clientX : event.clientY
    if (isQueued) return
    isQueued = true
    frame.read(measure)
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  return withDestroy(value, () => {
    window.removeEventListener('pointermove', onMove)
    cancelFrame(measure)
    cancelFrame(write)
  })
}
