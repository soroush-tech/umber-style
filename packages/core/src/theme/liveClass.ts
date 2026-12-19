import type { Cache } from '../cacheTypes'
import { isLiveValue, readLiveName } from './liveValue'
import {
  hasLiveValues,
  isAttachedRead,
  readLiveHandle,
  rootLiveName,
  type LiveElement,
  type LiveHandle,
} from './liveRules'

/** The variables of live values in a text: `var(--<prefix>-value-<id>`, the reference as the engine writes it. */
const REFERENCE_PATTERN = /var\((--[^,)\s]*-value-[^,)\s]*)/g

const NO_NAMES: readonly string[] = []

/** The names a style reads: all of them, and those under a selector that can match outside the element and what is inside it. */
interface StyleNames {
  readonly all: readonly string[]
  readonly outside: readonly string[]
}

const NO_STYLE_NAMES: StyleNames = { all: NO_NAMES, outside: NO_NAMES }

/** The names found in each merged style, by the style itself: a class is read once for as long as its style lives. */
const namesOfStyle = new WeakMap<object, StyleNames>()

/**
 * Whether the nested key `key` can match an element that is not the element and not inside it: a sibling
 * combinator (`+`, `~`) outside brackets and parentheses, or directly inside `:is(...)`, `:where(...)` or
 * `:has(...)` (the innermost parentheses decide, so `:is(:where(& + p))` counts and `:not(.a + &)` and
 * `:nth-child(2n+1)` do not), or a `&` inside `:has(...)`. A variable set on an element reaches it, its
 * pseudo-elements and what it holds, and nothing else.
 */
function reachesOutside(key: string): boolean {
  if (/:has\(.*&/.test(key)) return true
  // One entry for each open parenthesis: whether its pseudo-class takes a list of selectors that can reach a sibling.
  const groups: boolean[] = []
  let inAttribute = false
  for (let index = 0; index < key.length; index++) {
    const char = key[index]
    if (char === '[') inAttribute = true
    else if (char === ']') inAttribute = false
    else if (inAttribute) continue
    else if (char === '(') groups.push(/:(?:is|where|has)$/.test(key.slice(0, index)))
    else if (char === ')') groups.pop()
    else if ((char === '+' || char === '~') && (groups.length === 0 || groups[groups.length - 1])) {
      return true
    }
  }
  return false
}

/** Adds to `all` the variable of every live value in `value` (and to `outside` those under a key that reaches outside): a value, the text of a reference, and what a list or a nested style holds. */
function collectNames(
  value: unknown,
  all: Set<string>,
  outside: Set<string>,
  isOutside: boolean
): void {
  if (typeof value === 'string') {
    for (const match of value.matchAll(REFERENCE_PATTERN)) {
      all.add(match[1])
      if (isOutside) outside.add(match[1])
    }
  } else if (isLiveValue(value)) {
    const name = readLiveName(value)
    all.add(name)
    if (isOutside) outside.add(name)
  } else if (typeof value === 'object' && value !== null) {
    // An `alpha()` value and the like have no own keys that hold a style: they add nothing.
    for (const [key, item] of Object.entries(value)) {
      collectNames(item, all, outside, isOutside || reachesOutside(key))
    }
  }
}

/** The names of the live values that the merged style `style` writes, in text or as values. */
function readStyleNames(style: object): StyleNames {
  let names = namesOfStyle.get(style)
  if (names === undefined) {
    const all = new Set<string>()
    const outside = new Set<string>()
    collectNames(style, all, outside, false)
    names = all.size === 0 ? NO_STYLE_NAMES : { all: [...all], outside: [...outside] }
    namesOfStyle.set(style, names)
  }
  return names
}

/**
 * The names of the variables of the live values that the classes in `className` read, found in the
 * styles the `cache` registered for them: through the style, not the text of the rule, so that a class
 * that was made before (and written once) is found as well as one made now. None on a server, and none
 * until a value is made (one comparison). A value under a selector that can match outside the element and what
 * is inside it (a sibling, `:has(&)`) is rooted as well as returned: the variable of the element does not reach it.
 */
export function readLiveNames(cache: Cache, className: string): readonly string[] {
  if (!hasLiveValues() || typeof document === 'undefined' || className === '') return NO_NAMES
  let found: Set<string> | undefined
  for (const token of className.split(' ')) {
    const style = cache.registered.get(token)
    if (style === undefined) continue
    const { all, outside } = readStyleNames(style)
    for (const name of all) (found ??= new Set()).add(name)
    // Read by an element the variable of this one does not reach: the rule on :root keeps it in step too.
    for (const name of outside) rootLiveName(name)
  }
  return found === undefined ? NO_NAMES : [...found]
}

/**
 * Attaches `element` to the declared values of `names`, and returns what detaches it. A name whose value
 * is not declared yet is recorded as read where the engine cannot see the element, so that its rule is
 * kept in step from the moment it is declared.
 */
export function attachLiveNames(names: readonly string[], element: LiveElement): () => void {
  const attached: LiveHandle[] = []
  for (const name of names) {
    const handle = readLiveHandle(name)
    if (handle === undefined) {
      rootLiveName(name)
    } else {
      handle.attach(element)
      attached.push(handle)
    }
  }
  return () => {
    for (const handle of attached) handle.detach(element)
  }
}

/** Records every name of `names` as read where the engine cannot see the element: for an element that a styled component renders as a component, which may not hand its ref on. */
export function rootLiveNames(names: readonly string[]): void {
  for (const name of names) rootLiveName(name)
}

/**
 * Records every live value that `style`, a merged style, holds as read where the engine cannot see the
 * element: what the cache does with each style it is given outside a styled component (`css()`, `apply`,
 * a sheet entry in use). Nothing inside `readAsAttached`, on a server, or before a value is made.
 */
export function rootLiveStyle(style: object): void {
  if (!hasLiveValues() || isAttachedRead() || typeof document === 'undefined') return
  rootLiveNames(readStyleNames(style).all)
}

/** Records every live value that the text of `rules` reads as read where the engine cannot see the element: for the rules that no class owns (global styles, keyframes). */
export function rootLiveRules(rules: readonly string[]): void {
  if (!hasLiveValues() || typeof document === 'undefined') return
  for (const rule of rules) {
    for (const match of rule.matchAll(REFERENCE_PATTERN)) rootLiveName(match[1])
  }
}
