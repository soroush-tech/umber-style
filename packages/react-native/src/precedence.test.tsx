import { render } from '@testing-library/react'
import { createElement } from 'react'
import { at, state } from '@umber-style/core'
import { createStyle } from './style'
import type { NativeStyleObject } from './native'

const theme = { space: [0, 4, 8] }

/** A styled component, as the tests render it. */
type Component = (props: Record<string, unknown>) => null

/** A stand-in for a native component: it records the style it gets. */
function createStandIn() {
  const calls: unknown[] = []
  const View = (props: Record<string, unknown>) => {
    calls.push(props.style)
    return createElement('view')
  }
  return { View, calls }
}

/** What the platform makes of a style list: the keys in order, a later one winning, a shorthand not covering. */
function flatten(style: unknown): NativeStyleObject {
  return Object.assign({}, ...(style as object[]))
}

describe('the later key wins on React Native, and a shorthand covers its longhands', () => {
  it('drops a longhand of the style prop that a later shorthand covers, and keeps one after it', () => {
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View as never)({ marginLeft: 8 }) as never as Component
    render(createElement(Box, { style: { margin: 0 } }))
    render(createElement(Box, { style: [{ margin: 0 }, { marginLeft: 4 }] }))
    expect(calls[0]).toEqual([{}, { margin: 0 }])
    expect(flatten(calls[0])).toEqual({ margin: 0 })
    expect(calls[1]).toEqual([{}, { margin: 0 }, { marginLeft: 4 }])
  })

  it('has a longhand of the style prop beat the shorthand of the styles', () => {
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View as never)({ margin: 0 }) as never as Component
    render(createElement(Box, { style: { marginLeft: 8 } }))
    expect(calls[0]).toEqual([{ margin: 0 }, { marginLeft: 8 }])
  })

  it('orders a base style against a function style', () => {
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View as never)({ paddingLeft: 8, gap: 4 }, () => ({
      padding: 0,
      rowGap: 2,
    })) as never as Component
    render(createElement(Box))
    expect(calls[0]).toEqual([{ gap: 4 }, { padding: 0, rowGap: 2 }])
    const Other = styled(View as never)(() => ({ padding: 0, gap: 1 }), {
      paddingLeft: 8,
      rowGap: 2,
    }) as never as Component
    render(createElement(Other))
    expect(calls[1]).toEqual([
      { padding: 0, gap: 1 },
      { paddingLeft: 8, rowGap: 2 },
    ])
  })

  it('orders the parts of one style: a media part, a condition part, the native part, one object', () => {
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View as never)({
      borderTopLeftRadius: 2,
      marginLeft: 1,
      native: { padding: 5, margin: 3 },
    } as never) as never as Component
    render(createElement(Box))
    expect(calls[0]).toEqual([{ borderTopLeftRadius: 2, padding: 5, margin: 3 }])
    const Inline = styled(View as never)({
      marginLeft: 8,
      borderTopStartRadius: 3,
      margin: 0,
      borderRadius: 1,
    }) as never as Component
    render(createElement(Inline))
    expect(calls[1]).toEqual([{ margin: 0, borderRadius: 1 }])
    const After = styled(View as never)({
      margin: 0,
      marginLeft: 8,
      borderRadius: 1,
      borderTopStartRadius: 3,
    }) as never as Component
    render(createElement(After))
    expect(calls[2]).toEqual([
      { margin: 0, marginLeft: 8, borderRadius: 1, borderTopStartRadius: 3 },
    ])
  })

  it('has a part written after a shorthand win over it, and one before lose', () => {
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View as never)({
      marginLeft: 8,
      '@media (min-width: 0px)': { margin: 0 },
    } as never) as never as Component
    render(createElement(Box))
    const Late = styled(View as never)({
      margin: 0,
      '@media (min-width: 0px)': { marginLeft: 8 },
    } as never) as never as Component
    render(createElement(Late))
    expect(flatten(calls[0])).toEqual({ margin: 0 })
    expect(flatten(calls[1])).toEqual({ margin: 0, marginLeft: 8 })
  })

  it('covers padding, border radius corners and gap the same way', () => {
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View as never)({
      paddingTop: 1,
      borderBottomRightRadius: 4,
      columnGap: 3,
    }) as never as Component
    render(createElement(Box, { style: [{ padding: 0, borderRadius: 2, gap: 1 }] }))
    expect(calls[0]).toEqual([{}, { padding: 0, borderRadius: 2, gap: 1 }])
    render(
      createElement(Box, {
        style: [
          { padding: 0, borderRadius: 2, gap: 1 },
          { paddingTop: 5, rowGap: 6 },
        ],
      })
    )
    expect(calls[1]).toEqual([
      {},
      { padding: 0, borderRadius: 2, gap: 1 },
      { paddingTop: 5, rowGap: 6 },
    ])
  })

  it('leaves flex alone', () => {
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View as never)({ flexGrow: 1, flexBasis: 0 }) as never as Component
    render(createElement(Box, { style: { flex: 1 } }))
    expect(calls[0]).toEqual([{ flexGrow: 1, flexBasis: 0 }, { flex: 1 }])
  })

  it('settles the parts of a state that holds, and the style prop of a component that reads states', () => {
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View as never)({
      marginLeft: 8,
      ...at(state('disabled'), { margin: 0 }),
    }) as never as Component
    render(createElement(Box, { disabled: true }))
    expect(flatten(calls[0])).toEqual({ margin: 0 })
    render(createElement(Box, { disabled: true, style: { marginLeft: 2 } }))
    expect(flatten(calls[1])).toEqual({ margin: 0, marginLeft: 2 })
    render(createElement(Box, { style: { padding: 1 } }))
    expect(flatten(calls[2])).toEqual({ marginLeft: 8, padding: 1 })
  })

  it('merges the styles of css() in order, and apply() settles its list', () => {
    const { css, apply } = createStyle(theme)
    expect(css({ marginLeft: 8 }, { margin: 0 })).toEqual({ margin: 0 })
    expect(css({ margin: 0 }, { marginLeft: 8 })).toEqual({ margin: 0, marginLeft: 8 })
    expect(css({ gap: 1, columnGap: 2 }, { gap: 3 })).toEqual({ gap: 3 })
    const entries = [{ marginLeft: 8 }, false, { margin: 0 }] as const
    expect(apply(...entries)).toEqual({ style: [{}, { margin: 0 }] })
    expect(apply({ margin: 0 }, { marginLeft: 8 })).toEqual({
      style: [{ margin: 0 }, { marginLeft: 8 }],
    })
    expect(apply({ flex: 1 }, { flex: 2 })).toEqual({ style: [{ flex: 1 }, { flex: 2 }] })
  })
})
