import {
  isDevelopment,
  markValue,
  mergeStyles,
  state,
  type MarkedValue,
  type StateName,
} from '@umber-style/core'
import { REDUCED_TRANSITION, type ReduceMotion } from './reduce'

/** The states of `on()` that run a transition, weakest first: rest takes the timing of the weakest. */
const RANKS = ['toggle', 'hover', 'focus', 'active'] as const

type KeepState = (typeof RANKS)[number]

/** The transitions of a helper's result, with its reduced-motion rule: null for one that has none. */
interface HelperItems {
  readonly items: readonly string[]
  readonly reduce: ReduceMotion | null
}

/** What one `on()` with `keep` asks for. It is the marked value, as text. */
interface KeepSpec {
  readonly state: KeepState
  /** One transition for each property of `on()`. */
  readonly items: readonly string[]
  readonly reduce: ReduceMotion
  readonly keep: true | readonly (string | HelperItems)[]
}

/** A style as this file reads it. */
type Block = Record<string, unknown>

/** The mark of the values, the start of their keys, and the key that says a class is made over others. */
const MARK = 'motion-keep'
const PREFIX = '--umber-keep:'
const OVER = '--umber-keep-over'

const NO_PREFERENCE = '@media (prefers-reduced-motion: no-preference)'
const REDUCE_QUERY = /prefers-reduced-motion:\s*reduce/
const NO_PREFERENCE_QUERY = /prefers-reduced-motion:\s*no-preference/
const LONGHAND = /^transition-?(property|duration|timingfunction|timing-function|delay|behavior)$/i
const TIME = /^[+-]?(\d*\.)?\d+(e[+-]?\d+)?m?s$/i
// No space in front of `!`: a search that starts in a run of spaces reads the rest of it from each one.
// What is cut off here goes on to `split`, which trims.
const IMPORTANT = /!\s*important\s*$/i
const NOTHING = /^(none|inherit|initial|unset|revert|revert-layer)?$/
const TIMING_WORDS: ReadonlySet<string> = new Set(
  'ease ease-in ease-out ease-in-out linear step-start step-end normal allow-discrete'.split(' ')
)

/** The states that can have a timing of their own, with the name their block is written under: not the weakest, `toggle`. */
const STRONGER: Readonly<Record<Exclude<KeepState, 'toggle'>, StateName>> = {
  hover: 'hovered',
  focus: 'focused',
  active: 'pressed',
}

const STATE_OF_KEY: Readonly<Record<string, KeepState>> = {
  '&[data-on]': 'toggle',
  '&:hover': 'hover',
  ':hover': 'hover',
  '@state hovered': 'hover',
  '&:focus-visible': 'focus',
  ':focus-visible': 'focus',
  '@state focused': 'focus',
  '&:active': 'active',
  ':active': 'active',
  '@state pressed': 'active',
}

/** The prefix a vendor property gets in CSS: `WebkitMask` is `-webkit-mask` and `msTransform` is `-ms-transform`. */
const VENDOR_MS = /^ms-/

/** `backgroundColor` as CSS writes it, `background-color`; custom properties are left as they are. */
export function kebab(property: string): string {
  if (property.startsWith('--')) return property
  return property
    .replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    .replace(VENDOR_MS, '-ms-')
}

const warned = new Set<string>()

/**
 * Warns once for each message, in development. What `isDevelopment()` reads is written out in front of
 * it, so that a bundler that writes in production for `process.env.NODE_ENV` drops the text.
 */
function warnOnce(message: string): void {
  if (
    typeof process !== 'object' ||
    process.env == null ||
    process.env.NODE_ENV === 'production' ||
    !isDevelopment() ||
    warned.has(message)
  ) {
    return
  }
  warned.add(message)
  console.warn(`[@umber-style/motion] ${message}`)
}

/** `text` cut at each `separator` that is in no parentheses. */
function split(text: string, separator: RegExp): string[] {
  const parts = ['']
  let depth = 0
  for (const char of text) {
    if (char === '(') depth++
    else if (char === ')') depth--
    if (depth === 0 && separator.test(char)) parts.push('')
    else parts[parts.length - 1] += char
  }
  return parts.map((part) => part.trim()).filter(Boolean)
}

/** The transitions of the value of a `transition`: none for `none` and the keywords of CSS. */
function readItems(list: string): string[] {
  return split(list.replace(IMPORTANT, ''), /,/).filter((item) => !NOTHING.test(item))
}

/** The property one transition names: `all` when it names none, itself when a `var()` may hold it. */
function readProperty(item: string): string {
  const name = split(item, /\s/).find(
    (part) => !TIME.test(part) && !part.includes('(') && !TIMING_WORDS.has(part)
  )
  return name ?? (item.includes('var(') ? item : 'all')
}

