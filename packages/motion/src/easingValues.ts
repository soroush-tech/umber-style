import type { Easing, StepPosition } from './easing'
import { fillLinearStops, toCss } from './easingCss'

/** Holds the value of a keyframe until the next one: the timing function `steps(1, end)`. */
export const hold = 'steps(1, end)'

/** The results of the constructors, by the arguments they were called with. */
const memo = new Map<string, string>()

/** `toCss` of the easing `build` makes, remembered under `key`: the same call is the same string. */
function memoise(key: string, build: () => Easing): string {
  let css = memo.get(key)
  if (css === undefined) {
    css = toCss(build())
    memo.set(key, css)
  }
  return css
}

/** The CSS `cubic-bezier(x1, y1, x2, y2)` of a curve. `x1` and `x2` are clamped to 0..1. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): string {
  return memoise(`bezier:${x1},${y1},${x2},${y2}`, () => ({ kind: 'bezier', x1, y1, x2, y2 }))
}

/** The CSS `steps(count, position)` of `count` equal jumps, written in the `jump-*` form. */
export function steps(count: number, position: StepPosition = 'jump-end'): string {
  return memoise(`steps:${count},${position}`, () => ({ kind: 'steps', count, position }))
}

/** A stop of `linear()`: a value alone, or a value with its input as a fraction of the segment (0..1). */
export type LinearStopInput = number | { value: number; at?: number }

/**
 * The CSS `linear(...)` of a list of stops. A stop without an input is placed by the rules of CSS:
 * the ends default to 0 and 1, and a run of gaps is spread evenly between the inputs around it.
 * Fewer than two stops throw a `RangeError`.
 */
export function linear(points: LinearStopInput[]): string {
  const parts = points.map((point) =>
    typeof point === 'number' ? String(point) : `${point.value}@${point.at}`
  )
  const key = `linear:${parts.join(',')}`
  return memoise(key, () => {
    const filled = fillLinearStops(
      points.map((point) => (typeof point === 'number' ? { value: point } : point))
    )
    if (filled === undefined) {
      throw new RangeError('linear() needs at least two stops')
    }
    return { kind: 'linear', points: filled }
  })
}

/** The `linear()` ramp of a damped spring settling from 0 onto 1. */
export function spring(options: { stiffness: number; damping: number; mass: number }): string {
  const { stiffness, damping, mass } = options
  return memoise(`spring:${stiffness},${damping},${mass}`, () => ({
    kind: 'spring',
    stiffness,
    damping,
    mass,
  }))
}

/** The `linear()` ramp of a fall onto 1 that rebounds `bounces` times, never above 1. */
export function bounce(options: { bounces: number; damping: number; mass: number }): string {
  const { bounces, damping, mass } = options
  return memoise(`bounce:${bounces},${damping},${mass}`, () => ({
    kind: 'bounce',
    bounces,
    damping,
    mass,
  }))
}

/** The `linear()` ramp of a swing out of 0 and back `wiggles` times, ending at 0. */
export function wiggle(options: { wiggles: number; damping: number; mass: number }): string {
  const { wiggles, damping, mass } = options
  return memoise(`wiggle:${wiggles},${damping},${mass}`, () => ({
    kind: 'wiggle',
    wiggles,
    damping,
    mass,
  }))
}

/** The `linear()` ramp of a curve that passes 1 once, then settles onto it. */
export function overshoot(options: { damping: number; mass: number }): string {
  const { damping, mass } = options
  return memoise(`overshoot:${damping},${mass}`, () => ({ kind: 'overshoot', damping, mass }))
}
