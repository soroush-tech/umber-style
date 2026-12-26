// The guard of the input memo's exactness: every call of a sequence of random props goes through a
// styler with the memo and through one without, and the class and the rules must be the same,
// whatever the style function observed of its props. Cases written by hand are not enough here: two
// attempts to make the memo answer more calls (#329, #331) passed theirs and were found inexact by
// generated input of this kind. A change to `inputMemo.ts` must pass this file unchanged.
import { createCache, createMemorySheet } from '../cache'
import { createEngine } from './createEngine'
import type { StyleInput } from '../types'

type Props = Record<string | symbol, unknown>

const MARK = Symbol('mark')
const theme = { space: { a: 1, b: 2 } }

/** What a value looks like to a style function: every difference that a function could turn into CSS. */
function show(value: unknown): string {
  if (typeof value === 'function') return `fn:${String((value as () => unknown)())}`
  if (typeof value === 'object' && value !== null) return JSON.stringify(value)
  if (typeof value === 'symbol') return value.toString()
  return `${typeof value}:${Object.is(value, -0) ? '-0' : String(value)}`
}
const showEntries = (entries: [PropertyKey, unknown][]) =>
  entries
    .filter(([key]) => key !== 'theme')
    .map(([key, value]) => `${String(key)}=${show(value)}`)
    .join(';')
/** A style that holds `seen`, so that any difference in it is another class. */
const styleOf = (seen: string) => ({ content: `"${seen.replaceAll('"', "'")}"` })

const CONFIG: Record<string, string> = { m: 'margin', mt: 'marginTop', p: 'padding', 1: 'order' }
/** The shape of the parser of `@soroush.tech/styled-system`: the order of the props is that of the CSS. */
const parse = (props: Props) => {
  const styles: Record<string, string> = {}
  for (const key in props) {
    if (!CONFIG[key]) continue
    const raw = props[key]
    const scale = (props.theme as typeof theme).space
    Object.assign(styles, { [CONFIG[key]]: scale[raw as 'a'] ?? show(raw) })
  }
  return styles
}
const names = (props: Props) => {
  const found: string[] = []
  for (const key in props) found.push(key)
  return found
}

/** The ways a style function can observe its props. */
const SHAPES: [name: string, style: (props: Props) => object][] = [
  ['named reads', (props) => styleOf(show(props.m) + show(props.label))],
  ['a parser', parse],
  ['for...in of names only', (props) => styleOf(names(props).join())],
  [
    'for...in that reads every value',
    (props) => styleOf(showEntries(names(props).map((key) => [key, props[key]]))),
  ],
  [
    'for...in that reads some values',
    (props) => styleOf(names(props).join() + show(props.m) + show(props.p)),
  ],
  ['a parser, then a named read', (props) => ({ ...parse(props), ...styleOf(show(props.p)) })],
  ['a parser behind another function', (props) => ((inner) => parse(inner))(props)],
  ['a spread', (props) => styleOf(showEntries(Object.entries({ ...props })))],
  [
    'a rest',
    ({ m, theme: _theme, ...rest }) => styleOf(show(m) + showEntries(Object.entries(rest))),
  ],
  ['Object.entries', (props) => styleOf(showEntries(Object.entries(props)))],
  ['JSON.stringify', (props) => styleOf(JSON.stringify({ ...props, theme: 0 }))],
  ['Object.assign', (props) => styleOf(showEntries(Object.entries(Object.assign({}, props))))],
  [
    'Reflect.ownKeys',
    (props) => styleOf(Reflect.ownKeys(props).map(String).join() + show(props.m)),
  ],
  ['symbol names', (props) => styleOf(String(Object.getOwnPropertySymbols(props).length))],
  [
    'enumeration on one path only',
    (props) => (props.m === 'a' ? parse(props) : styleOf(show(props.p))),
  ],
  [
    'for...in left early',
    (props) => {
      for (const key in props) return styleOf(key + show(props[key]))
      return {}
    },
  ],
  [
    'a descriptor after for...in left early',
    (props) => {
      let first = ''
      for (const key in props) {
        first = key
        break
      }
      return styleOf(first + show(Object.getOwnPropertyDescriptor(props, 'mt')?.value))
    },
  ],
  [
    'a descriptor of a property defined',
    (props) => {
      Object.defineProperty(props, 'm', { value: 'own', enumerable: true, configurable: true })
      return styleOf(names(props).join() + show(props.m))
    },
  ],
  ['Object.keys', (props) => styleOf(Object.keys(props).join())],
  ['in', (props) => styleOf(String('m' in props) + show(props.m))],
  ['hasOwn', (props) => styleOf(String(Object.hasOwn(props, 'm')) + show(props.m))],
  ['a descriptor', (props) => styleOf(show(Object.getOwnPropertyDescriptor(props, 'm')?.value))],
  [
    'all descriptors',
    (props) =>
      styleOf(
        showEntries(
          Object.entries(Object.getOwnPropertyDescriptors(props)).map(([key, { value }]) => [
            key,
            value,
          ])
        )
      ),
  ],
  [
    'descriptors inside for...in',
    (props) =>
      styleOf(
        names(props)
          .map((key) => show(Object.getOwnPropertyDescriptor(props, key)?.value))
          .join()
      ),
  ],
  [
    'a symbol descriptor after for...in',
    (props) =>
      styleOf(names(props).join() + show(Object.getOwnPropertyDescriptor(props, MARK)?.value)),
  ],
  [
    'a write',
    (props) => {
      props.width = 'written'
      return styleOf(names(props).join() + show(props.m))
    },
  ],
  [
    'a delete',
    (props) => {
      delete props.m
      return styleOf(names(props).join())
    },
  ],
  // A descriptor holds a value that no `get` sees, and the traps of code that takes the keys, the
  // prototype and then each descriptor in order are those of a `for...in`, which discards them.
  [
    'an imitated walk',
    (props) => {
      const keys = Reflect.ownKeys(props)
      Object.getPrototypeOf(props)
      return styleOf(
        keys.map((key) => show(Object.getOwnPropertyDescriptor(props, key)?.value)).join()
      )
    },
  ],
]

