import { act, render, screen } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { markValue, state } from '@umber-style/core'
import { dir, keep, rtl } from '@umber-style/rtl'
import { platform } from '../vitest.react-native'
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
  marginStart: 4,
  transform: [{ translateX: -8 }],
  shadowOffset: { width: -3, height: 1 },
  textShadowOffset: { width: -2, height: 1 },
  // The platform swaps it for a `Text`.
  textAlign: 'left',
}

/** A default style of React Native configured with `rtl(options)`, and a stand-in component. */
function setup(options?: Parameters<typeof rtl>[0]) {
  const native = createDefaultStyle()
  native.configure({ plugins: [rtl(options)] })
  const { View, calls } = createStandIn()
  return { ...native, View, calls }
}

const SHIFTED = { transform: [{ translateX: 8 }] } as const

/** The `translateX` of the first style of each render. */
const shifts = (calls: Props[]) =>
  calls.map((call) => (call.style as (typeof SHIFTED)[])[0].transform[0].translateX)

describe('rtl() on React Native', () => {
  it('leaves a component outside any Direction as it is written', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)(style)
    render(<Box />)
    expect(calls[0].style).toEqual([style])
  })

  it('mirrors the sides and flips what the platform does not mirror under rtl', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)(style)
    render(
      <Direction dir="rtl">
        <Box />
      </Direction>
    )
    expect(calls[0].style).toEqual([flipped])
  })

  it('leaves a transform list of keep() as it is under rtl, while a plain one is flipped', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)({
      transform: keep([{ translateX: 8 }, { scaleX: 2 }]),
      marginLeft: 4,
    })
    const Plain = styled(View)({ transform: [{ translateX: 8 }] })
    render(
      <Direction dir="rtl">
        <Box />
        <Plain />
      </Direction>
    )
    expect(calls.map((call) => call.style)).toEqual([
      [{ transform: [{ translateX: 8 }, { scaleX: 2 }], marginStart: 4 }],
      [{ transform: [{ translateX: -8 }] }],
    ])
  })

  it('flips the styles that function styles return', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)(() => SHIFTED)
    render(
      <Direction dir="rtl">
        <Box />
      </Direction>
    )
    expect(calls[0].style).toEqual([{ transform: [{ translateX: -8 }] }])
  })

  it('takes the nearest Direction, nested ones included', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)(SHIFTED)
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
    expect(shifts(calls)).toEqual([-8, 8, -8])
  })

  it('renders again with the other values when the dir of the Direction changes', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)(SHIFTED)
    const tree = (value: 'ltr' | 'rtl') => (
      <Direction dir={value}>
        <Box />
      </Direction>
    )
    const { rerender } = render(tree('ltr'))
    rerender(tree('rtl'))
    rerender(tree('ltr'))
    expect(shifts(calls)).toEqual([8, -8, 8])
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
      [{ marginTop: 4, marginEnd: 6 }],
    ])
  })

  it('turns each kind off with its switch', () => {
    const { styled, View, calls } = setup({
      margin: false,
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
    const sheet = StyleSheet.create({ title: { textAlign: keep('left'), ...SHIFTED } })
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
    // Made for a `Text`, which the platform swaps to the left.
    expect(seen).toEqual([{ title: { textAlign: 'right', transform: [{ translateX: -8 }] } }])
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
          marginStart: 4,
          textAlign: 'left',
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

  it('mirrors the sides of the style prop, so that it wins over the styles of the component', () => {
    const { styled, View, calls } = setup()
    const Box = styled(View)({ marginLeft: 4, left: keep(1) })
    render(
      <Direction dir="rtl">
        <Box style={[{ marginLeft: 8 }, [{ left: keep(2), ...SHIFTED, boxShadow: '3px 0 red' }]]} />
      </Direction>
    )
    expect(Object.assign({}, ...(calls[0].style as object[]))).toEqual({
      marginStart: 8,
      end: 2,
      transform: [{ translateX: 8 }],
      boxShadow: '3px 0 red',
    })
  })

  it('flips a style once where a component of the app gives it to a styled one', () => {
    const { styled, View, calls } = setup()
    const Inner = styled(View)({})
    const Card = ({ style: given }: { style?: object }) => <Inner style={given} />
    const Outer = styled(Card)({ marginLeft: 4, boxShadow: '3px 0 red', ...SHIFTED })
    render(
      <Direction dir="rtl">
        <Outer />
      </Direction>
    )
    expect(Object.assign({}, ...(calls[0].style as object[]).flat())).toEqual({
      marginStart: 4,
      boxShadow: '-3px 0 red',
      transform: [{ translateX: -8 }],
    })
  })

  it('mirrors what a function given as style returns, and keeps the direction of each instance on a press', () => {
    const { styled } = setup()
    const Button = styled(Pressable)({ marginLeft: 1, [state('pressed')]: { left: 2 } })
    render(
      <>
        <Direction dir="rtl">
          <Button testID="rtl" style={(() => ({ marginLeft: 3 })) as never} />
        </Direction>
        <Button testID="ltr" />
      </>
    )
    act(() => platform.pressable('rtl').pressIn())
    act(() => platform.pressable('ltr').pressIn())
    const read = (id: string) =>
      Object.assign({}, ...(platform.pressable(id).style as object[])) as object
    expect(read('rtl')).toEqual({ marginStart: 3, start: 2 })
    expect(read('ltr')).toEqual({ marginLeft: 1, left: 2 })
  })

  it('keeps its name, with the switches that differ', () => {
    expect(rtl().name).toBe('rtl')
    expect(rtl({ textAlign: false }).name).toBe('rtl:textAlign=false')
  })
})

/** The sides that the platform swaps for a `Text` under a right-to-left layout, and uses as written for a `TextInput`. */
const SWAPPED: Record<string, string> = { left: 'right', right: 'left' }

/** The side of the screen where the platform puts the text of the element `testID` under rtl, for the style list it was given. */
function readSide(testID: string, isInput = false): string | undefined {
  const list = JSON.parse(
    screen.getByTestId(testID).getAttribute('data-style') as string
  ) as Props[]
  const { textAlign } = Object.assign({}, ...list.flat(Infinity)) as { textAlign: string }
  return isInput ? textAlign : (SWAPPED[textAlign] ?? textAlign)
}

describe.each([
  ['with rtl()', () => setup()],
  ['with no plugin', () => createDefaultStyle()],
])('textAlign under rtl, where the platform puts the text, %s', (name, make) => {
  const hasPlugin = name === 'with rtl()'

  it.each([
    ['left', 'right'],
    ['right', 'left'],
    ['center', 'center'],
    ['start', 'start'],
  ] as const)('mirrors a Text with %s', (textAlign, side) => {
    const { styled } = make()
    const Label = styled(Text)({ textAlign })
    render(
      <Direction dir="rtl">
        <Label testID="label" />
      </Direction>
    )
    expect(readSide('label')).toBe(side)
  })

  it('puts the side of dir() and keep() where it is written, in the styles and in the style prop', () => {
    const { styled } = make()
    const Plain = styled(Text)({})
    const Kept = styled(Text)({ textAlign: keep('left') })
    const Sided = styled(Text)(() => ({ textAlign: dir({ ltr: 'left', rtl: 'left' }) }))
    render(
      <Direction dir="rtl">
        <Kept testID="kept" />
        <Sided testID="sided" />
        <Plain testID="prop" style={{ textAlign: keep('right') }} />
      </Direction>
    )
    expect(['kept', 'sided', 'prop'].map((id) => readSide(id))).toEqual(['left', 'left', 'right'])
  })

  it('writes the side itself for a TextInput, also one that as gives', () => {
    const { styled } = make()
    const Field = styled(TextInput)({ textAlign: 'left' })
    const Kept = styled(TextInput)({ textAlign: keep('left') })
    const Label = styled(Text)({ textAlign: keep('left') })
    render(
      <Direction dir="rtl">
        <Field testID="field" />
        <Kept testID="kept" style={{ textAlign: keep('right') }} />
        <Label testID="as" as={TextInput} />
        <Label testID="label" />
      </Direction>
    )
    expect(readSide('field', true)).toBe(hasPlugin ? 'right' : 'left')
    expect(readSide('kept', true)).toBe('right')
    expect(readSide('as', true)).toBe('left')
    expect(readSide('label')).toBe('left')
  })

  it('mirrors a Text that takes its alignment from the component around it', () => {
    const { styled } = make()
    const Box = styled(View)({ textAlign: 'left' } as never)
    const KeptBox = styled(View)({ textAlign: keep('left') } as never)
    const Label = styled(Text)({ padding: 1 })
    render(
      <Direction dir="rtl">
        <Box>
          <Label testID="mirrored" />
        </Box>
        <KeptBox>
          <Label testID="kept" />
        </KeptBox>
      </Direction>
    )
    expect(readSide('mirrored')).toBe('right')
    expect(readSide('kept')).toBe('left')
  })
})

describe('dir() and keep() on React Native with no plugin', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('picks the side of dir() from the nearest Direction, left to right with none, and reports nothing', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { styled } = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Box = styled(View, { name: 'Box' })({
      marginTop: dir({ ltr: 2, rtl: 4 }),
      marginLeft: dir({ rtl: 6 }),
      padding: 1,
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
      [{ marginTop: 2, padding: 1 }],
      [{ marginTop: 4, marginLeft: 6, padding: 1 }],
    ])
    expect(error).not.toHaveBeenCalled()
  })

  it('follows the Direction when it changes', () => {
    const { styled } = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Box = styled(View)({ marginTop: dir({ ltr: 2, rtl: 4 }) })
    const tree = (value: 'ltr' | 'rtl') => (
      <Direction dir={value}>
        <Box />
      </Direction>
    )
    const { rerender } = render(tree('ltr'))
    rerender(tree('rtl'))
    expect(calls.map((call) => call.style)).toEqual([[{ marginTop: 2 }], [{ marginTop: 4 }]])
  })

  it('resolves it in a part of the style, and in the result of a function style', () => {
    const { styled } = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Part = styled(View)({ native: { marginTop: dir({ ltr: 2, rtl: 4 }) } } as never)
    const Dynamic = styled(View)(() => ({ marginTop: dir({ ltr: 2, rtl: 4 }) }))
    const Plain = styled(View)(() => ({ marginTop: 1 }))
    render(
      <Direction dir="rtl">
        <Part />
        <Dynamic />
        <Plain />
      </Direction>
    )
    render(<Dynamic />)
    expect(calls.map((call) => call.style)).toEqual([
      [{ marginTop: 4 }],
      [{ marginTop: 4 }],
      [{ marginTop: 1 }],
      [{ marginTop: 2 }],
    ])
  })

  it('gives the value of keep() as it is, in both directions', () => {
    const { styled } = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Box = styled(View)({ left: keep(0), textAlign: keep('left'), top: 1 })
    render(
      <>
        <Box />
        <Direction dir="rtl">
          <Box />
        </Direction>
      </>
    )
    // The platform swaps the alignment under rtl, so the other side is what ends on the left.
    expect(calls.map((call) => call.style)).toEqual([
      [{ left: 0, textAlign: 'left', top: 1 }],
      [{ left: 0, textAlign: 'right', top: 1 }],
    ])
  })

  it('resolves it in what useStyle returns, from an object sheet and from a function of the theme', () => {
    const { useStyle, StyleSheet } = createDefaultStyle()
    const sheet = StyleSheet.create({
      title: { marginTop: dir({ ltr: 2, rtl: 4 }), left: keep(1) },
      plain: { padding: 1 },
    })
    const themed = StyleSheet.create(() => ({ title: { marginTop: dir({ ltr: 2, rtl: 4 }) } }))
    const plainSheet = StyleSheet.create({ plain: { padding: 1 } })
    const seen: unknown[] = []
    const Probe = () => {
      seen.push(useStyle(sheet), useStyle(themed), useStyle(plainSheet))
      return null
    }
    const { rerender } = render(
      <Direction dir="rtl">
        <Probe />
      </Direction>
    )
    rerender(
      <Direction dir="rtl">
        <Probe />
      </Direction>
    )
    expect(seen.slice(0, 3)).toEqual([
      { title: { marginTop: 4, left: 1 }, plain: { padding: 1 } },
      { title: { marginTop: 4 } },
      { plain: { padding: 1 } },
    ])
  })

  it('leaves out a marked value that nothing resolves, and reports it once with console.error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { styled } = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Box = styled(View, { name: 'Box' })({
      marginTop: markValue('other', { a: 1 }) as never,
      padding: 1,
    })
    const { rerender } = render(<Box />)
    rerender(<Box />)
    expect(calls.map((call) => call.style)).toEqual([[{ padding: 1 }], [{ padding: 1 }]])
    expect(error.mock.calls).toEqual([
      [
        '@umber-style/react-native: Box: "marginTop" is a "other" value that no plugin reads, so it is left out of the style. No plugin in configure({ plugins }) reads it.',
      ],
    ])
  })

  it('reads the same with rtl(), and reports nothing', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const read = setup()
    const Read = read.styled(read.View)({ marginTop: dir({ ltr: 2, rtl: 4 }), left: keep(0) })
    render(<Read />)
    render(
      <Direction dir="rtl">
        <Read />
      </Direction>
    )
    expect(read.calls.map((call) => call.style)).toEqual([
      [{ marginTop: 2, left: 0 }],
      [{ marginTop: 4, end: 0 }],
    ])
    expect(error).not.toHaveBeenCalled()
  })
})
