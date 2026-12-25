import { hasWindow } from './driver'
import { cancelFrame, frame } from './frame'
import { listen, noop } from './listen'
import { registerCleanup } from './scope'

/** A size in pixels. */
export interface ResizeInfo {
  readonly width: number
  readonly height: number
}

/**
 * Calls `fn` with the size of the window (`innerWidth` and `innerHeight`) once per frame after it
 * resizes: many events in a frame are one call, made in the `read` step. It is not called when it
 * starts. Returns what stops it.
 */
export function resize(fn: (size: ResizeInfo) => void): () => void
/**
 * Calls `fn` with the content size of `element` and the element, each time a `ResizeObserver` reports
 * it: once when it starts (that is how a `ResizeObserver` begins), then on each change. Returns what
 * stops it. Where there is no `ResizeObserver` it listens to nothing.
 */
export function resize<Target extends Element>(
  element: Target,
  fn: (size: ResizeInfo, element: Target) => void
): () => void
export function resize(
  target: Element | ((size: ResizeInfo) => void),
  fn?: (size: ResizeInfo, element: Element) => void
): () => void {
  if (!hasWindow()) return noop
  if (typeof target === 'function') {
    const call = () => target({ width: window.innerWidth, height: window.innerHeight })
    let isQueued = false
    const queued = () => {
      isQueued = false
      call()
    }
    const stopListening = listen(window, 'resize', () => {
      if (isQueued) return
      isQueued = true
      frame.read(queued)
    })
    return registerCleanup(() => {
      stopListening()
      cancelFrame(queued)
    })
  }
  if (typeof ResizeObserver === 'undefined') return noop
  const listener = fn as (size: ResizeInfo, element: Element) => void
  const observer = new ResizeObserver((entries) => {
    for (const { contentRect } of entries) {
      listener({ width: contentRect.width, height: contentRect.height }, target)
    }
  })
  observer.observe(target)
  return registerCleanup(() => observer.disconnect())
}
