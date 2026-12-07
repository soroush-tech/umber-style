// @vitest-environment jsdom
import { readEdge, readMaxScroll, readScroll, writeScroll } from './scroller'

afterEach(() => {
  vi.restoreAllMocks()
})

/** An element that scrolls: its sizes and positions are what a browser would measure. */
function createScroller(): HTMLElement {
  const element = document.createElement('div')
  Object.defineProperties(element, {
    scrollHeight: { value: 1000 },
    clientHeight: { value: 400 },
    scrollWidth: { value: 300 },
    clientWidth: { value: 400 },
  })
  element.scrollTop = 120
  element.scrollLeft = 30
  element.getBoundingClientRect = () => ({ top: 50, left: 70 }) as DOMRect
  element.scrollTo = vi.fn()
  return element
}

describe('the scroll geometry of a page or a container', () => {
  it('reads the position of a container on each axis', () => {
    const element = createScroller()
    expect(readScroll(element, 'y')).toBe(120)
    expect(readScroll(element, 'x')).toBe(30)
  })

  it('reads the position of the page on each axis', () => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 77 })
    Object.defineProperty(window, 'scrollX', { configurable: true, value: 11 })
    expect(readScroll(undefined, 'y')).toBe(77)
    expect(readScroll(undefined, 'x')).toBe(11)
  })

  it('reads how far a container can scroll, never below 0', () => {
    const element = createScroller()
    expect(readMaxScroll(element, 'y')).toBe(600)
    expect(readMaxScroll(element, 'x')).toBe(0)
  })

  it('reads how far the page can scroll', () => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 500 })
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 800 })
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: 2000,
    })
    Object.defineProperty(document.documentElement, 'scrollWidth', {
      configurable: true,
      value: 600,
    })
    expect(readMaxScroll(undefined, 'y')).toBe(1500)
    expect(readMaxScroll(undefined, 'x')).toBe(0)
  })

  it('scrolls at once, on one axis', () => {
    const element = createScroller()
    window.scrollTo = vi.fn()
    writeScroll(element, 'y', 10)
    writeScroll(element, 'x', 20)
    writeScroll(undefined, 'y', 30)
    expect(element.scrollTo).toHaveBeenNthCalledWith(1, { top: 10, behavior: 'instant' })
    expect(element.scrollTo).toHaveBeenNthCalledWith(2, { left: 20, behavior: 'instant' })
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 30, behavior: 'instant' })
  })

  it('reads where the edge of an element is', () => {
    const element = createScroller()
    expect(readEdge(element, 'y')).toBe(50)
    expect(readEdge(element, 'x')).toBe(70)
  })
})
