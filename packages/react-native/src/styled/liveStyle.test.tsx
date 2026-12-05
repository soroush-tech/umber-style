import { act, render, renderHook } from '@testing-library/react'
import { createElement, useEffect, useState, type ElementType } from 'react'
import { Pressable } from 'react-native'
import * as library from 'react-native-reanimated'
import { at, state } from '@umber-style/core'
import { platform } from '../../vitest.react-native'
import { animated } from '../animated'
import { multiply } from '../native'
import { createDefaultStyle, createStyle } from '../style'
import type { Motion, NativeStyleValue } from '../types'
import { hasLiveValue } from './liveStyle'

// The library's official mock (see vitest.config.ts), with a spy on the function that wraps a component.
vi.mock('react-native-reanimated', async (importOriginal) => {
  const mock = await importOriginal<typeof library>()
  return { ...mock, createAnimatedComponent: vi.fn(mock.createAnimatedComponent) }
})

const createAnimatedComponent = vi.mocked(library.createAnimatedComponent)
const theme = { palette: { muted: '#cccccc' }, space: ['0px', '4px', '8px'] }
const NO_ENTRY =
  "useStyleValue needs the animated entry: with react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: createStyle(theme, { animated }) or configure({ animated })."

type Props = Record<string, unknown>

/** A stand-in for a native component: it records the props it gets. */
function createStandIn() {
  const calls: Props[] = []
  const View = (props: Props) => {
    calls.push(props)
    return createElement('view')
  }
  return { View, calls }
}

/** A shared value whose number is read through a spy: render must never read it. */
function createWatchedValue() {
  const reads = vi.fn()
  const watched = {
    _isReanimatedSharedValue: true,
    get value() {
      reads()
      return 0
    },
    get: () => 0,
  }
  return { watched, reads }
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  platform.forgetPressables()
  createAnimatedComponent.mockClear()
  vi.restoreAllMocks()
})

describe('useStyleValue', () => {
  it('returns the shared value of the library and its own setter, which is the same in every render', () => {
    const { useStyleValue } = createStyle(theme, { animated })
    const { result, rerender } = renderHook(() => useStyleValue(10))
    const [value, set] = result.current
    expect(library.isSharedValue(value)).toBe(true)
    expect(value.get()).toBe(10)
    rerender()
    expect(result.current[0]).toBe(value)
    expect(result.current[1]).toBe(set)
  })

  it('sets a number, a function of the previous one and an animation without a render', () => {
    const { styled, useStyleValue } = createStyle(theme, { animated })
    const { View, calls } = createStandIn()
    const Thumb = styled(View)({ position: 'absolute' })
    let renders = 0
    const pairs: [NativeStyleValue<number>, NativeStyleValue<number>['set']][] = []
    function Slider() {
      renders++
      const pair = useStyleValue(0)
      useEffect(() => {
        pairs.push(pair)
      })
      return <Thumb style={{ left: pair[0] }} />
    }
    render(<Slider />)
    const [left, setLeft] = pairs[0]
    act(() => {
      for (let step = 1; step <= 300; step++) setLeft(step)
    })
    expect(left.get()).toBe(300)
    expect(renders).toBe(1)
    expect(calls).toHaveLength(1)
    act(() => setLeft((previous) => previous + 5))
    expect(left.get()).toBe(305)
    act(() => setLeft(library.withTiming(40)))
    expect(left.get()).toBe(40)
    expect(renders).toBe(1)
  })

  it('takes a percentage, and keeps it as text', () => {
    const { useStyleValue } = createStyle(theme, { animated })
    const { result } = renderHook(() => useStyleValue('50%'))
    const [width, setWidth] = result.current
    expect(width.get()).toBe('50%')
    act(() => setWidth('75.5%'))
    expect(width.get()).toBe('75.5%')
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY, '10px', '50', '%', ' 50%', undefined, {}])(
    'throws a TypeError for %s',
    (initial) => {
      const { useStyleValue } = createStyle(theme, { animated })
      expect(() => renderHook(() => useStyleValue(initial as number))).toThrow(
        new TypeError(
          `useStyleValue(): a value must be a finite number or a percentage such as "50%", got ${String(initial)}.`
        )
      )
    }
  )

  it('throws an Error that says how to turn the entry on, in a style and in the default style, until the entry is given', () => {
    const { useStyleValue } = createStyle(theme)
    expect(() => renderHook(() => useStyleValue(0))).toThrow(new Error(NO_ENTRY))
    const defaults = createDefaultStyle()
    expect(() => renderHook(() => defaults.useStyleValue(0))).toThrow(new Error(NO_ENTRY))
  })

  it('is on the default style once configure is given the entry', () => {
    const defaults = createDefaultStyle()
    defaults.configure({ animated })
    const { result } = renderHook(() => defaults.useStyleValue(3))
    expect(result.current[0].get()).toBe(3)
  })
})

