// `dir()` in the `style` prop, and a live value on a side of it.
import { act, render, renderHook } from '@testing-library/react'
import { createElement, useEffect, type ElementType } from 'react'
import * as library from 'react-native-reanimated'
import { Pressable } from 'react-native'
import { state } from '@umber-style/core'
import { dir, keep, rtl } from '@umber-style/rtl'
import { platform } from '../../vitest.react-native'
import { animated } from '../animated'
import { createDefaultStyle } from '../style'
import type { NativeStyleValue, StyleProp } from '../types'
import { Direction } from './Direction'

// The library's official mock (see vitest.config.ts) gives a component back as its animated form; here the
// animated form is a component of its own, as the library's is, so a change of form mounts the element again.
vi.mock('react-native-reanimated', async (importOriginal) => {
  const mock = await importOriginal<typeof library>()
  const { createElement } = await import('react')
  const wrap = (component: ElementType) => (props: object) =>
    createElement(component, { ...props, isAnimatedForm: true })
  return { ...mock, createAnimatedComponent: vi.fn(wrap) }
})

type Props = Record<string, unknown>
type Pair = [NativeStyleValue<number>, NativeStyleValue<number>['set']]

/** A stand-in for a native component: it records the props it gets and how often it mounted. */
function createStandIn() {
  const calls: Props[] = []
  const mounts = vi.fn()
  const View = (props: Props) => {
    calls.push(props)
    useEffect(() => mounts(), [])
    return createElement('view')
  }
  return { View, calls, mounts }
}

function setup(options: { entry?: boolean; plugin?: boolean } = {}) {
  const { entry = true, plugin = false } = options
  const native = createDefaultStyle()
  native.configure({
    ...(entry ? { animated } : {}),
    ...(plugin ? { plugins: [rtl()] } : {}),
  })
  return native
}

/** `element` under a `Direction`, and what changes the direction of it. */
function renderIn(element: () => ReturnType<typeof createElement>) {
  const tree = (value: 'ltr' | 'rtl') => <Direction dir={value}>{element()}</Direction>
  const { rerender } = render(tree('ltr'))
  return (value: 'ltr' | 'rtl') => rerender(tree(value))
}

/** The last style a stand-in was given, its items merged. */
const last = (calls: Props[]) =>
  Object.assign({}, ...(calls.at(-1)?.style as object[])) as Record<string, unknown>

afterEach(() => {
  platform.forgetPressables()
  vi.restoreAllMocks()
})

describe('dir() in the style prop', () => {
  it.each([false, true])(
    'takes the side of the Direction, and the prop is not flipped (rtl(): %s)',
    (plugin) => {
      const { styled } = setup({ plugin })
      const { View, calls } = createStandIn()
      const Box = styled(View)({})
      const style: StyleProp = [
        { marginLeft: dir({ ltr: 2, rtl: 4 }) },
        [{ marginTop: dir({ rtl: 6 }), transform: [{ translateX: 8 }] }],
      ]
      const turn = renderIn(() => <Box style={style} />)
      expect(last(calls)).toEqual({ marginLeft: 2, transform: [{ translateX: 8 }] })
      turn('rtl')
      expect(last(calls)).toEqual({ marginLeft: 4, marginTop: 6, transform: [{ translateX: 8 }] })
    }
  )

  it('takes it in a part of the prop and in a sheet entry given as it is', () => {
    const { styled, StyleSheet } = setup()
    const { View, calls } = createStandIn()
    const sheet = StyleSheet.create((() => ({ card: { top: dir({ ltr: 1, rtl: 2 }) } })) as never)
    const Box = styled(View)({})
    const turn = renderIn(() => (
      <Box
        data-on
        style={[
          (sheet as unknown as { card: never }).card,
          { '&[data-on]': { left: dir({ ltr: 3, rtl: 4 }) } } as never,
        ]}
      />
    ))
    expect(last(calls)).toEqual({ top: 1, left: 3 })
    turn('rtl')
    expect(last(calls)).toEqual({ top: 2, left: 4 })
  })

  it('takes it where the component keeps a press, and leaves a function style as it is', () => {
    const { styled } = setup()
    const Button = styled(Pressable)({ [state('pressed')]: { opacity: 0.5 } })
    const own = dir({ ltr: 5, rtl: 7 })
    const turn = renderIn(() => (
      <>
        <Button testID="list" style={{ marginLeft: dir({ ltr: 2, rtl: 4 }) }} />
        <Button testID="function" style={(() => ({ marginLeft: own })) as never} />
      </>
    ))
    const read = (id: string) => platform.pressable(id).style as object[]
    expect(read('list')).toEqual([{}, { marginLeft: 2 }])
    expect(read('function')).toEqual([{}, { marginLeft: own }])
    turn('rtl')
    expect(read('list')).toEqual([{}, { marginLeft: 4 }])
  })
})

