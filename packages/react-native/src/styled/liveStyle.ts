import { type ElementType, useReducer, useState } from 'react'
import { isMarkedValue, readConfigurationUse, readSharedState } from '@umber-style/core/internal'
import { isPlatformElement } from './flatStyled'
import type { HeldMemory } from '../state'
import type { Percent } from '../native'
import type { AnimatedDriver, Motion, NativeStyleValue, UseStyleValue } from '../types'
import { warnAboutLayoutTransition } from '../window'

/** A percentage as a style takes it: a number and `%`. */
const PERCENT = /^-?(?:\d+(?:\.\d*)?|\.\d+)%$/

/** What `useStyleValue` says where no animated entry was given. */
const NEEDS_ENTRY =
  "useStyleValue needs the animated entry: with react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: createStyle(theme, { animated }) or configure({ animated })."

/**
 * Whether `value` is a shared value, or a marked value (`dir()`) with one on a side: whichever side the
 * direction picks, the element is the same one.
 */
function isLive(value: unknown, isValue: (value: unknown) => boolean): boolean {
  return isValue(value) || (isMarkedValue(value) && Object.values(value.values).some(isValue))
}

/** The list of `value`, the `transform` of a style: the value itself, or the one a marked value (`keep()`) holds. */
function readList(value: unknown): unknown {
  return isMarkedValue(value) ? (value.values as { value?: unknown }).value : value
}

/** Whether the object `style` holds a shared value at its top level or in an item of `transform`. */
function holdsInObject(style: object, isValue: (value: unknown) => boolean): boolean {
  for (const [key, value] of Object.entries(style)) {
    if (isLive(value, isValue)) return true
    const list = key === 'transform' ? readList(value) : undefined
    if (Array.isArray(list)) {
      const items = list.filter((item) => typeof item === 'object' && item !== null)
      const holds = (item: object) => Object.values(item).some((part) => isLive(part, isValue))
      if (items.some(holds)) return true
    }
  }
  return false
}

/** Whether `style`, a `style` prop, holds a shared value in a list, an object or an item of `transform`. */
function holdsValue(style: unknown, isValue: (value: unknown) => boolean): boolean {
  if (Array.isArray(style)) return style.some((item) => holdsValue(item, isValue))
  // A shared value given as the whole style is not walked: its entries would read its number.
  if (typeof style !== 'object' || style === null || isValue(style)) return false
  return holdsInObject(style, isValue)
}

/**
 * Whether the `style` prop of one render holds a shared value, so that the component renders the animated
 * form of its component. Without `motion` (no animated entry) it is false at once. A shared value is
 * recognised by `motion.isValue`, never by reading its number.
 */
export function hasLiveValue(style: unknown, motion: Motion | undefined): boolean {
  return motion !== undefined && holdsValue(style, motion.isValue)
}

/**
 * Notes the driver `createStyle` was given, for `useLayoutTransition` of `@umber-style/motion` to take
 * its transition from where `configure` was given none: the two share the name `layoutDriver` and no
 * import. `resetForTests` forgets it. `configure`'s own driver is not noted: the hook reads its options.
 */
export function registerLayoutDriver(driver: AnimatedDriver | undefined): void {
  if (driver !== undefined) readConfigurationUse().layoutDriver = driver
}

/** The mark `useLayoutTransition` of `@umber-style/motion` puts on its `layout`: the two share the key and no import. */
const LAYOUT_TRANSITION = Symbol.for('umber-style.layout-transition')

/** Whether `value` is a transition of `useLayoutTransition`: it carries the mark. */
function isLayoutTransition(value: unknown): value is { [LAYOUT_TRANSITION]: boolean } {
  return typeof value === 'object' && value !== null && LAYOUT_TRANSITION in value
}

/**
 * The names other than `layout` that `useLayoutTransition` returned a value under (its option `prop`): the
 * two share the key and no import.
 */
const propNames = readSharedState('motion.layout-transition-props@1', () => new Set<string>())

/**
 * Gives the element a transition that came under another name than `layout`, as its `layout`. It is read
 * from `received`, the props before the filter, so no filter has to let the name through. Only a built-in
 * component of the platform and an animated one (`own`) take it: a component of the app is given it under
 * the same name, so that its own `layout` prop is untouched and the element it renders takes it.
 */
