import { delay } from './delay'
import { hasWindow } from './driver'
import { time } from './frame'
import { listen, noop } from './listen'
import { registerCleanup } from './scope'

/** The longest time, in milliseconds, between the start of one press and the start of the next for them to count together. */
export const PRESS_INTERVAL = 300

/** The keys that press a focused element. */
const PRESS_KEYS: ReadonlySet<string> = new Set(['Enter', ' '])

/** What a press is made of: a pointer going down, or a key. */
export type PressEvent = PointerEvent | KeyboardEvent

/** How a press ended. */
export interface PressEndInfo {
  /** True when the pointer was released outside the element, the browser cancelled the pointer, or the element lost focus during a key press. */
  readonly isCancelled: boolean
}

/** What runs when a press ends: the element, the event that ended it, and how it ended. */
export type PressEnd<Target extends Element = Element> = (
  element: Target,
  event: PressEvent,
  info: PressEndInfo
) => void

/** What runs when a press starts: the element and the event that started it; it may return what runs when the press ends. */
export type PressStart<Target extends Element = Element> = (
  element: Target,
  event: PressEvent
) => PressEnd<Target> | void

/** The options of `press`. */
export interface PressOptions {
  /** Milliseconds to hold before the press starts: one released sooner never starts and never ends. Default 0. */
  readonly hold?: number
  /** How many presses make one: 2 is a double press, 3 a triple one (each within 300 ms of the one before). Default 1. */
  readonly count?: number
}

/** Whether the pointer of `event` is within the box of `element`. */
function isInside(element: Element, event: PointerEvent): boolean {
  const { left, right, top, bottom } = element.getBoundingClientRect()
  const { clientX, clientY } = event
  return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
}

/**
 * Calls `start` when `element` is pressed, and the function it returns, if any, when the press ends. A
 * press is the primary pointer going down on the element, or Enter or Space going down on it while it
 * has focus (a key held down and repeating is one press). A pointer press ends when that pointer goes
 * up or is cancelled, anywhere on the page, with `isCancelled` true when it is released outside the
 * element or cancelled; a key press ends on the key going up, or with `isCancelled` true when the
 * element loses focus. With `hold`, `start` waits that many milliseconds on the frame loop and a press
 * released sooner calls nothing. With `count`, only the last of that many presses, each starting within
 * 300 ms of the one before, calls `start`. One press at a time. Returns what stops listening; it does
 * not call the end function of a press in progress. Where there is no window (a server) it listens to
 * nothing. A `RangeError` for a `hold` that is not 0 or more and a `count` that is not a whole number
 * from 1.
 */
export function press<Target extends Element>(
  element: Target,
  start: PressStart<Target>,
  options: PressOptions = {}
): () => void {
  const { hold = 0, count = 1 } = options
  if (!Number.isFinite(hold) || hold < 0) {
    throw new RangeError('press(): hold must be a number of milliseconds, 0 or more.')
  }
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError('press(): count must be a whole number from 1.')
  }
  if (!hasWindow()) return noop
  let streak = 0
  let lastAt = -Infinity
  let closeSession: (() => void) | undefined

  /** Opens a press for `event`; `listenForEnd` listens for how it ends and returns what stops that. */
  const open = (
    event: PressEvent,
    listenForEnd: (finish: (endEvent: PressEvent, isCancelled: boolean) => void) => () => void
  ) => {
    if (closeSession !== undefined) return
    const now = time.now()
    streak = now - lastAt <= PRESS_INTERVAL ? streak + 1 : 1
    lastAt = now
    if (streak < count) return
    streak = 0
    let end: PressEnd<Target> | undefined
    let isStarted = false
    const begin = () => {
      isStarted = true
      const result = start(element, event)
      end = typeof result === 'function' ? result : undefined
    }
    const cancelHold = hold > 0 ? delay(begin, hold) : undefined
    if (cancelHold === undefined) begin()
    let stopListening = noop
    closeSession = () => {
      closeSession = undefined
      stopListening()
      cancelHold?.()
    }
    stopListening = listenForEnd((endEvent, isCancelled) => {
      closeSession?.()
      if (isStarted) end?.(element, endEvent, { isCancelled })
    })
  }

  const stopDown = listen<PointerEvent>(element, 'pointerdown', (event) => {
    if (event.button !== 0 || event.isPrimary === false) return
    open(event, (finish) => {
      const onEnd = (endEvent: PointerEvent) => {
        if (endEvent.pointerId !== event.pointerId) return
        finish(endEvent, endEvent.type === 'pointercancel' || !isInside(element, endEvent))
      }
      const stopUp = listen<PointerEvent>(window, 'pointerup', onEnd)
      const stopCancel = listen<PointerEvent>(window, 'pointercancel', onEnd)
      return () => {
        stopUp()
        stopCancel()
      }
    })
  })

  const stopKey = listen<KeyboardEvent>(element, 'keydown', (event) => {
    if (!PRESS_KEYS.has(event.key) || event.repeat || event.target !== element) return
    open(event, (finish) => {
      const stopUp = listen<KeyboardEvent>(element, 'keyup', (endEvent) => {
        if (endEvent.key === event.key) finish(endEvent, false)
      })
      const stopBlur = listen(element, 'blur', () => finish(event, true))
      return () => {
        stopUp()
        stopBlur()
      }
    })
  })

  return registerCleanup(() => {
    stopDown()
    stopKey()
    closeSession?.()
  })
}