/** A small seeded generator, so that a failure can be run again. */
function createRandom(seed: number) {
  let state = seed
  return (count: number) => {
    state = (state * 1103515245 + 12345) % 2147483648
    return Math.floor((state / 2147483648) * count)
  }
}
type Random = ReturnType<typeof createRandom>

const KEYS = ['m', 'mt', 'p', 'label', 'width', 'children', 'onClick', 'theme', 'data-x', '1', MARK]
const first = () => 1
const second = () => 2
const VALUES = ['a', 'b', 'x', 0, -0, 1, true, null, undefined, [1, 2], { sm: 'a' }, first, second]

/**
 * A common value more often than not, so that inputs repeat. An object or an array is a copy: the
 * sequence may change it inside.
 */
function createValue(random: Random): unknown {
  const value = VALUES[random(random(4) === 0 ? VALUES.length : 3)]
  if (Array.isArray(value)) return [...value]
  return typeof value === 'object' && value !== null ? { ...value } : value
}

/**
 * The props of the next call: the same, one prop added, removed, moved, changed or changed inside, or
 * an earlier set.
 */
function createNext(random: Random, history: Props[]): Props {
  const previous = history[history.length - 1]
  const kind = random(9)
  if (kind === 0 || kind === 1) return { ...previous }
  if (kind === 2) return { ...history[random(history.length)] }
  const keys = Reflect.ownKeys(previous)
  const next: Props = { ...previous }
  const key = keys.length === 0 ? 'm' : keys[random(keys.length)]
  if (kind === 3) next[KEYS[random(KEYS.length)] as string] = createValue(random)
  if (kind === 4) delete next[key as string]
  if (kind === 5) {
    // The same values, another order.
    const value = next[key as string]
    delete next[key as string]
    next[key as string] = value
  }
  if (kind === 6 || kind === 7) next[key as string] = createValue(random)
  if (kind === 8) {
    // The same object or array, something else in it.
    const value = next[key as string]
    if (typeof value === 'object' && value !== null) Object.assign(value, { 0: random(100) })
  }
  return next
}

function createStyler(styles: StyleInput[], hasInputMemo: boolean) {
  const sheet = createMemorySheet()
  // The development checks freeze the argument, and with them the memo never answers.
  const cache = createCache({ hasPruning: false, prefix: 'g', sheet, hasDevChecks: false })
  const engine = createEngine(theme, {
    prefix: 'g',
    cache,
    hasInputMemo,
    hasDevChecks: false,
    hasBaseClass: false,
  })
  return { styler: engine.createStyler({}, styles), sheet }
}

const SEQUENCES = 150
const CALLS = 30

/** Runs sequences over `shapes`; returns how many calls of the style functions the memo saved. */
function run(shapes: typeof SHAPES, seed: number, sequences: number): number {
  const random = createRandom(seed)
  let saved = 0
  for (let sequence = 0; sequence < sequences; sequence++) {
    const calls = [0, 0]
    const [memoed, plain] = [true, false].map((hasInputMemo, side) => {
      const styles = shapes.map(([, style]) => (props: Props) => {
        calls[side]++
        return style(props)
      })
      return createStyler(styles as StyleInput[], hasInputMemo)
    })
    const history: Props[] = [{ m: 'a', p: 'b', label: 'x' }]
    for (let call = 0; call < CALLS; call++) {
      const props = history[history.length - 1]
      const seen = `seed ${seed}, sequence ${sequence}, call ${call}: ${Reflect.ownKeys(props)
        .map((key) => `${String(key)}=${show(props[key as string])}`)
        .join()}`
      expect(memoed.styler.getClassName(props as never), seen).toBe(
        plain.styler.getClassName(props as never)
      )
      history.push(createNext(random, history))
    }
    expect(memoed.sheet.rules).toEqual(plain.sheet.rules)
    saved += calls[1] - calls[0]
  }
  return saved
}

describe('the input memo against generated props', () => {
  it.each(SHAPES)('gives the classes and rules of no memo: %s', (name, style) => {
    run([[name, style]], 1, SEQUENCES)
  })

  // Without this the comparisons could all pass with a memo that answered nothing.
  it('answers calls of a function that reads its props by name', () => {
    expect(run([SHAPES[0]], 1, SEQUENCES)).toBeGreaterThan(SEQUENCES)
  })

  it('gives them for functions that share the argument of a render', () => {
    const random = createRandom(7)
    let saved = 0
    for (let pair = 0; pair < 200; pair++) {
      const shapes = [SHAPES[random(SHAPES.length)], SHAPES[random(SHAPES.length)]]
      saved += run(shapes, pair + 100, 5)
    }
    expect(saved).toBeGreaterThan(0)
    // 200 pairs take about 2.5 s alone and came to 5.3 s in a full run: the default limit of 5 s is too near.
  }, 30_000)
})
