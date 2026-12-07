import type { DriverAxis } from './driver'

/** Where a scroller is scrolled to on `axis`, in pixels: the container's, or the page's when there is none. */
export function readScroll(container: Element | undefined, axis: DriverAxis): number {
  if (container === undefined) return axis === 'y' ? window.scrollY : window.scrollX
  return axis === 'y' ? container.scrollTop : container.scrollLeft
}

/** The furthest a scroller can scroll on `axis`, in pixels; never below 0. */
export function readMaxScroll(container: Element | undefined, axis: DriverAxis): number {
  const isY = axis === 'y'
  if (container === undefined) {
    const { documentElement } = document
    const size = isY
      ? documentElement.scrollHeight - window.innerHeight
      : documentElement.scrollWidth - window.innerWidth
    return Math.max(size, 0)
  }
  return Math.max(
    isY
      ? container.scrollHeight - container.clientHeight
      : container.scrollWidth - container.clientWidth,
    0
  )
}

/**
 * Scrolls to `position` on `axis` at once. The behaviour is `instant` so that a `scroll-behavior: smooth`
 * of the page does not animate each write. It calls `scrollTo`, which writes no `style` attribute.
 */
export function writeScroll(
  container: Element | undefined,
  axis: DriverAxis,
  position: number
): void {
  const scroller = container ?? window
  scroller.scrollTo(
    axis === 'y' ? { top: position, behavior: 'instant' } : { left: position, behavior: 'instant' }
  )
}

/** The distance from the viewport's top (`y`) or left (`x`) edge to the edge of `element`. */
export function readEdge(element: Element, axis: DriverAxis): number {
  const rect = element.getBoundingClientRect()
  return axis === 'y' ? rect.top : rect.left
}
