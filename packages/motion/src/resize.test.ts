// @vitest-environment jsdom
import { startManualClock, type ManualClock } from './frame'
import { resize } from './resize'
import { scope } from './scope'

class FakeResizeObserver {
  static all: FakeResizeObserver[] = []
  readonly watched = new Set<Element>()
  isDisconnected = false
  constructor(readonly callback: (entries: Partial<ResizeObserverEntry>[]) => void) {
    FakeResizeObserver.all.push(this)
  }
  observe(element: Element) {
    this.watched.add(element)
  }
  disconnect() {
    this.isDisconnected = true
  }
  send(width: number, height: number) {
    this.callback([{ contentRect: new DOMRect(0, 0, width, height) }])
  }
}

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
  FakeResizeObserver.all = []
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 500 })
})

afterEach(() => {
  clock.stop()
  vi.unstubAllGlobals()
})

describe('resize of the window', () => {
  it('calls fn once per frame with the size, not at the start', () => {
    const fn = vi.fn()
    resize(fn)
    clock.advance(16)
    expect(fn).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('resize'))
    window.dispatchEvent(new Event('resize'))
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith({ width: 1000, height: 500 })
    window.dispatchEvent(new Event('resize'))
    clock.advance(16)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('stops with its cleanup, with a call waiting and with its scope', () => {
    const fn = vi.fn()
    const stop = resize(fn)
    window.dispatchEvent(new Event('resize'))
    stop()
    clock.advance(16)
    scope(() => {
      resize(fn)
    })()
    window.dispatchEvent(new Event('resize'))
    clock.advance(16)
    expect(fn).not.toHaveBeenCalled()
  })
})

describe('resize of an element', () => {
  it('calls fn with the content size and the element at each report', () => {
    const element = document.createElement('div')
    const fn = vi.fn()
    resize(element, fn)
    const [observer] = FakeResizeObserver.all
    expect([...observer.watched]).toEqual([element])
    observer.send(300, 200)
    observer.send(320, 200)
    expect(fn.mock.calls).toEqual([
      [{ width: 300, height: 200 }, element],
      [{ width: 320, height: 200 }, element],
    ])
  })

  it('disconnects with its cleanup and its scope', () => {
    const element = document.createElement('div')
    resize(element, vi.fn())()
    scope(() => {
      resize(element, vi.fn())
    })()
    expect(FakeResizeObserver.all.map((observer) => observer.isDisconnected)).toEqual([true, true])
  })

  it('listens to nothing where there is no ResizeObserver', () => {
    vi.unstubAllGlobals()
    const fn = vi.fn()
    expect(() => resize(document.createElement('div'), fn)()).not.toThrow()
    expect(fn).not.toHaveBeenCalled()
  })
})

describe('the types of resize', () => {
  it('give fn the type of the element', () => {
    resize(document.createElement('canvas'), (_size, element) => {
      expectTypeOf(element).toEqualTypeOf<HTMLCanvasElement>()
    })()
  })
})
