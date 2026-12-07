// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { animate } from './animate'
import { spring } from './easingValues'
import { easeIn } from './presets'
import { startManualClock, type ManualClock } from './frame'
import { styleValue } from './styleValue'

let clock: ManualClock
let count = 0
const nextCache = () => createCache({ prefix: `av${++count}` })

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

/** Runs `frames` frames: the first counts as 1000 / 60 ms, each later one as `ms`. */
function run(frames: number, ms = 10) {
  for (let index = 0; index < frames; index++) clock.advance(ms)
}

describe('animate a value', () => {
  it('moves a number to its target along the timing and ends exactly on it', () => {
    const x = styleValue(0, { cache: nextCache() })
    const log: string[] = []
    x.on('animationStart', () => log.push('start'))
    x.on('animationComplete', () => log.push('complete'))
    animate(x, 100, { duration: 100 })
    expect(x.isAnimating()).toBe(true)
    run(1)
    expect(x.get()).toBeCloseTo(16.667, 2)
    run(2)
    expect(x.get()).toBeCloseTo(36.667, 2)
    run(10)
    expect(x.get()).toBe(100)
    expect(x.isAnimating()).toBe(false)
    expect(log).toEqual(['start', 'complete'])
  })

  it('goes through keyframes, spaced evenly or at their offsets', () => {
    const cache = nextCache()
    const x = styleValue(0, { cache })
    animate(x, [0, 100, 50], { duration: 200 })
    run(1)
    run(8)
    expect(x.get()).toBeCloseTo(96.667, 2)
    run(30)
    expect(x.get()).toBe(50)
    const y = styleValue(0, { cache })
    animate(y, [0, 100, 50], { duration: 100, offsets: [0, 0.2, 1] })
    run(2)
    // 26.667 ms in: 6.667 ms past the keyframe at 20 ms, of the 80 ms back to 50.
    expect(y.get()).toBeCloseTo(100 - (6.667 / 80) * 50, 1)
    run(20)
    expect(y.get()).toBe(50)
  })

  it('mixes text, colours included, and percentages', () => {
    const cache = nextCache()
    const tint = styleValue('#000000', { cache })
    animate(tint, '#ffffff', { duration: 100 })
    run(5)
    run(10)
    expect(tint.get()).toBe('#ffffff')
    const gap = styleValue('0px 10px', { cache })
    animate(gap, ['0px 10px', '4px 20px'], { duration: 100 })
    run(1)
    expect(gap.get()).toMatch(/^0\.\d+px 1\d\.\d+px$/)
  })

  it('mixes percentages, and takes numbers for them', () => {
    const wide = styleValue('0%', { cache: nextCache() })
    animate(wide, 100, { duration: 100 })
    run(1)
    expect(wide.get()).toMatch(/^16\.6\d+%$/)
    animate(wide, ['10%', 50], { duration: 100 })
    run(12)
    expect(wide.get()).toBe('50%')
  })

  it('waits for its delay, and shows its first keyframe at once with a backwards fill', () => {
    const cache = nextCache()
    const x = styleValue(20, { cache })
    animate(x, [0, 100], { duration: 100, delay: 100 })
    run(1)
    expect(x.get()).toBe(20)
    run(10)
    expect(x.get()).toBeCloseTo(16.667, 2)
    const y = styleValue(20, { cache })
    animate(y, [5, 100], { duration: 100, delay: 100, fill: 'backwards' })
    expect(y.get()).toBe(5)
    const z = styleValue(20, { cache })
    animate(z, [7, 100], { duration: 100, delay: 100, fill: 'both' })
    expect(z.get()).toBe(7)
  })

  it('runs iterations, a direction, an end delay and a negative delay', () => {
    const cache = nextCache()
    const x = styleValue(0, { cache })
    const controls = animate(x, 100, {
      duration: 100,
      iterations: 2,
      direction: 'alternate',
    })
    controls.time = 150
    expect(x.get()).toBeCloseTo(50, 5)
    controls.time = 199
    expect(x.get()).toBeCloseTo(1, 5)
    controls.time = 200
    expect(x.get()).toBe(0)
    expect(x.isAnimating()).toBe(false)
    const y = styleValue(0, { cache })
    const delayed = animate(y, 100, { duration: 100, endDelay: 50, delay: -50 })
    delayed.time = 0
    expect(y.get()).toBeCloseTo(50, 5)
    delayed.time = 99
    expect(y.get()).toBe(100)
    expect(y.isAnimating()).toBe(true)
    delayed.time = 100
    expect(y.isAnimating()).toBe(false)
  })

  it('shapes the time with an easing, as a description, a value or an overshooting spring', () => {
    const cache = nextCache()
    const a = styleValue(0, { cache })
    const b = styleValue(0, { cache })
    const c = styleValue(0, { cache })
    const d = styleValue(0, { cache })
    const first = animate(a, 100, { duration: 100, easing: 'ease-in' })
    const second = animate(b, 100, { duration: 100, easing: easeIn })
    const third = animate(c, 100, { duration: 100 })
    const fourth = animate(d, 100, {
      duration: 100,
      easing: spring({ stiffness: 100, damping: 4, mass: 1 }),
    })
    first.time = 50
    second.time = 50
    third.time = 50
    fourth.time = 20
    expect(a.get()).toBeLessThan(50)
    expect(b.get()).toBeLessThan(50)
    expect(c.get()).toBe(50)
    expect(Number.isFinite(d.get())).toBe(true)
    expect(() => animate(a, 100, { duration: 100, easing: 'wobbly' })).toThrow(TypeError)
  })

  it('is stopped by another animation of the value and by a jump, with no completion', async () => {
    const x = styleValue(0, { cache: nextCache() })
    const completed = vi.fn()
    x.on('animationComplete', completed)
    const first = animate(x, 100, { duration: 100 })
    run(1)
    const second = animate(x, 0, { duration: 100 })
    await expect(first.finished).resolves.toBeUndefined()
    run(1)
    expect(x.get()).toBeLessThan(16.667)
    x.jump(50)
    await expect(second.finished).resolves.toBeUndefined()
    run(5)
    expect(x.get()).toBe(50)
    expect(x.isAnimating()).toBe(false)
    expect(completed).not.toHaveBeenCalled()
  })

  it('finishes at once for a duration of 0 and resolves finished on completion', async () => {
    const x = styleValue(0, { cache: nextCache() })
    const controls = animate(x, 9, { duration: 0 })
    run(1)
    expect(x.get()).toBe(9)
    await expect(controls.finished).resolves.toBeUndefined()
  })

  it('can be paused, played, sought, sped up and run backwards', () => {
    const x = styleValue(0, { cache: nextCache() })
    const controls = animate(x, 100, { duration: 100 })
    expect(controls.speed).toBe(1)
    controls.pause()
    controls.pause()
    run(3)
    expect(x.get()).toBe(0)
    expect(x.isAnimating()).toBe(true)
    controls.time = 40
    expect(controls.time).toBe(40)
    expect(x.get()).toBe(40)
    controls.play()
    controls.play()
    controls.speed = 2
    run(1, 10)
    expect(controls.time).toBeCloseTo(40 + 2 * 16.667, 2)
    controls.speed = -1
    controls.time = 30
    run(1)
    expect(x.get()).toBeCloseTo(30 - 10, 5)
    controls.speed = 0
    run(1)
    expect(x.get()).toBeCloseTo(20, 5)
    controls.speed = -1
    run(3)
    expect(x.get()).toBe(0)
    expect(x.isAnimating()).toBe(false)
  })

  it('shows the first keyframe where a reversed animation ends in its delay', () => {
    const x = styleValue(30, { cache: nextCache() })
    const controls = animate(x, [5, 100], { duration: 100, delay: 50 })
    controls.speed = -1
    controls.time = 10
    expect(x.get()).toBe(30)
    run(1)
    expect(x.get()).toBe(5)
    expect(x.isAnimating()).toBe(false)
  })

  it('completes to the end, or to the start when it runs backwards', async () => {
    const cache = nextCache()
    const x = styleValue(0, { cache })
    const done = vi.fn()
    x.on('animationComplete', done)
    const controls = animate(x, [10, 100], { duration: 100 })
    controls.complete()
    expect(x.get()).toBe(100)
    expect(controls.time).toBe(100)
    expect(done).toHaveBeenCalledTimes(1)
    controls.complete()
    expect(done).toHaveBeenCalledTimes(1)
    await controls.finished
    const reversed = animate(x, [10, 100], { duration: 100 })
    reversed.speed = -1
    reversed.complete()
    expect(x.get()).toBe(10)
    expect(reversed.time).toBe(0)
  })

  it('plays again from the start after it completed', () => {
    const x = styleValue(0, { cache: nextCache() })
    const controls = animate(x, 100, { duration: 100 })
    controls.complete()
    controls.play()
    expect(x.isAnimating()).toBe(true)
    run(1)
    expect(x.get()).toBeCloseTo(16.667, 2)
  })

  it('stops with no completion and forgets where it was', async () => {
    const x = styleValue(0, { cache: nextCache() })
    const done = vi.fn()
    x.on('animationComplete', done)
    const controls = animate(x, 100, { duration: 100 })
    run(2)
    const where = x.get()
    controls.stop()
    controls.stop()
    expect(x.isAnimating()).toBe(false)
    expect(controls.time).toBe(0)
    run(3)
    expect(x.get()).toBe(where)
    await expect(controls.finished).resolves.toBeUndefined()
    expect(done).not.toHaveBeenCalled()
    const paused = animate(x, 100, { duration: 100 })
    paused.pause()
    paused.stop()
    expect(x.isAnimating()).toBe(false)
  })

  it('seeks beyond the end into a completion only while it is active', () => {
    const x = styleValue(0, { cache: nextCache() })
    const controls = animate(x, 100, { duration: 100 })
    controls.time = 500
    expect(x.get()).toBe(100)
    expect(x.isAnimating()).toBe(false)
    controls.time = 10
    expect(x.get()).toBe(100)
    expect(controls.time).toBe(10)
  })

  it('never ends with endless iterations, and has no end to complete', () => {
    const x = styleValue(0, { cache: nextCache() })
    const controls = animate(x, 100, { duration: 100, iterations: Infinity })
    run(30)
    expect(x.isAnimating()).toBe(true)
    expect(() => controls.complete()).toThrow(RangeError)
    controls.stop()
  })

  it('refuses what it cannot animate', () => {
    const cache = nextCache()
    const x = styleValue(0, { cache })
    const text = styleValue('1px', { cache })
    expect(() => animate(x, [5], { duration: 10 })).toThrow(RangeError)
    expect(() => animate(x, ['1px' as unknown as number, 2], { duration: 10 })).toThrow(TypeError)
    expect(() => animate(x, NaN, { duration: 10 })).toThrow(TypeError)
    expect(() => animate(x, [0, 1], { duration: 10, offsets: [0] })).toThrow(RangeError)
    expect(() => animate(x, [0, 1], { duration: 10, offsets: [0.5, 0.2] })).toThrow(RangeError)
    expect(() => animate(x, [0, 1], { duration: 10, offsets: [0, 2] })).toThrow(RangeError)
    expect(() => animate(x, [0, 1], { duration: 10, offsets: [-1, 1] })).toThrow(RangeError)
    expect(() => animate(text, 3 as unknown as string, { duration: 10 })).toThrow(TypeError)
    expect(() => animate(text, '2em', { duration: 10 })).toThrow(TypeError)
    expect(() => animate(x, 1, { duration: -1 })).toThrow(RangeError)
    expect(() => animate(x, 1, { duration: 10, delay: Infinity })).toThrow(RangeError)
    expect(() => animate(x, 1, { duration: 10, endDelay: NaN })).toThrow(RangeError)
    expect(() => animate(x, 1, { duration: 10, iterations: -1 })).toThrow(RangeError)
    expect(() => animate(x, 1, { duration: 10, iterations: NaN })).toThrow(RangeError)
    expect(() => animate(x, 1, undefined as never)).toThrow(TypeError)
    expect(() => animate(x, 1, null as never)).toThrow(TypeError)
    expect(x.isAnimating()).toBe(false)
    const controls = animate(x, 1, { duration: 10 })
    expect(() => {
      controls.time = NaN
    }).toThrow(RangeError)
    expect(() => {
      controls.speed = Infinity
    }).toThrow(RangeError)
  })
})
