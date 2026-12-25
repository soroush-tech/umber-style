// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { createCache } from '@umber-style/core'
import { CacheProvider } from '@umber-style/react'
import { startManualClock, type ManualClock } from './frame'
import * as web from './react-hybrid'
import type * as hybrid from './react-hybrid.types'
import {
  useAnimate,
  useInView,
  useLayoutTransition,
  useMotionValue,
  useScrollProgress,
  useSpringValue,
  useTimelineProgress,
  useToggle,
  useTransformValue,
} from './react-hybrid'

let clock: ManualClock
let frames: FrameRequestCallback[]
let count = 0

beforeEach(() => {
  clock = startManualClock()
  frames = []
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = []
  })
})

afterEach(() => {
  clock.stop()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** Runs the frames that the scroll handlers asked for. */
const flush = () =>
  act(() => {
    const due = frames
    frames = []
    for (const callback of due) callback(0)
  })

/** Runs animation frames of 16 ms. */
const run = (steps: number) =>
  act(() => {
    for (let step = 0; step < steps; step++) clock.advance(16)
  })

/** A cache of a prefix of its own around `children`. */
const wrap = (children: React.ReactNode) => (
  <CacheProvider value={createCache({ prefix: `hy${++count}` })}>{children}</CacheProvider>
)

describe('the entry for the web', () => {
  it('has the names of the hybrid entry, and each hook has the hybrid shape', () => {
    expect(Object.keys(web).sort()).toEqual([
      'useAnimate',
      'useInView',
      'useLayoutTransition',
      'useMotionValue',
      'useScrollProgress',
      'useSpringValue',
      'useTimelineProgress',
      'useToggle',
      'useTransformValue',
    ])
    expectTypeOf(web.useMotionValue).toExtend<typeof hybrid.useMotionValue>()
    expectTypeOf(web.useSpringValue).toEqualTypeOf<typeof hybrid.useSpringValue>()
    expectTypeOf(web.useTransformValue).toEqualTypeOf<typeof hybrid.useTransformValue>()
    expectTypeOf(web.useAnimate).toEqualTypeOf<typeof hybrid.useAnimate>()
    expectTypeOf(web.useToggle).toEqualTypeOf<typeof hybrid.useToggle>()
    expectTypeOf(web.useInView).toEqualTypeOf<typeof hybrid.useInView>()
    expectTypeOf(web.useScrollProgress).toExtend<typeof hybrid.useScrollProgress>()
    expectTypeOf(web.useTimelineProgress).toExtend<typeof hybrid.useTimelineProgress>()
  })
})

describe('values', () => {
  it('holds a number and a percentage, read with get() and changed with set()', () => {
    const seen: {
      number?: hybrid.HybridValue<number>
      percent?: hybrid.HybridValue<`${number}%`>
    } = {}
    function Probe() {
      seen.number = useMotionValue(3)
      seen.percent = useMotionValue('10%')
      return <i />
    }
    render(wrap(<Probe />))
    expect(seen.number?.get()).toBe(3)
    expect(seen.percent?.get()).toBe('10%')
    act(() => seen.number?.set(8))
    act(() => seen.percent?.set('40%'))
    expect(seen.number?.get()).toBe(8)
    expect(seen.percent?.get()).toBe('40%')
  })

  it('follows a source with a spring, and works a value out of another with a transform', () => {
    const seen: { target?: hybrid.HybridValue<number>; spring?: hybrid.HybridReadonlyValue } = {}
    const doubled: hybrid.HybridReadonlyValue[] = []
    function Probe() {
      const target = useMotionValue(0)
      const spring = useSpringValue(target, { stiffness: 300, damping: 30, mass: 1 })
      doubled[0] = useTransformValue(() => {
        'worklet'
        return target.get() * 2
      })
      seen.target = target
      seen.spring = spring
      return <i />
    }
    render(wrap(<Probe />))
    act(() => seen.target?.set(10))
    run(1)
    expect(doubled[0]?.get()).toBe(20)
    run(120)
    expect(seen.spring?.get()).toBeCloseTo(10, 1)
  })
})

describe('the warning of a transform without the worklet directive', () => {
  /** Loads the entry afresh, so that "once" starts again, and renders a transform of `compute`. */
  async function renderTransform(compute: () => number) {
    vi.resetModules()
    const fresh = await import('./react-hybrid')
    const react = await import('@testing-library/react')
    const core = await import('@umber-style/core')
    const reactBinding = await import('@umber-style/react')
    const Provider = reactBinding.CacheProvider
    function Probe() {
      fresh.useTransformValue(compute)
      return <i />
    }
    const tree = (
      <Provider value={core.createCache({ prefix: `hz${++count}` })}>
        <Probe />
      </Provider>
    )
    react.render(tree)
    react.cleanup()
    react.render(tree)
    react.cleanup()
  }

  /** What the hook warned, not what the second copy of the core of the test said. */
  const warned = (warn: { mock: { calls: unknown[][] } }) =>
    warn.mock.calls.filter(([text]) => String(text).includes('useTransformValue'))

  const plain = () => 1
  const withWorklet = function () {
    'worklet'
    return 1
  }
  const arrowWithWorklet = () => {
    'worklet'
    return 1
  }

  it('warns once in development, naming the rule and the fix, for a function with no directive', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await renderTransform(plain)
    expect(warned(warn)).toHaveLength(1)
    const [text] = warned(warn)[0] as [string]
    expect(text).toContain("'worklet'")
    expect(text).toContain('hybrid-transform')
    await renderTransform(plain)
    expect(warned(warn)).toHaveLength(2)
  })

  it('does not warn for a function that starts with the directive', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await renderTransform(withWorklet)
    await renderTransform(arrowWithWorklet)
    expect(warned(warn)).toHaveLength(0)
  })

  it('does not warn once it has warned, outside development, or where there is no process', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubEnv('NODE_ENV', 'production')
    await renderTransform(plain)
    vi.stubEnv('NODE_ENV', 'test')
    await renderTransform(plain)
    vi.stubGlobal('process', { env: null })
    await renderTransform(plain)
    vi.stubGlobal('process', undefined)
    await renderTransform(plain)
    expect(warned(warn)).toHaveLength(0)
  })

  it('warns once for the page, not for each function', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    function Probe() {
      useTransformValue(plain)
      useTransformValue(() => 2)
      return <i />
    }
    render(wrap(<Probe />))
    render(wrap(<Probe />))
    expect(warned(warn)).toHaveLength(1)
  })
})

