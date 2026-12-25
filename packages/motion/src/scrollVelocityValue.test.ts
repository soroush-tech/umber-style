// @vitest-environment jsdom
import { createCache, createMemorySheet } from '@umber-style/core'
import { startManualClock, type ManualClock } from './frame'
import { scrollVelocityValue } from './scrollVelocityValue'

let clock: ManualClock
let count = 0
let pageY = 0
const nextCache = () => createCache({ prefix: `sv${++count}`, sheet: createMemorySheet() })

beforeEach(() => {
  clock = startManualClock()
  pageY = 0
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => pageY })
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

/** Scrolls the page to `to` and says so, as a browser does. */
function scrollPageTo(to: number): void {
  pageY = to
  window.dispatchEvent(new Event('scroll'))
}

describe('scrollVelocityValue', () => {
  it('reads no position until the first scroll', () => {
    const read = vi.fn(() => 0)
    Object.defineProperty(window, 'scrollY', { configurable: true, get: read })
    const container = document.createElement('div')
    Object.defineProperty(container, 'scrollTop', { configurable: true, get: read })
    scrollVelocityValue({ cache: nextCache() })
    scrollVelocityValue({ container, cache: nextCache() })
    clock.advance(16)
    expect(read).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('scroll'))
    container.dispatchEvent(new Event('scroll'))
    expect(read).not.toHaveBeenCalled()
    clock.advance(16)
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('measures the pixels a second of the page, and falls to 0 when it stops', () => {
    const value = scrollVelocityValue({ cache: nextCache() })
    scrollPageTo(16)
    clock.advance(16)
    // The first frame reads where to measure from: there is no velocity yet.
    expect(value.get()).toBe(0)
    scrollPageTo(48)
    clock.advance(16)
    expect(value.get()).toBeCloseTo(2000, 5)
    clock.advance(16)
    // Nothing moved: it halves every 50 ms.
    expect(value.get()).toBeCloseTo(2000 * 0.5 ** (16 / 50), 3)
    for (let frames = 0; frames < 60; frames += 1) clock.advance(16)
    expect(value.get()).toBe(0)
    // Sampling has stopped: a frame is not asked for any more.
    pageY = 500
    clock.advance(16)
    expect(value.get()).toBe(0)
  })

  it('is negative scrolling up, and starts again at the next scroll', () => {
    pageY = 300
    const value = scrollVelocityValue({ cache: nextCache() })
    scrollPageTo(268)
    clock.advance(16)
    scrollPageTo(236)
    clock.advance(16)
    expect(value.get()).toBeLessThan(0)
    for (let frames = 0; frames < 60; frames += 1) clock.advance(16)
    expect(value.get()).toBe(0)
    scrollPageTo(200)
    clock.advance(16)
    expect(value.get()).toBeLessThan(0)
  })

  it('starts one sampling for many scroll events, and survives a scroll with no change', () => {
    const value = scrollVelocityValue({ cache: nextCache() })
    scrollPageTo(0)
    scrollPageTo(0)
    clock.advance(16)
    clock.advance(16)
    expect(value.get()).toBe(0)
    scrollPageTo(10)
    scrollPageTo(20)
    clock.advance(16)
    expect(value.get()).toBeCloseTo(1200, 5)
  })

  it('follows a container on the other axis', () => {
    const container = document.createElement('div')
    const value = scrollVelocityValue({ container, axis: 'x', cache: nextCache() })
    container.scrollLeft = 8
    container.dispatchEvent(new Event('scroll'))
    clock.advance(16)
    container.scrollLeft = 16
    clock.advance(16)
    expect(value.get()).toBeCloseTo(500, 5)
    const down = scrollVelocityValue({ container, cache: nextCache() })
    container.scrollTop = 4
    container.dispatchEvent(new Event('scroll'))
    clock.advance(16)
    container.scrollTop = 8
    clock.advance(16)
    expect(down.get()).toBeCloseTo(250, 5)
  })

  it('takes a frame of no time for one of a millisecond', () => {
    const value = scrollVelocityValue({ cache: nextCache() })
    scrollPageTo(1)
    clock.advance(16)
    scrollPageTo(2)
    clock.advance(0)
    expect(value.get()).toBeCloseTo(1000, 5)
  })

  it('listens no more after destroy', () => {
    const value = scrollVelocityValue({ cache: nextCache() })
    scrollPageTo(16)
    clock.advance(16)
    scrollPageTo(32)
    value.destroy()
    clock.advance(16)
    scrollPageTo(64)
    clock.advance(16)
    expect(value.get()).toBe(0)
  })
})
