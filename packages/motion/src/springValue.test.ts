// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { startManualClock, type ManualClock } from './frame'
import { springValue, stepSpring } from './springValue'
import { styleValue } from './styleValue'

let clock: ManualClock
let count = 0
const nextCache = () => createCache({ prefix: `sp${++count}` })

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

/** Advances `frames` frames of 16 ms and returns the value after each. */
const run = (read: () => number, frames: number): number[] =>
  Array.from({ length: frames }, () => {
    clock.advance(16)
    return read()
  })

describe('stepSpring', () => {
  const cases = [
    ['underdamped', 100, 5, 1],
    ['critical', 100, 20, 1],
    ['overdamped', 100, 60, 1],
  ] as const

  it.each(cases)('gives one long step what many short ones give: %s', (_name, k, c, m) => {
    const start = { offset: -40, velocity: 25 }
    const long = stepSpring(start, k, c, m, 0.5)
    let state = start
    for (let index = 0; index < 500; index += 1) state = stepSpring(state, k, c, m, 0.001)
    expect(long.offset).toBeCloseTo(state.offset, 6)
    expect(long.velocity).toBeCloseTo(state.velocity, 5)
  })

  it.each(cases)('is where it started after no time: %s', (_name, k, c, m) => {
    const state = stepSpring({ offset: 3, velocity: -7 }, k, c, m, 0)
    expect(state.offset).toBeCloseTo(3, 9)
    expect(state.velocity).toBeCloseTo(-7, 9)
  })

  it('has the speed that is the slope of its position', () => {
    const start = { offset: 10, velocity: -3 }
    const before = stepSpring(start, 120, 8, 1, 0.2)
    const after = stepSpring(start, 120, 8, 1, 0.2 + 1e-6)
    expect((after.offset - before.offset) / 1e-6).toBeCloseTo(before.velocity, 2)
  })
})

describe('springValue made from a number', () => {
  it('moves to the target and rests on it exactly', () => {
    const value = springValue(0, { stiffness: 170, damping: 26, mass: 1, cache: nextCache() })
    const log: string[] = []
    value.on('animationStart', () => log.push('start'))
    value.on('animationComplete', () => log.push('complete'))
    value.set(100)
    expect(value.isAnimating()).toBe(true)
    expect(value.get()).toBe(0)
    const seen = run(() => value.get(), 120)
    expect(seen[0]).toBeGreaterThan(0)
    expect(value.get()).toBe(100)
    expect(value.isAnimating()).toBe(false)
    expect(log).toEqual(['start', 'complete'])
    expect(value.getVelocity()).toBe(0)
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
  })

  it.each([
    ['underdamped', 100, 5],
    ['critical', 100, 20],
    ['overdamped', 100, 60],
  ])('comes to rest when it is %s', (_name, stiffness, damping) => {
    const value = springValue(0, { stiffness, damping, mass: 1, cache: nextCache() })
    value.set(-50)
    run(() => value.get(), 600)
    expect(value.get()).toBe(-50)
    expect(value.isAnimating()).toBe(false)
  })

  it('overshoots when underdamped and does not when overdamped', () => {
    const bouncy = springValue(0, { stiffness: 200, damping: 6, mass: 1, cache: nextCache() })
    const heavy = springValue(0, { stiffness: 200, damping: 80, mass: 1, cache: nextCache() })
    bouncy.set(10)
    heavy.set(10)
    expect(Math.max(...run(() => bouncy.get(), 60))).toBeGreaterThan(10)
    expect(Math.max(...run(() => heavy.get(), 60))).toBeLessThanOrEqual(10)
  })

  it('keeps its position and its speed when the target changes in flight', () => {
    const options = { stiffness: 120, damping: 14, mass: 1, cache: nextCache() }
    const value = springValue(0, options)
    value.set(100)
    run(() => value.get(), 8)
    const at = value.get()
    const speed = value.getVelocity()
    expect(speed).toBeGreaterThan(0)
    value.set(-100)
    // The frame after the change moves on from where it was, at the speed it had: no jump.
    clock.advance(16)
    const next = value.get()
    expect(Math.abs(next - at)).toBeLessThan(Math.abs(speed) * 0.016 * 1.5)
    expect(next).toBeGreaterThan(at - 5)
    expect(value.getVelocity()).toBeLessThan(speed)
    expect(value.isAnimating()).toBe(true)
    run(() => value.get(), 600)
    expect(value.get()).toBe(-100)
  })

  it('starts one animation for a retarget in flight', () => {
    const value = springValue(0, { stiffness: 120, damping: 14, mass: 1, cache: nextCache() })
    const started = vi.fn()
    value.on('animationStart', started)
    value.set(10)
    run(() => value.get(), 3)
    value.set(20)
    expect(started).toHaveBeenCalledTimes(1)
  })

  it('snaps to a target within restDelta without an animation', () => {
    const value = springValue(5, {
      stiffness: 100,
      damping: 10,
      mass: 1,
      restDelta: 0.5,
      cache: nextCache(),
    })
    const started = vi.fn()
    value.on('animationStart', started)
    value.set(5.25)
    expect(value.get()).toBe(5.25)
    expect(value.isAnimating()).toBe(false)
    expect(started).not.toHaveBeenCalled()
  })

  it('is cut by jump: no completion, no speed carried into the next animation', () => {
    const value = springValue(0, { stiffness: 120, damping: 14, mass: 1, cache: nextCache() })
    const completed = vi.fn()
    value.on('animationComplete', completed)
    value.set(100)
    run(() => value.get(), 5)
    value.jump(20)
    expect(value.isAnimating()).toBe(false)
    run(() => value.get(), 5)
    expect(value.get()).toBe(20)
    expect(completed).not.toHaveBeenCalled()
    value.set(30)
    clock.advance(16)
    // From rest: the first frame moves less than a spring that carried speed would.
    expect(value.get() - 20).toBeLessThan(1)
    run(() => value.get(), 600)
    expect(value.get()).toBe(30)
    expect(completed).toHaveBeenCalledTimes(1)
  })

  it('makes the number it jumps to its target, so setting that number again does not move it', () => {
    const value = springValue(0, { stiffness: 120, damping: 14, mass: 1, cache: nextCache() })
    value.set(100)
    run(() => value.get(), 5)
    value.jump(50)
    value.set(50)
    expect(value.isAnimating()).toBe(false)
    clock.advance(16)
    expect(value.get()).toBe(50)
  })

  it('takes its unit and holds the rule of its own', () => {
    const value = springValue(10, {
      stiffness: 100,
      damping: 10,
      mass: 1,
      unit: 'px',
      cache: nextCache(),
    })
    expect(String(value)).toMatch(/, 10px\)$/)
  })

  it('rests as soon as it is within restDelta and slower than restSpeed', () => {
    const value = springValue(0, {
      stiffness: 100,
      damping: 10,
      mass: 1,
      restDelta: 20,
      restSpeed: 1e6,
      cache: nextCache(),
    })
    value.set(10)
    clock.advance(16)
    expect(value.get()).toBe(10)
    expect(value.isAnimating()).toBe(false)
  })

  it('keeps moving while it is fast, though it passes near the target', () => {
    const value = springValue(0, {
      stiffness: 100,
      damping: 0,
      mass: 1,
      restDelta: 3,
      restSpeed: 0.001,
      cache: nextCache(),
    })
    value.set(10)
    const seen = run(() => value.get(), 100)
    expect(seen.some((position) => Math.abs(position - 10) < 3)).toBe(true)
    expect(value.isAnimating()).toBe(true)
  })
})

