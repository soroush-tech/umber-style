import { render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { DirectionContext } from './styled'
import { createDefaultStyle } from './style/defaultStyle'
import { createStyle } from './style/createStyle'
import type { NativeDirection, NativePlugin } from './types'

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

/** A plugin that writes the direction it is told into each style, and counts its calls. */
function createSidePlugin() {
  const seen: NativeDirection[] = []
  const plugin: NativePlugin = {
    name: 'side',
    native(style, { dir }) {
      seen.push(dir)
      return { ...style, side: dir } as typeof style
    },
  }
  return { plugin, seen }
}

const Provider = ({ dir, children }: { dir: NativeDirection; children: ReactNode }) => (
  <DirectionContext.Provider value={dir}>{children}</DirectionContext.Provider>
)

describe('native plugins', () => {
  it('runs the plugin over fixed, window, conditional and function styles, for the direction above', () => {
    const { styled, configure, when } = createDefaultStyle()
    configure({ plugins: [createSidePlugin().plugin] })
    const { View, calls } = createStandIn()
    const Box = styled(View)(
      { padding: 1 },
      { '(min-width: 1px)': { margin: 2 } } as never,
      { [when({})]: {} } as never,
      () => ({ top: 3 })
    )
    render(
      <Provider dir="rtl">
        <Box />
      </Provider>
    )
    const styles = calls[0].style as { side: string }[]
    expect(styles.length).toBeGreaterThan(1)
    expect(styles.every((style) => style.side === 'rtl')).toBe(true)
  })

  it('is left to right with no provider above', () => {
    const { styled, configure } = createDefaultStyle()
    configure({ plugins: [createSidePlugin().plugin] })
    const { View, calls } = createStandIn()
    const Box = styled(View)({ padding: 1 })
    render(<Box />)
    expect(calls[0].style).toEqual([{ padding: 1, side: 'ltr' }])
  })

  it('renders again under the other direction, and calls the plugin once for a style and a direction', () => {
    const { styled, configure } = createDefaultStyle()
    const { plugin, seen } = createSidePlugin()
    configure({ plugins: [plugin] })
    const { View, calls } = createStandIn()
    const Box = styled(View)({ padding: 1 })
    const tree = (dir: NativeDirection) => (
      <Provider dir={dir}>
        <Box />
      </Provider>
    )
    const { rerender } = render(tree('ltr'))
    rerender(tree('ltr'))
    rerender(tree('rtl'))
    rerender(tree('ltr'))
    const [first, again, other, back] = calls.map((call) => (call.style as object[])[0])
    expect(first).toEqual({ padding: 1, side: 'ltr' })
    expect(again).toBe(first)
    expect(other).toEqual({ padding: 1, side: 'rtl' })
    expect(back).toBe(first)
    expect(seen).toEqual(['ltr', 'rtl'])
  })

  it('runs several plugins in order, each over what the one before made', () => {
    const { styled, configure } = createDefaultStyle()
    const add = (name: string): NativePlugin => ({
      name,
      native: (style) =>
        ({
          ...style,
          order: `${(style as { order?: string }).order ?? ''}${name}`,
        }) as typeof style,
    })
    configure({ plugins: [add('a'), add('b')] })
    const { View, calls } = createStandIn()
    const Box = styled(View)({ padding: 1 })
    render(<Box />)
    expect((calls[0].style as object[])[0]).toEqual({ padding: 1, order: 'ab' })
  })

  it('does not transform the style prop of the component', () => {
    const { styled, configure } = createDefaultStyle()
    configure({ plugins: [createSidePlugin().plugin] })
    const { View, calls } = createStandIn()
    const Box = styled(View)({ padding: 1 })
    const own = { margin: 5 }
    render(<Box style={own} />)
    expect((calls[0].style as object[])[1]).toBe(own)
  })

  it('transforms the styles of a component whose style holds a handle of a sheet', () => {
    const { styled, configure, StyleSheet } = createDefaultStyle()
    configure({ plugins: [createSidePlugin().plugin] })
    const sheet = StyleSheet.create(() => ({ card: { margin: 4 } }))
    const { View, calls } = createStandIn()
    const Box = styled(View)({ padding: 1 })
    render(<Box style={sheet.card as never} />)
    const last = calls[calls.length - 1].style as object[]
    expect(last[0]).toEqual({ padding: 1, side: 'ltr' })
    expect(last[1]).toEqual({ margin: 4 })
  })

  it('transforms what useStyle returns, for an object sheet and for a sheet made from a function', () => {
    const { useStyle, configure, StyleSheet } = createDefaultStyle()
    configure({ plugins: [createSidePlugin().plugin] })
    const object = StyleSheet.create({ a: { padding: 1 } })
    const themed = StyleSheet.create(() => ({ b: { margin: 2 } }))
    const seen: unknown[] = []
    const Probe = () => {
      seen.push(useStyle(object), useStyle(themed))
      return null
    }
    const tree = () => (
      <Provider dir="rtl">
        <Probe />
      </Provider>
    )
    const { rerender } = render(tree())
    rerender(tree())
    expect(seen[0]).toEqual({ a: { padding: 1, side: 'rtl' } })
    expect(seen[1]).toEqual({ b: { margin: 2, side: 'rtl' } })
    expect(seen[2]).toBe(seen[0])
  })

  it('makes the entries again when the direction changes', () => {
    const { useStyle, configure, StyleSheet } = createDefaultStyle()
    configure({ plugins: [createSidePlugin().plugin] })
    const object = StyleSheet.create({ a: { padding: 1 } })
    const seen: unknown[] = []
    const Probe = () => {
      seen.push(useStyle(object))
      return null
    }
    const { rerender } = render(
      <Provider dir="ltr">
        <Probe />
      </Provider>
    )
    rerender(
      <Provider dir="rtl">
        <Probe />
      </Provider>
    )
    expect(seen).toEqual([{ a: { padding: 1, side: 'ltr' } }, { a: { padding: 1, side: 'rtl' } }])
  })

  it('reads no context and changes nothing with no plugin, or with plugins that have no native', () => {
    const { styled, useStyle, StyleSheet, configure } = createDefaultStyle()
    configure({ plugins: [{ name: 'web only' }] })
    const { View, calls } = createStandIn()
    const Box = styled(View)({ padding: 1 })
    const object = StyleSheet.create({ a: { padding: 1 } })
    const used: unknown[] = []
    const Probe = () => {
      used.push(useStyle(object))
      return null
    }
    render(
      <Provider dir="rtl">
        <Box />
        <Probe />
      </Provider>
    )
    expect(calls[0].style).toEqual([{ padding: 1 }])
    expect(used[0]).toBe(object)
  })

  it('leaves everything as it was with no plugin at all', () => {
    const { styled } = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Box = styled(View)({ padding: 1 })
    render(<Box />)
    expect(calls[0].style).toEqual([{ padding: 1 }])
  })

  it('ignores plugins given to createStyle', () => {
    const { styled } = createStyle({}, { plugins: [createSidePlugin().plugin] } as never)
    const { View, calls } = createStandIn()
    const Box = styled(View)({ padding: 1 })
    render(<Box />)
    expect(calls[0].style).toEqual([{ padding: 1 }])
  })
})
