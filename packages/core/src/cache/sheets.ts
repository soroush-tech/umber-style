import type { PageNode } from '../domTypes'
import type { CacheOptions, Sheet } from '../cacheTypes'
import { isProduction, warnRenamedOption } from '../dev'
import { readSharedState } from '../state'
import type { CachePlugin } from '../style'
import { findPageNonce } from '../theme'

// `Node.DOCUMENT_POSITION_FOLLOWING`, the bit of `compareDocumentPosition` for a node that comes after:
// the value, as the core reads no DOM global when it loads.
export const DOCUMENT_POSITION_FOLLOWING = 4

/** A sheet that keeps its rules in memory, for a server render or a test. */
export function createMemorySheet(): Sheet {
  const rules: string[] = []
  return {
    rules,
    insert(rule) {
      rules.push(rule)
    },
    replace(index, rule) {
      rules[index] = rule
    },
    remove(index) {
      rules.splice(index, 1)
    },
  }
}

/** Deletes `rule` from the style sheet that holds it, found by its place now; a rule that is held by none any more is left. */
export function deleteCssRule(rule: CSSRule): void {
  const parent = rule.parentStyleSheet
  if (parent) parent.deleteRule(Array.prototype.indexOf.call(parent.cssRules, rule))
}

/** How `createDomSheet` writes its rules. */
export interface DomSheetOptions {
  /**
   * Whether rules are written with `insertRule` into one style element, which is faster and leaves the
   * text empty, rather than each as the text of a style element of its own, so that the `textContent` of
   * the elements (and the element inspector) shows the live rules. Default: true when
   * `process.env.NODE_ENV` is `production` and where there is no `process`, false otherwise.
   */
  speedy?: boolean
  /** Called with a rule that `insertRule` rejected, and the message of the browser; the rule is skipped. Not called for rules written as text, which the browser parses. */
  onReject?: (rule: string, message: string) => void
  /**
   * The nonce of a content security policy, set as the `nonce` attribute of the style element when the
   * sheet makes one, before it goes into the document. An element that the document had is used as it is.
   */
  nonce?: string
}

// How each style element of the engine is written: by text or by `insertRule`, never both, because a
// change of the text of an element parses it again and drops what `insertRule` put in. An element written
// by text holds one rule of a sheet, and no cache reads it as sent by a server. A cache of another copy of
// the core shares these: the text nodes that sheets wrote are recorded too, for a copy of an earlier
// release, which reads an element written by text and leaves those nodes out.
export const elementModes = readSharedState(
  'core.element-modes@1',
  () => new WeakMap<Node, 'text' | 'rules'>()
)
const writtenText = readSharedState('core.written-text@1', () => new WeakSet<Node>())

/**
 * The style element `data-style="<key>"` of `owner` that a sheet written as `mode` may use: for text, an
 * empty one that no sheet uses (an element a server filled is left to the server's rules, and an element
 * of another sheet to that sheet); for `insertRule`, any that is not written by text. With `last`, only
 * that element or one after it.
 */
function findSheetElement(
  owner: Document,
  key: string,
  mode: 'text' | 'rules',
  last?: Element
): HTMLStyleElement | undefined {
  const isInPlace = (element: Element): boolean =>
    last === undefined ||
    element === last ||
    (last.compareDocumentPosition(element) & DOCUMENT_POSITION_FOLLOWING) !== 0
  return [...owner.querySelectorAll<HTMLStyleElement>(`style[data-style="${key}"]`)].find(
    (element) => {
      if (!isInPlace(element)) return false
      const used = elementModes.get(element)
      if (mode === 'rules') return used !== 'text'
      return used === undefined && element.childNodes.length === 0
    }
  )
}

/** A style element `data-style="<key>"` of `owner`, with `nonce`, not yet in the document. */
function createStyleElement(
  owner: Document,
  key: string,
  nonce: string | undefined
): HTMLStyleElement {
  const element = owner.createElement('style')
  element.dataset.style = key
  // Set before the element is in the document, which is when a policy checks it.
  if (nonce !== undefined) element.setAttribute('nonce', nonce)
  return element
}

/**
 * A sheet that writes each rule as the text of a style element of its own, so that the document parses
 * that rule alone, and never again the rules written before it: the cost of a rule does not grow with the
 * sheet. The first rule goes into the element that `claim` gives at that rule (no element is made or
 * taken before a rule is written); each later one into an element made right after the element of the
 * rule before it, so the rules of the sheet stay together and in order. Removing a rule removes its
 * element, but the last one left keeps its place, empty, for the next rule. It has no `replace`, as a
 * sheet of `insertRule` has none, so that a cache writes the same rules in both ways.
 */