describe('a styled component given a shared value in style', () => {
  it('renders the animated form of its component, in a list, an object and an item of transform, and in no other render', () => {
    const { styled, useStyleValue } = createStyle(theme, { animated })
    const { View, calls } = createStandIn()
    const Box = styled(View)({ opacity: 1 })
    let left: library.SharedValue<number> | undefined
    function Probe() {
      left = useStyleValue(0)[0]
      return null
    }
    render(<Probe />)
    const value = left as library.SharedValue<number>
    const derived = renderHook(() => library.useDerivedValue(() => value.value + 1)).result.current
    render(
      <>
        <Box style={{ opacity: 0.5 }} />
        <Box />
        <Box style={false} />
        <Box style={{ left: value }} />
        <Box style={[{ opacity: 0.5 }, [false, { top: value }]]} />
        <Box style={{ transform: [{ translateX: value }] }} />
        <Box style={{ transform: [{ scale: 2 }, { rotate: '1deg' }] }} />
        <Box style={{ width: derived }} />
      </>
    )
    expect(createAnimatedComponent.mock.calls).toEqual([[View]])
    expect(calls).toHaveLength(8)
    expect(calls[3].style).toEqual([{ opacity: 1 }, { left: value }])
  })

  it('wraps one render and not the next, so a component given a value later is another element', () => {
    createAnimatedComponent.mockImplementationOnce(
      ((component: ElementType) =>
        function Animated(props: Props) {
          return createElement(component, props)
        }) as never
    )
    const { styled, useStyleValue } = createStyle(theme, { animated })
    const mounts = vi.fn()
    const View = (props: Props) => {
      useState(() => mounts())
      return createElement('view', { id: String(props.id) })
    }
    const Box = styled(View)({ opacity: 1 })
    let toggle = (): void => {}
    function Switch() {
      const [on, setOn] = useState(false)
      const [value] = useStyleValue(0)
      toggle = () => setOn(!on)
      return <Box style={on ? { left: value } : { left: 1 }} />
    }
    render(<Switch />)
    expect(mounts).toHaveBeenCalledTimes(1)
    act(() => toggle())
    expect(mounts).toHaveBeenCalledTimes(2)
    act(() => toggle())
    expect(mounts).toHaveBeenCalledTimes(3)
  })

  it('never reads the number of the value while it renders', () => {
    const { styled } = createStyle(theme, { animated })
    const { View } = createStandIn()
    const Box = styled(View)({ opacity: 1 })
    const { watched, reads } = createWatchedValue()
    render(
      <>
        <Box style={{ left: watched as never }} />
        <Box style={[{ opacity: 1 }, { transform: [{ translateY: watched as never }] }]} />
        <Box style={watched as never} />
      </>
    )
    expect(reads).not.toHaveBeenCalled()
    expect(createAnimatedComponent.mock.calls).toEqual([[View]])
  })

  it('gives a Pressable a list, not a function of its press, as it gives one that animates', () => {
    const { styled, useStyleValue } = createStyle(theme, { animated })
    const Button = styled(Pressable)({ opacity: 1, ...at(state('pressed'), { opacity: 0.7 }) })
    function Screen() {
      const [width] = useStyleValue('10%')
      return (
        <>
          <Button testID="plain" />
          <Button testID="live" style={{ width }} />
        </>
      )
    }
    render(<Screen />)
    expect(typeof platform.pressable('plain').props.style).toBe('function')
    expect(platform.pressable('live').props.style).toEqual([
      { opacity: 1 },
      { width: expect.anything() },
    ])
    expect(createAnimatedComponent.mock.calls).toEqual([[Pressable]])
  })

  it('is found in a render with a handle of a sheet next to the value', () => {
    const { styled, StyleSheet, useStyleValue } = createStyle(theme, { animated })
    const sheet = StyleSheet.create((current) => ({ card: { padding: current.space[2] as never } }))
    const { View, calls } = createStandIn()
    const Card = styled(View)({ opacity: 1 })
    function Screen() {
      const [left] = useStyleValue(0)
      return <Card style={[sheet.card, { left }]} />
    }
    render(<Screen />)
    expect(createAnimatedComponent.mock.calls).toEqual([[View]])
    expect(calls).toHaveLength(1)
  })

  it('is wrapped from a function style too, as a render decides', () => {
    const { styled, useStyleValue } = createStyle(theme, { animated })
    const { View, calls } = createStandIn()
    const Box = styled(View)(() => ({ opacity: 1 }))
    function Screen() {
      const [left] = useStyleValue(0)
      return <Box style={{ left }} />
    }
    render(<Screen />)
    expect(createAnimatedComponent.mock.calls).toEqual([[View]])
    expect(calls[0].style).toEqual([{ opacity: 1 }, { left: expect.anything() }])
  })

  it('is not wrapped without the entry: a shared value in style is left as it is', () => {
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View)({ opacity: 1 })
    const { watched, reads } = createWatchedValue()
    render(<Box style={{ left: watched as never }} />)
    expect(createAnimatedComponent).not.toHaveBeenCalled()
    expect(calls[0].style).toEqual([{ opacity: 1 }, { left: watched }])
    expect(reads).not.toHaveBeenCalled()
  })
})

describe('the helpers', () => {
  it('do not take a shared value: arithmetic on it is useDerivedValue', () => {
    const { result } = renderHook(() => createStyle(theme, { animated }).useStyleValue(1))
    expect(() => multiply(result.current[0] as never, 2)).toThrow(TypeError)
  })
})

describe('hasLiveValue', () => {
  it('is false at once without a motion', () => {
    const isValue = vi.fn(() => true)
    expect(hasLiveValue({ left: 1 }, undefined)).toBe(false)
    expect(isValue).not.toHaveBeenCalled()
    const motion = animated.bind({ remBase: 16, readTheme: () => theme }) as Motion
    expect(hasLiveValue({ left: 1 }, motion)).toBe(false)
  })
})
