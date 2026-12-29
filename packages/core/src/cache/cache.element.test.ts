import { createCache } from './cache'
import { createDomSheet } from './sheets'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

const elementsOf = (key: string) => [...document.querySelectorAll(`style[data-style="${key}"]`)]

describe('the style element of a sheet', () => {
  it.each([false, true])(
    'is made at the first rule, with the nonce, and not when the sheet is made (speedy: %s)',
    (speedy) => {
      const sheet = createDomSheet('e', document.head, { speedy, nonce: 'n0nce' })
      expect(elementsOf('e')).toEqual([])
      expect(sheet.document).toBe(document)
      sheet.insert('.a{color:red;}')
      const [element] = elementsOf('e')
      expect(elementsOf('e')).toHaveLength(1)
      expect(element.getAttribute('nonce')).toBe('n0nce')
      expect(element.parentNode).toBe(document.head)
    }
  )

  it('is made by a cache at its first rule, and never by a cache that writes nothing', () => {
    const quiet = createCache({ prefix: 'q', nonce: 'n0nce' })
    expect(quiet.document).toBe(document)
    expect(elementsOf('q')).toEqual([])
    const cache = createCache({ prefix: 'w', nonce: 'n0nce', speedy: true })
    expect(elementsOf('w')).toEqual([])
    const name = cache.css({ color: 'red' })
    const elements = elementsOf('w') as HTMLStyleElement[]
    expect(elements).toHaveLength(1)
    expect(elements[0].getAttribute('nonce')).toBe('n0nce')
    // The layer order and the class, as the cache wrote them.
    expect((elements[0].sheet as CSSStyleSheet).cssRules).toHaveLength(2)
    expect(cache.extract().css).toBe(
      `@layer w-theme,w-global,w-components,w-overrides;@layer w-components{.${name}{color:red;}}`
    )
    expect(elementsOf('q')).toEqual([])
  })

  it('stays when its last rule is removed, written by insertRule, and takes the next rule', () => {
    const sheet = createDomSheet('k', document.head, { speedy: true })
    sheet.insert('.a{color:red;}')
    sheet.remove?.(0)
    expect(elementsOf('k')).toHaveLength(1)
    sheet.insert('.b{color:blue;}')
    expect(elementsOf('k')).toHaveLength(1)
    expect(sheet.rules).toEqual(['.b{color:blue;}'])
  })

  it('is an empty element of the key that the page placed, taken by the first sheet of the key to write', () => {
    document.head.innerHTML = '<meta name="a"><style data-style="p"></style><meta name="b">'
    const placed = elementsOf('p')[0]
    const first = createDomSheet('p', document.head, { speedy: false, nonce: 'n0nce' })
    const second = createDomSheet('p', document.head, { speedy: false })
    // Made first, written second: the element of the page goes to the sheet that writes first.
    second.insert('.second{color:blue;}')
    first.insert('.first{color:red;}')
    expect(placed.textContent).toBe('.second{color:blue;}')
    expect(placed.hasAttribute('nonce')).toBe(false)
    const made = elementsOf('p').at(-1) as HTMLStyleElement
    expect(made.textContent).toBe('.first{color:red;}')
    expect(made.getAttribute('nonce')).toBe('n0nce')
    expect(document.head.lastElementChild).toBe(made)
  })
})

/** A style element of a server with `attributes`, which holds a base class. */
const sent = (attributes: string) =>
  `<style ${attributes}>@layer b-components{.b-x{color:red;}}</style>`

describe('the style element of a cache on a page with style elements of a server', () => {
  it.each([false, true])('is in the head when they are in the head (speedy: %s)', (speedy) => {
    document.head.innerHTML = sent('data-precedence="b" data-href="b-x"')
    document.body.innerHTML = '<div></div><style data-precedence="other"></style>'
    createCache({ prefix: 'b', speedy }).css({ color: 'blue' })
    expect(elementsOf('b').at(-1)).toBe(document.head.lastElementChild)
    expect(document.body.children).toHaveLength(2)
  })

  it.each([
    [false, 'data-precedence="b" data-href="b-x"', ''],
    [true, 'data-precedence="b" data-href="b-x"', ''],
    // An element of the key in the head, which the sheet would write into if nothing of the server came after it.
    [false, 'data-umber="b b-x"', '<style data-style="b"></style>'],
    [true, 'data-umber="b b-x"', sent('data-style="b"')],
  ])(
    'is at the end of the body when one is in the body (speedy: %s, %s, in the head: "%s")',
    (speedy, attributes, head) => {
      document.head.innerHTML = head
      document.body.innerHTML = `<div>${sent(attributes)}<p></p></div><footer></footer>`
      const before = document.head.innerHTML
      const cache = createCache({ prefix: 'b', speedy, nonce: 'n0nce' })
      cache.css({ color: 'blue' })
      cache.css({ color: 'green' })
      expect(document.head.innerHTML).toBe(before)
      const added = [...document.body.children].slice(2)
      expect(added.length).toBeGreaterThan(0)
      for (const element of added) expect(element.getAttribute('nonce')).toBe('n0nce')
      expect(elementsOf('b').slice(-added.length)).toEqual(added)
    }
  )

  it('is the one of the server when that is the last in the body, written by insertRule', () => {
    document.body.innerHTML = `${sent('data-precedence="b"')}<div>${sent('data-style="b"')}</div>`
    createCache({ prefix: 'b', speedy: true }).css({ color: 'blue' })
    expect(document.head.children).toHaveLength(0)
    expect(document.querySelectorAll('style')).toHaveLength(2)
    const [element] = elementsOf('b') as HTMLStyleElement[]
    expect((element.sheet as CSSStyleSheet).cssRules.length).toBeGreaterThan(1)
  })

  it('is an empty one of the page after the last of the server, written by text', () => {
    document.body.innerHTML = `${sent('data-precedence="b"')}<style data-style="b"></style><p></p>`
    createCache({ prefix: 'b', speedy: false, hasLayers: false }).css({ color: 'blue' })
    expect(elementsOf('b')).toHaveLength(1)
    expect(elementsOf('b')[0].textContent).toContain('color:blue')
  })

  it('is the one of the key in the head when a policy refuses a new one', () => {
    document.head.innerHTML = sent('data-style="b"')
    document.body.innerHTML = sent('data-precedence="b"')
    const [placed] = elementsOf('b') as HTMLStyleElement[]
    const create = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const element = create(tag)
      Object.defineProperty(element, 'sheet', { value: null })
      return element
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    createCache({ prefix: 'b', speedy: true, hasDevChecks: true }).css({ color: 'blue' })
    vi.restoreAllMocks()
    expect(elementsOf('b')).toEqual([placed])
    expect((placed.sheet as CSSStyleSheet).cssRules.length).toBeGreaterThan(1)
    expect(warn).not.toHaveBeenCalled()
  })
})
