import { hasWindow } from './driver'
import { listen, noop } from './listen'
import { registerCleanup } from './scope'

/** What runs when the pointer leaves: the element and the `pointerleave` event. */
export type HoverEnd<Target extends Element = Element> = (
  element: Target,
  event: PointerEvent
) => void

/** What runs when a pointer enters: the element and the `pointerenter` event; it may return what runs on leaving. */
export type HoverStart<Target extends Element = Element> = (
  element: Target,
  event: PointerEvent
) => HoverEnd<Target> | void

/**
 * Calls `start` when a pointer that hovers (a mouse or a pen) enters `element`, and the function it
 * returns, if any, when that pointer leaves. A touch pointer is ignored: a tap is not a hover. Returns
 * what stops listening; it does not call the end function of a hover in progress. Where there is no
 * window (a server) it listens to nothing.
 */
export function hover<Target extends Element>(
  element: Target,
  start: HoverStart<Target>
): () => void {
  if (!hasWindow()) return noop
  let end: HoverEnd<Target> | undefined
  let isHovering = false
  const stopEnter = listen<PointerEvent>(element, 'pointerenter', (event) => {
    if (event.pointerType === 'touch' || isHovering) return
    isHovering = true
    const result = start(element, event)
    end = typeof result === 'function' ? result : undefined
  })
  const stopLeave = listen<PointerEvent>(element, 'pointerleave', (event) => {
    if (event.pointerType === 'touch' || !isHovering) return
    isHovering = false
    const finish = end
    end = undefined
    finish?.(element, event)
  })
  return registerCleanup(() => {
    stopEnter()
    stopLeave()
  })
}
