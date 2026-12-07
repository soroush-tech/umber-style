import type { LivePercent } from '@umber-style/core'
import { cancelFrame, frame } from './frame'
import { interpolate, type InterpolateOptions } from './interpolate'
import {
  readNumber,
  styleValue,
  trackStyleValueReads,
  type StyleValue,
  type StyleValueCacheOption,
  type StyleValueOptions,
} from './styleValue'

/** A value that a derived value follows or maps: a number or a percentage (a text value has no number to follow). */
export type AnyStyleValue = StyleValue<number> | StyleValue<LivePercent>

/**
 * A value worked out from other values: it holds what `compute` returns and works it out again, once
 * per frame, after any value that `compute` read has changed. `compute` reads values with `get()` (a
 * percentage reads as text, as it does everywhere; a text value reads as its text). A function that
 * returns a number makes a value of a number; one that returns text makes a text value (a colour, a
 * length with its unit, a list). The kind of the first result is the
 * kind of the value: a later result of the other kind is a `TypeError` (thrown in the `update` step
 * that works it out), and a text result must be one declaration value. Which values it reads is found on each run, so a
 * branch that reads a value only sometimes is followed as it changes. Several changes in one frame
 * work it out once, in the `update` step of that frame, after the functions that changed them. Where
 * there are no frames (a server) it keeps the number it first computed. `destroy()` also stops
 * listening to its inputs.
 */
export function transformValue(compute: () => number, options?: StyleValueOptions): StyleValue
export function transformValue(
  compute: () => string,
  options?: StyleValueCacheOption
): StyleValue<string>
export function transformValue(
  compute: () => number | string,
  options: StyleValueOptions = {}
): StyleValue<number | string> {
  const first = trackStyleValueReads(compute)
  const value = styleValue(first.result as number, options)
  const listening = new Map<object, () => void>()
  let pending: (() => void) | undefined

  const schedule = () => {
    if (pending !== undefined) return
    pending = () => {
      pending = undefined
      run()
    }
    frame.update(pending, false, true)
  }

  const follow = (reads: Set<object>) => {
    for (const [input, stop] of listening) {
      if (reads.has(input)) continue
      stop()
      listening.delete(input)
    }
    for (const input of reads) {
      if (!listening.has(input))
        listening.set(input, (input as AnyStyleValue).on('change', schedule))
    }
  }

  const run = () => {
    const { result, reads } = trackStyleValueReads(compute)
    follow(reads)
    value.set(result as number)
  }

  follow(first.reads)
  const destroyValue = value.destroy
  return Object.assign(value, {
    destroy() {
      for (const stop of listening.values()) stop()
      listening.clear()
      if (pending !== undefined) cancelFrame(pending)
      pending = undefined
      destroyValue()
    },
  })
}

/** How `mapValue` maps a value: the options of `interpolate` and of the value it makes. */
export interface MapValueOptions extends InterpolateOptions, StyleValueOptions {}

/** How `mapValue` maps to text: the options of `interpolate` and the cache; text carries its own unit. */
export interface MapTextOptions extends InterpolateOptions, StyleValueCacheOption {}

/**
 * A value that follows `source` through `interpolate`: `inRange` and `outRange` are its stops (ascending,
 * the same number of each, at least two), and `options.clamp` and `options.ease` are as for
 * `interpolate`. Number outputs make a value of a number, written with `options.unit`; text outputs (colours,
 * lengths with their unit, lists) make a text value, mixed as `interpolate` mixes them (the text around
 * the numbers must match). A `RangeError` for ranges that do not pair up. A percentage source is read as
 * its number.
 */
export function mapValue(
  source: AnyStyleValue,
  inRange: number[],
  outRange: number[],
  options?: MapValueOptions
): StyleValue
export function mapValue(
  source: AnyStyleValue,
  inRange: number[],
  outRange: string[],
  options?: MapTextOptions
): StyleValue<string>
export function mapValue(
  source: AnyStyleValue,
  inRange: number[],
  outRange: number[] | string[],
  options: MapValueOptions = {}
): StyleValue<number | string> {
  const { clamp, ease, ...valueOptions } = options
  const map = interpolate(inRange, outRange as number[], { clamp, ease })
  return transformValue(() => map(readNumber(source.get())), valueOptions)
}
