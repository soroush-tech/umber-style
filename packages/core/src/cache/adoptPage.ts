import type { CacheOptions } from '../cacheTypes'
import type { CachePlugin } from '../style'
import { hashString } from '../text'
import type { CacheState } from './cacheState'
import { describeFingerprintDifferences } from './fingerprint'
import { listComponentRules, scanStyleText, type StyleFindings } from './scanStyleText'
import { createStyleSelector, deleteCssRule, elementModes } from './sheets'
import type { createRuleWriter } from './writeRules'

// `Node.DOCUMENT_POSITION_FOLLOWING`, the bit of `compareDocumentPosition` for a node that comes after:
// the value, as the core reads no DOM global when it loads.
const DOCUMENT_POSITION_FOLLOWING = 4

/** The document a cache serves: that of its sheet, else the global one where there is one. */
export function readPage(options: CacheOptions): Document | undefined {
  if (options.sheet?.document) return options.sheet.document
  return typeof document === 'undefined' ? undefined : document
}

/** The stamp of the options that the server wrote in `page`: on a style element, or on the `<meta>` that a server component renders. */
function readServerStamp(page: Document, prefix: string): string | undefined {
  const element = page.querySelector<HTMLElement>(
    `style[data-style="${prefix}"][data-options], meta[name="${prefix}-options"]`
  )
  return element?.dataset.options ?? element?.getAttribute('content') ?? undefined
}

/** Throws when the page was written by a server whose engine was set up differently: its stamp says how. */
export function assertServerStamp(page: Document, prefix: string, fingerprint: string): void {
  const stamp = readServerStamp(page, prefix)
  if (stamp === undefined) return
  const difference = describeFingerprintDifferences(stamp, fingerprint)
  if (difference !== '') throw new Error(difference)
}

/** Reads the elements of `page` and takes in what a server wrote; `plugins`, those of the cache, are given the rules of components in it (`CachePlugin.takeServerRules`). */
export function adoptPage(
  state: CacheState,
  page: Document,
  markUsed: ReturnType<typeof createRuleWriter>['markUsed'],
  plugins: readonly CachePlugin[]
): void {
  const { prefix, sheet, checkLater, insertedIds, insertedRules, pageThemes, themes, held } = state
  const { layerOrderId, pageGlobals } = state

  /** Takes in what rules on the page say: the classes, the layer order, the `@property` and `@keyframes` rules and the themes that are written, and the variables the rules use. */
  const absorb = (found: StyleFindings): void => {
    if (found.hasLayerOrder) insertedIds.add(layerOrderId)
    for (const name of found.classes) insertedIds.add(name)
    for (const name of found.keyframes) insertedIds.add(`@keyframes:${name}`)
    for (const [name, rule] of found.properties) {
      insertedIds.add(`@property:${name}:${hashString(rule)}`)
    }
    for (const [className, names] of found.themes) {
      insertedIds.add(className)
      const known = pageThemes.get(className) ?? new Set<string>()
      for (const name of names) known.add(name)
      pageThemes.set(className, known)
      const entry = themes.get(className)
      if (entry === undefined) continue
      entry.isSent = true
      for (const name of names) entry.written.add(name)
    }
    markUsed(found.variables)
  }

  /** The rules this cache wrote itself for the classes of `found` that it keeps for good: none of a held class, which it may remove, nor of a class it took from the page. */
  const readOwnRules = (found: StyleFindings): Set<string> => {
    const own = new Set<string>()
    for (const name of found.classes) {
      if (!held.has(name)) for (const rule of insertedRules.get(name) ?? []) own.add(rule)
    }
    return own
  }

  /** Whether every style element of this cache's own sheet in `page` comes after `element`: none when its sheet is not in that page. */
  const isWrittenAfter = (element: Element): boolean => {
    if (sheet.document !== page) return false
    const own = [...page.querySelectorAll(`style[data-style="${prefix}"]`)].filter((found) =>
      elementModes.has(found)
    )
    return (
      own.length > 0 &&
      own.every((found) => element.compareDocumentPosition(found) & DOCUMENT_POSITION_FOLLOWING)
    )
  }

  /**
   * Deletes from the sheet of `element`, which arrived on the page, each top-level rule (`objects`, in the
   * order of `found`) that is the text of a rule this cache wrote itself for a class it keeps: the copy a
   * server sends of a class that a client component wrote first, in a client-side navigation. Only when
   * the cache's own elements come after `element`, so the copy that applied stays.
   */
  const deleteOwnCopies = (element: Element, found: StyleFindings, objects: CSSRuleList): void => {
    const own = readOwnRules(found)
    const copies = found.classRules.filter(([, text]) => own.has(text))
    if (copies.length === 0 || !isWrittenAfter(element)) return
    for (const rule of copies.map(([index]) => objects[index])) deleteCssRule(rule)
  }

  const isRuleTaken = plugins.some((plugin) => plugin.takeServerRules !== undefined)

  // The page is read once here, and again for every style element that arrives later.
  const selector = createStyleSelector(prefix)
  const scanned = new WeakSet<Element>()
  const scan = (element: Element): void => {
    // An element written by text holds a rule of a sheet of the engine, never one a server sent: one
    // arrives for each rule such a sheet writes, and costs a lookup here.
    if (elementModes.get(element) === 'text') return
    // A style element of React's stream waits in the body with `media="not all"` until its boundary is
    // revealed, and is then moved to the head, which parses its rules again: it is read there.
    if (scanned.has(element) || element.getAttribute('media') === 'not all') return
    scanned.add(element)
    const found = scanStyleText(prefix, element.textContent as string)
    absorb(found)
    // The rules of the text are those of the element's sheet, in order, when the browser kept them all.
    const list = (element as HTMLStyleElement).sheet?.cssRules
    const objects = list?.length === found.ruleCount ? list : undefined
    for (const [index, text] of found.globals) {
      const known = pageGlobals.get(text) ?? []
      known.push(objects?.[index])
      pageGlobals.set(text, known)
    }
    // A root rule that arrives after the cache declared its root theme would come after the rule of the
    // cache and win with its old values: it is removed now. Before that, it waits for the declaration.
    const rootRules = found.roots.map((index) => objects?.[index])
    if (state.root === undefined) state.pageRoots.push(...rootRules)
    else for (const rule of rootRules) if (rule) deleteCssRule(rule)
    if (objects) deleteOwnCopies(element, found, objects)
    // An element with no sheet was refused by the policy of the page: its rules must not get in another way.
    if (!isRuleTaken || !list) return
    const rules = listComponentRules(prefix, found)
    for (const plugin of plugins) plugin.takeServerRules?.(rules, sheet)
  }
  for (const element of page.querySelectorAll(selector)) scan(element)
  // Rules reach the page without a call to the engine: streamed content, a route that a framework
  // fetches. A watch on the children of <head> notices the elements React hoists there, and one on the
  // children of <body> those that a registry streams after the cache started. Before there is a body,
  // the root element is watched for it. A node of another document (an iframe's) is not an instance of
  // this window's `Element`, so the type of the node is read instead.
  const readRecords = (records: readonly MutationRecord[]): void => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        if (node === page.body) observer.observe(node, { childList: true })
        else if (node.nodeType === 1 && (node as Element).matches(selector)) scan(node as Element)
      }
    }
  }
  const observer = new MutationObserver((records) => {
    readRecords(records)
    checkLater?.()
  })
  observer.observe(page.head, { childList: true })
  observer.observe(page.body ?? page.documentElement, { childList: true })
  state.readArrived = () => readRecords(observer.takeRecords())
  checkLater?.()
}
