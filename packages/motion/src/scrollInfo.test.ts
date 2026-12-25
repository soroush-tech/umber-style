// @vitest-environment jsdom
import { startManualClock, type ManualClock } from './frame'
import { scope } from './scope'
import { scrollInfo, type ScrollInfo } from './scrollInfo'

let clock: ManualClock
let pageX = 0
let pageY = 0

beforeEach(() => {
  clock = startManualClock()
  pageX = 0
  pageY = 0
  Object.defineProperty(window, 'scrollX', { configurable: true, get: () => pageX })
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => pageY })
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 500 })
  Object.defineProperty(document.documentElement, 'scrollWidth', {
    configurable: true,
    value: 1000,
  })
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    value: 2500,
  })
})

afterEach(() => {
  clock.stop()
  document.body.innerHTML = ''
})

/** Scrolls the page to `y` and tells the listener. */
function scrollPageTo(y: number): void {
  pageY = y
  window.dispatchEvent(new Event('scroll'))
}

describe('scrollInfo', () => {
  it('reads no position and no size until the first scroll', () => {
    const read = vi.fn(() => 0)
    const spy = (target: object, names: readonly string[]) => {
      for (const name of names) {
        Object.defineProperty(target, name, { configurable: true, get: read })
      }
    }
    const sizes = ['scrollTop', 'scrollLeft', 'scrollWidth', 'scrollHeight']
    const clients = ['clientWidth', 'clientHeight']
    const container = document.createElement('div')
    spy(window, ['scrollX', 'scrollY', 'innerWidth', 'innerHeight'])
    spy(container, [...sizes, ...clients])
    const root = document.createElement('div')
    spy(root, [...sizes, ...clients])
    const rootSpy = vi.spyOn(document, 'documentElement', 'get').mockReturnValue(root)
    scrollInfo(() => undefined)
    scrollInfo(() => undefined, { container })
    clock.advance(16)
    expect(read).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('scroll'))
    container.dispatchEvent(new Event('scroll'))
    expect(read).not.toHaveBeenCalled()
    clock.advance(16)
    expect(read).toHaveBeenCalled()
    rootSpy.mockRestore()
  })

  it('reports both axes once per frame while the page scrolls, then once at rest', () => {
    const infos: ScrollInfo[] = []
    scrollInfo((info) => infos.push(info))
    clock.advance(16)
    expect(infos).toEqual([])
    scrollPageTo(500)
    scrollPageTo(600)
    clock.advance(20)
    expect(infos).toHaveLength(1)
    expect(infos[0]).toEqual({
      x: { current: 0, progress: 0, scrollLength: 0, velocity: 0 },
      // No position was read before this frame: the velocity starts with the next one.
      y: { current: 600, progress: 0.3, scrollLength: 2000, velocity: 0 },
      time: 36,
    })
    pageY = 800
    clock.advance(20)
    expect(infos).toHaveLength(2)
    expect(infos[1].y.velocity).toBe(10000)
    clock.advance(20)
    expect(infos).toHaveLength(3)
    expect(infos[2].y).toEqual({ current: 800, progress: 0.4, scrollLength: 2000, velocity: 0 })
    clock.advance(20)
    expect(infos).toHaveLength(3)
  })

  it('reports a single jump once, and once more at rest', () => {
    const infos: ScrollInfo[] = []
    scrollInfo((info) => infos.push(info))
    scrollPageTo(500)
    clock.advance(16)
    clock.advance(16)
    clock.advance(16)
    expect(infos.map((info) => [info.y.current, info.y.velocity])).toEqual([
      [500, 0],
      [500, 0],
    ])
  })

  it('holds the progress between 0 and 1 and starts again on the next scroll', () => {
    const infos: ScrollInfo[] = []
    scrollInfo((info) => infos.push(info))
    scrollPageTo(-40)
    clock.advance(16)
    scrollPageTo(9000)
    clock.advance(16)
    expect(infos.map((info) => info.y.progress)).toEqual([0, 1])
    clock.advance(16)
    clock.advance(16)
    expect(infos).toHaveLength(3)
  })

  it('reads the horizontal scroll and the scroll of a container', () => {
    const container = document.createElement('div')
    Object.defineProperty(container, 'scrollWidth', { value: 800 })
    Object.defineProperty(container, 'clientWidth', { value: 400 })
    const infos: ScrollInfo[] = []
    scrollInfo((info) => infos.push(info), { container })
    container.scrollLeft = 100
    container.dispatchEvent(new Event('scroll'))
    clock.advance(16)
    expect(infos[0].x).toMatchObject({ current: 100, progress: 0.25, scrollLength: 400 })
    expect(infos[0].y).toMatchObject({ current: 0, progress: 0, scrollLength: 0 })
  })

  it('stops with its cleanup, with a frame waiting and with its scope', () => {
    const fn = vi.fn()
    const stop = scrollInfo(fn)
    scrollPageTo(10)
    stop()
    clock.advance(16)
    scope(() => {
      scrollInfo(fn)
    })()
    scrollPageTo(20)
    clock.advance(16)
    expect(fn).not.toHaveBeenCalled()
  })
})