/** The transition of `held` for the property `name`: its own, else that of `all` with the name. */
function findItem(held: readonly string[], name: string): string[] {
  const own = held.findLast((item) => readProperty(item) === name)
  if (own !== undefined) return [own]
  const all = held.findLast((item) => readProperty(item) === 'all')
  if (all === undefined) return []
  const timing = split(all, /\s/).filter((part) => part !== 'all')
  return [[name, ...timing].join(' ')]
}

/** A full transition is written with its times; a property is one word. */
function isFullItem(item: string): boolean {
  return /\s/.test(item.trim())
}

/** Whether the list being written is under reduced motion, and by a rule that the element has. */
interface Motion {
  readonly isReduced?: boolean
  readonly isOwnRule?: boolean
  /** Only what runs under reduced motion too (`reduce: 'none'`). */
  readonly isStillOnly?: boolean
}

/** The new transition of each property in `current`: of that state, else of the weakest one that names it. */
function pickEntries(specs: readonly KeepSpec[], current?: KeepState) {
  const picked = new Map<string, { item: string; reduce: ReduceMotion; rank: number }>()
  for (const { state: from, items, reduce } of specs) {
    const rank = from === current ? -1 : RANKS.indexOf(from)
    for (const item of items) {
      const property = readProperty(item)
      const earlier = picked.get(property)
      if (earlier === undefined || rank <= earlier.rank)
        picked.set(property, { item, reduce, rank })
    }
  }
  return picked
}

/** `item` as the list being written has it: `0s` under reduced motion where `reduce` ends it. */
function toEntry(item: string, reduce: ReduceMotion, isReduced?: boolean): string {
  return isReduced && reduce === 'end' ? `${readProperty(item)} 0s` : item
}

/** What the result of a helper, as an item of `keep`, adds to the list being written. */
function readHelperEntries(
  { items, reduce }: HelperItems,
  { isReduced, isOwnRule, isStillOnly }: Motion
): string[] {
  if (isStillOnly ? reduce !== 'none' : reduce === null && isOwnRule) return []
  return items.map((item) => toEntry(item, reduce ?? 'none', isReduced))
}

/** What one item of a `keep` list adds to the list being written, where the element has `held`. */
function readWanted(
  wanted: string | HelperItems,
  held: readonly string[],
  motion: Motion
): string[] {
  if (typeof wanted === 'object') return readHelperEntries(wanted, motion)
  if (motion.isStillOnly) return []
  if (!isFullItem(wanted)) return findItem(held, wanted)
  // A copied timing gives way to the reduced-motion rule of the element.
  return motion.isOwnRule ? [] : [wanted]
}

/** `items` with one for each property, the later one in the place where it stands. */
function keepLatest(items: readonly string[]): string[] {
  const byProperty = new Map<string, string>()
  for (const item of items) {
    const property = readProperty(item)
    byProperty.delete(property)
    byProperty.set(property, item)
  }
  return [...byProperty.values()]
}

/** The `transition` that is written where the element has `list`: what is kept of it, then what is new. */
function join(
  specs: readonly KeepSpec[],
  list: string,
  current: KeepState | undefined,
  motion: Motion
): string {
  const { isReduced, isStillOnly } = motion
  const held = readItems(list)
  const kept = specs.some(({ keep }) => keep === true) && !isStillOnly ? [...held] : []
  for (const { keep } of specs) {
    if (keep === true) continue
    for (const wanted of keep) kept.push(...readWanted(wanted, held, motion))
  }
  for (const { item, reduce } of pickEntries(specs, current).values()) {
    if (!isStillOnly || reduce === 'none') kept.push(toEntry(item, reduce, isReduced))
  }
  const important = IMPORTANT.test(list) ? ' !important' : ''
  return keepLatest(kept).join(', ') + important
}

/** Whether `value` is a nested style: a plain object, which a marked or live value is not. */
function isBlock(value: unknown): value is Block {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value) as unknown
  return prototype === Object.prototype || prototype === null
}

/**
 * Whether the block under `key` is the element's own: an at-rule, or a selector whose subject is the
 * element itself and no pseudo-element of it. A block of another element holds that element's list.
 */
function isOwnKey(key: string): boolean {
  if (key.startsWith('@')) return true
  if (key.startsWith(':')) return !key.startsWith('::')
  let bare = key
  while (/\([^()]*\)/.test(bare)) bare = bare.replace(/\([^()]*\)/g, '')
  return split(bare, /,/).every((selector) => {
    const subject = split(selector, /[\s>+~]/).at(-1) as string
    return subject.includes('&') && !subject.includes('::')
  })
}

