// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import type { LinearTransition } from 'react-native-reanimated'
import { useLayoutTransition as useSubpathLayoutTransition } from './nativeLayout'
import * as native from './react-native'

// The entry takes the animation library and the platform as peers: stand-ins, as for the hooks it exports.
vi.mock('react-native-reanimated', () => ({}))
vi.mock('react-native', () => ({}))
vi.mock('react-native-worklets', () => ({}))

describe('the entry of React Native', () => {
  it('has the names of motion/react, the two hooks of scrolling and the one of layout', () => {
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
  })
})

describe('the useLayoutTransition of the entry', () => {
  it("is the hook of ./layout, with the library's type on layout", () => {
    expect(native.useLayoutTransition).toBe(useSubpathLayoutTransition)
    expectTypeOf<native.NativeLayoutTransitionProps['layout']>().toEqualTypeOf<
      ReturnType<typeof LinearTransition.duration> | undefined
    >()
    type Props = ReturnType<typeof native.useLayoutTransition<'layoutTransition'>>
    expectTypeOf<Props>().toEqualTypeOf<native.NativeLayoutTransitionProps<'layoutTransition'>>()
    expectTypeOf<Props['layoutTransition']>().toEqualTypeOf<
      ReturnType<typeof LinearTransition.duration> | undefined
    >()
  })
})

describe('useToggle', () => {
  it('flips, and gives data-on while it is on and none while it is off', () => {
    const { result } = renderHook(() => native.useToggle())
    expect(result.current[0]).toBe(false)
    expect(result.current[2]).toEqual({})
    act(() => result.current[1]())
    expect(result.current[0]).toBe(true)
    expect(result.current[2]).toEqual({ 'data-on': '' })
    act(() => result.current[1]())
    expect(result.current[2]).toEqual({})
  })

  it('starts on when asked to, and keeps one toggle function', () => {
    const { result, rerender } = renderHook(() => native.useToggle(true))
    const toggle = result.current[1]
    expect(result.current[2]).toEqual({ 'data-on': '' })
    rerender()
    expect(result.current[1]).toBe(toggle)
  })
})
