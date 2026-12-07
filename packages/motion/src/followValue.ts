import type { Easing } from './easing'
import { evaluate } from './evaluate'
import { cancelFrame, frame, type FrameData } from './frame'
import type { AnyStyleValue } from './derivedValue'
import {
  readNumber,
  readStyleValueControl,
  styleValue,
  type StyleValue,
  type StyleValueOptions,
} from './styleValue'

/** How a followed value travels: the time it takes and the easing of the way. */
export interface FollowValueOptions extends StyleValueOptions {
  /** The milliseconds each transition takes, from its start to the new target. 0 or more. */
  duration: number
  /** The easing of each transition: a description or CSS text, as `evaluate` takes. */
  easing: Easing | string
}

/**
 * A value that follows `source` with a transition: each time `source` changes, it travels from where it
 * is to the new number in `duration` milliseconds along `easing` (an easing that overshoots, such as a
 * spring, overshoots). A change in flight starts a new transition from the current number, so it never
 * jumps. It runs in the `update` step, ends exactly on the target, and reports through `isAnimating()`,
 * `animationStart` and `animationComplete`; `jump` cuts it. Throws a `RangeError` for a duration that is
 * not 0 or more. Where there are no frames (a server) it stays where it is. `destroy()` also stops following `source`.
 */
export function followValue(source: AnyStyleValue, options: FollowValueOptions): StyleValue {
  const { duration, easing, ...valueOptions } = options
  if (Number.isNaN(duration) || duration < 0) {
    throw new RangeError('followValue(): duration must be 0 or more.')
  }
  const value = styleValue(readNumber(source.get()), valueOptions)
  const control = readStyleValueControl(value)!
  const write = value.set
  let from = 0
  let to = 0
  let elapsed = 0

  const tick = ({ delta }: Readonly<FrameData>) => {
    elapsed += delta
    const amount = duration === 0 ? 1 : Math.min(elapsed / duration, 1)
    if (amount < 1) {
      write(from + (to - from) * evaluate(easing, amount))
      return
    }
    write(to)
    cancelFrame(tick)
    control.complete()
  }

  const stopFollowing = source.on('change', () => {
    from = readNumber(value.get())
    to = readNumber(source.get())
    elapsed = 0
    if (value.isAnimating()) return
    control.start(() => cancelFrame(tick))
    frame.update(tick, true)
  })
  const destroyValue = value.destroy
  return Object.assign(value, {
    destroy() {
      stopFollowing()
      destroyValue()
    },
  })
}
