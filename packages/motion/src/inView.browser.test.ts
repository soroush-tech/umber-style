import { IN_VIEW_ATTRIBUTE, observeInView, resetInView } from './inView'

// The sheets the scan reads, as a browser holds them. The rules are written with no `@supports`, so that
// a browser that has the native trigger runs the observer too.

const CSS_TEXT = '.sheet-enter[data-umber-in-view] { outline-width: 0 }'

afterEach(() => {
  resetInView()
  document.adoptedStyleSheets = []
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

function addElement(): HTMLElement {
  const element = document.createElement('div')
  element.className = 'sheet-enter'
  element.textContent = 'enter'
  document.body.append(element)
  return element
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

describe('the style sheets of a real page', () => {
  it('finds a rule of an adopted style sheet', async () => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(CSS_TEXT)
    document.adoptedStyleSheets = [sheet]
    const element = addElement()
    observeInView()
    await wait(200)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
  })

  it('finds a rule of a linked file that had not loaded when the observer started', async () => {
    const url = URL.createObjectURL(new Blob([CSS_TEXT], { type: 'text/css' }))
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = url
    document.head.append(link)
    const element = addElement()
    expect(link.sheet).toBeNull()
    observeInView()
    await wait(200)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    URL.revokeObjectURL(url)
  })
})
