import { type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { dir, keep } from '@umber-style/rtl'
import { configure, Direction, keyframes, styled } from '../index'

// The default style of the program, configured as an app that never configures rtl().
configure({ prefix: 'plain' })

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) flushSync(() => root.unmount())
  document.body.innerHTML = ''
})

/** A real React render into the real document; it returns the container and how to find an element in it. */
function renderInPage(node: ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  flushSync(() => root.render(node))
  const find = (id: string) => container.querySelector(`[data-testid="${id}"]`) as HTMLElement
  return { container, find }
}

/** An absolutely placed box: `keep()` holds its `left` and its border, `dir()` gives its margins per direction. */
const Kept = styled('div', { name: 'Kept' })({
  position: 'absolute',
  left: keep(10),
  top: 0,
  width: 50,
  height: 20,
  borderRightWidth: keep(4),
  borderRightStyle: keep('solid'),
  marginLeft: dir({ ltr: 1, rtl: 6 }),
  marginTop: dir({ ltr: 2, rtl: 2 }),
})

/** An element with a margin on its right in right to left only. */
const One = styled('div', { name: 'One' })({ marginRight: dir({ rtl: 9 }) })

describe('keep() and dir() with no plugin, in a real browser', () => {
  it('keeps what keep() gives physical in both directions, and gives dir() its side of each', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <Kept data-testid="ltr" />
        </Direction>
        <Direction dir="rtl">
          <Kept data-testid="rtl" />
        </Direction>
      </>
    )
    const read = (id: string) => {
      const computed = getComputedStyle(page.find(id))
      return [computed.left, computed.borderRightWidth, computed.borderLeftWidth]
    }
    expect(read('ltr')).toEqual(['10px', '4px', '0px'])
    expect(read('rtl')).toEqual(['10px', '4px', '0px'])
    const ltr = getComputedStyle(page.find('ltr'))
    const rtlStyle = getComputedStyle(page.find('rtl'))
    expect([ltr.marginLeft, rtlStyle.marginLeft]).toEqual(['1px', '6px'])
    expect([ltr.marginTop, rtlStyle.marginTop]).toEqual(['2px', '2px'])
  })

  it('writes one side of dir() for that direction only', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <One data-testid="ltr" />
        </Direction>
        <Direction dir="rtl">
          <One data-testid="rtl" />
        </Direction>
      </>
    )
    expect(getComputedStyle(page.find('ltr')).marginRight).toBe('0px')
    expect(getComputedStyle(page.find('rtl')).marginRight).toBe('9px')
  })
})

const wave = keyframes({
  from: { transform: dir({ ltr: 'translateX(-20px)', rtl: 'translateX(20px)' }) },
  to: { transform: dir({ ltr: 'translateX(-20px)', rtl: 'translateX(20px)' }) },
})

/** An element held in the middle of an animation with steps for each direction. */
const Wave = styled('div', { name: 'Wave' })({
  animation: `${wave} 10s linear paused`,
  animationDelay: '-5s',
})

describe('dir() in a step of an animation with no plugin, in a real browser', () => {
  it('runs the steps of the direction of the element', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <Wave data-testid="ltr" />
        </Direction>
        <Direction dir="rtl">
          <Wave data-testid="rtl" />
        </Direction>
      </>
    )
    const read = (id: string) => getComputedStyle(page.find(id)).transform
    expect(read('ltr')).toBe('matrix(1, 0, 0, 1, -20, 0)')
    expect(read('rtl')).toBe('matrix(1, 0, 0, 1, 20, 0)')
  })
})

describe('a dir() value with no plugin adds no specificity, in a real browser', () => {
  it('lets a rule of the app with one class win in right to left, as in left to right', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <One data-testid="ltr" className="restyle" />
        </Direction>
        <Direction dir="rtl">
          <One data-testid="rtl" className="restyle" />
        </Direction>
      </>
    )
    const element = document.createElement('style')
    element.textContent = '@layer plain-components{.restyle{margin-right:2px}}'
    document.head.appendChild(element)
    expect(getComputedStyle(page.find('ltr')).marginRight).toBe('2px')
    expect(getComputedStyle(page.find('rtl')).marginRight).toBe('2px')
  })
})
