import type { PhysicsEasing } from './easing'

/** A physics easing, solved: what the sampler and `evaluate` need. */
export interface PhysicsCurve {
  /** The progress at `t`, a fraction of the segment. Pinned at the end value for `t >= 1`. */
  at: (t: number) => number
  /** The inputs where the curve turns a corner, as fractions of the segment. */
  breaks: number[]
  /** How many oscillations it shows, which sets the sampler's starting density. */
  cycles: number
}

/** How near rest counts as arrived, which fixes a curve's length. */
const SETTLE_EPSILON = 0.001

/** The most damping a counted easing may have, so it always has an oscillation to show. */
const MAX_OSCILLATING_ZETA = 0.95

/** The least damping a spring may have: at zero it never settles and has no length. */
const MIN_SPRING_ZETA = 0.05

/** How many halvings `getSettleTime` takes once it has a bracket. */
const HALVINGS = 60

function isCritical(zeta: number): boolean {
  return Math.abs(zeta - 1) < 1e-6
}

/** The oscillator's offset from rest at natural time `u`, released at -1 with no velocity. */
export function getStepError(zeta: number, u: number): number {
  if (isCritical(zeta)) {
    return -Math.exp(-u) * (1 + u)
  }
  if (zeta < 1) {
    const damped = Math.sqrt(1 - zeta * zeta)
    return -Math.exp(-zeta * u) * (Math.cos(damped * u) + (zeta / damped) * Math.sin(damped * u))
  }
  const spread = Math.sqrt(zeta * zeta - 1)
  const fast = -zeta - spread
  const slow = -zeta + spread
  return (fast * Math.exp(slow * u) - slow * Math.exp(fast * u)) / (slow - fast)
}

/** A decreasing bound on `|getStepError(zeta, u)|`, which the settle search can bisect. */
function getStepEnvelope(zeta: number, u: number): number {
  if (isCritical(zeta)) {
    return Math.exp(-u) * (1 + u)
  }
  if (zeta < 1) {
    return Math.exp(-zeta * u) / Math.sqrt(1 - zeta * zeta)
  }
  return Math.abs(getStepError(zeta, u))
}

/** The natural time by which `envelope` has fallen to the settle threshold. */
function getSettleTime(envelope: (u: number) => number): number {
  let high = 1
  while (envelope(high) >= SETTLE_EPSILON) {
    high *= 2
  }
  let low = 0
  for (let step = 0; step < HALVINGS; step += 1) {
    const middle = (low + high) / 2
    if (envelope(middle) >= SETTLE_EPSILON) {
      low = middle
    } else {
      high = middle
    }
  }
  return high
}

/** The damping ratio of an easing whose damping is given in hundredths of critical. */
function getCountDampingRatio(damping: number, mass: number): number {
  return Math.min(Math.max(damping / (100 * Math.sqrt(mass)), 0), MAX_OSCILLATING_ZETA)
}

function createSpring(stiffness: number, damping: number, mass: number): PhysicsCurve {
  const zeta = Math.max(damping / (2 * Math.sqrt(stiffness * mass)), MIN_SPRING_ZETA)
  const span = getSettleTime((u) => getStepEnvelope(zeta, u))
  const cycles = zeta < 1 ? (span * Math.sqrt(1 - zeta * zeta)) / (2 * Math.PI) : 0
  return {
    at: (t) => (t >= 1 ? 1 : 1 + getStepError(zeta, t * span)),
    breaks: [],
    cycles,
  }
}

/** A bounce is the step response folded at 1: `|error|` turns every crossing of rest into a landing. */
function createBounce(bounces: number, zeta: number): PhysicsCurve {
  const damped = Math.sqrt(1 - zeta * zeta)
  const landing = (index: number): number =>
    (Math.PI - Math.atan2(damped, zeta) + index * Math.PI) / damped
  const count = Math.max(Math.round(bounces), 0)
  const span = landing(count)
  return {
    at: (t) => (t >= 1 ? 1 : 1 - Math.abs(getStepError(zeta, t * span))),
    breaks: Array.from({ length: count }, (_, index) => landing(index) / span),
    cycles: count + 1,
  }
}

/** A wiggle is the bare damped sine, cut at a whole number of half cycles and divided by its first peak. */
function createWiggle(wiggles: number, zeta: number): PhysicsCurve {
  const damped = Math.sqrt(1 - zeta * zeta)
  const halves = Math.max(Math.round(2 * wiggles), 1)
  const span = (halves * Math.PI) / damped
  const peakAt = Math.atan2(damped, zeta) / damped
  const peak = damped * Math.exp(-zeta * peakAt)
  return {
    at: (t) => {
      if (t >= 1) {
        return 0
      }
      const u = t * span
      return (Math.exp(-zeta * u) * Math.sin(damped * u)) / peak
    },
    breaks: [],
    cycles: halves / 2,
  }
}

/** An overshoot is the step response up to its first peak, then a critically damped return onto 1. */
function createOvershoot(zeta: number): PhysicsCurve {
  const peakAt = Math.PI / Math.sqrt(1 - zeta * zeta)
  const peak = getStepError(zeta, peakAt)
  const settle = (s: number): number => peak * (1 + s) * Math.exp(-s)
  const span = peakAt + getSettleTime(settle)
  return {
    at: (t) => {
      if (t >= 1) {
        return 1
      }
      const u = t * span
      return 1 + (u <= peakAt ? getStepError(zeta, u) : settle(u - peakAt))
    },
    breaks: [peakAt / span],
    cycles: 1,
  }
}

/** Solves a physics easing into a curve that can be evaluated and sampled. */
export function createPhysicsCurve(easing: PhysicsEasing): PhysicsCurve {
  switch (easing.kind) {
    case 'spring':
      return createSpring(easing.stiffness, easing.damping, easing.mass)
    case 'bounce':
      return createBounce(easing.bounces, getCountDampingRatio(easing.damping, easing.mass))
    case 'wiggle':
      return createWiggle(easing.wiggles, getCountDampingRatio(easing.damping, easing.mass))
    case 'overshoot':
      return createOvershoot(getCountDampingRatio(easing.damping, easing.mass))
  }
}
