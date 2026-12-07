import { isLivePercent } from '@umber-style/core/internal'
import type { Easing } from './easing'
import { fromCss } from './easingCss'
import { evaluate } from './evaluate'
import { cancelFrame, frame, type FrameData } from './frame'
import { mix, progress } from './interpolate'
import {
  createEndlessError,
  getEndTime,
  type AnimatableValue,
  type AnimateControls,
  type AnimateValueOptions,
} from './animateOptions'
import type { StyleValueControl } from './styleValue'
import { progressAt, type Timing } from './timing'

/** The keyframes of a value: what it holds at each, and where each sits in an iteration. */
interface Keyframes {
  frames: (number | string)[]
  offsets: number[]
}

/** The easing as a description, or undefined for none: text that is not an easing is a `TypeError`. */
function readShape(easing: Easing | string | undefined): Easing | undefined {
  if (typeof easing !== 'string') return easing
  const parsed = fromCss(easing)
  if (parsed === undefined) throw new TypeError(`animate(): not an easing: ${easing}`)
  return parsed
}

/** The offsets that were given, checked, or the keyframes spaced evenly. */
function readOffsets(given: readonly number[] | undefined, count: number): number[] {
  if (given === undefined) return Array.from({ length: count }, (_, index) => index / (count - 1))
  const isValid =
    given.length === count &&
    given.every((offset, index) => offset >= 0 && offset <= 1 && offset >= (given[index - 1] ?? 0))
  if (!isValid) {
    throw new RangeError(
      'animate(): offsets must be numbers from 0 to 1, not decreasing, one for each keyframe.'
    )
  }
  return [...given]
}

/**
 * The keyframes of `value`: a list as it is (the first is the start), a single target after the number
 * or text the value holds now. A number or a percentage value takes numbers and percentages (read as
 * numbers); a value of text takes text that `mix` can mix, which is checked here and not in a frame.
 */
function readKeyframes(
  value: AnimatableValue,
  to: unknown,
  offsets: readonly number[] | undefined
): Keyframes {
  const held = value.get()
  const isNumeric = typeof held === 'number' || isLivePercent(held)
  const list: unknown[] = Array.isArray(to) ? to : [held, to]
  if (list.length < 2) {
    throw new RangeError('animate(): pass one target, or two or more keyframes.')
  }
  const frames = list.map((keyframe) => {
    if (isNumeric) {
      const isPercent = typeof keyframe === 'string' && isLivePercent(keyframe)
      const number = isPercent ? Number.parseFloat(keyframe) : keyframe
      if (typeof number !== 'number' || !Number.isFinite(number)) {
        throw new TypeError(
          'animate(): a number or percentage value takes numbers and percentages.'
        )
      }
      return number
    }
    if (typeof keyframe !== 'string') {
      throw new TypeError('animate(): a value of text takes text.')
    }
    return keyframe
  })
  if (!isNumeric) {
    // mix throws a TypeError for text it cannot mix: found now, not in a frame.
    frames
      .slice(1)
      .forEach((keyframe, index) => mix(frames[index] as string, keyframe as string, 0))
  }
  return { frames, offsets: readOffsets(offsets, frames.length) }
}

/** What the keyframes hold at `amount` of an iteration (outside 0..1 where an easing overshoots). */
function sample({ frames, offsets }: Keyframes, amount: number): number | string {
  const last = frames.length - 2
  let index = 0
  while (index < last && amount > (offsets[index + 1] as number)) index += 1
  const along = progress(offsets[index] as number, offsets[index + 1] as number, amount)
  // A keyframe that is reached is written as it was given (`#fff`, not the text a mix makes of it).
  if (along === 0) return frames[index] as number | string
  if (along === 1) return frames[index + 1] as number | string
  return mix(frames[index] as never, frames[index + 1] as never, along)
}

/**
 * Animates a value on the frame loop (`update` step): it reads the timing with `progressAt`, shapes it with
 * the easing, and sets the value to what the keyframes hold there. It starts and completes through the
 * `control` of the value, so `isAnimating()`, `animationStart`, `animationComplete` and `jump` work, and
 * another animation of the value stops this one. The caller has checked the options and that frames exist.
 */
export function animateValue(
  value: AnimatableValue,
  control: StyleValueControl,
  to: unknown,
  options: AnimateValueOptions
): AnimateControls {
  const { duration, delay, endDelay, iterations, direction, easing, fill, offsets } = options
  const keyframes = readKeyframes(value, to, offsets)
  const shape = readShape(easing)
  const endTime = getEndTime(options)
  const hasBackwards = fill === 'backwards' || fill === 'both'
  const timing: Timing = { duration, delay, endDelay, iterations, direction }
  const write = value.set as (next: number | string) => void
  let time = 0
  let speed = 1
  let isActive = false
  let isPlaying = false
  let settle!: () => void
  const finished = new Promise<void>((resolve) => {
    settle = resolve
  })

  // A value keeps its end; only the delay before the start may be filled too.
  const render = (isForced: boolean) => {
    timing.fill = isForced || hasBackwards ? 'both' : 'forwards'
    timing.playbackRate = speed < 0 ? -1 : 1
    const at = progressAt(timing, time)
    // Before the start, with no backwards fill, the value is left as it is.
    if (at === undefined) return
    const { progress: amount, isBefore } = at
    write(sample(keyframes, shape === undefined ? amount : evaluate(shape, amount, isBefore)))
  }

  const finish = () => {
    cancelFrame(tick)
    isActive = false
    isPlaying = false
    control.complete()
    settle()
  }

  // What the value calls to stop it (another animation, `jump`) and what `stop()` leads to: no completion.
  const halt = () => {
    cancelFrame(tick)
    isActive = false
    isPlaying = false
    time = 0
    settle()
  }

  const advance = () => {
    if (speed > 0 && time >= endTime) {
      time = endTime
      render(false)
      finish()
    } else if (speed < 0 && time <= 0) {
      time = 0
      render(true)
      finish()
    } else {
      render(false)
    }
  }

  const tick = ({ delta }: Readonly<FrameData>) => {
    time += delta * speed
    advance()
  }

  const play = () => {
    if (isPlaying) return
    if (speed > 0 && time >= endTime) time = 0
    if (!isActive) {
      isActive = true
      control.start(halt)
    }
    isPlaying = true
    frame.update(tick, true)
  }

  const readFinite = (next: number, name: string): number => {
    if (!Number.isFinite(next)) throw new RangeError(`animate(): ${name} must be a finite number.`)
    return next
  }

  if (hasBackwards) render(false)
  play()
  return {
    play,
    pause() {
      if (!isPlaying) return
      cancelFrame(tick)
      isPlaying = false
    },
    stop() {
      // The value runs the stopper of its animation, which is `halt`, and forgets the animation.
      if (isActive) value.jump(value.get() as never)
    },
    complete() {
      if (!Number.isFinite(endTime)) throw createEndlessError()
      if (!isActive) return
      const isReverse = speed < 0
      time = isReverse ? 0 : endTime
      render(isReverse)
      finish()
    },
    get time() {
      return time
    },
    set time(next: number) {
      time = readFinite(next, 'time')
      if (isActive) advance()
    },
    get speed() {
      return speed
    },
    set speed(next: number) {
      speed = readFinite(next, 'speed')
    },
    finished,
  }
}
