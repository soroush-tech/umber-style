import { markValue, type MarkedValue } from '@umber-style/core'

/** The attribute the observer sets on an element while it is in view. */
export const IN_VIEW_ATTRIBUTE = 'data-umber-in-view'

/** The custom property of the fallback's in-view rule that marks the elements it matches as repeated. */
export const REPEAT_PROPERTY = '--umber-enter'

/** What the selector of the fallback's rule ends with: the rule is how an element is found. */
const IN_VIEW_SUFFIX = `[${IN_VIEW_ATTRIBUTE}]`

const LINKED_SHEETS = 'link[rel~="stylesheet"]'

/** The nodes that bring a stylesheet into the page. */
const SHEET_NODES = `style, ${LINKED_SHEETS}`

/** What a browser understands when it has the native trigger, and so needs no observer. */
const NATIVE_TRIGGER = '(timeline-trigger: --x view())'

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
  // A run time that writes its rules into constructed sheets has them in the adopted ones only.
  const { styleSheets, adoptedStyleSheets = [] } = observedRoot
  for (const sheet of [...Array.from(styleSheets), ...adoptedStyleSheets]) {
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

/** A linked sheet has no rules until it has loaded, and no mutation tells when it has. */
function scanOnLoad(link: Node): void {
  link.addEventListener('load', schedule, { once: true })
}

/** Whether an element that left the view plays again on its next entry. */
function repeats(element: Element): boolean {
  return [...registered].some(([selector, repeat]) => repeat && element.matches(selector))
}

/** Sets the CSS animations of an element back to their first keyframe. A transition has no animation name and is left. */
function rewind(element: Element): void {
  element.getAnimations?.().forEach((item) => {
    if ('animationName' in item) item.currentTime = 0
  })
}

function onIntersect(entries: readonly IntersectionObserverEntry[]): void {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) {
      target.setAttribute(IN_VIEW_ATTRIBUTE, '')
      if (!repeats(target)) intersection?.unobserve(target)
    } else if (target.hasAttribute(IN_VIEW_ATTRIBUTE)) {
      // Back to the first keyframe, so that the next entry plays from the start: the paused animation holds its
      // progress. Before the pause too: Safari 18.2 does not rewind an animation that is finished and paused.
      rewind(target)
      target.removeAttribute(IN_VIEW_ATTRIBUTE)
      rewind(target)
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
        if (node.nodeType === 1 && (node as Element).localName === 'link') scanOnLoad(node)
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
    root.querySelectorAll(LINKED_SHEETS).forEach(scanOnLoad)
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

/**
 * Starts the observer where there is a DOM that can run it, and looks for rules after the current task.
 * Not on a server, nor in a test DOM with no `IntersectionObserver`.
 */
function start(): void {
  if (
    typeof document === 'undefined' ||
    typeof IntersectionObserver === 'undefined' ||
    typeof MutationObserver === 'undefined'
  )
    return
  if (observedRoot === undefined) observeInView(document)
  schedule()
}

/** Whether the browser plays the animation by itself, so that nothing has to set the attribute. */
function hasNativeTrigger(): boolean {
  return typeof CSS !== 'undefined' && CSS.supports(NATIVE_TRIGGER)
}

/** Starts the observer for `InViewStarter`: nothing where the native trigger plays the animation. */
export function startInView(): void {
  if (hasNativeTrigger()) return
  if (observedRoot === undefined) start()
}

/** Forgets every selector and stops the observer: for tests. */
export function resetInView(): void {
  registered.clear()
  stopObserving()
}

/** What a server build renders for an enter value: none but where `index.server.ts` gave one. */
let serverStarter: unknown

/** Gives the component that a server build renders to start the observer in the browser. */
export function setServerStarter(starter: unknown): void {
  serverStarter = starter
}

/** Writes the trigger of an `enter` declaration, and starts the observer in a browser. */
const ENTER_HANDLER: NonNullable<MarkedValue['handler']> = {
  name: 'motion-enter',
  // A base that a build compiled is otherwise never run in the browser.
  hasBrowserEffect: true,
  // A server component runs no code in the browser: a server build renders this to start the observer.
  get browserEffect() {
    return serverStarter
  },
  declaration(property, value) {
    // Not with the native trigger: the attribute would change nothing, and React reports one that is set
    // on an element before it has hydrated it. An observer started by hand still looks for the rule.
    if (observedRoot !== undefined || !hasNativeTrigger()) start()
    return [property, (value as MarkedValue<string>).values.trigger]
  },
}

/**
 * The value of `animation-trigger` that writes the rule of an enter animation. Making it in a browser
 * with no native trigger starts the observer: a rule that a build or a server wrote runs no handler.
 */
export function enterTrigger(trigger: string): string {
  if (observedRoot === undefined && !hasNativeTrigger()) start()
  return markValue('motion-enter', { trigger }, ENTER_HANDLER) as unknown as string
}
