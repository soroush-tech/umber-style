import { act, render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { Pressable } from 'react-native'
import { at, state } from '@umber-style/core'
import { platform } from '../../vitest.react-native'
import { createStyle } from '../style'

type Props = Record<string, unknown>

const theme = { palette: { primary: '#0000ff' } }
const dark = { palette: { primary: '#8888ff' } }
const wide: string = '@media (min-width: 600px)'
const wider: string = '@media (min-width: 900px)'
const landscape: string = '@media (orientation: landscape)'

const style = createStyle(theme)
const { styled, ThemeProvider, StyleSheet } = style
const when = style.when(dark)
const scheme = style.whenScheme('dark')

const pressed = (block: object) => ({ ...at(state('pressed'), block as never) })
const hovered = (block: object) => ({ ...at(state('hovered'), block as never) })
const disabled = (block: object) => ({ ...at(state('disabled'), block as never) })

/** The entries of the `style` of a `Host` under a dark provider, merged as the platform merges a list. */
function read(given: unknown, props: Props = {}, hasProvider = true): Props {
  const calls: Props[] = []
  const Host = (received: Props) => {
    calls.push(received)
    return createElement('view')
  }
  const Box = styled(Host)()
  const box = <Box pressed hovered {...props} style={given as never} />
  const tree: ReactNode = hasProvider ? (
    <ThemeProvider theme={dark} colorScheme="dark">
      {box}
    </ThemeProvider>
  ) : (
    box
  )
  const view = render(tree)
  view.unmount()
  return Object.assign({}, ...[calls.at(-1)?.style].flat(Infinity))
}

beforeEach(() => act(() => platform.resize(1000, 600)))
afterEach(() => {
  platform.resize(400, 800)
  platform.setColorScheme('light')
})

// Each expected value is what Chromium computes for the same list on the web binding.
describe('a list in the style prop, in the order of the web', () => {
  const block = { opacity: 0.5 }

  it.each([
    ['pressed', pressed(block), {}],
    ['hovered', hovered(block), {}],
    ['disabled', disabled(block), { disabled: true }],
    ['a media block', { [wide]: block }, {}],
    ['a theme condition', { [when]: block }, {}],
    ['a scheme condition', { [scheme]: block }, {}],
  ])('lets %s win over a later plain value', (_name, part, props) => {
    const sheet = StyleSheet.create({ part: part as never, plain: { opacity: 0.75 } })
    expect(read([part, { opacity: 0.75 }], props).opacity).toBe(0.5)
    expect(read([sheet.part, sheet.plain], props).opacity).toBe(0.5)
    expect(read([sheet.part, [false, { opacity: 0.75 }]], props).opacity).toBe(0.5)
    expect(read([{ opacity: 0.75 }, part], props).opacity).toBe(0.5)
  })

  const media = (opacity: number) => ({ [wide]: { opacity } })
  const theming = (opacity: number) => ({ [when]: { opacity } })

  it.each([
    ['a state over a later media block', [pressed(block), media(0.25)], 0.5],
    ['a later state over a media block', [media(0.5), pressed({ opacity: 0.25 })], 0.25],
    ['the later of two states', [hovered(block), pressed({ opacity: 0.25 })], 0.25],
    ['the later of two states, reversed', [pressed(block), hovered({ opacity: 0.25 })], 0.25],
    ['disabled over a later media block', [disabled(block), media(0.25)], 0.5],
    ['a state over a later condition', [pressed(block), theming(0.25)], 0.5],
    ['a later state over a condition', [theming(0.5), pressed({ opacity: 0.25 })], 0.25],
    ['a later condition over a media block', [media(0.5), theming(0.25)], 0.25],
    ['a condition over a later media block', [theming(0.5), media(0.25)], 0.5],
    ['the wider media block', [{ [wider]: { opacity: 0.1 } }, media(0.2)], 0.1],
    [
      'the block whose query came later, not the one written again',
      [media(0.1), { [landscape]: { opacity: 0.2 } }, media(0.3)],
      0.2,
    ],
    [
      'a state inside a media block that came later',
      [pressed({ opacity: 0.1 }), { [wide]: pressed({ opacity: 0.2 }) }],
      0.2,
    ],
    [
      'a later state over one inside a media block that came first',
      [{ [wide]: pressed({ opacity: 0.2 }) }, pressed({ opacity: 0.1 })],
      0.1,
    ],
    [
      'a state inside a condition over a later state',
      [{ [when]: pressed({ opacity: 0.2 }) }, pressed({ opacity: 0.1 })],
      0.2,
    ],
    [
      'two states over a later one',
      [pressed(hovered({ opacity: 0.2 })), pressed({ opacity: 0.1 })],
      0.2,
    ],
    ['the later condition', [theming(0.1), { [scheme]: { opacity: 0.2 } }], 0.2],
    ['the later condition, reversed', [{ [scheme]: { opacity: 0.2 } }, theming(0.1)], 0.1],
  ])('gives %s', (_name, given, opacity) => {
    const props = { disabled: JSON.stringify(given).includes('disabled') }
    expect(read(given, props).opacity).toBe(opacity)
    // One object with the same blocks is the same style, where no key is written twice.
    const entries = StyleSheet.create(
      Object.fromEntries(given.map((item, index) => [`s${index}`, item])) as never
    )
    expect(read(Object.values(entries), props).opacity).toBe(opacity)
  })

  it('treats a scheme that the system decides as a media block', () => {
    platform.setColorScheme('dark')
    const block1 = { [scheme]: { opacity: 0.1 } }
    expect(read([block1, media(0.2)], {}, false).opacity).toBe(0.2)
    expect(read([media(0.2), block1], {}, false).opacity).toBe(0.1)
  })

  it('orders the blocks of one object as it orders those of a list', () => {
    expect(read({ ...pressed({ opacity: 0.5 }), [wide]: { opacity: 0.25 } }).opacity).toBe(0.5)
  })

  it('lets a shorthand of a state cover a later longhand, and keeps the longhand of a state', () => {
    expect(read([pressed({ margin: 1 }), { marginLeft: 2, flex: 1 }])).toEqual({
      margin: 1,
      flex: 1,
    })
    expect(read([pressed({ marginLeft: 1 }), { margin: 2 }])).toEqual({ margin: 2, marginLeft: 1 })
    expect(read([{ native: { marginLeft: 2 }, ...pressed({ flex: 2 }) }, { margin: 3 }])).toEqual({
      margin: 3,
      flex: 2,
    })
  })

  it('keeps the pressed part of the example of docs/react-native.md over the later value', () => {
    const Button = styled(Pressable)()
    render(
      <Button
        testID="order"
        style={[{ ...at(state('pressed'), { opacity: 0.5 }) }, { opacity: 0.75 }]}
      />
    )
    const opacity = () =>
      Object.assign({}, ...[platform.pressable('order').style].flat(Infinity)).opacity
    expect(opacity()).toBe(0.75)
    act(() => platform.pressable('order').pressIn())
    expect(opacity()).toBe(0.5)
  })

  it('leaves an item that is not a style where it is', () => {
    expect(read([pressed({ opacity: 0.5 }), true, { opacity: 1 }]).opacity).toBe(0.5)
  })

  it('keeps the items apart, and their objects, where no value changes its place', () => {
    const calls: Props[] = []
    const Host = (received: Props) => {
      calls.push(received)
      return createElement('view')
    }
    const Box = styled(Host)()
    const plain = { flex: 1 }
    render(<Box pressed style={[{ ...pressed({ opacity: 0.5 }), padding: 1 }, plain]} />)
    const list = calls.at(-1)?.style as object[]
    expect(list).toEqual([{ padding: 1, opacity: 0.5 }, { flex: 1 }])
    expect(list[1]).toBe(plain)
  })
})