/** A state key starts with `@`, and is a selector. */
function isSelectorKey(key: string): boolean {
  return !key.startsWith('@') || key.startsWith('@state ')
}

/** The `transition` of the first block of `block` whose key matches `query`. */
function findList(block: Block, query: RegExp): string | undefined {
  for (const [key, value] of Object.entries(block)) {
    if (query.test(key) && isBlock(value) && typeof value.transition === 'string') {
      return value.transition
    }
  }
  return undefined
}

/** `entries` with `added` behind the declarations and in front of the first nested block. */
function insert(entries: [string, unknown][], added: [string, unknown]): void {
  const first = entries.findIndex(([, value]) => isBlock(value))
  entries.splice(first < 0 ? entries.length : first, 0, added)
}

/** Where `walk` is in the element's style. */
interface Place {
  readonly current?: KeepState
  readonly isReduced?: boolean
  readonly isSelector?: boolean
  /** The list of the element's own reduced-motion rule. */
  readonly reducedList?: string
}

/**
 * `block` with every `transition` of the element joined, and with a reduced-motion list beside each that
 * has none, since a list in a state or at a screen size would win over the one at rest.
 */
function walk(specs: readonly KeepSpec[], block: Block, place: Place): Block {
  const { current, isReduced, isSelector, reducedList } = place
  const entries = Object.entries(block).map(([key, value]): [string, unknown] => {
    if (key === 'transition' && typeof value === 'string') {
      return [key, join(specs, value, current, { isReduced, isOwnRule: isReduced })]
    }
    if (!isBlock(value) || !isOwnKey(key)) return [key, value]
    const inner = {
      current: STATE_OF_KEY[key] ?? current,
      isReduced: isReduced || REDUCE_QUERY.test(key),
      isSelector: isSelector || isSelectorKey(key),
      reducedList,
    }
    return [key, walk(specs, value, inner)]
  })
  const { transition } = block
  const isEnding = specs.some(
    ({ reduce, keep }) =>
      reduce === 'end' ||
      (keep !== true && keep.some((item) => typeof item === 'object' && item.reduce === 'end'))
  )
  if (
    !isReduced &&
    isEnding &&
    typeof transition === 'string' &&
    findList(block, REDUCE_QUERY) === undefined
  ) {
    const isOwnRule = !isSelector && reducedList !== undefined
    const list = join(specs, isOwnRule ? reducedList : transition, current, {
      isReduced: true,
      isOwnRule,
    })
    insert(entries, [REDUCED_TRANSITION, { transition: list }])
  }
  return Object.fromEntries(entries)
}

/**
 * The style of an element with its lists joined. Where it holds no list at rest, the new one is written
 * under `no-preference` only, so that a reduced-motion rule from outside the engine stays.
 */
function finishElement(specs: readonly KeepSpec[], block: Block, current?: KeepState): Block {
  const reducedList = findList(block, REDUCE_QUERY)
  const out = walk(specs, block, { current, reducedList })
  if (typeof block.transition === 'string') return out
  const moving = join(specs, '', current, {})
  const still = join(specs, '', current, { isStillOnly: true })
  const entries = Object.entries(out)
  if (still !== moving && findList(block, NO_PREFERENCE_QUERY) === undefined) {
    insert(entries, [NO_PREFERENCE, { transition: moving }])
  }
  if (still !== '') entries.push(['transition', still])
  return Object.fromEntries(entries)
}

/** The lists of `block` alone, in the blocks whose key `isTaken` takes. */
function pickLists(block: Block, isTaken: (key: string) => boolean): Block {
  const out: Block = {}
  for (const [key, value] of Object.entries(block)) {
    if (key === 'transition') out[key] = value
    else if (isBlock(value) && isTaken(key)) {
      const inner = pickLists(value, isTaken)
      if (Object.keys(inner).length > 0) out[key] = inner
    }
  }
  return out
}

/** Every list of the element, and whether a transition longhand is written for it. */
function readHeld(block: Block, lists: string[] = []): { lists: string[]; isLonghand: boolean } {
  let isLonghand = false
  for (const [key, value] of Object.entries(block)) {
    if (LONGHAND.test(key)) isLonghand = true
    else if (key === 'transition' && typeof value === 'string') lists.push(value)
    else if (isBlock(value) && isOwnKey(key)) {
      isLonghand = readHeld(value, lists).isLonghand || isLonghand
    }
  }
  return { lists, isLonghand }
}

function warnLonghands(): void {
  warnOnce(
    'on() with `keep` reads the `transition` shorthand only: a transition longhand (`transitionProperty`, `transitionDuration`) under it is not kept.'
  )
}

