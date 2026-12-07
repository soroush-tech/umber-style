// @vitest-environment jsdom
import { startManualClock, type ManualClock } from './frame'
import { scrollTo } from './scrollTo'

let clock: ManualClock
let pageY: number
let pageX: number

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
  clock.stop()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

/** An element `top` pixels below the top of the viewport and `left` from its left edge. */
function createBox(top: number, left = 0): HTMLElement {
  const element = document.createElement('div')
  element.getBoundingClientRect = () => ({ top, left }) as DOMRect
  return element
}

/** A scrolling container that records where it is scrolled to. */
function createContainer(): HTMLElement {
  const container = document.createElement('div')
  Object.defineProperties(container, {
    scrollHeight: { value: 1000 },
    clientHeight: { value: 400 },
    scrollWidth: { value: 900 },
    clientWidth: { value: 400 },
  })
  container.getBoundingClientRect = () => ({ top: 100, left: 40 }) as DOMRect
  container.scrollTo = vi.fn((options: ScrollToOptions) => {
    if (options.top !== undefined) container.scrollTop = options.top
    if (options.left !== undefined) container.scrollLeft = options.left
  }) as unknown as typeof container.scrollTo
  document.body.append(container)
  return container
}

describe('scrollTo', () => {
  it('scrolls the page to a number over its duration, with the easing', async () => {
    const controls = scrollTo(1000, { duration: 400, easing: 'ease-in' })
    expect(pageY).toBe(0)
    clock.advance(16)
    const early = pageY
    expect(early).toBeGreaterThan(0)
    for (let frames = 0; frames < 12; frames += 1) clock.advance(16)
    // Ease-in: less than a linear path would have covered by 208 ms of 400.
    expect(pageY).toBeLessThan(1000 * (208 / 400))
    for (let frames = 0; frames < 20; frames += 1) clock.advance(16)
    expect(pageY).toBe(1000)
    await expect(controls.finished).resolves.toBeUndefined()
    expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }))
  })

  it('scrolls to an element and to a selector, less the offset', () => {
    const target = createBox(300)
    target.id = 'target'
    document.body.append(target)
    pageY = 100
    scrollTo(target, { duration: 100, offset: -60 })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    // Its edge is 300 below the viewport top while the page is at 100: 400 on the page, 60 short of it.
    expect(pageY).toBe(340)
    scrollTo('#target', { duration: 100, offset: -10 })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    // 300 is the edge again, from a page now at 340: 640, less 10.
    expect(pageY).toBe(630)
  })

  it('scrolls the other axis', () => {
    scrollTo(500, { duration: 50, axis: 'x' })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    expect(pageX).toBe(500)
    expect(pageY).toBe(0)
  })

  it('holds the target between the ends of the scroll', () => {
    scrollTo(99999, { duration: 50 })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    expect(pageY).toBe(1500)
    scrollTo(-50, { duration: 50 })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    expect(pageY).toBe(0)
  })

  it('scrolls a container to an element or a selector inside it, measured from the container', () => {
    const container = createContainer()
    container.scrollTop = 50
    const inside = createBox(250)
    inside.className = 'inside'
    container.append(inside)
    scrollTo(inside, { duration: 50, container })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    // 250 - 100 (the container's own edge) below its scroll of 50.
    expect(container.scrollTop).toBe(200)
    container.scrollTop = 0
    scrollTo('.inside', { duration: 50, container })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    expect(container.scrollTop).toBe(150)
    const sideways = createBox(0, 140)
    sideways.className = 'sideways'
    container.append(sideways)
    scrollTo('.sideways', { duration: 50, container, axis: 'x' })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    expect(container.scrollLeft).toBe(100)
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('refuses a selector that matches nothing, and a duration that is not valid', () => {
    expect(() => scrollTo('#nothing', { duration: 100 })).toThrow(TypeError)
    expect(() => scrollTo(0, { duration: Number.NaN })).toThrow(RangeError)
    expect(() => scrollTo(0, { duration: -1 })).toThrow(RangeError)
  })

  it('stops where it is when the visitor takes the scroll, with no completion', async () => {
    const controls = scrollTo(1000, { duration: 400 })
    for (let frames = 0; frames < 5; frames += 1) clock.advance(16)
    const where = pageY
    expect(where).toBeGreaterThan(0)
    window.dispatchEvent(new Event('wheel'))
    await expect(controls.finished).resolves.toBeUndefined()
    for (let frames = 0; frames < 5; frames += 1) clock.advance(16)
    expect(pageY).toBe(where)
  })

  it.each(['touchstart', 'pointerdown', 'keydown'])('stops on %s of the container', (type) => {
    const container = createContainer()
    scrollTo(500, { duration: 400, container })
    for (let frames = 0; frames < 5; frames += 1) clock.advance(16)
    const where = container.scrollTop
    container.dispatchEvent(new Event(type))
    for (let frames = 0; frames < 5; frames += 1) clock.advance(16)
    expect(container.scrollTop).toBe(where)
  })

  it('takes no more input once it has arrived, and can play again', () => {
    const controls = scrollTo(300, { duration: 50 })
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    expect(pageY).toBe(300)
    const calls = vi.mocked(window.scrollTo).mock.calls.length
    window.dispatchEvent(new Event('wheel'))
    expect(vi.mocked(window.scrollTo).mock.calls.length).toBe(calls)
    pageY = 0
    controls.play()
    for (let frames = 0; frames < 10; frames += 1) clock.advance(16)
    expect(pageY).toBe(300)
  })

  it('stops by stop(), and can be paused and seeked like any animation', () => {
    const controls = scrollTo(1000, { duration: 400 })
    controls.pause()
    controls.time = 200
    expect(pageY).toBe(500)
    controls.play()
    clock.advance(16)
    expect(pageY).toBeGreaterThan(450)
    controls.stop()
    const where = pageY
    clock.advance(16)
    expect(pageY).toBe(where)
    const again = scrollTo(1000, { duration: 400 })
    again.complete()
    expect(pageY).toBe(1000)
  })

  it('jumps at once under reduced motion, and the controls are done', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const controls = scrollTo(700, { duration: 400 })
    expect(pageY).toBe(700)
    await expect(controls.finished).resolves.toBeUndefined()
    clock.advance(16)
    expect(window.scrollTo).toHaveBeenCalledTimes(1)
  })
})
