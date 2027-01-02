import { createCache, createLazyEngine } from '@umber-style/core'
import { startManualClock, type ManualClock } from './frame'
import { mapValue } from './derivedValue'
import { springValue } from './springValue'
import { styleValue } from './styleValue'

let clock: ManualClock
let count = 0
const nextPrefix = () => `sb${++count}`

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

describe('a style value in a real browser', () => {
  it('changes the computed style when set, with no style attribute and the same class', () => {
    const prefix = nextPrefix()
    const cache = createCache({ prefix })
    const x = styleValue(10, { unit: 'px', cache })
    const engine = createLazyEngine({ cache })
    const element = document.createElement('div')
    element.className = engine.css({ position: 'absolute', width: 10, height: 10, left: x })
    document.body.appendChild(element)
    const className = element.className
    expect(getComputedStyle(element).left).toBe('10px')
    x.set(120)
    expect(getComputedStyle(element).left).toBe('120px')
    expect(element.hasAttribute('style')).toBe(false)
    expect(element.className).toBe(className)
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('changes the computed colour when a text value is set, with no style attribute', () => {
    const prefix = nextPrefix()
    const cache = createCache({ prefix })
    const tint = styleValue('rgb(0, 0, 0)', { cache })
    const engine = createLazyEngine({ cache })
    const element = document.createElement('div')
    element.className = engine.css({ width: 10, height: 10, color: tint })
    document.body.appendChild(element)
    expect(getComputedStyle(element).color).toBe('rgb(0, 0, 0)')
    tint.set('rgb(255, 0, 0)')
    expect(getComputedStyle(element).color).toBe('rgb(255, 0, 0)')
    expect(element.hasAttribute('style')).toBe(false)
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('follows a map of a number onto colours', () => {
    const prefix = nextPrefix()
    const cache = createCache({ prefix })
    const scroll = styleValue(0, { cache })
    const tint = mapValue(scroll, [0, 100], ['#000', '#fff'], { cache })
    const engine = createLazyEngine({ cache })
    const element = document.createElement('div')
    element.className = engine.css({ width: 10, height: 10, backgroundColor: tint })
    document.body.appendChild(element)
    expect(getComputedStyle(element).backgroundColor).toBe('rgb(0, 0, 0)')
    scroll.set(100)
    clock.advance(16)
    expect(getComputedStyle(element).backgroundColor).toBe('rgb(255, 255, 255)')
    expect(element.hasAttribute('style')).toBe(false)
  })

  it('moves a spring retargeted in flight without a jump, and settles on the target', () => {
    const prefix = nextPrefix()
    const cache = createCache({ prefix })
    const x = springValue(0, { stiffness: 120, damping: 14, mass: 1, unit: 'px', cache })
    const engine = createLazyEngine({ cache })
    const element = document.createElement('div')
    element.className = engine.css({ position: 'absolute', width: 10, height: 10, left: x })
    document.body.appendChild(element)
    const readLeft = () => Number.parseFloat(getComputedStyle(element).left)

    x.set(200)
    const positions: number[] = []
    for (let index = 0; index < 10; index += 1) {
      clock.advance(16)
      positions.push(readLeft())
    }
    const speedBefore = (positions[9] - positions[8]) / 0.016
    expect(speedBefore).toBeGreaterThan(0)
    // Firefox gives a length in steps of 1/60 px.
    expect(readLeft()).toBeCloseTo(x.get(), 1)

    x.set(-100)
    const after: number[] = [positions[9]]
    for (let index = 0; index < 10; index += 1) {
      clock.advance(16)
      after.push(readLeft())
    }
    const speeds = after.slice(1).map((position, index) => (position - after[index]) / 0.016)
    // The speed is continuous across the retarget: the first frame still moves forward,
    // about as fast as before, and then the spring turns round.
    expect(speeds[0]).toBeGreaterThan(0)
    expect(Math.abs(speeds[0] - speedBefore)).toBeLessThan(speedBefore * 0.5)
    // The target is behind it now, so its speed only falls for the next frames, with no kink.
    for (let index = 1; index < 5; index += 1) {
      expect(speeds[index]).toBeLessThan(speeds[index - 1])
    }
    expect(speeds.at(-1)).toBeLessThan(0)

    for (let index = 0; index < 400; index += 1) clock.advance(16)
    expect(x.isAnimating()).toBe(false)
    expect(readLeft()).toBe(-100)
    expect(element.hasAttribute('style')).toBe(false)
  })
})