function createTextSheet(
  claim: () => HTMLStyleElement,
  owner: Document,
  key: string,
  readNonce: () => string | undefined
): Sheet {
  const rules: string[] = []
  const elements: HTMLStyleElement[] = []
  // While the sheet holds no rule: the empty element that keeps the place of its rules.
  let anchor: HTMLStyleElement | undefined
  // What gives the first element, until the first rule takes it.
  let claimFirst: (() => HTMLStyleElement) | undefined = claim
  return {
    rules,
    document: owner,
    insert(rule) {
      const node = owner.createTextNode(rule)
      writtenText.add(node)
      if (claimFirst) {
        anchor = claimFirst()
        claimFirst = undefined
      }
      if (anchor === undefined) {
        const element = createStyleElement(owner, key, readNonce())
        elementModes.set(element, 'text')
        // The text goes in before the element is in the document, which then parses it once.
        element.appendChild(node)
        ;(elements.at(-1) as HTMLStyleElement).after(element)
        elements.push(element)
      } else {
        anchor.appendChild(node)
        elements.push(anchor)
        anchor = undefined
      }
      rules.push(rule)
    },
    remove(index) {
      rules.splice(index, 1)
      const [element] = elements.splice(index, 1)
      if (elements.length > 0) {
        element.remove()
        return
      }
      element.replaceChildren()
      anchor = element
    },
  }
}

/** The selector of the innermost rule of `rule`, the first one: `.a` of `@layer x{.a{color:red;}}`. */
function readRuleSelector(rule: string): string {
  const head = rule.slice(0, rule.indexOf('}')).split('{')
  return (head.at(-2) ?? rule).trim()
}

/**
 * A sheet that writes with `insertRule` into the element that `claim` gives at the first rule (none is
 * made or taken before): it keeps the browser's object of each rule, and removes a rule by finding where
 * that object is at the time. The element stays when the last rule is removed, as the anchor of a text
 * sheet does.
 */
function createRuleSheet(
  claim: () => HTMLStyleElement,
  owner: Document,
  onReject: DomSheetOptions['onReject']
): Sheet {
  let sheet: CSSStyleSheet | undefined
  const rules: string[] = []
  const objects: CSSRule[] = []
  return {
    rules,
    document: owner,
    insert(rule) {
      sheet ??= claim().sheet as CSSStyleSheet
      try {
        const index = sheet.insertRule(rule, sheet.cssRules.length)
        objects.push(sheet.cssRules[index])
        rules.push(rule)
      } catch (error) {
        // A rule the browser rejects is skipped.
        onReject?.(rule, (error as Error).message)
      }
    },
    remove(index) {
      rules.splice(index, 1)
      deleteCssRule(objects.splice(index, 1)[0])
    },
  }
}

/**
 * A sheet in the style elements marked `data-style="<key>"` of the document of `container`, found or
 * made when its first rule is written: making the sheet adds nothing to the document. Without
 * `speedy` each rule is the text of an element of its own, kept as it is given (the browser drops a
 * rule it rejects when it parses the text): the first element is an empty one of the document that no
 * sheet uses, else one it creates in `container`, and the next ones follow it. With it, a rule goes in
 * with `insertRule` into the element of the key that is not written by text, created in `container` when
 * there is none, and one the browser rejects is skipped. Rules that others insert into or delete from an
 * element do not confuse it. Its `document` is that document: a cache over it reads that one (an
 * iframe's, for a container in the iframe). An element it makes carries `options.nonce`, so that a policy
 * that allows style elements by nonce allows it.
 */
export function createDomSheet(
  key: string,
  container: PageNode = document.head,
  options: DomSheetOptions = {}
): Sheet {
  return openDomSheet(key, container, options, () => options.nonce)
}

/**
 * `sheet`, whose first rule, once written, is followed by a look at the element that `readMade` gives (the
 * one the sheet made, if it made one): when it has no sheet, a content security policy refused it, and
 * `onRefuse` is called, once.
 */
function watchRefusal(
  sheet: Sheet,
  readMade: () => HTMLStyleElement | undefined,
  onRefuse: () => void
): Sheet {
  const { insert } = sheet
  let isChecked = false
  return {
    ...sheet,
    insert(rule) {
      insert(rule)
      if (isChecked) return
      isChecked = true
      // The browser decides when the element, with its first rule, is in the document: synchronously.
      if (readMade()?.sheet === null) onRefuse()
    },
  }
}

/**
 * `createDomSheet`, with the nonce of the elements it makes given by `readNonce`, called once, when the
 * sheet makes its first element (the options' `nonce` is not read). With `onRefuse`, it is called with
 * that nonce when a content security policy refused the first element the sheet made. With `readLast`,
 * called when the first rule is written, the rules go after the element it gives: into one of the key that
 * is there, else into one made at the end of the body, or, when a policy refuses that, into one of the key
 * in front of it.
 */
