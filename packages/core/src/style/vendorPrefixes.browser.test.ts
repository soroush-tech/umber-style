import type { WebStyleObject } from './webStyle'
import { createCache } from '../cache'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** An element with the class of `style`, made by a cache with the prefixed forms (the default) or without them. */
function render(style: WebStyleObject, hasVendorPrefixes = true): Element {
  const cache = createCache({ prefix: `vp${hasVendorPrefixes ? 'on' : 'off'}`, hasVendorPrefixes })
  const element = document.createElement('div')
  element.className = cache.css(style)
  document.body.appendChild(element)
  return element
}

/** The computed value of `property` for `element`. */
const readComputed = (element: Element, property: string) =>
  getComputedStyle(element).getPropertyValue(property)

describe('the prefixed forms in a real browser', () => {
  it('computes each prefixed property that the browser knows to the value that was set', () => {
    const element = render({
      userSelect: 'none',
      printColorAdjust: 'exact',
      boxDecorationBreak: 'clone',
      textDecoration: 'underline dotted',
    })
    const values = {
      'user-select': 'none',
      'print-color-adjust': 'exact',
      'box-decoration-break': 'clone',
    }
    for (const [property, value] of Object.entries(values)) {
      const known = [property, `-webkit-${property}`].filter((name) => CSS.supports(name, value))
      expect(known, property).not.toEqual([])
      for (const name of known) expect(readComputed(element, name), name).toBe(value)
    }
    expect(readComputed(element, 'text-decoration-style')).toBe('dotted')
  })

  it('computes the width of stretch, written after its prefixed values', () => {
    const page = document.createElement('style')
    page.textContent = '.box { width: 300px; }'
    document.head.appendChild(page)
    const parent = document.createElement('div')
    parent.className = 'box'
    document.body.appendChild(parent)
    const element = render({ width: 'stretch', marginLeft: '20px' })
    parent.appendChild(element)
    expect(readComputed(element, 'width')).toBe('280px')
  })

  it('computes the same values without the option, where the browser needs no prefixed form', () => {
    const element = render({ userSelect: 'none', printColorAdjust: 'exact' }, false)
    const values = { 'user-select': 'none', 'print-color-adjust': 'exact' }
    // Chromium 133 has no `print-color-adjust`, and WebKit 18.2 no `user-select`.
    const known = Object.entries(values).filter(([name, value]) => CSS.supports(name, value))
    expect(known).not.toEqual([])
    for (const [name, value] of known) expect(readComputed(element, name), name).toBe(value)
  })
})
