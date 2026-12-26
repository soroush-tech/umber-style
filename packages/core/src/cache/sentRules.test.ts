import type { Sheet } from '../cacheTypes'
import { createCache } from './cache'
import { type SentRule, takeSentRules } from './sentRules'
import { createMemorySheet } from './sheets'

const LAYERS = '@layer u-theme,u-global,u-components,u-overrides;'

afterEach(() => {
  document.head.innerHTML = ''
})

/** A style element that a server sent, at the end of the head. */
function addElement(text: string): HTMLStyleElement {
  const element = document.createElement('style')
  element.dataset.precedence = 'u'
  element.textContent = text
  document.head.append(element)
  return element
}

/** A cache over a sheet of the page, and the rules it gave, a list for each element. */
function setup() {
  const taken: (readonly SentRule[])[] = []
  const sheet: Sheet = { ...createMemorySheet(), document }
  takeSentRules(sheet, (rules) => taken.push(rules))
  createCache({ prefix: 'u', sheet })
  return taken
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('takeSentRules', () => {
  it('gives the rules of the components layer that the page has, in order, with the classes each names', () => {
    const rules = [
      '@layer u-components{.u-a{color:red;}}',
      '@layer u-components{@media (min-width: 1px){.u-card:hover .u-a{color:blue;}}}',
    ]
    addElement(
      [
        LAYERS,
        '@layer u-theme{.u-theme-1{--u-x:1px;}}',
        '@layer u-global{body{margin:0;}}',
        rules[0],
        '@layer u-overrides{.u-b{color:green;}}',
        '@keyframes u-k{0%{top:0;}}',
        rules[1],
        '.u-c{color:red;}',
      ].join('')
    )
    expect(setup()).toEqual([
      [
        { text: rules[0], classes: ['u-a'] },
        { text: rules[1], classes: ['u-card', 'u-a'] },
      ],
    ])
  })

  it('gives those of an element that arrives later, once it applies', async () => {
    const taken = setup()
    expect(taken).toEqual([])
    const text = '@layer u-components{.u-late{color:red;}}'
    const waiting = addElement(text)
    waiting.setAttribute('media', 'not all')
    await settle()
    expect(taken).toEqual([])
    // React takes the attribute away and moves the element.
    waiting.removeAttribute('media')
    document.head.append(waiting)
    await settle()
    expect(taken).toEqual([[{ text, classes: ['u-late'] }]])
  })

  it('gives nothing of an element that a content security policy refused: it has no sheet', () => {
    const element = addElement('@layer u-components{.u-a{color:red;}}')
    Object.defineProperty(element, 'sheet', { value: null })
    expect(setup()).toEqual([])
  })

  it('gives nothing to a sheet that nobody asked for', () => {
    addElement('@layer u-components{.u-a{color:red;}}')
    const sheet: Sheet = { ...createMemorySheet(), document }
    expect(() => createCache({ prefix: 'u', sheet })).not.toThrow()
    expect(sheet.rules).toEqual([])
  })
})