function openDomSheet(
  key: string,
  container: Node,
  options: DomSheetOptions,
  readNonce: () => string | undefined,
  onRefuse?: (nonce: string | undefined) => void,
  readLast?: () => Element | undefined
): Sheet {
  warnRenamedOption(key, options)
  const { speedy = isProduction(), onReject } = options
  const mode = speedy ? 'rules' : 'text'
  const owner = container.ownerDocument as Document
  let isNonceRead = false
  let nonce: string | undefined
  const readElementNonce = () => {
    if (!isNonceRead) nonce = readNonce()
    isNonceRead = true
    return nonce
  }
  // The element is found or made when the first rule is written: a sheet that writes nothing adds
  // nothing to the document, so a style made with no nonce leaves no element for a cache that has one.
  let made: HTMLStyleElement | undefined
  const claim = (): HTMLStyleElement => {
    const last = readLast?.()
    let element = findSheetElement(owner, key, mode, last)
    if (!element) {
      const earlier = last && findSheetElement(owner, key, mode)
      element = createStyleElement(owner, key, readElementNonce())
      ;(last ? owner.body : container).appendChild(element)
      if (earlier && element.sheet === null) {
        // A policy refused it, as one that allows the styles of the page by their hash does: an element that
        // the page let in takes rules still, and a rule in front of the server's is better than none.
        element.remove()
        element = earlier
      } else made = element
    }
    elementModes.set(element, mode)
    return element
  }
  const sheet = speedy
    ? createRuleSheet(claim, owner, onReject)
    : createTextSheet(claim, owner, key, readElementNonce)
  return onRefuse
    ? watchRefusal(
        sheet,
        () => made,
        () => onRefuse(nonce)
      )
    : sheet
}

/**
 * The selector of the style elements that hold engine rules: the cache's own, the ones React hoists for
 * the same prefix, and the `data-umber="<prefix> <ids>"` and `data-umber="<prefix>-global <ids>"` elements
 * of `@umber-style/server` and of an app's own registry.
 */
export function createStyleSelector(prefix: string): string {
  return `style[data-style="${prefix}"], style[data-precedence="${prefix}"], style[data-umber~="${prefix}"], style[data-umber~="${prefix}-global"]`
}

/**
 * The sheet of a cache that is given none: with a page, the first one that a plugin gives
 * (`CachePlugin.createSheet`), else one in the head of the page, or at the end of its body when a server
 * sent style elements there: a rule of the browser has to come after those of the server, as a props class
 * after its base class; without a page, one in memory. A rule the browser rejects is told to `warn`. The elements of the one in the head carry `nonce`, else the nonce
 * of the page (`findPageNonce`), read when the first one is made: a policy with a nonce for each request
 * refuses an element without it, and that nonce cannot be given to a bundle made once for every request.
 * When the policy refused the first one, `warn` is told why: no nonce anywhere, a nonce given to the cache
 * that the page does not allow, or the nonce of a script of the page, which a page may not share with its
 * styles.
 */
export function createOwnSheet(
  prefix: string,
  page: Document | undefined,
  { speedy, nonce }: Pick<CacheOptions, 'speedy' | 'nonce'>,
  warn: ((key: string, message: string) => void) | undefined,
  plugins: readonly CachePlugin[]
): Sheet {
  const onReject = warn
    ? (rule: string, reason: string) => {
        const message = `the browser rejected the rule of ${readRuleSelector(rule)} (${reason}): it is left out.`
        warn(message, message)
      }
    : undefined
  if (!page) return createMemorySheet()
  for (const plugin of plugins) {
    const given = plugin.createSheet?.(page, { prefix, nonce, onReject })
    if (given) return given
  }
  let isFromScript = false
  const onRefuse = warn
    ? (elementNonce: string | undefined) => {
        const message = readRefusal(nonce, elementNonce, isFromScript)
        if (message !== undefined) warn('refused', message)
      }
    : undefined
  const readNonce = () => {
    if (nonce !== undefined) return nonce
    const found = findPageNonce(page)
    isFromScript = found?.from === 'script'
    return found?.nonce
  }
  const readLast = () =>
    [...page.querySelectorAll(`body :is(${createStyleSelector(prefix)})`)].at(-1)
  return openDomSheet(prefix, page.head, { speedy, onReject }, readNonce, onRefuse, readLast)
}

/**
 * Why the policy of the page refused the style element of a cache given `nonce`, made with
 * `elementNonce`: no nonce at all, the one given to the cache, or the one of a script of the page
 * (`isFromScript`). Undefined for one made with the nonce of a style of the page, which the page itself
 * allowed elsewhere.
 */
function readRefusal(
  nonce: string | undefined,
  elementNonce: string | undefined,
  isFromScript: boolean
): string | undefined {
  if (nonce !== undefined) {
    return 'The policy of this page refused a style element with the nonce given to the cache: it is not the nonce of this page. Give the cache the nonce of the request that sent the page.'
  }
  if (elementNonce === undefined) {
    return 'The policy of this page refused a style element: no nonce was found on the page. Give one with createCache({ nonce }), or with setNonceSource for server components.'
  }
  if (isFromScript) {
    return 'The policy of this page refused a style element with the nonce of a script of the page: the page may give its scripts and its styles different nonces. Give the style nonce with createCache({ nonce }), or with setNonceSource for server components.'
  }
  return undefined
}
