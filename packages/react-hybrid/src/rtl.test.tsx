import { render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { dir, keep, rtl } from '@umber-style/rtl'
import type { SharedStyleObject, SharedStyleValue } from '@umber-style/react-hybrid'
import { animated } from '@umber-style/react-native/animated'
import { configure as configureWeb, getEngine, styled as styledWeb } from './index'
import { createDefaultStyle, createStyle, Direction } from '@umber-style/react-native'
import { resetForTests } from './testing'

/** The one object that both configures receive. */
const SHARED = rtl()

afterEach(() => resetForTests())

describe('the one rtl() object of the root of @umber-style/rtl', () => {
  it('is accepted by configure of the web, and writes the web rules', () => {
    configureWeb({ prefix: 'one', plugins: [SHARED] })
    const Web = styledWeb('p', { name: 'Web' })({ marginLeft: 8 })
    const { container } = render(<Web />)
    const className = (container.firstElementChild as HTMLElement).className
    expect(getEngine().cache.getRules(className).join('')).toContain('margin-right:8px')
  })

  it('is accepted by configure of React Native: the very same object', () => {
    const native = createDefaultStyle()
    native.configure({ plugins: [SHARED] })
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('view', null, props.children as ReactNode)
    }
    const Box = native.styled(View)({ transform: [{ translateX: 8 }] })
    render(
      <Direction dir="rtl">
        <Box />
      </Direction>
    )
    expect(calls.map((call) => call.style)).toEqual([[{ transform: [{ translateX: -8 }] }]])
  })
})

describe('a live value in dir() of one source', () => {
  /** A list and its stand-in host: it records the props it gets. */
  function createHost() {
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('view')
    }
    return { View, calls }
  }

  it('is typed as a value of a shared style, a number or a live value on either side', () => {
    const live = { get: () => 1 } as SharedStyleValue<number>
    const either = live as number | SharedStyleValue<number>
    const style: SharedStyleObject = {
      marginLeft: dir({ ltr: live, rtl: 0 }),
      marginRight: dir({ ltr: either, rtl: either }),
      top: dir({ rtl: live }),
    }
    expect(Object.keys(style)).toHaveLength(3)
  })

  it('gives the element the value of the side on React Native', () => {
    const native = createStyle({}, { animated })
    const { View, calls } = createHost()
    const Box = native.styled(View)({})
    const seen: { value?: unknown } = {}
    function Item() {
      const [value] = native.useStyleValue(8)
      seen.value = value
      return <Box style={{ marginLeft: dir({ ltr: value, rtl: 0 }) }} />
    }
    const tree = (direction: 'ltr' | 'rtl') => (
      <Direction dir={direction}>
        <Item />
      </Direction>
    )
    const { rerender } = render(tree('ltr'))
    expect(calls.at(-1)?.style).toEqual([{}, { marginLeft: seen.value }])
    rerender(tree('rtl'))
    expect(calls.at(-1)?.style).toEqual([{}, { marginLeft: 0 }])
  })
})

describe('dir() in a transform list of one source', () => {
  it('gives the element the value of the side on React Native', () => {
    const native = createStyle({})
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('view')
    }
    const style: SharedStyleObject = {
      native: { transform: [{ translateX: dir({ ltr: 8, rtl: -8 }) }] },
    }
    const Box = native.styled(View)(style as never)
    const tree = (direction: 'ltr' | 'rtl') => (
      <Direction dir={direction}>
        <Box />
      </Direction>
    )
    const { rerender } = render(tree('ltr'))
    expect(calls.at(-1)?.style).toEqual([{ transform: [{ translateX: 8 }] }])
    rerender(tree('rtl'))
    expect(calls.at(-1)?.style).toEqual([{ transform: [{ translateX: -8 }] }])
  })
})

describe('keep() of a live value in one source', () => {
  it('is typed as a value of a shared style and of a transform of its native part', () => {
    const live = { get: () => 1 } as SharedStyleValue<number>
    const styles: SharedStyleObject[] = [
      { marginLeft: keep(live) },
      { native: { transform: keep([{ translateX: 8 }, { scaleX: 2 }]) } },
    ]
    expect(styles).toHaveLength(2)
  })

  it('gives the element the value in both directions on React Native', () => {
    const native = createStyle({}, { animated })
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('view')
    }
    const Box = native.styled(View)({})
    const seen: { value?: unknown } = {}
    function Item() {
      const [value] = native.useStyleValue(8)
      seen.value = value
      return <Box style={{ transform: keep([{ translateX: value }, { scaleX: 2 }]) }} />
    }
    const tree = (direction: 'ltr' | 'rtl') => (
      <Direction dir={direction}>
        <Item />
      </Direction>
    )
    const { rerender } = render(tree('ltr'))
    const expected = [{}, { transform: [{ translateX: seen.value }, { scaleX: 2 }] }]
    expect(calls.at(-1)?.style).toEqual(expected)
    rerender(tree('rtl'))
    expect(calls.at(-1)?.style).toEqual(expected)
  })
})
