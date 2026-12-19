import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { createStyle } from './createStyle'

let count = 0
let root: Root | undefined

afterEach(() => {
  if (root) flushSync(() => root?.unmount())
  root = undefined
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** A `div` styled with `base`, given `style`; its computed style. */
function renderBox(base: Record<string, unknown>, style: unknown) {
  const { styled } = createStyle({}, { prefix: `pr${++count}` })
  const Box = styled('div')(base as never) as unknown as (props: {
    style: unknown
    children: string
  }) => never
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  flushSync(() => root?.render(<Box style={style}>box</Box>))
  return getComputedStyle(container.firstElementChild as Element)
}

describe('shorthands and longhands of one element, in a real browser', () => {
  it('lets a shorthand in the style prop win over a longhand of the component', () => {
    expect(renderBox({ marginLeft: 8 }, { margin: 0 }).marginLeft).toBe('0px')
  })

  it('lets a longhand in the style prop win over a shorthand of the component', () => {
    expect(renderBox({ margin: 0 }, { marginLeft: 8 }).marginLeft).toBe('8px')
  })

  it('lets a shorthand written after a longhand win, and a longhand after a shorthand', () => {
    expect(renderBox({}, [{ marginLeft: 8 }, { margin: 0 }]).marginLeft).toBe('0px')
    expect(renderBox({}, [{ margin: 0 }, { marginLeft: 8 }]).marginLeft).toBe('8px')
  })

  it('follows the order of the keys of one object, for padding, corner radii and gap too', () => {
    const first = renderBox({ paddingLeft: 8, borderTopLeftRadius: 4, columnGap: 2 }, {})
    expect(first.paddingLeft).toBe('8px')
    const covered = renderBox(
      {},
      { paddingLeft: 8, borderTopLeftRadius: 4, columnGap: 2, padding: 0, borderRadius: 1, gap: 0 }
    )
    expect(covered.paddingLeft).toBe('0px')
    expect(covered.borderTopLeftRadius).toBe('1px')
    expect(covered.columnGap).toBe('0px')
    const after = renderBox(
      {},
      { padding: 0, borderRadius: 1, gap: 0, paddingLeft: 8, borderTopLeftRadius: 4, columnGap: 2 }
    )
    expect(after.paddingLeft).toBe('8px')
    expect(after.borderTopLeftRadius).toBe('4px')
    expect(after.columnGap).toBe('2px')
  })
})
