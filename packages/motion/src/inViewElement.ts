import { hasWindow } from './driver'
import { noop } from './listen'
import { registerCleanup } from './scope'

/** How much of the element must show for it to be in view: any part, all of it, or a share from 0 to 1. */
export type InViewAmount = 'some' | 'all' | number

/** The options of `inView`. */
export interface InViewOptions {
  /** The element or document whose box the element is measured against. Default: the viewport. */
  readonly root?: Element | Document
  /** The margin around the root, as CSS text (`'-20% 0px'`): a negative one shrinks the box. Default `'0px'`. */
  readonly margin?: string
  /** How much of the element must show. Default `'some'`. */
  readonly amount?: InViewAmount
}

/** What runs when the element leaves the view, with the observer's last entry for it. */
export type InViewLeave = (entry: IntersectionObserverEntry) => void

/** What runs when the element enters the view, with the observer's entry; it may return what runs when it leaves. */
export type InViewEnter<Target extends Element = Element> = (
  element: Target,
  entry: IntersectionObserverEntry
) => InViewLeave | void

/** One observer for one set of options, and who listens to each element it watches. */
interface SharedObserver {
  readonly observer: IntersectionObserver
  readonly handlers: Map<Element, Set<(entry: IntersectionObserverEntry) => void>>
}

const shared = new Map<string, SharedObserver>()
const rootIds = new WeakMap<object, number>()
let rootCount = 0

/** The number that stands for `root` in the key of an observer: 0 for the viewport. */
function readRootId(root: Element | Document | undefined): number {
  if (root === undefined) return 0
  let id = rootIds.get(root)
  if (id === undefined) {
    id = ++rootCount
    rootIds.set(root, id)
  }
  return id
}

/** The threshold that `amount` stands for; a `RangeError` for a number outside 0 to 1. */
function readThreshold(amount: InViewAmount): number {
  if (amount === 'some') return 0
  if (amount === 'all') return 1
  if (!(amount >= 0 && amount <= 1)) {
    throw new RangeError('inView(): amount must be "some", "all" or a number from 0 to 1.')
  }
  return amount
}

/** Makes `handler` hear the entries of `element` on the observer for these options, which it makes if none exists; returns what stops it. */
function subscribe(
  element: Element,
  { root, margin = '0px' }: InViewOptions,
  threshold: number,
  handler: (entry: IntersectionObserverEntry) => void
): () => void {
  const key = `${readRootId(root)}|${margin}|${threshold}`
  let found = shared.get(key)
  if (found === undefined) {
    const handlers: SharedObserver['handlers'] = new Map()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // A snapshot: a listener added or removed by a listener does not change this delivery.
          const snapshot = Array.from(handlers.get(entry.target) ?? [])
          for (const listener of snapshot) listener(entry)
        }
      },
      { root: root ?? null, rootMargin: margin, threshold }
    )
    found = { observer, handlers }
    shared.set(key, found)
  }
  const { observer, handlers } = found
  const forElement = handlers.get(element) ?? new Set()
  if (forElement.size === 0) {
    handlers.set(element, forElement)
    observer.observe(element)
  }
  forElement.add(handler)
  return () => {
    if (!forElement.delete(handler) || forElement.size > 0) return
    handlers.delete(element)
    observer.unobserve(element)
    if (handlers.size === 0) {
      observer.disconnect()
      shared.delete(key)
    }
  }
}

/**
 * Calls `enter` each time `element` comes into view, and the function it returns, if any, each time it
 * goes out. In view is as the options say: `amount` is how much must show (`'some'` is any part, `'all'`
 * all of it, a number the share from 0 to 1), `margin` grows or shrinks the box of `root` (the viewport
 * by default). Elements with the same `root`, `margin` and `amount` share one `IntersectionObserver`.
 * Returns what stops listening; it does not call the leave function of an element in view. Where there is
 * no window or no `IntersectionObserver` it listens to nothing. A `RangeError` for an `amount` outside 0
 * to 1. An element larger than the root is never in view with `'all'`.
 */
export function inView<Target extends Element>(
  element: Target,
  enter: InViewEnter<Target>,
  options: InViewOptions = {}
): () => void {
  const threshold = readThreshold(options.amount ?? 'some')
  if (!hasWindow() || typeof IntersectionObserver === 'undefined') return noop
  let isInside = false
  let leave: InViewLeave | undefined
  const stop = subscribe(element, options, threshold, (entry) => {
    const isVisible = entry.isIntersecting && entry.intersectionRatio >= threshold
    if (isVisible === isInside) return
    isInside = isVisible
    if (isVisible) {
      const result = enter(element, entry)
      leave = typeof result === 'function' ? result : undefined
      return
    }
    const finish = leave
    leave = undefined
    finish?.(entry)
  })
  return registerCleanup(stop)
}
