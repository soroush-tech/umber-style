// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { configure as configureWeb, getEngine, styled as styledWeb } from '@umber-style/react'
import { resetForTests as resetWeb } from '@umber-style/react/testing'
import { createDefaultStyle } from '@umber-style/react-native'
import { resetForTests as resetNative } from '@umber-style/react-native/testing'
import { dir, rtl } from './index'
import { Direction } from './react-native'

type Props = Record<string, unknown>

/** The one object that both configures receive. */
const SHARED = rtl()

afterEach(() => {
  resetWeb()
  resetNative()
})

/** A stand-in for a native component: it records the props it gets. */
function createStandIn() {
  const calls: Props[] = []
  const View = (props: Props) => {
    calls.push(props)
    return createElement('view', null, props.children as ReactNode)
  }
  return { View, calls }
}

const style = {
  marginLeft: 4,
  transform: [{ translateX: 8 }],
  shadowOffset: { width: 3, height: 1 },
  textShadowOffset: { width: 2, height: 1 },
  textAlign: 'left',
} as const

const flipped = {
  marginLeft: 4,
  transform: [{ translateX: -8 }],
  shadowOffset: { width: -3, height: 1 },
  textShadowOffset: { width: -2, height: 1 },
  textAlign: 'right',
}

/** A default style of React Native configured with `rtl(options)`, and a stand-in component. */
function setup(options?: Parameters<typeof rtl>[0]) {
  const native = createDefaultStyle()
  native.configure({ plugins: [rtl(options)] })
  const { View, calls } = createStandIn()
  return { ...native, View, calls }
}

/** The `textAlign` of the first style of each render. */
const aligns = (calls: Props[]) =>
  calls.map((call) => (call.style as { textAlign: string }[])[0].textAlign)

describe('rtl() on React Native', () => {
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
    const { View, calls } = createStandIn()
    const Box = native.styled(View)({ textAlign: 'left' } as const)
    render(
      <Direction dir="rtl">
        <Box />
      </Direction>
    )
    expect(aligns(calls)).toEqual(['right'])
  })

  it('leaves a component outside any Direction as it is written', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)(style)
    render(<Box />)
    expect(calls[0].style).toEqual([style])
  })

  it('flips only what the platform does not mirror under rtl, and leaves the layout alone', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)(style)
    render(
      <Direction dir="rtl">
        <Box />
      </Direction>
    )
    expect(calls[0].style).toEqual([flipped])
  })

  it('flips the styles that function styles return', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)(() => ({ textAlign: 'left' }) as const)
    render(
      <Direction dir="rtl">
        <Box />
      </Direction>
    )
    expect(calls[0].style).toEqual([{ textAlign: 'right' }])
  })

  it('takes the nearest Direction, nested ones included', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)({ textAlign: 'left' } as const)
    render(
      <Direction dir="rtl">
        <Box />
        <Direction dir="ltr">
          <Box />
          <Direction dir="rtl">
            <Box />
          </Direction>
        </Direction>
      </Direction>
    )
    expect(aligns(calls)).toEqual(['right', 'left', 'right'])
  })

  it('renders again with the other values when the dir of the Direction changes', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)({ textAlign: 'left' } as const)
    const tree = (value: 'ltr' | 'rtl') => (
      <Direction dir={value}>
        <Box />
      </Direction>
    )
    const { rerender } = render(tree('ltr'))
    rerender(tree('rtl'))
    rerender(tree('ltr'))
    expect(aligns(calls)).toEqual(['left', 'right', 'left'])
  })

  it('picks the side of dir() from the nearest Direction, never flipped, with one side or both', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)({
      marginTop: dir({ ltr: 2, rtl: 4 }),
      marginLeft: dir({ rtl: 6 }),
    })
    render(
      <>
        <Box />
        <Direction dir="rtl">
          <Box />
        </Direction>
      </>
    )
    expect(calls.map((call) => call.style)).toEqual([
      [{ marginTop: 2 }],
      [{ marginTop: 4, marginLeft: 6 }],
    ])
  })

  it('turns each kind off with its switch', () => {
    const { styled, View, calls } = setup({
      translateX: false,
      boxShadow: false,
      textShadow: false,
      textAlign: false,
    })
    const Box = styled(View)(style)
    render(
      <Direction dir="rtl">
        <Box />
      </Direction>
    )
    expect(calls[0].style).toEqual([style])
  })

  it('transforms what useStyle returns under a Direction', () => {
    const { useStyle, StyleSheet } = setup()
    const sheet = StyleSheet.create({ title: { textAlign: 'left' } })
    const seen: unknown[] = []
    const Probe = () => {
      seen.push(useStyle(sheet))
      return null
    }
    render(
      <Direction dir="rtl">
        <Probe />
      </Direction>
    )
    expect(seen).toEqual([{ title: { textAlign: 'right' } }])
  })

  it('gives the styles that docs/right-to-left.md shows for its example', () => {
    const { styled, View, calls } = setup()
    const Label = styled(View, { name: 'Label' })({
      marginLeft: 4,
      textAlign: 'left',
      transform: [{ translateX: 8 }],
      shadowOffset: { width: 3, height: 1 },
      marginTop: dir({ ltr: 2, rtl: 4 }),
    })
    render(
      <Direction dir="rtl">
        <Label />
        <Direction dir="ltr">
          <Label />
        </Direction>
      </Direction>
    )
    expect(calls.map((call) => call.style)).toEqual([
      [
        {
          marginLeft: 4,
          textAlign: 'right',
          transform: [{ translateX: -8 }],
          shadowOffset: { width: -3, height: 1 },
          marginTop: 4,
        },
      ],
      [
        {
          marginLeft: 4,
          textAlign: 'left',
          transform: [{ translateX: 8 }],
          shadowOffset: { width: 3, height: 1 },
          marginTop: 2,
        },
      ],
    ])
  })

  it('keeps its name, with the switches that differ', () => {
    expect(rtl().name).toBe('rtl')
    expect(rtl({ textAlign: false }).name).toBe('rtl:textAlign=false')
  })
})
