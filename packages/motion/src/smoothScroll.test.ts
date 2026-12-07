// @vitest-environment jsdom
import { startManualClock, type ManualClock } from './frame'
import { smoothScroll } from './smoothScroll'

let clock: ManualClock
let pageY: number
let pageX: number
let stop: (() => void) | undefined

beforeEach(() => {
  clock = startManualClock()
  pageY = 0
  pageX = 0
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => pageY })
  Object.defineProperty(window, 'scrollX', { configurable: true, get: () => pageX })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 500 })
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 800 })
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    value: 2000,
  })
  Object.defineProperty(document.documentElement, 'scrollWidth', {
    configurable: true,
    value: 1800,
  })
  window.scrollTo = vi.fn((options: ScrollToOptions) => {
    if (options.top !== undefined) pageY = options.top
    if (options.left !== undefined) pageX = options.left
  }) as unknown as typeof window.scrollTo
})

afterEach(() => {
  stop?.()
  stop = undefined
  clock.stop()
  document.body.innerHTML = ''
  document.head.innerHTML = ''
  vi.unstubAllGlobals()
})

/** A wheel event, cancelable as a browser's is, sent to `target`. */
function wheel(target: EventTarget, init: WheelEventInit = {}): WheelEvent {
  const event = new WheelEvent('wheel', { cancelable: true, bubbles: true, ...init })
  target.dispatchEvent(event)
  return event
}

/** Runs frames of 16 ms. */
function run(frames: number): void {
  for (let index = 0; index < frames; index += 1) clock.advance(16)
}

/** A scrolling container whose scroll is recorded. */
function createContainer(): HTMLElement {
  const container = document.createElement('div')
  Object.defineProperties(container, {
    scrollHeight: { value: 1000 },
    clientHeight: { value: 400 },
    scrollWidth: { value: 900 },
    clientWidth: { value: 300 },
  })
  container.scrollTo = vi.fn((options: ScrollToOptions) => {
    if (options.top !== undefined) container.scrollTop = options.top
    if (options.left !== undefined) container.scrollLeft = options.left
  }) as unknown as typeof container.scrollTo
  document.body.append(container)
  return container
}

describe('smoothScroll', () => {
  it('glides to where the wheel asked, and takes the wheel from the browser', () => {
    stop = smoothScroll()
    const event = wheel(window, { deltaY: 300 })
    expect(event.defaultPrevented).toBe(true)
    expect(pageY).toBe(0)
    run(1)
    expect(pageY).toBeGreaterThan(0)
    expect(pageY).toBeLessThan(100)
    run(5)
    const middle = pageY
    expect(middle).toBeLessThan(300)
    run(100)
    expect(pageY).toBe(300)
    expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }))
  })

  it('adds the wheels of one glide to one target, up to the end', () => {
    stop = smoothScroll()
    wheel(window, { deltaY: 300 })
    run(2)
    wheel(window, { deltaY: 400 })
    run(200)
    expect(pageY).toBe(700)
    wheel(window, { deltaY: -900 })
    run(200)
    expect(pageY).toBe(0)
    pageY = 1400
    wheel(window, { deltaY: 900 })
    run(200)
    expect(pageY).toBe(1500)
  })

  it('turns lines and pages into pixels', () => {
    stop = smoothScroll()
    wheel(window, { deltaY: 3, deltaMode: 1 })
    run(100)
    expect(pageY).toBe(48)
    wheel(window, { deltaY: 1, deltaMode: 2 })
    run(100)
    expect(pageY).toBe(548)
  })

  it('smooths the other axis, against the width', () => {
    stop = smoothScroll({ axis: 'x' })
    wheel(window, { deltaX: 100, deltaY: 50 })
    run(100)
    expect(pageX).toBe(100)
    expect(pageY).toBe(0)
    wheel(window, { deltaX: 1, deltaMode: 2 })
    run(100)
    expect(pageX).toBe(900)
  })

  it('leaves to the browser a wheel with nothing to do, one for zoom and one already handled', () => {
    stop = smoothScroll()
    expect(wheel(window, { deltaY: -100 }).defaultPrevented).toBe(false)
    expect(wheel(window, { deltaX: 100 }).defaultPrevented).toBe(false)
    expect(wheel(window, { deltaY: 100, ctrlKey: true }).defaultPrevented).toBe(false)
    const handled = new WheelEvent('wheel', { deltaY: 100, cancelable: true })
    handled.preventDefault()
    window.dispatchEvent(handled)
    run(5)
    expect(pageY).toBe(0)
  })

  it('leaves a nested scroller its wheel, on the axis it scrolls', () => {
    const sheet = document.createElement('style')
    sheet.textContent = '.auto-y{overflow-y:auto}.scroll-x{overflow-x:scroll}'
    document.head.append(sheet)
    stop = smoothScroll()
    const inner = createContainer()
    const child = document.createElement('span')
    inner.append(child)
    inner.className = 'auto-y'
    expect(wheel(child, { deltaY: 100 }).defaultPrevented).toBe(false)
    inner.className = ''
    expect(wheel(child, { deltaY: 100 }).defaultPrevented).toBe(true)
    run(100)
    stop()
    stop = smoothScroll({ axis: 'x' })
    inner.className = 'scroll-x'
    expect(wheel(child, { deltaX: 100 }).defaultPrevented).toBe(false)
    inner.className = ''
    expect(wheel(child, { deltaX: 100 }).defaultPrevented).toBe(true)
    // A wheel whose target is not an element has no nested scroller.
    expect(wheel(document, { deltaX: 100 }).defaultPrevented).toBe(true)
  })

  it('smooths a container, and leaves the page alone', () => {
    const container = createContainer()
    stop = smoothScroll({ container, smoothing: 50 })
    const child = document.createElement('span')
    container.append(child)
    expect(wheel(child, { deltaY: 200 }).defaultPrevented).toBe(true)
    run(100)
    expect(container.scrollTop).toBe(200)
    expect(window.scrollTo).not.toHaveBeenCalled()
    wheel(container, { deltaY: 2, deltaMode: 2 })
    run(100)
    expect(container.scrollTop).toBe(600)
  })

  it('smooths the horizontal scroll of a container', () => {
    const container = createContainer()
    stop = smoothScroll({ container, axis: 'x' })
    wheel(container, { deltaX: 100 })
    wheel(container, { deltaX: 1, deltaMode: 2 })
    run(100)
    expect(container.scrollLeft).toBe(400)
  })

  it('gives up the glide when something else moves the page, and starts from there', () => {
    stop = smoothScroll()
    wheel(window, { deltaY: 1000 })
    run(3)
    pageY = 800
    run(3)
    expect(pageY).toBe(800)
    wheel(window, { deltaY: 100 })
    run(100)
    expect(pageY).toBe(900)
  })

  it('gives native scrolling back when stopped', () => {
    stop = smoothScroll()
    wheel(window, { deltaY: 1000 })
    run(3)
    stop()
    const where = pageY
    expect(wheel(window, { deltaY: 100 }).defaultPrevented).toBe(false)
    run(5)
    expect(pageY).toBe(where)
  })

  it('does nothing under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    stop = smoothScroll()
    expect(wheel(window, { deltaY: 100 }).defaultPrevented).toBe(false)
  })

  it('refuses a smoothing that is not more than 0', () => {
    expect(() => smoothScroll({ smoothing: 0 })).toThrow(RangeError)
    expect(() => smoothScroll({ smoothing: Number.NaN })).toThrow(RangeError)
    expect(() => smoothScroll({ smoothing: Number.POSITIVE_INFINITY })).toThrow(RangeError)
  })
})
