import type { Cache, LivePercent, LiveValue } from '@umber-style/core'
import {
  createLiveText,
  createLiveValue,
  declareLiveValue,
  findCache,
  isLivePercent,
  writeLiveValue,
} from '@umber-style/core/internal'
import { time } from './frame'
import { noop } from './listen'
import { registerCleanup } from './scope'

/** The prefix of the cache that the engine makes when none is given: where a value looks for its cache. */
const DEFAULT_PREFIX = 'css'

/** The longest time since the last change, in milliseconds, for which a value still has a velocity. */
export const MAX_VELOCITY_AGE = 30

/** What a value tells: that it changed, that an animation of it started, or that one completed. */
export type StyleValueEvent = 'change' | 'animationStart' | 'animationComplete'

/** The cache of the value and nothing else: a percentage or text carries its unit, so it takes no `unit`. */
export interface StyleValueCacheOption {
  /** The cache whose sheet holds the rule of the value. Default: the cache of the engine's prefix (`css`) in the document. */
  readonly cache?: Cache
}

/** The options of a number: its unit, and the cache. */
export interface StyleValueOptions extends StyleValueCacheOption {
  /** What is written after the number: `%` or letters such as `px`. Default: none, the number as it is. */
  readonly unit?: string
}

/** What a value takes: a number or a percentage as text for a value of a number, text only for a value of text. */
export type StyleValueInput<V extends number | string> = V extends LivePercent
  ? V | number
  : V extends string
    ? V
    : V | number

/**
 * A value that a style reads through a CSS variable and that JavaScript changes in place: a `LiveValue`
 * (in a style it is the reference to its variable, so the class never changes) with the members to
 * change it, watch it and read how fast it moves. It never writes a `style` attribute.
 */
export interface StyleValue<V extends number | string = number> extends LiveValue<V> {
  /**
   * Gives the value `next` (a number, or text such as `'40%'` for a percentage, or CSS text for a text
   * value: a number is a `TypeError` there), by changing the declaration in its rule.
   */
  set(next: StyleValueInput<V>): void
  /** Sets the value and stops the animation of it, if there is one. The stopped animation does not complete. */
  jump(next: StyleValueInput<V>): void
  /** Calls `listener` with the value on each event of the kind; returns what stops it. */
  on(event: StyleValueEvent, listener: (value: V) => void): () => void
  /** How fast the value moves, in units per second: 0 when it did not change in the last 30 ms. */
  getVelocity(): number
  /** Whether an animation of the value is running. */
  isAnimating(): boolean
  /** Removes the rule of the value and its listeners; a later `set` does nothing. */
  destroy(): void
}

/** The key under which a framework's hook gives a value its host: not a public option, so it is a symbol that no object literal of an app can spell. */
export const VALUE_HOST = Symbol('umber-style.motion.value-host')

/**
 * What a hook of a framework gives `styleValue`: the name of the variable, made from the framework's own id so
 * that a server and a browser agree, and a place for the value to hand back what declares its rule. A hosted
 * value declares nothing when it is made: it is made while a component renders, and a render may run twice
 * or never commit. The hook calls `mount` when the component is mounted.
 */
export interface ValueHost {
  /** The name of the variable, with its `--`. */
  readonly name: string
  /** Set by the value when it has a cache: declares the rule with the number held now, and returns what removes it. */
  mount?: () => () => void
}

/** The options of a value that a hook of a framework makes: the public ones, and the host. */
export interface HostedValueOptions extends StyleValueOptions {
  readonly [VALUE_HOST]?: ValueHost
}

/** What an animation of a value uses to say it started and completed: the part of a value that the rest of the package reaches. */
export interface StyleValueControl {
  /** Says an animation started, with what stops it; one that was running is stopped first. */
  start(stop: () => void): void
  /** Says the animation completed, unless it was stopped already. */
  complete(): void
}

const controls = new WeakMap<object, StyleValueControl>()

let counter = 0

/** The values that `get()` is reading for a tracked computation, or undefined when none runs. */
let tracked: Set<object> | undefined

/**
 * Runs `compute` and returns what it returned with every value whose `get()` it called. A computation
 * inside it is tracked on its own, and what it read is not counted for the one around it.
 */
export function trackStyleValueReads<T>(compute: () => T): { result: T; reads: Set<object> } {
  const outer = tracked
  const reads = new Set<object>()
  tracked = reads
  try {
    return { result: compute(), reads }
  } finally {
    tracked = outer
  }
}

/** The control of `value` that an animation uses, or undefined for what `styleValue` did not make. */
export function readStyleValueControl(value: object): StyleValueControl | undefined {
  return controls.get(value)
}

/** The number of what a value holds or writes: a number as it is, a percentage without its `%`. */
export function readNumber(held: number | string): number {
  return Number.parseFloat(String(held))
}

/** The cache for a value: the one given, else the engine's in the document; none where there is no document. */
function findValueCache(given: Cache | undefined): Cache | undefined {
  if (given !== undefined || typeof document === 'undefined') return given
  const found = findCache(DEFAULT_PREFIX, document)
  if (found === undefined) {
    throw new TypeError(
      `styleValue(): no cache of the prefix "${DEFAULT_PREFIX}" is in this document. Pass the cache that holds your rules: styleValue(0, { cache }).`
    )
  }
  return found
}

