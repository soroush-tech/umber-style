import type { LivePercent } from '@umber-style/core'
import { cancelFrame, frame } from './frame'
import { interpolate, type InterpolateOptions } from './interpolate'
import {
  readNumber,
  styleValue,
  trackStyleValueReads,
  type StyleValue,
  type StyleValueOptions,
} from './styleValue'

/** A value that a derived value can read: a number or a percentage. */
export type AnyStyleValue = StyleValue<number> | StyleValue<LivePercent>

/**
 * A value worked out from other values: it holds what `compute` returns and works it out again, once
 * per frame, after any value that `compute` read has changed. `compute` reads values with `get()` (a
 * percentage reads as text, as it does everywhere). Which values it reads is found on each run, so a
 * branch that reads a value only sometimes is followed as it changes. Several changes in one frame
 * work it out once, in the `update` step of that frame, after the functions that changed them. Where
 * there are no frames (a server) it keeps the number it first computed. `destroy()` also stops
 * listening to its inputs.
 */
export function transformValue(compute: () => number, options: StyleValueOptions = {}): StyleValue {
  const first = trackStyleValueReads(compute)
  const value = styleValue(first.result, options)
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
    value.set(result)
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

/**
 * A value that follows `source` through `interpolate`: `inRange` and `outRange` are its stops (ascending,
 * the same number of each, at least two), and `options.clamp` and `options.ease` are as for
 * `interpolate`. The outputs are numbers, written with `options.unit`; text outputs (a colour, a length
 * with its unit) are not held, because a live value holds a number. A `RangeError` for ranges that do
 * not pair up. A percentage source is read as its number.
 */
export function mapValue(
  source: AnyStyleValue,
  inRange: number[],
  outRange: number[],
  options: MapValueOptions = {}
): StyleValue {
  const { clamp, ease, ...valueOptions } = options
  const map = interpolate(inRange, outRange, { clamp, ease })
  return transformValue(() => map(readNumber(source.get())), valueOptions)
}
