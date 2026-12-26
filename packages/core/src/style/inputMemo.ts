/** One remembered call: what it read, the theme it was made for, what it gave and when it was last used. */
interface Entry<Result> {
  keys: PropertyKey[]
  values: unknown[]
  theme: unknown
  result: Result
  /** The count of the uses of the memo at its last use: the lowest was used least recently. */
  usedAt: number
}

/** What wraps the argument of a style function while a call is recorded: the same argument, with its reads noted. */
export type Watch = <Argument extends object>(argument: Argument) => Argument

/** What a memo is made with. */
export interface InputMemoOptions<Result> {
  /** How many calls are kept; the one used least recently leaves first. Default 8. */
  limit?: number
  /** Whether a remembered result still stands, asked at each hit: a class that the cache no longer has is not one. Default: always. */
  isValid?: (result: Result) => boolean
  /**
   * The development mode: given this, a hit is never returned. The call runs again, and when what it gave
   * is not the same as what was remembered (`isSame`, default `Object.is`) this is called, because the
   * function read something besides its props and the theme. It is called the first time only, with the
   * names of the props that call read, joined by `, ` (`none` for none).
   */
  onStale?: (readNames: string) => void
  /** Whether two results are the same, for `onStale`. */
  isSame?: (first: Result, second: Result) => boolean
}

/** The memo of one styled component. */
export interface InputMemo<Result> {
  /** The result remembered for `props` and `theme`, or undefined: no call matches, a result is no longer valid, or the memo is in the development mode. */
  recall(props: Record<string, unknown>, theme: unknown): Result | undefined
  /**
   * Runs `compute` and remembers its result for the props it read and `theme`. `compute` gives the
   * argument of the style functions to `watch`, and uses what comes back in their place. Nothing is
   * remembered when `compute` reads the props as a whole (a spread, `Object.keys`, `in`) or a prop that is
   * an object or a function, because what it did not read, or what can change inside, cannot be compared.
   * After several calls in a row that no kept result answered (twice `limit`) the memo stops: it forgets
   * what it kept, and `compute` gets back the argument it gives to `watch`, unwrapped.
   */
  record(props: Record<string, unknown>, theme: unknown, compute: (watch: Watch) => Result): Result
}

const DEFAULT_LIMIT = 8

/**
 * The memo stops after this many calls in a row, for each entry it may keep, that no kept entry answered.
 * Twice the limit: a component whose every variant is new, on its first render or under a new theme,
 * misses once for each, so it stays well below; inputs that do not repeat, or more variants than are
 * kept, reach it and would pay for the tracking for good.
 */
const MISSES_FOR_EACH_ENTRY = 2

/** The `watch` of a memo that stopped: the argument as it is. */
const unwatched: Watch = (argument) => argument

/** Whether `value` is something that can change inside, which a comparison by identity does not see. */
function isReference(value: unknown): boolean {
  return (typeof value === 'object' && value !== null) || typeof value === 'function'
}

/** Whether `entry` was made for `theme` and the props now have the values it read. */
function isMatch(entry: Entry<unknown>, props: Record<string, unknown>, theme: unknown): boolean {
  if (entry.theme !== theme) return false
  const { keys, values } = entry
  for (let index = 0; index < keys.length; index++) {
    if (!Object.is(props[keys[index] as string], values[index])) return false
  }
  return true
}

/**
 * A memo of the calls of a component's style functions by what they read: the props they read, by value,
 * and the theme, by identity. See `inputMemo.md`.
 */
export function createInputMemo<Result>(options: InputMemoOptions<Result> = {}): InputMemo<Result> {
  const { limit = DEFAULT_LIMIT, isValid, onStale, isSame = Object.is } = options
  // In no order: `usedAt` says which was used least recently.
  const entries: Entry<Result>[] = []
  let uses = 0
  const missLimit = limit * MISSES_FOR_EACH_ENTRY
  // The calls in a row that no kept entry answered; at `missLimit` the memo has stopped, for good.
  let misses = 0
  // The entry that answered or was kept last, asked first: the same input again is one comparison.
  let last: Entry<Result> | undefined
  // Whether `onStale` was called: one report names the component.
  let isStaleTold = false

  /** The entry used last when it matches, else the first that does: a function of its props and the theme alone never leaves two. */
  const find = (props: Record<string, unknown>, theme: unknown): Entry<Result> | undefined => {
    if (last !== undefined && isMatch(last, props, theme)) return last
    for (const entry of entries) {
      if (isMatch(entry, props, theme)) return entry
    }
    return undefined
  }

  /** Where a new entry goes: the place of `replaced` when there is one, else a new place, or at the limit that of the entry used least recently. */
  const findPlace = (replaced?: Entry<Result>): number => {
    if (replaced !== undefined) return entries.indexOf(replaced)
    if (entries.length < limit) return entries.length
    let oldest = 0
    for (let index = 1; index < entries.length; index++) {
      if (entries[index].usedAt < entries[oldest].usedAt) oldest = index
    }
    return oldest
  }

  return {
    recall(props, theme) {
      if (onStale !== undefined) return undefined
      const entry = find(props, theme)
      if (entry === undefined) return undefined
      if (isValid !== undefined && !isValid(entry.result)) {
        entries.splice(entries.indexOf(entry), 1)
        last = undefined
        return undefined
      }
      entry.usedAt = ++uses
      last = entry
      misses = 0
      return entry.result
    },
    record(props, theme, compute) {
      if (misses === missLimit) return compute(unwatched)
      const keys: PropertyKey[] = []
      const values: unknown[] = []
      let isMemoisable = true
      const watch: Watch = (argument) =>
        new Proxy(argument, {
          get(target, key, receiver) {
            const value = Reflect.get(target, key, receiver)
            // The theme is compared as the one given here; every other read is a prop, by its value.
            if (key !== 'theme' && !keys.includes(key)) {
              keys.push(key)
              values.push(value)
              if (isReference(value)) isMemoisable = false
            }
            return value
          },
          has(target, key) {
            isMemoisable = false
            return Reflect.has(target, key)
          },
          ownKeys(target) {
            isMemoisable = false
            return Reflect.ownKeys(target)
          },
          getOwnPropertyDescriptor(target, key) {
            isMemoisable = false
            return Reflect.getOwnPropertyDescriptor(target, key)
          },
        })
      const remembered = onStale === undefined ? undefined : find(props, theme)
      const result = compute(watch)
      if (remembered !== undefined && !isStaleTold && !isSame(remembered.result, result)) {
        isStaleTold = true
        const readNames = keys.map(String).join(', ') || 'none'
        ;(onStale as (readNames: string) => void)(readNames)
      }
      // A kept entry that matched is a hit, in the development mode too.
      misses = remembered === undefined ? misses + 1 : 0
      if (misses === missLimit) {
        entries.length = 0
        last = undefined
      } else if (isMemoisable) {
        last = { keys, values, theme, result, usedAt: ++uses }
        entries[findPlace(remembered)] = last
      }
      return result
    },
  }
}