/**
 * Makes a value that holds `initial`, with a variable named `--<prefix>-value-<id>` (the name the
 * bindings give) and a rule on `:root` that declares it, written once and changed in place by `set`. The
 * prefix is the one of `options.cache`, else of the engine's cache of the document, which a browser must
 * have: without one it is a `TypeError` that says how to pass it. With no document (a server) nothing is
 * declared and the reference falls back to `initial`. A percentage as text (`'40%'`) is the number with
 * the unit `%`, and `get()` returns text then. Any other text is a text value: a colour, a length with its
 * unit, a list (`'10px 20px'`); `get()` returns the text, `set` takes text only, `getVelocity()` is 0, and
 * the text must be one declaration value (a `TypeError` for one that is not: see the core's live value).
 * Throws a `TypeError` for a number that is not finite and a unit that is not `%` or letters.
 */
export function styleValue(initial: number, options?: StyleValueOptions): StyleValue
export function styleValue(
  initial: LivePercent,
  options?: StyleValueCacheOption
): StyleValue<LivePercent>
export function styleValue(initial: string, options?: StyleValueCacheOption): StyleValue<string>
export function styleValue(
  initial: number | string,
  options: StyleValueOptions = {}
): StyleValue<number | string> {
  const isTextual = typeof initial === 'string' && !isLivePercent(initial)
  const cache = findValueCache(options.cache)
  const host = (options as HostedValueOptions)[VALUE_HOST]
  if (host === undefined) counter++
  const name = host?.name ?? `--${cache?.prefix ?? DEFAULT_PREFIX}-value-m${counter.toString(36)}`
  const live = isTextual
    ? createLiveText(name, initial)
    : createLiveValue(name, initial as number, options.unit)
  // A hosted value is declared by its host when the component mounts, not now.
  let rule = host === undefined && cache !== undefined ? declareLiveValue(cache, live) : undefined
  const readLive = live.get.bind(live)
  const listeners = new Map<StyleValueEvent, Set<(value: number | string) => void>>()
  let isDestroyed = false
  let stopAnimation: (() => void) | undefined
  let changedAt: number | undefined
  let previousValue = readNumber(readLive())
  let previousAt: number | undefined
  let velocity = 0

  const emit = (event: StyleValueEvent) => {
    // A snapshot: a listener added by a listener during this emit hears the next one, not this one.
    const snapshot = Array.from(listeners.get(event) ?? [])
    for (const listener of snapshot) listener(readLive())
  }

  const set = (next: number | string) => {
    if (isDestroyed) return
    if (isTextual) {
      const held = readLive()
      const written = writeLiveValue(live, next)
      if (written === held) return
      rule?.set(written)
      emit('change')
      return
    }
    const before = readNumber(readLive())
    const text = writeLiveValue(live, next)
    const after = readNumber(text)
    if (after === before) return
    rule?.set(text)
    // A velocity is the change between two times, and several changes in one time are one.
    const at = time.now()
    if (at !== changedAt) {
      previousValue = before
      previousAt = changedAt
    }
    changedAt = at
    // The first change has no time before it to measure from.
    velocity = previousAt === undefined ? 0 : (after - previousValue) / ((at - previousAt) / 1000)
    emit('change')
  }

  const stop = () => {
    const stopper = stopAnimation
    stopAnimation = undefined
    stopper?.()
  }

  controls.set(live, {
    start(stopper) {
      stop()
      stopAnimation = stopper
      emit('animationStart')
    },
    complete() {
      if (stopAnimation === undefined) return
      stopAnimation = undefined
      emit('animationComplete')
    },
  })

  if (host !== undefined && cache !== undefined) {
    host.mount = () => {
      if (isDestroyed) return noop
      rule = declareLiveValue(cache, live)
      return () => {
        rule?.remove()
        rule = undefined
      }
    }
  }

  const result = Object.assign(live, {
    get() {
      tracked?.add(live)
      return readLive()
    },
    set,
    jump(next: number | string) {
      if (isDestroyed) return
      stop()
      set(next)
    },
    on(event: StyleValueEvent, listener: (value: number | string) => void) {
      if (isDestroyed) return () => undefined
      const forEvent = listeners.get(event) ?? new Set()
      forEvent.add(listener)
      listeners.set(event, forEvent)
      return () => {
        forEvent.delete(listener)
      }
    },
    getVelocity() {
      if (changedAt === undefined || time.now() - changedAt > MAX_VELOCITY_AGE) return 0
      return velocity
    },
    isAnimating: () => stopAnimation !== undefined,
    destroy() {
      if (isDestroyed) return
      stop()
      isDestroyed = true
      rule?.remove()
      rule = undefined
      listeners.clear()
    },
  }) as StyleValue<number | string>
  // Read at the time, not now: a derived value or a driver wraps `destroy` after this returns.
  registerCleanup(() => result.destroy())
  return result
}
