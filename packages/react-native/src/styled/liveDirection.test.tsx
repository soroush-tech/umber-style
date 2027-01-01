// `dir()` in the `style` prop, and a live value on a side of it.
import { act, render, renderHook } from '@testing-library/react'
import { createElement, useEffect, type ElementType } from 'react'
import * as library from 'react-native-reanimated'
import { useDerivedValue } from 'react-native-reanimated'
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
    'takes the side of the Direction, and no value of the prop is flipped (rtl(): %s)',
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
      const rest = { marginTop: 6, transform: [{ translateX: 8 }] }
      // With the plugin the key is the one that is on the left under rtl.
      expect(last(calls)).toEqual(plugin ? { marginEnd: 4, ...rest } : { marginLeft: 4, ...rest })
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
      const sides = plugin ? { end: 0, start: first } : { left: 0, right: first }
      expect(last(calls)).toEqual({ ...sides, top: second, width: second })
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
    renderIn(() => <Box style={{ left: keep(value) }} />)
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
      expect(last(calls)).toEqual(plugin ? { end: 0 } : { left: 0 })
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

/** `translateX` of `dir()` in an item of `transform`, with one side or both. */
const shifted = (values: { ltr?: number; rtl?: number }) => ({
  transform: [{ translateX: dir(values) }],
})

describe('dir() and keep() in an item of transform', () => {
  it.each([false, true])(
    'takes the side of the Direction in every place of a style (rtl(): %s)',
    (plugin) => {
      const { styled, useStyle, StyleSheet } = setup({ plugin })
      const sheet = StyleSheet.create({ box: shifted({ ltr: 1, rtl: -1 }) })
      const stand = [createStandIn(), createStandIn(), createStandIn(), createStandIn()]
      const Base = styled(stand[0].View)(shifted({ ltr: 2, rtl: -2 }))
      const Computed = styled(stand[1].View)(() => shifted({ ltr: 3, rtl: -3 }))
      const Part = styled(stand[2].View)({ '&[data-on]': shifted({ ltr: 4, rtl: -4 }) } as never)
      const Plain = styled(stand[3].View)({})
      function Entry() {
        return <Plain style={useStyle(sheet).box} />
      }
      const turn = renderIn(() => (
        <>
          <Base />
          <Computed />
          <Part data-on />
          <Entry />
        </>
      ))
      const read = () => stand.map((item) => last(item.calls))
      const at = (...values: number[]) => values.map((x) => ({ transform: [{ translateX: x }] }))
      expect(read()).toEqual(at(2, 3, 4, 1))
      turn('rtl')
      expect(read()).toEqual(at(-2, -3, -4, -1))
      turn('ltr')
      expect(read()).toEqual(at(2, 3, 4, 1))
    }
  )

  it.each([false, true])(
    'takes it in the style prop, in an object and in nested lists (rtl(): %s)',
    (plugin) => {
      const { styled } = setup({ plugin })
      const { View, calls } = createStandIn()
      const Box = styled(View)({})
      const style: StyleProp = [
        [{ transform: [{ translateX: dir({ ltr: 8, rtl: -8 }) }, { translateY: keep(2) }] }],
      ]
      const turn = renderIn(() => <Box style={style} />)
      expect(last(calls)).toEqual({ transform: [{ translateX: 8 }, { translateY: 2 }] })
      turn('rtl')
      expect(last(calls)).toEqual({ transform: [{ translateX: -8 }, { translateY: 2 }] })
    }
  )

  it('flips the other items of the list, and not the value of keep()', () => {
    const { styled } = setup({ plugin: true })
    const { View, calls } = createStandIn()
    const Box = styled(View)({
      transform: [{ translateX: keep(1) }, { translateX: 2 }],
    })
    const turn = renderIn(() => <Box />)
    turn('rtl')
    expect(last(calls)).toEqual({ transform: [{ translateX: 1 }, { translateX: -2 }] })
  })

  it('leaves out the transform of a direction with no side', () => {
    const { styled } = setup()
    const { View, calls } = createStandIn()
    const Box = styled(View)(shifted({ rtl: 6 }))
    const turn = renderIn(() => <Box />)
    expect(last(calls)).toEqual({})
    turn('rtl')
    expect(last(calls)).toEqual({ transform: [{ translateX: 6 }] })
  })

  it('does not read the direction for a list with no marked value', () => {
    const { styled } = setup()
    const { View, calls } = createStandIn()
    const Box = styled(View)({})
    const style = { transform: [{ translateX: 8 }] }
    // The same element both times: only a component that reads the direction renders again.
    const box = <Box style={style} />
    const turn = renderIn(() => box)
    turn('rtl')
    expect(calls).toHaveLength(1)
    expect((calls[0].style as unknown[]).at(-1)).toBe(style)
  })

  it.each([false, true])(
    'follows a live value on a side, and keeps the element (rtl(): %s)',
    (plugin) => {
      const { styled, useStyleValue } = setup({ plugin })
      const { View, calls, mounts } = createStandIn()
      const Box = styled(View)({})
      const [value, set] = renderHook(() => useStyleValue(10)).result.current as Pair
      const turn = renderIn(() => (
        <Box style={{ transform: [{ translateX: dir({ ltr: 0, rtl: value }) }] }} />
      ))
      expect(last(calls)).toEqual({ transform: [{ translateX: 0 }] })
      expect(calls.at(-1)?.isAnimatedForm).toBe(true)
      turn('rtl')
      expect(last(calls)).toEqual({ transform: [{ translateX: value }] })
      act(() => set(30))
      turn('ltr')
      expect(calls.at(-1)?.isAnimatedForm).toBe(true)
      expect(mounts).toHaveBeenCalledTimes(1)
    }
  )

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
        return <Box style={{ transform: [{ translateX: dir({ ltr: value, rtl: 0 }) }] }} />
      }
      const turn = renderIn(() => <Slider />)
      expect(last(calls)).toEqual({ transform: [{ translateX: 10 }] })
      act(() => set(30))
      expect(last(calls)).toEqual({ transform: [{ translateX: 30 }] })
      turn('rtl')
      expect(last(calls)).toEqual({ transform: [{ translateX: 0 }] })
    }
  )
})

