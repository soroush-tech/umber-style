// The `contentContainerStyle` of a styled component goes the way of its `style` prop (#460).
import { render } from '@testing-library/react'
import { createElement } from 'react'
import { dir, keep, rtl } from '@umber-style/rtl'
import { createDefaultStyle } from '../style'
import { Direction } from './Direction'

function setup(plugins: unknown[] = [rtl()]) {
  const native = createDefaultStyle()
  native.configure({ plugins } as never)
  let given: unknown
  const List = (props: { contentContainerStyle?: unknown }) => {
    given = props.contentContainerStyle
    return createElement('view')
  }
  const Styled = (native.styled as unknown as (base: unknown) => (style: object) => never)(List)({
    flex: 1,
  })
  const read = (contentContainerStyle: unknown, side: 'ltr' | 'rtl' = 'rtl') => {
    render(
      <Direction dir={side}>{createElement(Styled, { contentContainerStyle } as never)}</Direction>
    )
    return given
  }
  return { native, Styled, read, readGiven: () => given }
}

describe('contentContainerStyle of a styled component', () => {
  it('has its sides mirrored in right to left, and is passed on as it is in left to right', () => {
    const { read } = setup()
    const style = { paddingLeft: 8, gap: 4 }
    expect(read(style)).toEqual({ paddingStart: 8, gap: 4 })
    expect(read(style, 'ltr')).toBe(style)
    expect(read(undefined)).toBeUndefined()
  })

  it('takes keep() with the plugin', () => {
    const { read } = setup()
    expect(read({ paddingLeft: keep(8) })).toEqual({ paddingEnd: 8 })
  })

  it('takes dir() without the plugin, and mirrors nothing', () => {
    const { read } = setup([])
    expect(read({ gap: dir({ ltr: 1, rtl: 2 }), paddingLeft: 3 })).toEqual({
      gap: 2,
      paddingLeft: 3,
    })
  })

  it('takes a list, where a later side replaces an earlier one', () => {
    const { read } = setup()
    expect(read([{ paddingLeft: 8, gap: 1 }, null, [{ paddingLeft: keep(2) }]])).toEqual([
      { gap: 1 },
      { paddingEnd: 2 },
    ])
    const list = [{ paddingLeft: 8 }]
    expect(read(list, 'ltr')).toBe(list)
  })

  it('does not mirror an entry of useStyle a second time', () => {
    const { native, Styled, readGiven } = setup()
    const sheet = native.StyleSheet.create({ content: { paddingLeft: 8 } })
    const App = () =>
      createElement(Styled, { contentContainerStyle: native.useStyle(sheet).content } as never)
    render(
      <Direction dir="rtl">
        <App />
      </Direction>
    )
    expect(readGiven()).toEqual({ paddingStart: 8 })
  })
})