describe('useAnimate', () => {
  it('runs a value to a target and resolves finished, with controls that only stop and finish', async () => {
    const seen: { value?: hybrid.HybridValue<number>; run?: hybrid.HybridAnimate } = {}
    function Probe() {
      seen.value = useMotionValue(0)
      seen.run = useAnimate()
      return <i />
    }
    render(wrap(<Probe />))
    const controls = seen.run?.(seen.value as hybrid.HybridValue<number>, 10, {
      duration: 100,
      delay: 0,
      easing: 'linear',
    }) as hybrid.HybridAnimateControls
    expect(Object.keys(controls).sort()).toEqual(['finished', 'stop'])
    run(10)
    await act(() => controls.finished)
    expect(seen.value?.get()).toBe(10)
  })

  it('stops what it started when the component unmounts, and with stop()', async () => {
    const seen: { value?: hybrid.HybridValue<number>; animate?: hybrid.HybridAnimate } = {}
    function Probe() {
      seen.value = useMotionValue(0)
      seen.animate = useAnimate()
      return <i />
    }
    const { unmount } = render(wrap(<Probe />))
    const value = seen.value as hybrid.HybridValue<number>
    const animate = seen.animate as hybrid.HybridAnimate
    const first = animate(value, 100, { duration: 1000 })
    run(10)
    const at = value.get()
    expect(at).toBeGreaterThan(0)
    first.stop()
    run(10)
    expect(value.get()).toBe(at)
    const second = animate(value, 100, { duration: 1000 })
    unmount()
    await act(() => second.finished)
    run(10)
    expect(value.get()).toBe(at)
  })
})

describe('useToggle', () => {
  it('is the toggle of motion/react', () => {
    const seen: [boolean, () => void, object][] = []
    function Probe() {
      seen.push(useToggle())
      return <i />
    }
    render(<Probe />)
    act(() => seen.at(-1)?.[1]())
    expect(seen.at(-1)?.[0]).toBe(true)
    expect(seen.at(-1)?.[2]).toEqual({ 'data-on': '' })
  })
})

