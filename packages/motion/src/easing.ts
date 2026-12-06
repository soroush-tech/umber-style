/** Where a `steps()` easing takes its jumps. */
export type StepPosition = 'jump-start' | 'jump-end' | 'jump-none' | 'jump-both'

/** One stop of a `linear()` easing: the progress it reaches (`value`) and the input it sits at (`at`, 0..1). */
export interface LinearPoint {
  /** The progress at this stop; free to leave 0..1. */
  value: number
  /** The input it sits at, a fraction of the segment. */
  at: number
}

/** A cubic bezier. `x1` and `x2` stay in 0..1; `y1` and `y2` may leave it. */
export interface BezierEasing {
  kind: 'bezier'
  x1: number
  y1: number
  x2: number
  y2: number
}

/** `steps(count, position)`: `count` equal jumps, placed as the jump position says. */
export interface StepsEasing {
  kind: 'steps'
  count: number
  position: StepPosition
}

/** `linear()` with every stop's input filled in: `at` ascending in 0..1, `value` free. */
export interface LinearEasing {
  kind: 'linear'
  points: LinearPoint[]
}

/** Keeps the start value until the segment ends: `steps(1, end)`. */
export interface HoldEasing {
  kind: 'hold'
}

/** A damped spring settling from 0 onto 1. */
export interface SpringEasing {
  kind: 'spring'
  /** Spring constant. */
  stiffness: number
  /** Damping coefficient. */
  damping: number
  /** Mass on the spring. */
  mass: number
}

/** Falls onto 1 and rebounds `bounces` times without passing it. */
export interface BounceEasing {
  kind: 'bounce'
  bounces: number
  /** Damping, in hundredths of critical. */
  damping: number
  mass: number
}

/** Swings out of 0 and back `wiggles` times, ending at 0. */
export interface WiggleEasing {
  kind: 'wiggle'
  wiggles: number
  /** Damping, in hundredths of critical. */
  damping: number
  mass: number
}

/** Passes 1 once, then settles onto it. */
export interface OvershootEasing {
  kind: 'overshoot'
  /** Damping, in hundredths of critical. */
  damping: number
  mass: number
}

/** The four kinds that have no CSS spelling of their own and are sampled into a `linear()` ramp. */
export type PhysicsEasing = SpringEasing | BounceEasing | WiggleEasing | OvershootEasing

/**
 * An easing value as a description: the shape the studio stores (a `kind` tag, camelCase fields).
 * There is no duration; the length of the segment it is used on is the duration.
 */
export type Easing =
  | BezierEasing
  | StepsEasing
  | LinearEasing
  | HoldEasing
  | SpringEasing
  | BounceEasing
  | WiggleEasing
  | OvershootEasing
