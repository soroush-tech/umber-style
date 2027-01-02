// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import type { ComponentRef, Ref } from 'react'
import type { ScrollView, Text, View } from 'react-native'
import type { NativeRef } from './nativeScroll'
import { scroll as scrollTimeline, view as viewTimeline } from './timeline'
import { useInView, useScrollProgress, useTimelineProgress } from './nativeScroll'

// A stand-in for the animation library: a shared value is a box that a hook keeps, a derived value reads
// its worklet each time it is read, and a reaction is kept so that a test can run it.
type Reaction = { prepare: () => unknown; react: (...args: never[]) => void }
const fake = vi.hoisted(() => ({
  reactions: [] as Reaction[],
  measure: vi.fn(),
  window: { width: 400, height: 800 },
}))

vi.mock('react-native-reanimated', async () => {
  const { useState } = await import('react')
  return {
    useSharedValue: (initial: unknown) => useState(() => ({ value: initial }))[0],
    useAnimatedRef: () => useState(() => ({ current: null }))[0],
    useAnimatedScrollHandler: (handler: unknown) => handler,
    useAnimatedReaction: (prepare: () => unknown, react: (...args: never[]) => void) => {
      fake.reactions.push({ prepare, react })
    },
    useDerivedValue: (compute: () => unknown) =>
      useState(() => ({
        get value() {
          return compute()
        },
      }))[0],
    measure: (ref: unknown) => fake.measure(ref),
  }
})
vi.mock('react-native', () => ({ useWindowDimensions: () => fake.window }))
vi.mock('react-native-worklets', () => ({
  scheduleOnRN: (callback: (...args: unknown[]) => void, ...args: unknown[]) => callback(...args),
}))

beforeEach(() => {
  fake.reactions.length = 0
  fake.measure.mockReset()
  fake.window = { width: 400, height: 800 }
})

/** A scroll event of the scroll view the way the platform reports it. */
const scrollEvent = (x: number, y: number) =>
  ({
    contentOffset: { x, y },
    contentSize: { width: 1000, height: 2000 },
    layoutMeasurement: { width: 400, height: 800 },
  }) as never

/** The measure of a box: its place in the window and its size. */
const box = (pageX: number, pageY: number, width: number, height: number) => ({
  pageX,
  pageY,
  width,
  height,
})

type Handler = (event: never) => void

describe('useScrollProgress', () => {
  it('keeps the offset and the progress of a vertical scroll view, from its scroll events', () => {
    const { result } = renderHook(() => useScrollProgress())
    const { offset, progress, axis, ref } = result.current
    expect(axis).toBe('vertical')
    expect(ref).toEqual({ current: null })
    expect(progress.value).toBe(0)
    ;(result.current.onScroll as unknown as Handler)(scrollEvent(10, 600))
    expect(offset.value).toBe(600)
    expect(progress.value).toBe(0.5)
  })

  it('reads the horizontal axis for x and inline', () => {
    const { result } = renderHook(() => useScrollProgress({ axis: 'x' }))
    ;(result.current.onScroll as unknown as Handler)(scrollEvent(300, 50))
    expect(result.current.axis).toBe('horizontal')
    expect(result.current.offset.value).toBe(300)
    expect(result.current.progress.value).toBe(0.5)
  })
})

/** Renders `useInView` in a scroll view; the first reaction is the layout one, the second the one of the in-view state. */
function renderInView(options: Parameters<typeof useInView>[0] = {}, withScroll = true) {
  return renderHook(() => {
    const scroll = useScrollProgress()
    const view = useInView({ ...options, ...(withScroll && { scroll }) })
    return { scroll, view }
  })
}

/** The reactions of the last render: the layout one and the in-view one. */
const lastReactions = () => {
  const [layout, inView] = fake.reactions.slice(-2)
  return { layout, inView }
}

describe('useInView', () => {
  it('measures the element against the scroll view when it lays out, and follows the offset after', () => {
    const { result } = renderInView()
    const { layout, inView } = lastReactions()
    expect(inView.prepare()).toBe(false)
    // The scroll view is at 100 in the window and 600 tall; the element is at 800, 50 long, 700 below the top of the scroll view.
    fake.measure.mockImplementation((ref: unknown) =>
      ref === result.current.scroll.ref ? box(0, 100, 400, 600) : box(0, 800, 400, 50)
    )
    expect(layout.prepare()).toBe(0)
    act(() => result.current.view.props.onLayout())
    expect(layout.prepare()).toBe(1)
    layout.react(1 as never)
    expect(inView.prepare()).toBe(false)
    result.current.scroll.offset.value = 200
    expect(inView.prepare()).toBe(true)
  })

  it('does nothing before the first layout, and when the element cannot be measured', () => {
    renderInView()
    const { layout, inView } = lastReactions()
    layout.react(0 as never)
    expect(fake.measure).not.toHaveBeenCalled()
    fake.measure.mockReturnValue(null)
    layout.react(1 as never)
    expect(inView.prepare()).toBe(false)
  })

  it('takes the window for the scrollport when there is no scroll view, or when the scroll view is not measured', () => {
    const { result } = renderInView({}, false)
    const { layout, inView } = lastReactions()
    fake.measure.mockReturnValue(box(0, 500, 400, 100))
    layout.react(1 as never)
    expect(inView.prepare()).toBe(true)
    fake.measure.mockReturnValue(box(0, 900, 400, 100))
    layout.react(2 as never)
    expect(inView.prepare()).toBe(false)
    expect(result.current.view.isInView).toBe(false)
  })

  it('follows the size of the window', () => {
    const { rerender } = renderInView({}, false)
    fake.window = { width: 300, height: 400 }
    rerender()
    const { layout, inView } = lastReactions()
    fake.measure.mockReturnValue(box(0, 500, 300, 100))
    layout.react(1 as never)
    expect(inView.prepare()).toBe(false)
  })

  it('tells the state of the element when the reaction sees a change, and keeps the attribute once it was in view', () => {
    const { result } = renderInView()
    const { inView } = lastReactions()
    expect(result.current.view.props['data-umber-in-view']).toBeUndefined()
    act(() => inView.react(true as never, null as never))
    expect(result.current.view.isInView).toBe(true)
    expect(result.current.view.props['data-umber-in-view']).toBe('')
    act(() => inView.react(false as never, true as never))
    expect(result.current.view.isInView).toBe(false)
    expect(result.current.view.props['data-umber-in-view']).toBe('')
  })

  it('does not tell what has not changed, and a first reading of out of view', () => {
    const { result } = renderInView()
    const { inView } = lastReactions()
    const before = result.current.view
    act(() => inView.react(false as never, null as never))
    act(() => inView.react(true as never, true as never))
    expect(result.current.view).toBe(before)
  })

  it('takes the attribute off when it leaves, with repeat', () => {
    const { result } = renderInView({ repeat: true, amount: 'all', margin: 10 })
    const { inView } = lastReactions()
    act(() => inView.react(true as never, false as never))
    expect(result.current.view.props['data-umber-in-view']).toBe('')
    act(() => inView.react(false as never, true as never))
    expect(result.current.view.props['data-umber-in-view']).toBeUndefined()
  })
})

