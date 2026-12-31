// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { followValue } from './followValue'
import { startManualClock, type ManualClock } from './frame'
import { styleValue } from './styleValue'
import { spring } from './easingValues'

let clock: ManualClock
let count = 0
const nextCache = () => createCache({ prefix: `fv${++count}` })

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

describe('followValue', () => {
  it('travels to a new target along its easing and ends exactly on it', () => {
    const cache = nextCache()
    const source = styleValue(0, { cache })
    const value = followValue(source, { duration: 100, easing: 'linear', cache })
    const log: string[] = []
    value.on('animationStart', () => log.push('start'))
    value.on('animationComplete', () => log.push('complete'))
    expect(value.get()).toBe(0)
    source.set(100)
    expect(value.isAnimating()).toBe(true)
    // The first frame after idle counts as 1000 / 60 ms.
    clock.advance(16)
    expect(value.get()).toBeCloseTo(16.667, 2)
    clock.advance(30)
    expect(value.get()).toBeCloseTo(46.667, 2)
    clock.advance(40)
    clock.advance(40)
    expect(value.get()).toBe(100)
    expect(value.isAnimating()).toBe(false)
    expect(log).toEqual(['start', 'complete'])
  })

  it('shapes the way with the easing', () => {
    const cache = nextCache()
    const source = styleValue(0, { cache })
    const value = followValue(source, { duration: 200, easing: 'ease-in', cache })
    source.set(100)
    clock.advance(16)
    expect(value.get()).toBeLessThan(16.667 / 2)
  })

  it('starts a new transition from where it is when the source changes in flight', () => {
    const cache = nextCache()
    const source = styleValue(0, { cache })
    const value = followValue(source, { duration: 100, easing: 'linear', cache })
    const started = vi.fn()
    value.on('animationStart', started)
    source.set(100)
    clock.advance(16)
    clock.advance(30)
    const at = value.get()
    source.set(0)
    expect(started).toHaveBeenCalledTimes(1)
    clock.advance(40)
    expect(value.get()).toBeCloseTo(at - at * 0.4, 5)
    clock.advance(40)
    clock.advance(40)
    clock.advance(40)
    expect(value.get()).toBe(0)
  })

  it('moves at once for a duration of 0, and overshoots with a spring easing', () => {
    const cache = nextCache()
    const source = styleValue(0, { cache })
    const instant = followValue(source, { duration: 0, easing: 'linear', cache })
    const bouncy = followValue(source, {
      duration: 400,
      easing: spring({ stiffness: 200, damping: 8, mass: 1 }),
      cache,
    })
    source.set(10)
    clock.advance(16)
    expect(instant.get()).toBe(10)
    const seen: number[] = []
    for (let frame = 0; frame < 30; frame += 1) {
      clock.advance(16)
      seen.push(bouncy.get())
    }
    expect(Math.max(...seen)).toBeGreaterThan(10)
    expect(bouncy.get()).toBe(10)
  })

  it('is cut by jump without completing, and starts from a percentage source', () => {
    const cache = nextCache()
    const source = styleValue('20%', { cache })
    const value = followValue(source, { duration: 100, easing: 'linear', cache })
    const completed = vi.fn()
    value.on('animationComplete', completed)
    expect(value.get()).toBe(20)
    source.set('80%')
    clock.advance(16)
    value.jump(5)
    clock.advance(16)
    expect(value.get()).toBe(5)
    expect(value.isAnimating()).toBe(false)
    expect(completed).not.toHaveBeenCalled()
  })

  it('stops following after destroy', () => {
    const cache = nextCache()
    const source = styleValue(0, { cache })
    const value = followValue(source, { duration: 100, easing: 'linear', cache })
    value.destroy()
    source.set(10)
    clock.advance(16)
    expect(value.get()).toBe(0)
  })

  it.each([-1, Number.NaN])('refuses a duration of %s', (duration) => {
    const cache = nextCache()
    expect(() =>
      followValue(styleValue(0, { cache }), { duration, easing: 'linear', cache })
    ).toThrow(RangeError)
  })
})

describe('the example of springValue.docs.md', () => {
  it('follows a value with a transition', () => {
    const cache = nextCache()
    // region: follow-value
    const target = styleValue(0, { cache })
    const eased = followValue(target, { duration: 300, easing: 'ease-out', cache })
    target.set(100) // eased travels to 100 in 300 ms
    // endregion: follow-value
    for (let frame = 0; frame < 30; frame += 1) clock.advance(16)
    expect(eased.get()).toBe(100)
  })
})