describe('the types of dir() and keep() in a transform', () => {
  it('take a translate list and a kept list, and no list given to dir()', () => {
    const { styled } = setup()
    const { View, calls } = createStandIn()
    const Box = styled(View)({ transform: [{ translate: [dir({ ltr: 8, rtl: -8 }), 0] }] })
    const Kept = styled(View)({ transform: keep([{ translateX: dir({ ltr: 1, rtl: 2 }) }]) })
    // @ts-expect-error a side of dir() is a string, a number or a live value, never a list
    const list = () => dir({ ltr: [{ translateX: 8 }] })
    expect(list).not.toThrow()
    const turn = renderIn(() => (
      <>
        <Box />
        <Kept />
      </>
    ))
    turn('rtl')
    expect(calls.slice(-2).map((call) => call.style)).toEqual([
      [{ transform: [{ translate: [-8, 0] }] }],
      [{ transform: [{ translateX: 2 }] }],
    ])
  })
})

describe('the example of dir.docs.md with a live translateX', () => {
  it('mirrors it with a derived value', () => {
    const { styled, useStyleValue } = setup({ plugin: true })
    const { View, calls } = createStandIn()
    // ex dir live translate
    const Dot = styled(View)({ width: 8, height: 8 })

    function Progress() {
      const [x] = useStyleValue(40)
      const mirrored = useDerivedValue(() => 0 - x.value)
      return <Dot style={{ transform: [{ translateX: dir({ ltr: x, rtl: mirrored }) }] }} />
    }
    // end

    const read = () =>
      (last(calls).transform as { translateX: { value: number } }[])[0].translateX.value
    const turn = renderIn(() => <Progress />)
    expect(read()).toBe(40)
    turn('rtl')
    expect(read()).toBe(-40)
  })
})

