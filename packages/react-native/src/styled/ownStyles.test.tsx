import { act, render } from '@testing-library/react'
import { createElement, type ElementType } from 'react'
import { Pressable, StyleSheet as platformSheet } from 'react-native'
import { at, em, state } from '@umber-style/core'
import { platform } from '../../vitest.react-native'
import { createStyle } from '../style'

type Props = Record<string, unknown>

const theme = { palette: { primary: '#0000ff' } }
const dark = { palette: { primary: '#8888ff' } }
const wide: string = '@media (min-width: 600px)'
const wider: string = '@media (min-width: 900px)'

const { styled, ThemeProvider, when: makeWhen, whenScheme } = createStyle(theme)
const when = makeWhen(dark)
const scheme = whenScheme('dark')

const pressed = (block: object) => ({ ...at(state('pressed'), block as never) })
const hovered = (block: object) => ({ ...at(state('hovered'), block as never) })
const disabled = (block: object) => ({ ...at(state('disabled'), block as never) })
const media = (opacity: number) => ({ [wide]: { opacity } })
const theming = (opacity: number) => ({ [when]: { opacity } })

/** A host that records what it is given. */
function createHost() {
  const calls: Props[] = []
  const Host = (received: Props) => {
    calls.push(received)
    return createElement('view')
  }
  return { Host, calls }
}

/** The `style` of `Box` under a dark provider, with `props`, merged as the platform merges a list. */
function read(Box: ElementType, calls: Props[], props: Props = {}): Props {
  const view = render(
    <ThemeProvider theme={dark} colorScheme="dark">
      <Box pressed hovered {...props} />
    </ThemeProvider>
  )
  view.unmount()
  return Object.assign({}, ...[calls.at(-1)?.style].flat(Infinity))
}

/** The ways to write the same styles of one component. */
const ways: readonly [string, (host: ElementType, styles: object[]) => ElementType][] = [
  ['several styles', (host, styles) => styled(host)(...(styles as never[]))],
  [
    'function styles',
    (host, styles) => styled(host)(...(styles.map((style) => () => style) as never[])),
  ],
  [
    'an object and then functions',
    (host, [first, ...rest]) =>
      styled(host)(first as never, ...(rest.map((style) => () => style) as never[])),
  ],
  [
    'components over each other',
    (host, styles) =>
      styles.reduce<ElementType>((under, style) => styled(under)(style as never), host),
  ],
  ['one object', (host, styles) => styled(host)(Object.assign({}, ...styles) as never)],
]

beforeEach(() => act(() => platform.resize(1000, 600)))
afterEach(() => {
  platform.resize(400, 800)
  platform.forgetPressables()
})

// Each expected value is what Chromium computes for the same styles on the web binding (`webOrder.test.tsx`).
describe('the styles of a component, in the order of the web', () => {
  const block = { opacity: 0.5 }

  describe.each(ways)('written as %s', (_way, make) => {
    it.each([
      ['pressed', pressed(block), {}],
      ['hovered', hovered(block), {}],
      ['disabled', disabled(block), { disabled: true }],
      ['a media block', { [wide]: block }, {}],
      ['a theme condition', { [when]: block }, {}],
      ['a scheme condition', { [scheme]: block }, {}],
    ])('lets %s win over a later plain value', (_name, part, props) => {
      // One object writes each key once: the part and the plain value, in either order of writing.
      for (const styles of [
        [part, { opacity: 0.75 }],
        [{ opacity: 0.75 }, part],
      ]) {
        const { Host, calls } = createHost()
        expect(read(make(Host, styles), calls, props).opacity).toBe(0.5)
      }
    })

    it.each([
      ['a state over a later media block', [pressed(block), media(0.25)], 0.5],
      ['a later state over a media block', [media(0.5), pressed({ opacity: 0.25 })], 0.25],
      ['the later of two states', [hovered(block), pressed({ opacity: 0.25 })], 0.25],
      ['the later of two states, reversed', [pressed(block), hovered({ opacity: 0.25 })], 0.25],
      ['a state over a later condition', [pressed(block), theming(0.25)], 0.5],
      ['a condition over a later media block', [theming(0.5), media(0.25)], 0.5],
      ['a later condition over a media block', [media(0.5), theming(0.25)], 0.25],
      ['the wider media block', [{ [wider]: { opacity: 0.1 } }, media(0.2)], 0.1],
    ])('gives %s', (_name, styles, opacity) => {
      const { Host, calls } = createHost()
      expect(read(make(Host, styles), calls).opacity).toBe(opacity)
    })
  })

  it('lets a state of the inner component win over a plain value of the one over it, on a press', () => {
    const Inner = styled(Pressable)(pressed({ opacity: 0.5 }) as never)
    const Button = styled(Inner)({ opacity: 1 })
    render(<Button testID="save" />)
    const record = platform.pressable('save')
    const opacity = () => Object.assign({}, ...[record.style].flat(Infinity)).opacity
    expect(opacity()).toBe(1)
    act(() => record.pressIn())
    expect(opacity()).toBe(0.5)
    act(() => record.pressOut())
    expect(opacity()).toBe(1)
  })

  it('passes over a function style that gives nothing', () => {
    const { Host, calls } = createHost()
    const Box = styled(Host)(pressed({ opacity: 0.5 }) as never, () => false as never, {
      opacity: 1,
    } as never)
    expect(read(Box, calls).opacity).toBe(0.5)
  })

  it('keeps the style prop over the styles of the component', () => {
    const { Host, calls } = createHost()
    const Box = styled(Host)(pressed({ opacity: 0.5 }) as never, { opacity: 1 })
    expect(read(Box, calls, { style: { opacity: 0.9 } }).opacity).toBe(0.9)
  })

  it('gives the same objects for the same render, and follows the window', () => {
    const { Host, calls } = createHost()
    const Box = styled(Host)({ [wide]: { opacity: 0.5 } } as never, { opacity: 1, flex: 1 })
    const view = render(<Box />)
    view.rerender(<Box />)
    expect((calls[1].style as object[])[0]).toBe((calls[0].style as object[])[0])
    act(() => platform.resize(400, 800))
    expect(Object.assign({}, ...(calls.at(-1)!.style as object[]))).toEqual({
      opacity: 1,
      flex: 1,
    })
    view.unmount()
  })

  it('gives the platform the styles it gave where no part is out of its place', () => {
    const create = vi.spyOn(platformSheet, 'create')
    const { Host, calls } = createHost()
    const plain = { opacity: 1, flex: 1 }
    const Box = styled(Host)(plain, { padding: 2 }, pressed({ opacity: 0.5 }) as never)
    const registered = create.mock.results.map(({ value }) => Object.values(value as object)).flat()
    const view = render(<Box />)
    const list = calls.at(-1)?.style as object[]
    expect(registered).toContain(list[0])
    expect(registered).toContain(list[1])
    expect(list).toEqual([plain, { padding: 2 }, {}])
    view.unmount()
    create.mockRestore()
  })

  it('lets a shorthand of a state cover a later longhand', () => {
    const { Host, calls } = createHost()
    const Box = styled(Host)(pressed({ margin: 1 }) as never, { marginLeft: 2, flex: 1 })
    expect(read(Box, calls)).toEqual({ margin: 1, flex: 1 })
  })

  it('reads an em of a part that is put after a later plain value', () => {
    const { Host, calls } = createHost()
    const Box = styled(Host)(
      pressed({ padding: em(2) }) as never,
      { fontSize: 10, padding: 1 } as never
    )
    expect(read(Box, calls).padding).toBe(20)
  })
})
