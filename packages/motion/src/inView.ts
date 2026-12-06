import { markValue, type CachePlugin, type MarkedValue } from '@umber-style/core'

/** The attribute the observer sets on an element while it is in view. */
export const IN_VIEW_ATTRIBUTE = 'data-umber-in-view'

/** The custom property of the fallback's in-view rule that marks the elements it matches as repeated. */
export const REPEAT_PROPERTY = '--umber-enter'

/** What the selector of the fallback's rule ends with: the rule is how an element is found. */
const IN_VIEW_SUFFIX = `[${IN_VIEW_ATTRIBUTE}]`

/** The nodes that bring a stylesheet into the page. */
const SHEET_NODES = 'style, link[rel~="stylesheet"]'

/** The element selectors found in the stylesheets, each with whether the elements it matches play again on each entry. */
const registered = new Map<string, boolean>()

/** The elements already handed to the observer. */
let watched = new WeakSet<Element>()
let intersection: IntersectionObserver | undefined
let mutation: MutationObserver | undefined
let observedRoot: Document | undefined
let scheduled = false

/** The selectors as one list, or '' when there are none. */
function selectorList(): string {
  return [...registered.keys()].join(', ')
}

function watch(element: Element): void {
  if (!watched.has(element)) {
    watched.add(element)
    intersection?.observe(element)
  }
}

/** Hands the elements of `root` that match a known selector to the observer. */
function scan(root: ParentNode): void {
  const list = selectorList()
  if (list !== '') root.querySelectorAll(list).forEach(watch)
}

/** The parts of a selector list, split at the commas that are not inside brackets or parentheses. */
function selectorParts(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (char === '(' || char === '[') depth++
    else if (char === ')' || char === ']') depth--
    else if (char === ',' && depth === 0) {
      parts.push(text.slice(start, index))
      start = index + 1
    }
  }
  parts.push(text.slice(start))
  return parts
}

/** Adds the element selectors of the in-view rules of `rules`, going into every grouping rule. */
function collect(rules: CSSRuleList, found: Map<string, boolean>): void {
  for (const rule of Array.from(rules)) {
    if ('selectorText' in rule) {
      const { selectorText, style } = rule as CSSStyleRule
      const repeat = style.getPropertyValue(REPEAT_PROPERTY).trim() === 'repeat'
      for (const part of selectorParts(selectorText)) {
        const selector = part.trim()
        if (selector.endsWith(IN_VIEW_SUFFIX) && selector.length > IN_VIEW_SUFFIX.length) {
          const element = selector.slice(0, -IN_VIEW_SUFFIX.length)
          found.set(element, (found.get(element) ?? false) || repeat)
        }
      }
    } else if ('cssRules' in rule) collect((rule as CSSGroupingRule).cssRules, found)
  }
}

/** Finds the selectors in the stylesheets of the page, and hands the matching elements to the observer. */
function rescan(): void {
  if (observedRoot === undefined) return
  const found = new Map<string, boolean>()
  for (const sheet of Array.from(observedRoot.styleSheets)) {
    try {
      collect(sheet.cssRules, found)
    } catch {
      // A sheet of another origin does not let its rules be read: it is not ours.
    }
  }
  registered.clear()
  found.forEach((repeat, selector) => registered.set(selector, repeat))
  try {
    scan(observedRoot)
  } catch {
    // A selector that the browser does not take: nothing is watched for it.
  }
}

/** Rescans after the current task: the rule that is being written is in its sheet by then, and many calls are one scan. */
function schedule(): void {
  if (scheduled) return
  scheduled = true
  queueMicrotask(() => {
    scheduled = false
    rescan()
  })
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

/** Whether a node is a stylesheet's element or the text inside one. */
function isSheetNode(node: Node): boolean {
  const element = node.nodeType === 1 ? (node as Element) : node.parentElement
  return element?.matches(SHEET_NODES) ?? false
}

function onMutate(records: readonly MutationRecord[]): void {
  let sheets = false
  for (const { addedNodes } of records) {
    addedNodes.forEach((node) => {
      if (isSheetNode(node)) {
        sheets = true
        // A linked sheet has no rules until it has loaded.
        if (node.nodeType === 1 && (node as Element).localName === 'link') {
          node.addEventListener('load', schedule, { once: true })
        }
      }
      if (node.nodeType !== 1) return
      const element = node as Element
      const list = selectorList()
      if (list !== '') {
        if (element.matches(list)) watch(element)
        scan(element)
      }
    })
  }
  if (sheets) schedule()
}

/**
 * Starts watching `root` (the document by default): every element that matches the selector of an in-view
 * rule in its stylesheets gets `data-umber-in-view` when it enters the viewport, and with `repeat` loses it when it leaves; one
 * that is not repeated is let go after its first entry. Elements added later are picked up. Returns what
 * stops it. A second call for the same root changes nothing and returns the same stop.
 */
export function observeInView(root: Document = document): () => void {
  if (observedRoot === undefined) {
    observedRoot = root
    intersection = new IntersectionObserver(onIntersect)
    mutation = new MutationObserver(onMutate)
    mutation.observe(root, { childList: true, subtree: true })
    rescan()
  }
  return stopObserving
}

function stopObserving(): void {
  intersection?.disconnect()
  mutation?.disconnect()
  intersection = undefined
  mutation = undefined
  observedRoot = undefined
  registered.clear()
  watched = new WeakSet()
}

/** Starts the observer on the first rule written in a browser, and looks for the rule once it is in its sheet. */
function start(): void {
  if (typeof document === 'undefined') return
  if (observedRoot === undefined) observeInView(document)
  schedule()
}

/** Forgets every selector and stops the observer: for tests. */
export function resetInView(): void {
  registered.clear()
  stopObserving()
}

/** Writes the trigger of an `enter` declaration, and starts the observer in a browser. */
const ENTER_HANDLER: CachePlugin = {
  name: 'motion-enter',
  declaration(property, value) {
    start()
    return [property, (value as MarkedValue<string>).values.trigger]
  },
}

/** The value of `animation-trigger` that starts the observer, in a browser, when the rule is written. */
export function enterTrigger(trigger: string): string {
  return markValue('motion-enter', { trigger }, ENTER_HANDLER) as unknown as string
}