describe('a live value in a list of keep()', () => {
  it.each([false, true])(
    'gives the element the value itself in both directions, and keeps the element (rtl(): %s)',
    (plugin) => {
      const { styled, useStyleValue } = setup({ plugin })
      const { View, calls, mounts } = createStandIn()
      const Box = styled(View)({})
      const { result } = renderHook(() => [useStyleValue(10), useStyleValue(20)])
      const [[first, setFirst], [second]] = result.current as Pair[]
      const turn = renderIn(() => (
        <Box
          style={{
            transform: keep([
              { translateX: first },
              { translateY: dir({ ltr: second, rtl: 4 }) },
              { scaleX: 2 },
            ]),
          }}
        />
      ))
      const ltr = { transform: [{ translateX: first }, { translateY: second }, { scaleX: 2 }] }
      expect(last(calls)).toEqual(ltr)
      expect((last(calls).transform as { translateX: unknown }[])[0].translateX).toBe(first)
      expect(calls.at(-1)?.isAnimatedForm).toBe(true)
      const renders = calls.length
      act(() => setFirst(30))
      expect(first.get()).toBe(30)
      expect(calls).toHaveLength(renders)
      turn('rtl')
      expect(last(calls)).toEqual({
        transform: [{ translateX: first }, { translateY: 4 }, { scaleX: 2 }],
      })
      turn('ltr')
      expect(last(calls)).toEqual(ltr)
      expect(mounts).toHaveBeenCalledTimes(1)
    }
  )

  it('is found on a side of dir() alone, and in a nested list of the prop', () => {
    const { styled, useStyleValue } = setup()
    const { View, calls } = createStandIn()
    const Box = styled(View)({})
    const [value] = renderHook(() => useStyleValue(10)).result.current as Pair
    const turn = renderIn(() => (
      <Box style={[[{ transform: keep([{ translateX: dir({ ltr: 0, rtl: value }) }]) }]]} />
    ))
    expect(last(calls)).toEqual({ transform: [{ translateX: 0 }] })
    expect(calls.at(-1)?.isAnimatedForm).toBe(true)
    turn('rtl')
    expect(last(calls)).toEqual({ transform: [{ translateX: value }] })
  })

  it('renders the plain form for a list with no live value', () => {
    const { styled } = setup()
    const { View, calls } = createStandIn()
    const Box = styled(View)({})
    renderIn(() => <Box style={{ transform: keep([{ translateX: 8 }]) }} />)
    expect(last(calls)).toEqual({ transform: [{ translateX: 8 }] })
    expect(calls.at(-1)?.isAnimatedForm).toBeUndefined()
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
        return <Box style={{ transform: keep([{ translateX: value }]) }} />
      }
      const turn = renderIn(() => <Slider />)
      expect(last(calls)).toEqual({ transform: [{ translateX: 10 }] })
      act(() => set(30))
      expect(last(calls)).toEqual({ transform: [{ translateX: 30 }] })
      turn('rtl')
      expect(last(calls)).toEqual({ transform: [{ translateX: 30 }] })
    }
  )
})

describe('the example of keep.docs.md with a live translateX', () => {
  it('follows it, and does not flip it', () => {
    const { styled, useStyleValue } = setup({ plugin: true })
    const { View, calls } = createStandIn()
    // ex keep live translate
    const Indicator = styled(View)({ width: 100, height: 2 })

    function TabIndicator() {
      const [shift] = useStyleValue(40)
      return <Indicator style={{ transform: keep([{ translateX: shift }, { scaleX: 2 }]) }} />
    }
    // end

    const read = () =>
      (last(calls).transform as { translateX: { value: number } }[])[0].translateX.value
    const turn = renderIn(() => <TabIndicator />)
    expect(read()).toBe(40)
    turn('rtl')
    expect(read()).toBe(40)
  })
})