describe('useTimelineProgress', () => {
  it('is the progress of the scroll view over the range for scroll()', () => {
    const { result } = renderHook(() => {
      const scroll = useScrollProgress()
      return {
        scroll,
        timeline: useTimelineProgress(scrollTimeline(), scroll, { start: '25%', end: '75%' }),
      }
    })
    expect(result.current.timeline.progress.value).toBe(0)
    ;(result.current.scroll.onScroll as unknown as Handler)(scrollEvent(0, 600))
    expect(result.current.timeline.progress.value).toBe(0.5)
  })

  it('is the whole timeline without a range', () => {
    const { result } = renderHook(() => {
      const scroll = useScrollProgress()
      return { scroll, timeline: useTimelineProgress(scrollTimeline(), scroll) }
    })
    ;(result.current.scroll.onScroll as unknown as Handler)(scrollEvent(0, 1200))
    expect(result.current.timeline.progress.value).toBe(1)
  })

  it('is the progress of the element through the scroll view for view(), 0 until it is measured', () => {
    const { result } = renderHook(() => {
      const scroll = useScrollProgress()
      return {
        scroll,
        timeline: useTimelineProgress(viewTimeline(), scroll, {
          start: 'entry 0%',
          end: 'exit 100%',
        }),
      }
    })
    expect(result.current.timeline.progress.value).toBe(0)
    const layout = fake.reactions.at(-1)!
    // The scroll view is 800 tall at 0; the element is 100 long, 1000 down in the content.
    fake.measure.mockImplementation((ref: unknown) =>
      ref === result.current.scroll.ref ? box(0, 0, 400, 800) : box(0, 1000, 400, 100)
    )
    layout.react(1 as never)
    expect(result.current.timeline.progress.value).toBe(0)
    result.current.scroll.offset.value = 650
    expect(result.current.timeline.progress.value).toBe(0.5)
    result.current.scroll.offset.value = 1100
    expect(result.current.timeline.progress.value).toBe(1)
    expect(result.current.timeline.props.ref).toEqual({ current: null })
  })

  it('throws a TypeError for a timeline that is not scroll() or view()', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const text of ['auto', '--section']) {
      expect(() => renderHook(() => useTimelineProgress(text, useScrollProgress()))).toThrow(
        TypeError
      )
    }
  })
})

describe('what the worklets hold of the scroll view', () => {
  it('is not the object with its handler, which cannot be copied to the UI thread: nothing of it is read after the render', () => {
    const made = renderHook(() => useScrollProgress()).result.current
    const reads: string[] = []
    const scroll = new Proxy(made, {
      get(target, key) {
        reads.push(String(key))
        return target[key as keyof typeof made]
      },
    })
    const inView = renderHook(() => useInView({ scroll })).result.current
    const along = renderHook(() => useTimelineProgress(scrollTimeline(), scroll)).result.current
    const through = renderHook(() => useTimelineProgress(viewTimeline(), scroll)).result.current
    fake.measure.mockReturnValue(box(0, 500, 300, 100))
    let held: string[] = []
    act(() => {
      reads.length = 0
      inView.props.onLayout()
      through.props.onLayout()
      for (const { prepare, react } of [...fake.reactions]) react(prepare() as never, null as never)
      // Before the render that the new state makes, which reads it again.
      expect([along.progress.value, through.progress.value]).toEqual([0, expect.any(Number)])
      held = [...reads]
    })
    expect(held).toEqual([])
  })
})

describe('the ref of a measured view', () => {
  it('is one that a scroll view, a view and a text take', () => {
    expectTypeOf<NativeRef>().toExtend<Ref<ComponentRef<typeof ScrollView>>>()
    expectTypeOf<NativeRef>().toExtend<Ref<ComponentRef<typeof View>>>()
    expectTypeOf<NativeRef>().toExtend<Ref<ComponentRef<typeof Text>>>()
  })
})