describe('springValue made from a value', () => {
  it('follows the value when it changes', () => {
    const cache = nextCache()
    const target = styleValue(0, { cache })
    const value = springValue(target, { stiffness: 170, damping: 26, mass: 1, cache })
    expect(value.get()).toBe(0)
    target.set(40)
    expect(value.isAnimating()).toBe(true)
    run(() => value.get(), 200)
    expect(value.get()).toBe(40)
    target.set(60)
    run(() => value.get(), 200)
    expect(value.get()).toBe(60)
  })

  it('starts from the number of a percentage source', () => {
    const cache = nextCache()
    const target = styleValue('30%', { cache })
    const value = springValue(target, { stiffness: 170, damping: 26, mass: 1, cache })
    expect(value.get()).toBe(30)
  })

  it('writes to the value itself with set, and stops following after destroy', () => {
    const cache = nextCache()
    const target = styleValue(0, { cache })
    const value = springValue(target, { stiffness: 170, damping: 26, mass: 1, cache })
    value.set(7)
    expect(value.get()).toBe(7)
    value.destroy()
    target.set(50)
    expect(value.isAnimating()).toBe(false)
    clock.advance(16)
    expect(value.get()).toBe(7)
    value.destroy()
  })

  it('stops following without error when made from a number', () => {
    springValue(1, { stiffness: 100, damping: 10, mass: 1, cache: nextCache() }).destroy()
  })
})

describe('the options of a spring value', () => {
  it.each([
    [{ stiffness: 0, damping: 1, mass: 1 }],
    [{ stiffness: 1, damping: -1, mass: 1 }],
    [{ stiffness: 1, damping: 1, mass: 0 }],
    [{ stiffness: Number.NaN, damping: 1, mass: 1 }],
    [{ stiffness: 1, damping: Number.NaN, mass: 1 }],
    [{ stiffness: 1, damping: 1, mass: Number.NaN }],
  ])('refuses %j', (options) => {
    expect(() => springValue(0, { ...options, cache: nextCache() })).toThrow(RangeError)
  })

  it('takes a damping of 0, which never rests', () => {
    const value = springValue(0, { stiffness: 100, damping: 0, mass: 1, cache: nextCache() })
    value.set(1)
    run(() => value.get(), 300)
    expect(value.isAnimating()).toBe(true)
  })
})

describe('the example of springValue.docs.md', () => {
  it('follows a value with a spring that keeps its speed when the target changes', () => {
    const cache = nextCache()
    // region: spring-value
    const target = styleValue(0, { cache })
    const x = springValue(target, { stiffness: 170, damping: 26, mass: 1, cache })
    target.set(100) // x moves towards 100 on the frames that follow
    target.set(40) // a target that changes in flight keeps the position and the speed
    const pointer = springValue(0, { stiffness: 300, damping: 30, mass: 1, cache })
    pointer.set(80) // made from a number, set(target) retargets it
    // endregion: spring-value
    run(() => x.get(), 300)
    expect(x.get()).toBe(40)
    run(() => pointer.get(), 300)
    expect(pointer.get()).toBe(80)
  })
})
