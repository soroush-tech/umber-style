import { markValue, type CachePlugin, type MarkedValue } from '@umber-style/core'

/** The attribute the observer sets on an element while it is in view. */
export const IN_VIEW_ATTRIBUTE = 'data-umber-in-view'

/** One registered selector: whether the elements it matches play again on each entry. */
const registered = new Map<string, boolean>()

/** The elements already handed to the observer. */
let watched = new WeakSet<Element>()
let intersection: IntersectionObserver | undefined
let mutation: MutationObserver | undefined
let observedRoot: Document | undefined

/** The registered selectors as one list, or '' when there are none. */
function selectorList(): string {
  return [...registered.keys()].join(', ')
}

function watch(element: Element): void {
  if (!watched.has(element)) {
    watched.add(element)
    intersection?.observe(element)
  }
}

/** Hands the elements of `root` that match a registered selector to the observer. */
function scan(root: ParentNode): void {
  const list = selectorList()
  if (list !== '') root.querySelectorAll(list).forEach(watch)
}

/** Whether an element that left the view plays again on its next entry. */
function repeats(element: Element): boolean {
  return [...registered].some(([selector, repeat]) => repeat && element.matches(selector))
}

function onIntersect(entries: readonly IntersectionObserverEntry[]): void {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) {
      target.setAttribute(IN_VIEW_ATTRIBUTE, '')
      if (!repeats(target)) intersection?.unobserve(target)
    } else if (target.hasAttribute(IN_VIEW_ATTRIBUTE)) {
      target.removeAttribute(IN_VIEW_ATTRIBUTE)
      // Back to the first keyframe, so that the next entry plays from the start: the paused animation holds its progress.
      target.getAnimations?.().forEach((item) => {
        if ('animationName' in item) item.currentTime = 0
      })
    }
  }
}

function onMutate(records: readonly MutationRecord[]): void {
  const list = selectorList()
  if (list === '') return
  for (const { addedNodes } of records) {
    addedNodes.forEach((node) => {
      if (node.nodeType !== 1) return
      const element = node as Element
      if (element.matches(list)) watch(element)
      scan(element)
    })
  }
}

/**
 * Starts watching `root` (the document by default): every element that matches a registered selector
 * gets `data-umber-in-view` when it enters the viewport, and with `repeat` loses it when it leaves; one
 * that is not repeated is let go after its first entry. Elements added later are picked up. Returns what
 * stops it. A second call for the same root changes nothing and returns the same stop.
 */
export function observeInView(root: Document = document): () => void {
  if (observedRoot === undefined) {
    observedRoot = root
    intersection = new IntersectionObserver(onIntersect)
    mutation = new MutationObserver(onMutate)
    mutation.observe(root, { childList: true, subtree: true })
    scan(root)
  }
  return stopObserving
}

function stopObserving(): void {
  intersection?.disconnect()
  mutation?.disconnect()
  intersection = undefined
  mutation = undefined
  observedRoot = undefined
  watched = new WeakSet()
}

/** The selectors that the observer is told about, and the observer is started on the first one, in a browser. */
function register(selector: string, repeat: boolean): void {
  registered.set(selector, repeat)
  if (typeof document === 'undefined') return
  if (observedRoot === undefined) observeInView(document)
  else scan(observedRoot)
}

/** Forgets every selector and stops the observer: for tests. */
export function resetInView(): void {
  registered.clear()
  stopObserving()
}

/** Writes the trigger of an `enter` declaration, and registers the selector of the rule it is written in. */
const ENTER_HANDLER: CachePlugin = {
  name: 'motion-enter',
  declaration(property, value, selector) {
    const { trigger, repeat } = (value as MarkedValue<string>).values
    register(selector, repeat === 'repeat')
    return [property, trigger]
  },
}

/** The value of `animation-trigger` that registers the rule's selector with the observer when the rule is written. */
export function enterTrigger(trigger: string, repeat: boolean): string {
  return markValue(
    'motion-enter',
    { trigger, repeat: repeat ? 'repeat' : 'once' },
    ENTER_HANDLER
  ) as unknown as string
}
