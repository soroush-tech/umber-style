// @vitest-environment jsdom
import { inView as watch } from './inViewElement'
import { scope } from './scope'

/** An observer that records how it was made and what it watches, and lets a test send entries. */
class FakeObserver {
  static all: FakeObserver[] = []
  readonly watched = new Set<Element>()
  isDisconnected = false
  constructor(
    readonly callback: (entries: Partial<IntersectionObserverEntry>[]) => void,
    readonly options: IntersectionObserverInit
  ) {
    FakeObserver.all.push(this)
  }
  observe(element: Element) {
    this.watched.add(element)
  }
  unobserve(element: Element) {
    this.watched.delete(element)
  }
  disconnect() {
    this.isDisconnected = true
  }
  send(target: Element, isIntersecting: boolean, intersectionRatio: number) {
    this.callback([{ target, isIntersecting, intersectionRatio }])
  }
}

const stops: (() => void)[] = []

/** Listens with `inView` and remembers the cleanup, so that no test leaves an observer for the next. */
const inView: typeof watch = (...args) => {
  const stop = watch(...args)
  stops.push(stop)
  return stop
}

beforeEach(() => {
  FakeObserver.all = []
  vi.stubGlobal('IntersectionObserver', FakeObserver)
})

afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  vi.unstubAllGlobals()
})

describe('inView', () => {
  it('calls enter on entering and the function it returned on leaving, each time', () => {
    const element = document.createElement('div')
    const leave = vi.fn()
    const enter = vi.fn(() => leave)
    const stop = inView(element, enter)
    const [observer] = FakeObserver.all
    expect(observer.options).toEqual({ root: null, rootMargin: '0px', threshold: 0 })
    expect([...observer.watched]).toEqual([element])
    observer.send(element, false, 0)
    expect(enter).not.toHaveBeenCalled()
    observer.send(element, true, 0.2)
    observer.send(element, true, 0.6)
    expect(enter).toHaveBeenCalledTimes(1)
    expect(enter).toHaveBeenCalledWith(element, expect.anything())
    observer.send(element, false, 0)
    expect(leave).toHaveBeenCalledTimes(1)
    observer.send(element, false, 0)
    observer.send(element, true, 1)
    observer.send(element, false, 0)
    expect(enter).toHaveBeenCalledTimes(2)
    expect(leave).toHaveBeenCalledTimes(2)
    stop()
  })

  it('delivers an entry to the listeners it had when it came, even when one of them stops another', () => {
    const element = document.createElement('div')
    const second = vi.fn()
    let stopSecond = () => {}
    stops.push(
      inView(element, () => {
        stopSecond()
      })
    )
    stopSecond = inView(element, second)
    const [observer] = FakeObserver.all
    observer.send(element, true, 1)
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('takes an enter that returns nothing', () => {
    const element = document.createElement('div')
    const enter = vi.fn()
    const stop = inView(element, enter)
    const [observer] = FakeObserver.all
    observer.send(element, true, 1)
    observer.send(element, false, 0)
    expect(enter).toHaveBeenCalledTimes(1)
    stop()
  })

  it('reads the options: margin, root and an amount that is some, all or a share', () => {
    const element = document.createElement('div')
    const root = document.createElement('section')
    const enter = vi.fn()
    inView(element, enter, { margin: '-20% 0px', root, amount: 0.5 })
    inView(element, vi.fn(), { amount: 'all' })
    const [halfObserver, allObserver] = FakeObserver.all
    expect(halfObserver.options).toEqual({ root, rootMargin: '-20% 0px', threshold: 0.5 })
    expect(allObserver.options.threshold).toBe(1)
    // Intersecting with less than the share is not in view.
    halfObserver.send(element, true, 0.3)
    expect(enter).not.toHaveBeenCalled()
    halfObserver.send(element, true, 0.5)
    expect(enter).toHaveBeenCalledTimes(1)
  })

  it('shares one observer for the same options, and lets go of it with the last listener', () => {
    const first = document.createElement('div')
    const second = document.createElement('div')
    const enterFirst = vi.fn()
    const enterBoth = vi.fn()
    const stopFirst = inView(first, enterFirst)
    const stopFirstAgain = inView(first, enterBoth)
    const stopSecond = inView(second, enterBoth)
    expect(FakeObserver.all).toHaveLength(1)
    const [observer] = FakeObserver.all
    observer.callback([
      { target: first, isIntersecting: true, intersectionRatio: 1 },
      { target: second, isIntersecting: true, intersectionRatio: 1 },
    ])
    expect(enterFirst).toHaveBeenCalledTimes(1)
    expect(enterBoth).toHaveBeenCalledTimes(2)
    stopFirst()
    stopFirst()
    expect([...observer.watched]).toEqual([first, second])
    stopFirstAgain()
    stopSecond()
    expect(observer.watched.size).toBe(0)
    expect(observer.isDisconnected).toBe(true)
    inView(first, enterFirst)
    expect(FakeObserver.all).toHaveLength(2)
  })

  it('keeps an observer for each root', () => {
    const element = document.createElement('div')
    const root = document.createElement('section')
    inView(element, vi.fn(), { root })
    inView(element, vi.fn(), { root })
    inView(element, vi.fn(), { root: document })
    inView(element, vi.fn())
    expect(FakeObserver.all).toHaveLength(3)
  })

  it('stops with its scope, and ignores an entry for an element nobody listens to', () => {
    const element = document.createElement('div')
    const enter = vi.fn()
    const keep = inView(document.createElement('p'), vi.fn())
    scope(() => {
      inView(element, enter)
    })()
    const [observer] = FakeObserver.all
    observer.send(element, true, 1)
    expect(enter).not.toHaveBeenCalled()
    keep()
  })

  it('does not call the leave function when stopped', () => {
    const element = document.createElement('div')
    const leave = vi.fn()
    const stop = inView(element, () => leave)
    FakeObserver.all[0].send(element, true, 1)
    stop()
    expect(leave).not.toHaveBeenCalled()
  })

  it('refuses an amount outside 0 to 1', () => {
    const element = document.createElement('div')
    for (const amount of [-0.1, 1.1, Number.NaN]) {
      expect(() => inView(element, vi.fn(), { amount })).toThrow(RangeError)
    }
  })

  it('listens to nothing where there is no IntersectionObserver', () => {
    vi.unstubAllGlobals()
    const enter = vi.fn()
    expect(() => inView(document.createElement('div'), enter)()).not.toThrow()
  })
})

describe('the types of inView', () => {
  it('give enter the type of the element', () => {
    inView(document.createElement('video'), (element) => {
      expectTypeOf(element).toEqualTypeOf<HTMLVideoElement>()
    })()
  })
})
