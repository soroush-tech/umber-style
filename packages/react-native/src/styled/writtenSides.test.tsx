// A later style replaces the side an earlier one wrote, under right to left too (#456).
import { render } from '@testing-library/react'
import { createElement } from 'react'
import { dir, keep, rtl } from '@umber-style/rtl'
import { createDefaultStyle } from '../style'
import { Direction } from './Direction'

type Style = Record<string, unknown>

function setup() {
  const native = createDefaultStyle()
  native.configure({ plugins: [rtl()] })
  let given: Style[] = []
  const View = (props: { style: Style[] }) => {
    given = props.style
    return createElement('view')
  }
  const wrap = native.styled as unknown as (base: unknown) => (...styles: unknown[]) => never
  /** What the platform applies for `styles`, in order, and `prop` in the `style` prop. */
  const read = (styles: unknown[], prop?: unknown, side: 'ltr' | 'rtl' = 'rtl') => {
    const Box = wrap(View)(...styles)
    render(<Direction dir={side}>{createElement(Box, { style: prop } as never)}</Direction>)
    return Object.assign({}, ...given) as Style
  }
  return { native, View, wrap, read, readList: () => given }
}

describe('a side that two styles of an element write', () => {
  it('is that of the later style, whichever of them holds keep() or dir()', () => {
    const { read } = setup()
    expect(read([{ left: 0 }, { left: keep(1) }])).toEqual({ end: 1 })
    expect(read([{ left: keep(1) }, { left: 0 }])).toEqual({ start: 0 })
    expect(read([{ left: 0 }, { left: dir({ ltr: 1, rtl: 2 }) }])).toEqual({ end: 2 })
    expect(read([{ left: keep(1) }, { left: keep(2) }])).toEqual({ end: 2 })
    expect(read([{ left: 0 }, { left: keep(1) }, { left: 2 }])).toEqual({ start: 2 })
    expect(read([{ left: 0, width: 5 }, { left: 3, top: 6 }, { left: keep(1) }])).toEqual({
      width: 5,
      top: 6,
      end: 1,
    })
    expect(read([{ left: 0 }, { left: keep(1) }], undefined, 'ltr')).toEqual({ left: 1 })
  })

  it('is so for margins, padding, borders and corners, and leaves every other key', () => {
    const { read } = setup()
    const first = { marginLeft: 1, paddingRight: 1, borderLeftWidth: 1, borderTopLeftRadius: 1 }
    const second = Object.fromEntries(Object.keys(first).map((key) => [key, keep(2)]))
    expect(
      read([
        { ...first, width: 5 },
        { ...second, height: 6 },
      ])
    ).toEqual({
      width: 5,
      height: 6,
      marginEnd: 2,
      paddingStart: 2,
      borderEndWidth: 2,
      borderTopEndRadius: 2,
    })
  })

  it('is so across a wrapper, a function style and the style prop, with its lists', () => {
    const { read, wrap, View, readList } = setup()
    const Base = wrap(View)({ left: 0, width: '50%' })
    render(<Direction dir="rtl">{createElement(wrap(Base)({ left: keep(1) }))}</Direction>)
    expect(Object.assign({}, ...readList())).toEqual({ width: '50%', end: 1 })
    expect(read([{ left: 0 }, () => ({ left: keep(1) })])).toEqual({ end: 1 })
    expect(read([{ left: 0 }], { left: keep(1) })).toEqual({ end: 1 })
    expect(read([{ left: keep(1) }], [undefined, [{ left: 0 }]])).toEqual({ start: 0 })
  })

  it('is so for an entry of a sheet in the style prop', () => {
    const { native, wrap, View, readList } = setup()
    const sheet = native.StyleSheet.create({ kept: { left: keep(1) } })
    const Box = wrap(View)({ left: 0 })
    const App = () => createElement(Box, { style: native.useStyle(sheet).kept } as never)
    render(
      <Direction dir="rtl">
        <App />
      </Direction>
    )
    expect(Object.assign({}, ...readList())).toEqual({ end: 1 })
  })

  it('stays where a side of dir() that is left out writes nothing', () => {
    const { read } = setup()
    expect(read([{ left: 3 }, { left: dir({ ltr: 1 }) }])).toEqual({ start: 3 })
  })

  it('gives the same objects in every render, and reads an em of the style made again', () => {
    const { wrap, View, readList } = setup()
    const Box = wrap(View)({ left: 0, width: 5 }, { left: keep(1) })
    const tree = () => <Direction dir="rtl">{createElement(Box)}</Direction>
    const { rerender } = render(tree())
    const [first] = readList()
    rerender(tree())
    expect(first).toEqual({ width: 5 })
    expect(readList()[0]).toBe(first)
    const { read } = setupEm()
    expect(read()).toEqual({ fontSize: 10, width: 20, end: 1 })

    function setupEm() {
      const Sized = wrap(View)({ left: 0, fontSize: 10, width: '2em' }, { left: keep(1) })
      return {
        read: () => {
          render(<Direction dir="rtl">{createElement(Sized)}</Direction>)
          return Object.assign({}, ...readList()) as Style
        },
      }
    }
  })
})