describe('a live value on a side of dir()', () => {
  it.each([false, true])(
    'gives the element the value of the side, follows a set, and keeps the element (rtl(): %s)',
    (plugin) => {
      const { styled, useStyleValue } = setup({ plugin })
      const { View, calls, mounts } = createStandIn()
      const Box = styled(View)({})
      const { result } = renderHook(() => [useStyleValue(10), useStyleValue(20)])
      const [[first, setFirst], [second]] = result.current as Pair[]
      const turn = renderIn(() => (
        <Box
          style={{
            left: dir({ ltr: first, rtl: 0 }),
            right: dir({ ltr: 0, rtl: first }),
            top: dir({ ltr: first, rtl: second }),
            width: dir({ rtl: second }),
          }}
        />
      ))
      expect(last(calls)).toEqual({ left: first, right: 0, top: first })
      expect(calls.at(-1)?.isAnimatedForm).toBe(true)
      const renders = calls.length
      act(() => setFirst(30))
      expect((last(calls).left as typeof first).get()).toBe(30)
      expect(calls).toHaveLength(renders)
      turn('rtl')
      expect(last(calls)).toEqual({ left: 0, right: first, top: second, width: second })
      turn('ltr')
      expect(last(calls)).toEqual({ left: first, right: 0, top: first })
      expect(mounts).toHaveBeenCalledTimes(1)
    }
  )

  it('keeps the animated form while the side of the direction is a plain value', () => {
    const { styled, useStyleValue } = setup()
    const { View, calls, mounts } = createStandIn()
    const Box = styled(View)({})
    const [value] = renderHook(() => useStyleValue(10)).result.current as Pair
    const turn = renderIn(() => <Box style={{ left: dir({ ltr: 0, rtl: value }) }} />)
    expect(last(calls)).toEqual({ left: 0 })
    expect(calls.at(-1)?.isAnimatedForm).toBe(true)
    turn('rtl')
    expect(last(calls)).toEqual({ left: value })
    expect(calls.at(-1)?.isAnimatedForm).toBe(true)
    expect(mounts).toHaveBeenCalledTimes(1)
  })

  it('mounts the element again where a sheet entry of useStyle holds only the side picked', () => {
    const { styled, useStyle, useStyleValue, StyleSheet } = setup()
    const { View, mounts } = createStandIn()
    const Box = styled(View)({})
    const [value] = renderHook(() => useStyleValue(10)).result.current as Pair
    const sheet = StyleSheet.create({ box: { left: dir({ ltr: value as never, rtl: 0 }) } })
    function Item() {
      return <Box style={useStyle(sheet).box} />
    }
    const turn = renderIn(() => <Item />)
    turn('rtl')
    expect(mounts).toHaveBeenCalledTimes(2)
  })

  it('is followed by keep() too', () => {
    const { styled, useStyleValue } = setup()
    const { View, calls } = createStandIn()
    const Box = styled(View)({})
    const [value] = renderHook(() => useStyleValue(10)).result.current as Pair
    renderIn(() => <Box style={{ left: keep(value as unknown as number) }} />)
    expect(last(calls)).toEqual({ left: value })
  })

  it.each([false, true])(
    'is a number without the animated entry, rendered again on a set (rtl(): %s)',
    (plugin) => {
      const { styled, useStyleValue } = setup({ entry: false, plugin })
      const { View, calls } = createStandIn()
      const Box = styled(View)({})
      let set: Pair[1] = () => {}
      function Slider() {
        const [value, setValue] = useStyleValue(10)
        useEffect(() => {
          set = setValue
        })
        return <Box style={{ left: dir({ ltr: value, rtl: 0 }) }} />
      }
      const turn = renderIn(() => <Slider />)
      expect(last(calls)).toEqual({ left: 10 })
      act(() => set(30))
      expect(last(calls)).toEqual({ left: 30 })
      turn('rtl')
      expect(last(calls)).toEqual({ left: 0 })
    }
  )

  it('leaves a shared value given as the whole style unread', () => {
    const { styled } = setup()
    const { View, calls } = createStandIn()
    const Box = styled(View as ElementType)({})
    const reads = vi.fn()
    const value = {
      _isReanimatedSharedValue: true,
      get value() {
        reads()
        return 0
      },
    }
    renderIn(() => <Box style={value as never} />)
    expect((calls[0].style as unknown[]).at(-1)).toBe(value)
    expect(reads).not.toHaveBeenCalled()
  })
})
