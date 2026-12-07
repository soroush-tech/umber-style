import { createCache, createLazyEngine, type Cache } from '@umber-style/core'
import { startManualClock, type ManualClock } from './frame'
import { pointerValue } from './pointerValue'
import { scrub } from './scrub'
import { styleValue, type StyleValue } from './styleValue'

let clock: ManualClock
let count = 0
const nextPrefix = () => `sc${++count}`

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** A box whose opacity a scrubbed animation sets from `progress`. */
function createScrubbed(cache: Cache, progress: StyleValue, easing?: string) {
  const engine = createLazyEngine({ cache })
  const appear = engine.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'appear' })
  const element = document.createElement('div')
  element.className = engine.css({
    width: 10,
    height: 10,
    ...scrub(progress, { keyframes: appear, duration: 1000, easing }),
  })
  document.body.appendChild(element)
  return element
}

describe('scrub in a real browser', () => {
  it('moves the animated property with the value, with no style attribute', () => {
    const cache = createCache({ prefix: nextPrefix() })
    const progress = styleValue(0, { cache })
    const element = createScrubbed(cache, progress)
    const className = element.className
    const read = () => Number(getComputedStyle(element).opacity)
    expect(read()).toBe(0)
    progress.set(0.25)
    expect(read()).toBeCloseTo(0.25, 2)
    progress.set(0.8)
    expect(read()).toBeCloseTo(0.8, 2)
    progress.set(1)
    expect(read()).toBe(1)
    // Past the ends it is held, because the fill is both.
    progress.set(3)
    expect(read()).toBe(1)
    progress.set(-1)
    expect(read()).toBe(0)
    expect(element.hasAttribute('style')).toBe(false)
    expect(element.className).toBe(className)
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('applies the easing along the value', () => {
    const cache = createCache({ prefix: nextPrefix() })
    const progress = styleValue(0.5, { cache })
    const element = createScrubbed(cache, progress, 'ease-in')
    // Ease-in is slower than linear at the middle.
    expect(Number(getComputedStyle(element).opacity)).toBeLessThan(0.45)
  })

  it('follows the pointer, one frame behind it, with no style attribute', () => {
    const cache = createCache({ prefix: nextPrefix() })
    const progress = pointerValue({ cache })
    const element = createScrubbed(cache, progress)
    const read = () => Number(getComputedStyle(element).opacity)
    expect(read()).toBeCloseTo(0.5, 2)
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: window.innerWidth * 0.2 }))
    clock.advance(16)
    expect(read()).toBeCloseTo(0.2, 2)
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: window.innerWidth * 0.9 }))
    clock.advance(16)
    expect(read()).toBeCloseTo(0.9, 2)
    expect(element.hasAttribute('style')).toBe(false)
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
    progress.destroy()
  })
})