function placeLayoutTransition(
  own: ElementType,
  received: Record<string, unknown>,
  forwarded: Record<string, unknown>,
  motion: Motion | undefined
): void {
  for (const name of propNames) {
    const value = received[name]
    if (!isLayoutTransition(value)) continue
    if (isPlatformElement(own) || motion?.isAnimated(own)) {
      delete forwarded[name]
      forwarded.layout = value
    } else forwarded[name] = value
  }
}

/**
 * Whether `layout`, the prop of one render, is a transition of `useLayoutTransition`, so that the component
 * renders the animated form of its component, which takes it. Without `motion` it is false, and in
 * development a warning says once that the transition does not run, unless the mark is `false`: the
 * caller said the animation is optional.
 */
function hasLayoutTransition(layout: unknown, motion: Motion | undefined): boolean {
  if (!isLayoutTransition(layout)) return false
  if (motion === undefined && layout[LAYOUT_TRANSITION]) warnAboutLayoutTransition()
  return motion !== undefined
}

/**
 * The component one render of `own` renders, whether it moves and whether it was given a layout transition.
 * It renders the animated form that `motion` makes when the instance is animated by its styles
 * (`memory.isAnimated`), when the `style` of `received` holds a shared value (for that render), when a
 * prop keeps it (`memory.isKeptAnimated`: motion in `style`, or a transition given before), or when the
 * element is given the transition of `useLayoutTransition` (first put in `forwarded.layout`, whatever name
 * it came under), which keeps it from then on. An animated component of the library takes motion and
 * `layout` itself, so it is not wrapped for them alone.
 */
export function chooseForm(
  own: ElementType,
  memory: HeldMemory,
  received: Record<string, unknown>,
  forwarded: Record<string, unknown>,
  motion: Motion | undefined
): { isMoving: boolean; isTransitioning: boolean; component: ElementType } {
  placeLayoutTransition(own, received, forwarded, motion)
  const isLive = memory.isAnimated === true || hasLiveValue(received.style, motion)
  const isTransitioning = hasLayoutTransition(forwarded.layout, motion)
  if (isTransitioning && !(motion as Motion).isAnimated(own)) memory.isKeptAnimated = true
  const isKept = memory.isKeptAnimated === true
  const isWrapping = isLive || (isKept && !(motion as Motion).isAnimated(own))
  return {
    isMoving: isLive || isKept || isTransitioning,
    isTransitioning,
    component: isWrapping ? (motion as Motion).wrap(own) : own,
  }
}

/** Throws a `TypeError` unless `initial` is a finite number or a percentage. */
function assertInitial(initial: unknown): asserts initial is number | Percent {
  const isNumber = typeof initial === 'number' && Number.isFinite(initial)
  const isPercent = typeof initial === 'string' && PERCENT.test(initial)
  if (!isNumber && !isPercent) {
    throw new TypeError(
      `useStyleValue(): a value must be a finite number or a percentage such as "50%", got ${String(initial)}.`
    )
  }
}

/** The plain values made so far: a style swaps each for its number (`resolvePlainValues`). */
const plainValues = new WeakSet<object>()

/** The box that holds the number of each plain value. */
const plainBoxes = new WeakMap<object, { current: number | Percent }>()

/** Whether a plain value was ever made: until then `resolvePlainValues` returns its style at once. */
let hasPlainValues = false

/** Throws what the library-only members of a plain value throw. */
function throwNeedsEntry(): never {
  throw new Error(NEEDS_ENTRY)
}

/** Throws a `TypeError` unless `next` is of the kind of `previous`: a finite number for a number, a percentage for a percentage. */
function assertSameKind(
  previous: number | Percent,
  next: unknown
): asserts next is number | Percent {
  const isKept =
    typeof previous === 'number'
      ? typeof next === 'number' && Number.isFinite(next)
      : typeof next === 'string' && PERCENT.test(next)
  if (!isKept) {
    throw new TypeError(
      `useStyleValue(): a number stays a number and a percentage stays a percentage, got ${String(next)}.`
    )
  }
}

/**
 * The value and the setter of one `usePlainStyleValue`: the number is in a box, `rerender` renders the
 * component that called the hook, and several sets of one batch render it once.
 */