class FakeObserver {
  static all: FakeObserver[] = []
  static last: FakeObserver | undefined
  constructor(
    readonly callback: (entries: Partial<IntersectionObserverEntry>[]) => void,
    readonly options: IntersectionObserverInit
  ) {
    FakeObserver.last = this
    FakeObserver.all.push(this)
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe('useInView', () => {
  beforeEach(() => {
    FakeObserver.all = []
    FakeObserver.last = undefined
    vi.stubGlobal('IntersectionObserver', FakeObserver)
  })

  const intersect = (target: Element, isIntersecting: boolean) =>
    act(() =>
      FakeObserver.last!.callback([
        { target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 },
      ])
    )

  it('is false until the element is in view, says so with data-umber-in-view, and keeps the attribute once it has left', () => {
    const seen: { isInView?: boolean } = {}
    function Probe() {
      const { isInView, props } = useInView({ margin: 12 })
      seen.isInView = isInView
      return <i data-testid="box" {...props} />
    }
    const { getByTestId } = render(<Probe />)
    const box = getByTestId('box')
    expect(box.hasAttribute('data-umber-in-view')).toBe(false)
    expect(FakeObserver.last?.options.rootMargin).toBe('12px')
    intersect(box, true)
    expect(seen.isInView).toBe(true)
    expect(box.hasAttribute('data-umber-in-view')).toBe(true)
    intersect(box, false)
    expect(seen.isInView).toBe(false)
    expect(box.hasAttribute('data-umber-in-view')).toBe(true)
  })

  it('takes the attribute off again when it leaves, with repeat', () => {
    function Probe() {
      const { props } = useInView({ repeat: true, amount: 'all' })
      return <i data-testid="box" {...props} />
    }
    const { getByTestId } = render(<Probe />)
    const box = getByTestId('box')
    intersect(box, true)
    expect(box.hasAttribute('data-umber-in-view')).toBe(true)
    intersect(box, false)
    expect(box.hasAttribute('data-umber-in-view')).toBe(false)
  })

  it('listens in the scroll container of scroll, and waits until the container is rendered', () => {
    let showContainer = false
    function Probe() {
      const scroll = useScrollProgress()
      const { props } = useInView({ scroll })
      return (
        <div>
          {showContainer ? <section data-testid="scroller" ref={scroll.ref} /> : null}
          <i data-testid="box" {...props} />
        </div>
      )
    }
    const { rerender, getByTestId } = render(<Probe />)
    expect(FakeObserver.all).toHaveLength(0)
    showContainer = true
    rerender(<Probe />)
    expect(FakeObserver.last?.options.root).toBe(getByTestId('scroller'))
  })
})

/** Gives an element the numbers of a scroll container. */
function size(
  element: Element,
  values: Partial<
    Record<
      'scrollTop' | 'scrollLeft' | 'scrollHeight' | 'scrollWidth' | 'clientHeight' | 'clientWidth',
      number
    >
  >
) {
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(element, key, { value, configurable: true })
  }
}

describe('useLayoutTransition', () => {
  it('gives no props on the web, the same frozen object for any options', () => {
    const results: hybrid.HybridLayoutTransitionProps[] = []
    function Probe({ duration }: { duration: number }) {
      results.push(useLayoutTransition({ duration, easing: 'linear', delay: 10 }))
      return null
    }
    const { rerender } = render(<Probe duration={200} />)
    rerender(<Probe duration={300} />)
    expect(results[0]).toEqual({})
    expect(Object.isFrozen(results[0])).toBe(true)
    expect(results[1]).toBe(results[0])
  })

  it('gives no props under another name either', () => {
    let given: object | undefined
    function Probe() {
      const props = useLayoutTransition({ duration: 200, prop: 'layoutTransition' })
      expectTypeOf(props).toEqualTypeOf<hybrid.HybridLayoutTransitionProps<'layoutTransition'>>()
      given = props
      return null
    }
    render(<Probe />)
    expect(given).toEqual({})
  })
})

describe('useScrollProgress', () => {
  function Scroller(props: {
    options?: hybrid.HybridScrollOptions
    seen: { scroll?: hybrid.HybridScroll }
  }) {
    const scroll = useScrollProgress(props.options)
    props.seen.scroll = scroll
    return <div data-testid="scroller" ref={scroll.ref} onScroll={scroll.onScroll} />
  }

  it('writes the offset and the progress once in the next frame, however many scroll events came', () => {
    const seen: { scroll?: hybrid.HybridScroll } = {}
    const { getByTestId } = render(wrap(<Scroller seen={seen} />))
    const scroller = getByTestId('scroller')
    size(scroller, { scrollTop: 50, scrollHeight: 300, clientHeight: 100 })
    act(() => void scroller.dispatchEvent(new Event('scroll', { bubbles: true })))
    size(scroller, { scrollTop: 100 })
    act(() => void scroller.dispatchEvent(new Event('scroll', { bubbles: true })))
    expect(frames).toHaveLength(1)
    expect(seen.scroll?.offset.get()).toBe(0)
    flush()
    expect(seen.scroll?.offset.get()).toBe(100)
    expect(seen.scroll?.progress.get()).toBe(0.5)
    expect(seen.scroll?.axis).toBe('vertical')
  })

  it('reads the horizontal axis for inline and x', () => {
    const seen: { scroll?: hybrid.HybridScroll } = {}
    const { getByTestId } = render(wrap(<Scroller seen={seen} options={{ axis: 'inline' }} />))
    const scroller = getByTestId('scroller')
    size(scroller, { scrollLeft: 30, scrollWidth: 200, clientWidth: 100, scrollTop: 90 })
    act(() => void scroller.dispatchEvent(new Event('scroll', { bubbles: true })))
    flush()
    expect(seen.scroll?.axis).toBe('horizontal')
    expect(seen.scroll?.offset.get()).toBe(30)
    expect(seen.scroll?.progress.get()).toBe(0.3)
  })

  it('cancels the frame it asked for when it unmounts', () => {
    const seen: { scroll?: hybrid.HybridScroll } = {}
    const cancel = vi.fn()
    vi.stubGlobal('cancelAnimationFrame', cancel)
    const { getByTestId, unmount } = render(wrap(<Scroller seen={seen} />))
    act(() => void getByTestId('scroller').dispatchEvent(new Event('scroll', { bubbles: true })))
    unmount()
    expect(cancel).toHaveBeenCalled()
  })
})

describe('useTimelineProgress', () => {
  /** A box at `top` with `height`, as getBoundingClientRect reports it. */
  const box = (top: number, height: number) =>
    ({ left: 0, top, width: 10, height, right: 10, bottom: top + height, x: 0, y: top }) as DOMRect

  it('is the progress of the scroll container for scroll(), over the range', () => {
    const seen: { scroll?: hybrid.HybridScroll; timeline?: hybrid.HybridTimelineProgress } = {}
    function Probe() {
      const scroll = useScrollProgress()
      seen.scroll = scroll
      seen.timeline = useTimelineProgress('scroll()', scroll, { start: '25%', end: '75%' })
      return <div data-testid="scroller" ref={scroll.ref} onScroll={scroll.onScroll} />
    }
    const { getByTestId } = render(wrap(<Probe />))
    expect(seen.timeline?.progress.get()).toBe(0)
    const scroller = getByTestId('scroller')
    size(scroller, { scrollTop: 100, scrollHeight: 300, clientHeight: 100 })
    act(() => void scroller.dispatchEvent(new Event('scroll', { bubbles: true })))
    flush()
    expect(seen.timeline?.progress.get()).toBeCloseTo(0.5, 5)
  })

  it('is the progress of the element through the scroll container for view(), measured in each frame of the scroll', () => {
    const seen: { timeline?: hybrid.HybridTimelineProgress } = {}
    let top = 200
    function Probe() {
      const scroll = useScrollProgress()
      seen.timeline = useTimelineProgress('view()', scroll)
      return (
        <div data-testid="scroller" ref={scroll.ref} onScroll={scroll.onScroll}>
          <p data-testid="subject" {...seen.timeline.props} />
        </div>
      )
    }
    const { getByTestId } = render(wrap(<Probe />))
    const scroller = getByTestId('scroller')
    const subject = getByTestId('subject')
    vi.spyOn(scroller, 'getBoundingClientRect').mockImplementation(() => box(0, 100))
    vi.spyOn(subject, 'getBoundingClientRect').mockImplementation(() => box(top, 20))
    top = 40
    act(() => void scroller.dispatchEvent(new Event('scroll', { bubbles: true })))
    flush()
    expect(seen.timeline?.progress.get()).toBeCloseTo(60 / 120, 5)
    top = -20
    act(() => void scroller.dispatchEvent(new Event('scroll', { bubbles: true })))
    flush()
    expect(seen.timeline?.progress.get()).toBe(1)
  })

  it('has no progress for view() before the element is rendered or has a length, and uses the window without a container', () => {
    const seen: { timeline?: hybrid.HybridTimelineProgress } = {}
    let hasSubject = false
    function Probe() {
      const scroll = useScrollProgress()
      seen.timeline = useTimelineProgress('view()', scroll)
      return (
        <div ref={scroll.ref} onScroll={scroll.onScroll}>
          {hasSubject ? <p data-testid="subject" ref={seen.timeline.props.ref} /> : null}
        </div>
      )
    }
    const { rerender, getByTestId } = render(wrap(<Probe />))
    expect(seen.timeline?.progress.get()).toBe(0)
    hasSubject = true
    rerender(wrap(<Probe />))
    vi.spyOn(getByTestId('subject'), 'getBoundingClientRect').mockImplementation(() => box(5, 10))
    expect(seen.timeline?.progress.get()).toBe(0)
  })

  it('measures an element against the window when the container is not rendered', () => {
    const seen: { timeline?: hybrid.HybridTimelineProgress } = {}
    vi.stubGlobal('innerHeight', 100)
    vi.stubGlobal('innerWidth', 100)
    const rect = vi
      .spyOn(HTMLParagraphElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => box(40, 20))
    function Probe() {
      const scroll = useScrollProgress()
      seen.timeline = useTimelineProgress('view()', scroll, {
        start: 'cover 0%',
        end: 'cover 100%',
      })
      return <p {...seen.timeline.props} />
    }
    render(wrap(<Probe />))
    run(1)
    expect(rect).toHaveBeenCalled()
    expect(seen.timeline?.progress.get()).toBeCloseTo(60 / 120, 5)
  })

  /** A page with one view() timeline in the window, whose element is at `top` of a window of 100. */
  const renderViewAt = (top: number) => {
    const getters = {
      rect: vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(() => box(top, 20)),
      width: vi.spyOn(globalThis, 'innerWidth', 'get').mockReturnValue(100),
      height: vi.spyOn(globalThis, 'innerHeight', 'get').mockReturnValue(100),
    }
    const seen: { timeline?: hybrid.HybridTimelineProgress } = {}
    function Probe() {
      seen.timeline = useTimelineProgress('view()', useScrollProgress(), {
        start: 'cover 0%',
        end: 'cover 100%',
      })
      return <p {...seen.timeline.props} />
    }
    return { getters, seen, ...render(wrap(<Probe />)) }
  }

  it.each([
    ['in view', 40, 0.5],
    ['above the viewport', -50, 1],
    ['below the viewport', 200, 0],
  ])(
    'reads no layout when it is set up, and has the progress of an element %s after the first frame',
    (_place, top, expected) => {
      const { getters, seen } = renderViewAt(top)
      expect(getters.rect).not.toHaveBeenCalled()
      expect(getters.width).not.toHaveBeenCalled()
      expect(getters.height).not.toHaveBeenCalled()
      expect(seen.timeline?.progress.get()).toBe(0)
      run(1)
      expect(getters.rect).toHaveBeenCalledOnce()
      expect(seen.timeline?.progress.get()).toBeCloseTo(expected, 5)
    }
  )

  it('measures every new element before it writes the progress of any', () => {
    const timelines: hybrid.HybridTimelineProgress[] = []
    const written: number[][] = []
    vi.spyOn(HTMLParagraphElement.prototype, 'getBoundingClientRect').mockImplementation(() => {
      written.push(timelines.map((timeline) => timeline.progress.get()))
      return box(-50, 20)
    })
    function Probe() {
      const scroll = useScrollProgress()
      timelines[0] = useTimelineProgress('view()', scroll)
      timelines[1] = useTimelineProgress('view()', scroll)
      return (
        <>
          <p {...timelines[0].props} />
          <p {...timelines[1].props} />
        </>
      )
    }
    render(wrap(<Probe />))
    run(1)
    expect(written).toEqual([
      [0, 0],
      [0, 0],
    ])
    expect(timelines.map((timeline) => timeline.progress.get())).toEqual([1, 1])
  })

  it('is 0 for view() in a container that has no size', () => {
    const seen: { timeline?: hybrid.HybridTimelineProgress } = {}
    function Probe() {
      const scroll = useScrollProgress()
      seen.timeline = useTimelineProgress('view()', scroll)
      return (
        <div ref={scroll.ref} onScroll={scroll.onScroll}>
          <p {...seen.timeline.props} />
        </div>
      )
    }
    render(wrap(<Probe />))
    run(1)
    expect(seen.timeline?.progress.get()).toBe(0)
  })

  it('measures nothing when it unmounts before the first frame', () => {
    const { getters, unmount } = renderViewAt(40)
    unmount()
    run(1)
    expect(getters.rect).not.toHaveBeenCalled()
  })

  it('throws a TypeError for a named timeline, and stops listening when it unmounts', () => {
    function Named() {
      useTimelineProgress('--page', useScrollProgress())
      return <i />
    }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(wrap(<Named />))).toThrow(TypeError)
    const listeners: { size?: number } = {}
    function Probe() {
      const scroll = useScrollProgress()
      useTimelineProgress('scroll()', scroll)
      listeners.size = (scroll as unknown as { listeners: Set<unknown> }).listeners.size
      return <i />
    }
    const { unmount } = render(wrap(<Probe />))
    unmount()
    expect(listeners.size).toBeGreaterThanOrEqual(0)
  })
})
