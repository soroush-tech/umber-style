// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { animate } from './animate'
import { startManualClock, type ManualClock } from './frame'
import { styleValue } from './styleValue'

let clock: ManualClock
let count = 0
const nextCache = () => createCache({ prefix: `as${++count}` })

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

/** An element with a fake `animate` that records the timing it was given. */
function createRecorder() {
  const timings: { delay?: number; duration: number }[] = []
  const element = {
    animate(_keyframes: unknown, timing: { delay?: number; duration: number }) {
      timings.push(timing)
      let value = 0
      return {
        get currentTime() {
          return value
        },
        set currentTime(next: number) {
          value = next
        },
        playbackRate: 1,
        finished: Promise.resolve(),
        play() {},
        pause() {},
        cancel() {},
        finish() {},
      }
    },
  } as unknown as Element
  return { element, timings }
}

/** The delay each segment of a sequence got, in order. */
function delaysOf(sequence: readonly unknown[]): number[] {
  const { element, timings } = createRecorder()
  const items = sequence.map((item) =>
    typeof item === 'string' ? item : [element, [{ opacity: 1 }], item]
  )
  animate(items as never)
  return timings.map((timing) => timing.delay ?? NaN)
}

describe('animate a sequence', () => {
  it('starts each segment when the one before ends, by default', () => {
    expect(
      delaysOf([{ duration: 100 }, { duration: 50 }, { duration: 10, delay: 5 }] as never)
    ).toEqual([0, 100, 150 + 0 + 5])
  })

  it('places a segment at a number, relative to the end, with the start of the one before, or at a label', () => {
    expect(
      delaysOf([
        { duration: 100 },
        { duration: 100, at: '+50' },
        { duration: 100, at: '-30' },
        { duration: 100, at: '<' },
        'mark',
        { duration: 100, at: 10 },
        { duration: 100, at: 'mark' },
      ] as never)
    ).toEqual([0, 150, 220, 220, 10, 320 - 0])
  })

  it('takes the end of a segment as its delay, iterations and end delay together', () => {
    expect(
      delaysOf([
        { duration: 100, iterations: 2, endDelay: 10, delay: 20 },
        { duration: 1 },
        { duration: 0, iterations: 0 },
        { duration: 1 },
      ] as never)
    ).toEqual([20, 230, 231, 231])
  })

  it('starts after the delay of the sequence, and a label of the first segment is at 0', () => {
    const { element, timings } = createRecorder()
    animate(['start', [element, [{ opacity: 1 }], { duration: 10, at: 'start' }]], { delay: 40 })
    expect(timings.map((timing) => timing.delay)).toEqual([40])
  })

  it('animates values and elements together, and resolves finished when all have', async () => {
    const cache = nextCache()
    const x = styleValue(0, { cache })
    const y = styleValue(0, { cache })
    const { element, timings } = createRecorder()
    const controls = animate([
      [x, 100, { duration: 100 }],
      [y, 50, { duration: 100, at: '<' }],
      [element, [{ opacity: 1 }], { duration: 100 }],
    ])
    expect(timings[0]?.delay).toBe(100)
    clock.advance(16)
    clock.advance(40)
    expect(x.get()).toBeCloseTo(56.667, 2)
    expect(y.get()).toBeCloseTo(28.333, 2)
    expect(controls.time).toBeCloseTo(56.667, 2)
    clock.advance(40)
    clock.advance(40)
    await expect(controls.finished).resolves.toBeUndefined()
    expect(x.get()).toBe(100)
    expect(y.get()).toBe(50)
  })

  it('delays a value by where its segment starts', () => {
    const x = styleValue(0, { cache: nextCache() })
    animate([[x, 100, { duration: 100, at: 100, delay: 50, fill: 'backwards' }]])
    clock.advance(16)
    expect(x.get()).toBe(0)
    for (let index = 0; index < 5; index++) clock.advance(40)
    expect(x.get()).toBeGreaterThan(0)
  })

  it('has one set of controls over every segment', () => {
    const x = styleValue(0, { cache: nextCache() })
    const y = styleValue(0, { cache: nextCache() })
    const controls = animate([
      [x, 100, { duration: 100 }],
      [y, 100, { duration: 100, at: '<' }],
    ])
    expect(controls.speed).toBe(1)
    controls.pause()
    controls.time = 50
    expect([x.get(), y.get()]).toEqual([50, 50])
    expect(controls.time).toBe(50)
    controls.speed = 2
    expect(controls.speed).toBe(2)
    controls.play()
    clock.advance(10)
    expect(controls.time).toBeCloseTo(50 + 2 * 16.667, 2)
    controls.complete()
    expect([x.get(), y.get()]).toEqual([100, 100])
    controls.play()
    controls.stop()
    expect([x.isAnimating(), y.isAnimating()]).toEqual([false, false])
  })

  it('has an empty sequence that is done', async () => {
    const controls = animate([])
    expect(controls.time).toBe(0)
    controls.play()
    await expect(controls.finished).resolves.toBeUndefined()
  })

  it('has no end to complete when a segment never ends', () => {
    const x = styleValue(0, { cache: nextCache() })
    const controls = animate([[x, 100, { duration: 100, iterations: Infinity }]])
    expect(() => controls.complete()).toThrow(RangeError)
    controls.stop()
  })

  it('refuses what it cannot place, before anything starts', () => {
    const x = styleValue(0, { cache: nextCache() })
    const ok = [x, 100, { duration: 100 }] as const
    expect(() => animate([ok, [x, 1, { duration: 10, at: 'nowhere' }]])).toThrow(TypeError)
    expect(() => animate([ok, [x, 1, { duration: 10, at: '-500' }]])).toThrow(RangeError)
    expect(() => animate([ok, [x, 1, { duration: 10, at: -1 }]])).toThrow(RangeError)
    expect(() => animate([[x, 1, { duration: 10, at: '<', iterations: Infinity }], ok])).toThrow(
      RangeError
    )
    expect(() => animate(['', ok])).toThrow(TypeError)
    expect(() => animate(['<', ok])).toThrow(TypeError)
    expect(() => animate(['+5', ok])).toThrow(TypeError)
    expect(() => animate(['a', 'a', ok])).toThrow(TypeError)
    expect(() => animate([[x, 1] as never])).toThrow(TypeError)
    expect(() => animate([5 as never])).toThrow(TypeError)
    expect(() => animate([[x, 1, { duration: -1 }]])).toThrow(RangeError)
    expect(x.isAnimating()).toBe(false)
  })

  it('stops the segments that started when a later one cannot', () => {
    const cache = nextCache()
    const x = styleValue(0, { cache })
    const y = styleValue(0, { cache })
    expect(() =>
      animate([
        [x, 100, { duration: 100 }],
        [y, [1] as never, { duration: 100 }],
      ])
    ).toThrow(RangeError)
    expect(x.isAnimating()).toBe(false)
  })
})