function createPlainPair(
  initial: number | Percent,
  rerender: () => void
): [NativeStyleValue<number | Percent>, NativeStyleValue<number | Percent>['set']] {
  const box = { current: initial }
  const set = (next: number | Percent | ((value: number | Percent) => number | Percent)) => {
    const resolved = typeof next === 'function' ? next(box.current) : next
    assertSameKind(box.current, resolved)
    box.current = resolved
    rerender()
  }
  const value = {
    get value() {
      return box.current
    },
    get: () => box.current,
    set,
    addListener: throwNeedsEntry,
    removeListener: throwNeedsEntry,
    modify: throwNeedsEntry,
  }
  plainValues.add(value)
  plainBoxes.set(value, box)
  hasPlainValues = true
  return [value, set]
}

/**
 * The hook of a styling without the animated entry: a plain value that the calling component renders
 * again for on each set. Its hooks are the same in every render.
 */
function usePlainStyleValue(initial: number | Percent) {
  assertInitial(initial)
  const [, rerender] = useReducer((tick: number) => tick + 1, 0)
  const [pair] = useState(() => createPlainPair(initial, rerender))
  return pair
}

/** Whether `value` is a plain value of `useStyleValue`. */
function isPlainValue(value: unknown): value is object {
  return typeof value === 'object' && value !== null && plainValues.has(value)
}

/** The number a plain value holds now. */
function readPlainValue(value: object): number | Percent {
  return (plainBoxes.get(value) as { current: number | Percent }).current
}

/** A copy of `style` where a plain value is its number, at the top level or in `transform`; `undefined` when it holds none. */
function swapInObject(style: Record<string, unknown>): Record<string, unknown> | undefined {
  let copy: Record<string, unknown> | undefined
  for (const [key, value] of Object.entries(style)) {
    let next = value
    if (isPlainValue(value)) next = readPlainValue(value)
    else if (key === 'transform' && Array.isArray(value)) next = swapInItems(value)
    if (next !== value) {
      copy ??= { ...style }
      copy[key] = next
    }
  }
  return copy
}

/** The items of `transform`, or a copy where a value of an item is a plain value's number. */
function swapInItems(items: unknown[]): unknown[] {
  let copy: unknown[] | undefined
  items.forEach((item, index) => {
    if (typeof item !== 'object' || item === null) return
    const swapped = swapInObject(item as Record<string, unknown>)
    if (swapped !== undefined) {
      copy ??= [...items]
      copy[index] = swapped
    }
  })
  return copy ?? items
}

/** `style`, a `style` prop, or a copy of it where a plain value is its number, in the places `holdsValue` looks. */
function swapPlainValues(style: unknown, motion: Motion | undefined): unknown {
  if (Array.isArray(style)) {
    let copy: unknown[] | undefined
    style.forEach((item, index) => {
      const swapped = swapPlainValues(item, motion)
      if (swapped !== item) {
        copy ??= [...style]
        copy[index] = swapped
      }
    })
    return copy ?? style
  }
  // A value given as the whole style is not walked: its entries would read its number.
  if (
    typeof style !== 'object' ||
    style === null ||
    isPlainValue(style) ||
    motion?.isValue(style)
  ) {
    return style
  }
  return swapInObject(style as Record<string, unknown>) ?? style
}

/**
 * The `style` prop with each plain value of `useStyleValue` (the fallback of a styling with no animated
 * entry) in a list, a top-level key or an item of `transform` swapped for its number now; the same object
 * when it holds none. Until a plain value is made it is one test.
 */
export function resolvePlainValues(style: unknown, motion: Motion | undefined): unknown {
  return hasPlainValues ? swapPlainValues(style, motion) : style
}

/**
 * `useStyleValue` of one styling: over the shared value of the library that `motion` gives, or, without
 * `motion`, a plain value that renders the calling component on each set. Which one is decided here, once,
 * so the hooks of a component never change.
 */
export function createUseStyleValue(motion: Motion | undefined): UseStyleValue {
  if (motion === undefined) return usePlainStyleValue as UseStyleValue
  const useStyleValue = (initial: number | Percent) => {
    assertInitial(initial)
    const value = motion.useValue(initial)
    // The setter is the value's own, read once: it is the same function in every render.
    const [set] = useState(() => value.set)
    return [value, set] as [NativeStyleValue<number | Percent>, typeof set]
  }
  return useStyleValue as UseStyleValue
}
