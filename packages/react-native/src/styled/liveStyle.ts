import { useState } from 'react'
import type { Percent } from '../native'
import type { Motion, NativeStyleValue, UseStyleValue } from '../types'

/** A percentage as a style takes it: a number and `%`. */
const PERCENT = /^-?(?:\d+(?:\.\d*)?|\.\d+)%$/

/** What `useStyleValue` says where no animated entry was given. */
const NEEDS_ENTRY =
  "useStyleValue needs the animated entry: with react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: createStyle(theme, { animated }) or configure({ animated })."

/** Whether the object `style` holds a shared value at its top level or in an item of `transform`. */
function holdsInObject(style: object, isValue: (value: unknown) => boolean): boolean {
  for (const [key, value] of Object.entries(style)) {
    if (isValue(value)) return true
    if (key === 'transform' && Array.isArray(value)) {
      const items = value.filter((item) => typeof item === 'object' && item !== null)
      if (items.some((item) => Object.values(item).some(isValue))) return true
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

/** The hook of a styling without the animated entry: it throws, and it calls no hook before. */
function useStyleValueWithoutEntry(): never {
  throw new Error(NEEDS_ENTRY)
}

/**
 * `useStyleValue` of one styling: over the shared value of the library that `motion` gives, or, without
 * `motion`, a hook that throws. Which one is decided here, once, so the hooks of a component never change.
 */
export function createUseStyleValue(motion: Motion | undefined): UseStyleValue {
  if (motion === undefined) return useStyleValueWithoutEntry as UseStyleValue
  const useStyleValue = (initial: number | Percent) => {
    assertInitial(initial)
    const value = motion.useValue(initial)
    // The setter is the value's own, read once: it is the same function in every render.
    const [set] = useState(() => value.set)
    return [value, set] as [NativeStyleValue<number | Percent>, typeof set]
  }
  return useStyleValue as UseStyleValue
}
