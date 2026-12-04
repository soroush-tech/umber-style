// The type tests of useStyleValue on React Native, and the example of docs/react-native.md, which runs too.
import { act, render } from '@testing-library/react'
import { Pressable } from 'react-native'
import { type SharedValue, useDerivedValue, withTiming } from 'react-native-reanimated'
import { expectTypeOf } from 'vitest'
import { platform } from '../vitest.react-native'
import { animated } from './animated'
import { createStyle, type NativeStyleValue, type Percent } from './index'

// The example of docs/react-native.md, from here to the end of the component.
const style = createStyle({}, { animated })
const Thumb = style.styled(Pressable)({ position: 'absolute', width: 24, height: 24 })

function Slider() {
  const [left, setLeft] = style.useStyleValue(10)
  // Arithmetic is the library's: a derived value follows `left` on the UI thread.
  const top = useDerivedValue(() => left.value * 2)
  return (
    <Thumb
      testID="thumb"
      onPressIn={() => setLeft(withTiming(40))}
      onPressOut={() => setLeft((previous) => previous + 5)}
      style={{ left, top, transform: [{ translateX: left }] }}
    />
  )
}

describe('useStyleValue types', () => {
  it('runs the example: the setter changes the value and renders nothing', () => {
    render(<Slider />)
    const thumb = platform.pressable('thumb')
    const [, { left }] = thumb.props.style as [object, { left: SharedValue<number> }]
    expect(left.get()).toBe(10)
    act(() => thumb.pressIn())
    expect(left.get()).toBe(40)
    act(() => thumb.pressOut())
    expect(left.get()).toBe(45)
    expect(thumb.renders).toBe(1)
  })

  it('gives a pair of the value and its setter, for a number and for a percentage', () => {
    function useBoth() {
      expectTypeOf(style.useStyleValue(10)).toEqualTypeOf<
        [NativeStyleValue<number>, NativeStyleValue<number>['set']]
      >()
      expectTypeOf(style.useStyleValue('10%')).toEqualTypeOf<
        [NativeStyleValue<Percent>, NativeStyleValue<Percent>['set']]
      >()
    }
    expectTypeOf(useBoth).toBeFunction()
  })

  it('has no unit argument, and takes no text but a percentage', () => {
    function useBad() {
      // @ts-expect-error a unit does not exist here: the value is a number or a percentage
      style.useStyleValue(10, '%')
      // @ts-expect-error a length in px is not a percentage
      style.useStyleValue('10px')
    }
    expectTypeOf(useBad).toBeFunction()
  })

  it('is not a number: arithmetic on it is an error', () => {
    function useBad() {
      const [left] = style.useStyleValue(1)
      // @ts-expect-error a shared value is not a number: use useDerivedValue
      return left + 1
    }
    function useGet() {
      expectTypeOf(style.useStyleValue(1)[0].get()).toBeNumber()
    }
    expectTypeOf(useBad).toBeFunction()
    expectTypeOf(useGet).toBeFunction()
  })

  it('is the shared value of the library, and the other way round', () => {
    expectTypeOf<NativeStyleValue<number>>().toExtend<SharedValue<number>>()
    expectTypeOf<SharedValue<number>>().toExtend<NativeStyleValue<number>>()
  })

  it('is taken by the style prop at a key and in transform, and a derived value too', () => {
    function Check() {
      const [left] = style.useStyleValue(0)
      const [width] = style.useStyleValue('50%')
      const derived = useDerivedValue(() => left.value + 1)
      return (
        <>
          <Thumb style={{ left, width }} />
          <Thumb style={[{ opacity: 1 }, false, { top: derived }]} />
          <Thumb style={{ transform: [{ translateX: left }, { scale: 2 }, { rotate: '5deg' }] }} />
          {/* @ts-expect-error a key the platform does not have is still an error */}
          <Thumb style={{ nothing: left }} />
          {/* @ts-expect-error a value of the wrong type is an error */}
          <Thumb style={{ opacity: 'wide' }} />
        </>
      )
    }
    expectTypeOf(Check).toBeFunction()
  })
})
