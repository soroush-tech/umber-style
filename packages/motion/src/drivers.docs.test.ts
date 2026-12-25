// @vitest-environment jsdom
import { createCache, createMemorySheet, keyframes } from '@umber-style/core'
import {
  mapValue,
  pointerValue,
  scrollTo,
  scrollVelocityValue,
  scrub,
  smoothScroll,
  startManualClock,
  type ManualClock,
} from './index'

// The examples of docs/motion.md#drivers. Each region is copied into the page as it is.

let clock: ManualClock
let count = 0
let pageY = 0

beforeEach(() => {
  clock = startManualClock()
  pageY = 0
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => pageY })
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 500 })
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    value: 3000,
  })
  window.scrollTo = vi.fn((options: ScrollToOptions) => {
    if (options.top !== undefined) pageY = options.top
  }) as unknown as typeof window.scrollTo
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

describe('the examples of the drivers', () => {
  it('scrubs an animation with the pointer', () => {
    const cache = createCache({ prefix: `dd${++count}`, sheet: createMemorySheet() })
    const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'fade' })
    // region: scrub
    const progress = pointerValue({ cache }) // 0 at the left of the window, 1 at the right
    const style = scrub(progress, { keyframes: fade, duration: 600, easing: 'ease-in-out' })
    // style.animationPlayState: 'paused'
    // style.animationDelay: `calc(var(--...-value-m1, 0.5) * -600ms)`
    // endregion: scrub
    expect(style.animationPlayState).toBe('paused')
    expect(style.animationDelay).toBe(`calc(${progress} * -600ms)`)
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 250 }))
    clock.advance(16)
    expect(progress.get()).toBe(0.25)
  })

  it('reads the velocity of the scroll', () => {
    const cache = createCache({ prefix: `dd${++count}`, sheet: createMemorySheet() })
    // region: velocity
    const velocity = scrollVelocityValue({ cache }) // pixels a second, 0 at rest
    const skew = mapValue(velocity, [-2000, 2000], [-10, 10], { cache })
    // a style reads `skew` as a number of degrees: { transform: `skewY(${skew}deg)` }
    // endregion: velocity
    pageY = 32
    window.dispatchEvent(new Event('scroll'))
    clock.advance(16) // the first scroll's frame reads where to measure from
    pageY = 64
    clock.advance(16)
    expect(velocity.get()).toBeCloseTo(2000, 3)
    clock.advance(16)
    expect(skew.get()).toBeGreaterThan(0)
    expect(skew.get()).toBeLessThanOrEqual(10)
  })

  it('scrolls to a selector, and smooths the wheel', () => {
    const target = document.createElement('section')
    target.id = 'contact'
    target.getBoundingClientRect = () => ({ top: 1200, left: 0 }) as DOMRect
    document.body.append(target)
    // region: scroll-to
    const scrolling = scrollTo('#contact', { duration: 800, easing: 'ease-in-out', offset: -80 })
    // the visitor's wheel, touch, press or key takes the scroll back: scrolling.finished resolves
    // endregion: scroll-to
    for (let frames = 0; frames < 60; frames += 1) clock.advance(16)
    expect(pageY).toBe(1120)
    expect(scrolling.time).toBe(800)
    // region: smooth-scroll
    const stopSmooth = smoothScroll({ smoothing: 100 }) // off until called
    // ...later: stopSmooth() gives native scrolling back
    // endregion: smooth-scroll
    const wheel = new WheelEvent('wheel', { deltaY: 100, cancelable: true })
    window.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(true)
    stopSmooth()
  })
})