/**
 * A name that the element has no transition for is left out, with no sign on the page. A style compiled by
 * itself (`isOver` false, no list) has not reached its element yet, so nothing is said for it.
 */
function warnMissing(specs: readonly KeepSpec[], block: Block, isOver: boolean): void {
  const { lists, isLonghand } = readHeld(block)
  if (isLonghand) warnLonghands()
  if (!isOver && lists.length === 0) return
  const held = lists.flatMap(readItems)
  for (const { keep } of specs) {
    if (keep === true) continue
    for (const name of keep) {
      if (typeof name !== 'string' || isFullItem(name) || findItem(held, name).length > 0) continue
      warnOnce(
        `on(): \`keep\` names "${name}", and the element has no \`transition\` for it, so nothing is kept for that name.`
      )
    }
  }
}

/** The state blocks that need a list of their own: where the state has another timing than rest. */
function addStateLists(specs: readonly KeepSpec[], source: Block, out: Block): Block {
  const rest = pickEntries(specs)
  for (const [current, name] of Object.entries(STRONGER) as [KeepState, StateName][]) {
    const isOther = [...pickEntries(specs, current)].some(([property, { item, reduce }]) => {
      const at = rest.get(property)
      return at?.item !== item || at.reduce !== reduce
    })
    // A block of that state with a list of the element has been joined by `walk`.
    const isListed = Object.entries(source).some(
      ([key, value]) => STATE_OF_KEY[key] === current && isBlock(value) && 'transition' in value
    )
    if (!isOther || isListed) continue
    const key = state(name)
    const lists = pickLists(source, (other) => isOwnKey(other) && !isSelectorKey(other))
    out = mergeStyles([out as never, { [key]: finishElement(specs, lists, current) as never }])
  }
  return out
}

function readSpec(value: unknown): KeepSpec {
  return JSON.parse((value as MarkedValue<string>).values.spec as string) as KeepSpec
}

/** The values of `on()` with `keep` at the top level of `style`. */
function readSpecs(style: Block): [string, KeepSpec][] {
  return Object.entries(style)
    .filter(([key]) => key.startsWith(PREFIX))
    .map(([key, value]) => [key, readSpec(value)])
}

/** The style that is compiled for `merged`: all its values are joined at once, by the first that runs. */
function finish(merged: Block): Block {
  const found = readSpecs(merged)
  if (found.length === 0) return merged
  const specs = found.map(([, spec]) => spec)
  const source = { ...merged }
  delete source[OVER]
  for (const [key] of found) delete source[key]
  warnMissing(specs, source, OVER in merged)
  return addStateLists(specs, source, finishElement(specs, source))
}

/** The lists the classes under this one have, which the joined list is made from. */
function carry(earlier: Block): Block {
  if (readHeld(earlier).isLonghand) warnLonghands()
  return { [OVER]: '1', ...pickLists(earlier, isOwnKey) }
}

/** The reduced-motion rule of a helper's result that has a plain `transition`. */
function readHelperReduce(item: object): ReduceMotion | null {
  if (REDUCED_TRANSITION in item) return 'end'
  const isState = Object.keys(item).some((key) => key in STATE_OF_KEY)
  return isState ? 'none' : null
}

/** What `keep` takes for one item of its list, as the marked value holds it. */
function readKept(item: unknown): string | HelperItems {
  if (typeof item === 'string') return isFullItem(item) ? item : kebab(item)
  if (typeof item === 'object' && item !== null && !('animationTrigger' in item)) {
    const own = readSpecs(item as Block)
    if (own.length > 0) {
      const [[, { items, reduce }]] = own
      return { items, reduce }
    }
    const { transition } = item as Block
    if (typeof transition === 'string') {
      return { items: readItems(transition), reduce: readHelperReduce(item) }
    }
  }
  throw new TypeError(
    'on(): an item of `keep` is a property name, a transition as text, or what transition(), transitions() or on() of a state returned.'
  )
}

/**
 * The entry that `on()` with `keep` writes in place of its `transition`: a composing value under a key of
 * its own, so that two results spread into one object both stay.
 */
export function keepEntry(
  trigger: KeepState,
  transition: string,
  reduce: ReduceMotion,
  keep: unknown
): Block {
  if (keep !== true && !Array.isArray(keep)) {
    throw new TypeError('on(): `keep` is `true` or a list.')
  }
  const spec: KeepSpec = {
    state: trigger,
    items: readItems(transition),
    reduce,
    keep: keep === true ? true : keep.map(readKept),
  }
  const text = JSON.stringify(spec)
  const composition = { carry: carry as never, finish: finish as never }
  return { [PREFIX + text]: markValue(MARK, { spec: text }, undefined, composition) }
}
