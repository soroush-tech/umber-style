import { cancelFrame, frame, type FrameData } from './frame'
import type { AnyStyleValue } from './derivedValue'
import {
  readNumber,
  readStyleValueControl,
  styleValue,
  type StyleValue,
  type StyleValueOptions,
} from './styleValue'

/** The physics of a spring value, and when it counts as at rest. */
export interface SpringValueOptions extends StyleValueOptions {
  /** How hard the spring pulls towards the target, per unit of distance. Above 0. */
  stiffness: number
  /** How much it resists moving, per unit of speed. 0 or more: 0 never comes to rest. */
  damping: number
  /** What the spring carries. Above 0. */
  mass: number
  /** The distance from the target at which it can rest. Default 0.01. */
  restDelta?: number
  /** The speed, in units per second, at which it can rest. Default 0.01. */
  restSpeed?: number
}

/** Where the spring is: its distance from the target and its speed. */
interface SpringState {
  offset: number
  velocity: number
}

/** How near 1 a damping ratio is to count as critical. */
const CRITICAL_EPSILON = 1e-6

/**
 * The state of the damped oscillator `seconds` later, solved in closed form from `state`, so a frame of
 * any length gives the same answer as many small ones. The three branches are the underdamped one
 * (oscillates), the critical one and the overdamped one (two decays).
 */
export function stepSpring(
  state: SpringState,
  stiffness: number,
  damping: number,
  mass: number,
  seconds: number
): SpringState {
  const { offset: x0, velocity: v0 } = state
  const natural = Math.sqrt(stiffness / mass)
  const ratio = damping / (2 * Math.sqrt(stiffness * mass))
  if (Math.abs(ratio - 1) < CRITICAL_EPSILON) {
    const decay = Math.exp(-natural * seconds)
    const carried = v0 + natural * x0
    return {
      offset: decay * (x0 + carried * seconds),
      velocity: decay * (v0 - natural * carried * seconds),
    }
  }
  if (ratio < 1) {
    const rate = ratio * natural
    const damped = natural * Math.sqrt(1 - ratio * ratio)
    const decay = Math.exp(-rate * seconds)
    const cos = Math.cos(damped * seconds)
    const sin = Math.sin(damped * seconds)
    return {
      offset: decay * (x0 * cos + ((v0 + rate * x0) / damped) * sin),
      velocity: decay * (v0 * cos - ((rate * v0 + natural * natural * x0) / damped) * sin),
    }
  }
  const spread = natural * Math.sqrt(ratio * ratio - 1)
  const slow = -natural * ratio + spread
  const fast = -natural * ratio - spread
  const slowWeight = (v0 - fast * x0) / (slow - fast)
  const fastWeight = x0 - slowWeight
  const slowDecay = Math.exp(slow * seconds)
  const fastDecay = Math.exp(fast * seconds)
  return {
    offset: slowWeight * slowDecay + fastWeight * fastDecay,
    velocity: slowWeight * slow * slowDecay + fastWeight * fast * fastDecay,
  }
}

/**
 * A value that follows a target with a spring. `source` is a value (the spring follows it whenever it
 * changes) or a number (the first target; `set(target)` on the result retargets it). A target that
 * changes in flight keeps the position and the speed the value has, so the motion bends instead of
 * restarting. It runs in the `update` step of the frame loop, comes to rest exactly on the target when
 * it is within `restDelta` and slower than `restSpeed`, and reports through `isAnimating()`,
 * `animationStart` and `animationComplete`; `jump` cuts it. Throws a `RangeError` for a stiffness or
 * mass that is not above 0 and a damping below 0. Where there are no frames (a server) it stays where it is.
 * `destroy()` also stops following `source`.
 */
export function springValue(
  source: AnyStyleValue | number,
  options: SpringValueOptions
): StyleValue {
  const { stiffness, damping, mass, restDelta = 0.01, restSpeed = 0.01, ...valueOptions } = options
  if (
    Number.isNaN(stiffness) ||
    stiffness <= 0 ||
    Number.isNaN(mass) ||
    mass <= 0 ||
    Number.isNaN(damping) ||
    damping < 0
  ) {
    throw new RangeError('springValue(): stiffness and mass must be above 0 and damping 0 or more.')
  }
  const hasSource = typeof source !== 'number'
  let target = hasSource ? readNumber(source.get()) : source
  const value = styleValue(target, valueOptions)
  const control = readStyleValueControl(value)!
  const write = value.set
  let velocity = 0

  const tick = ({ delta }: Readonly<FrameData>) => {
    const next = stepSpring(
      { offset: readNumber(value.get()) - target, velocity },
      stiffness,
      damping,
      mass,
      delta / 1000
    )
    if (Math.abs(next.offset) <= restDelta && Math.abs(next.velocity) <= restSpeed) {
      velocity = 0
      write(target)
      cancelFrame(tick)
      control.complete()
      return
    }
    velocity = next.velocity
    write(target + next.offset)
  }

  const retarget = (next: number) => {
    target = next
    if (value.isAnimating()) return
    if (Math.abs(readNumber(value.get()) - target) <= restDelta) {
      write(target)
      return
    }
    control.start(() => {
      cancelFrame(tick)
      velocity = 0
    })
    frame.update(tick, true)
  }

  const stopFollowing = hasSource
    ? source.on('change', () => retarget(readNumber(source.get())))
    : undefined
  const destroyValue = value.destroy
  const jumpValue = value.jump
  return Object.assign(value, {
    ...(hasSource ? {} : { set: retarget }),
    // A value that jumps is at rest where it lands: that is its target now.
    jump(next: number) {
      target = next
      jumpValue(next)
    },
    destroy() {
      stopFollowing?.()
      destroyValue()
    },
  })
}
