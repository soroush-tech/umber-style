// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import * as native from './react-hybrid-native'
import type * as hybrid from './react-hybrid.types'

// The adapters hand over to the hooks of the platform: stand-ins for those, each returning what it was given
// a name for, so that a test sees what was passed and what came back.
const fake = vi.hoisted(() => ({
  motion: vi.fn((initial: unknown) => ({ kind: 'motion', initial })),
  spring: vi.fn((source: unknown, options: unknown) => ({ kind: 'spring', source, options })),
  transform: vi.fn((compute: unknown) => ({ kind: 'transform', compute })),
  animate: vi.fn(() => ({ kind: 'animate' })),
  inView: vi.fn((options: unknown) => ({ kind: 'inView', options })),
  scroll: vi.fn((options: unknown) => ({ kind: 'scroll', options })),
  timeline: vi.fn((...args: unknown[]) => ({ kind: 'timeline', args })),
  layout: vi.fn((options: unknown) => ({ kind: 'layout', options })),
}))

vi.mock('./nativeValues', () => ({
  useMotionValue: fake.motion,
  useSpringValue: fake.spring,
  useTransformValue: fake.transform,
  useAnimate: fake.animate,
}))
vi.mock('./nativeLayout', () => ({ useLayoutTransition: fake.layout }))
vi.mock('./nativeScroll', () => ({
  useInView: fake.inView,
  useScrollProgress: fake.scroll,
  useTimelineProgress: fake.timeline,
}))
vi.mock('react-native-reanimated', () => ({}))
vi.mock('react-native', () => ({}))
vi.mock('react-native-worklets', () => ({}))

describe('the entry for React Native', () => {
  it('has the names of the hybrid entry, each with the hybrid shape', () => {
    expect(Object.keys(native).sort()).toEqual([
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
    expectTypeOf(native.useMotionValue).toExtend<typeof hybrid.useMotionValue>()
    expectTypeOf(native.useSpringValue).toEqualTypeOf<typeof hybrid.useSpringValue>()
    expectTypeOf(native.useTransformValue).toEqualTypeOf<typeof hybrid.useTransformValue>()
    expectTypeOf(native.useAnimate).toEqualTypeOf<typeof hybrid.useAnimate>()
    expectTypeOf(native.useToggle).toEqualTypeOf<typeof hybrid.useToggle>()
    expectTypeOf(native.useInView).toEqualTypeOf<typeof hybrid.useInView>()
    expectTypeOf(native.useScrollProgress).toEqualTypeOf<typeof hybrid.useScrollProgress>()
    expectTypeOf(native.useTimelineProgress).toEqualTypeOf<typeof hybrid.useTimelineProgress>()
    expectTypeOf(native.useLayoutTransition).toEqualTypeOf<typeof hybrid.useLayoutTransition>()
  })

  it('gives the shared values of the platform as they are', () => {
    expect(renderHook(() => native.useMotionValue(2)).result.current).toEqual({
      kind: 'motion',
      initial: 2,
    })
    expect(renderHook(() => native.useMotionValue('5%')).result.current).toEqual({
      kind: 'motion',
      initial: '5%',
    })
    const source = native.useMotionValue as unknown as () => hybrid.HybridValue
    const options = { stiffness: 1, damping: 2, mass: 3 }
    const spring = renderHook(() => native.useSpringValue(source(), options)).result
      .current as unknown as { options: unknown }
    expect(spring.options).toBe(options)
    const compute = () => 1
    expect(renderHook(() => native.useTransformValue(compute)).result.current).toEqual({
      kind: 'transform',
      compute,
    })
    expect(renderHook(() => native.useAnimate()).result.current).toEqual({ kind: 'animate' })
  })

  it('gives the scroll hooks of the platform what they are given, and what they give back', () => {
    const options = { margin: 2 }
    expect(renderHook(() => native.useInView(options)).result.current).toEqual({
      kind: 'inView',
      options,
    })
    expect(renderHook(() => native.useScrollProgress({ axis: 'x' })).result.current).toEqual({
      kind: 'scroll',
      options: { axis: 'x' },
    })
    const scroll = { kind: 'scroll' } as unknown as hybrid.HybridScroll
    const range = { start: '0%', end: '100%' } as const
    expect(
      renderHook(() => native.useTimelineProgress('view()', scroll, range)).result.current
    ).toEqual({ kind: 'timeline', args: ['view()', scroll, range] })
  })

  it('gives the layout hook of the platform its options, and what it gives back', () => {
    const options = { duration: 200 }
    expect(renderHook(() => native.useLayoutTransition(options)).result.current).toEqual({
      kind: 'layout',
      options,
    })
  })

  it('has the toggle of motion/react-native', () => {
    const { result } = renderHook(() => native.useToggle())
    act(() => result.current[1]())
    expect(result.current[2]).toEqual({ 'data-on': '' })
  })
})
