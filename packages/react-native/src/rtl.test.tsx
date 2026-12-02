import { render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { markValue } from '@umber-style/core'
import { dir, rtl } from '@umber-style/rtl'
import { createDefaultStyle } from './style/defaultStyle'
import { Direction } from './styled'

type Props = Record<string, unknown>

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

describe('dir() on React Native with no plugin that reads it', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('leaves it out of a styled component and reports it once with console.error, naming the key and the mark', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { styled } = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Box = styled(View, { name: 'Box' })({
      marginTop: dir({ ltr: 2, rtl: 4 }),
      padding: 1,
    })
    const { rerender } = render(<Box />)
    rerender(<Box />)
    expect(calls.map((call) => call.style)).toEqual([[{ padding: 1 }], [{ padding: 1 }]])
    expect(error.mock.calls).toEqual([
      [
        '@umber-style/react-native: Box: "marginTop" is a "dir" value that no plugin reads, so it is left out of the style. dir() is read by the plugin rtl() of @umber-style/rtl: add it to configure({ plugins }).',
      ],
    ])
  })

  it('leaves it out of what useStyle returns, and says what an unknown mark needs', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { useStyle, StyleSheet } = createDefaultStyle()
    const sheet = StyleSheet.create({
      title: { marginTop: dir({ ltr: 2 }), top: markValue('other', { a: 1 }) as never },
      plain: { padding: 1 },
    })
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
    expect(seen).toEqual([{ title: {}, plain: { padding: 1 } }])
    expect(error.mock.calls.map((call) => String(call[0]).includes('"other"'))).toEqual([
      false,
      true,
    ])
    expect(String(error.mock.calls[1][0])).toContain(
      'No plugin in configure({ plugins }) reads it.'
    )
  })

  it('reports nothing with rtl(), which reads it', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const read = setup()
    const Read = read.styled(read.View)({ marginTop: dir({ ltr: 2, rtl: 4 }) })
    render(<Read />)
    expect(read.calls[0].style).toEqual([{ marginTop: 2 }])
    expect(error).not.toHaveBeenCalled()
  })

  it('reports nothing in production, and still leaves it out', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.stubEnv('NODE_ENV', 'production')
    const { styled } = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Quiet = styled(View, { name: 'Quiet' })({ marginBottom: dir({ ltr: 2 }) })
    render(<Quiet />)
    expect(calls[0].style).toEqual([{}])
    expect(error).not.toHaveBeenCalled()
  })
})
