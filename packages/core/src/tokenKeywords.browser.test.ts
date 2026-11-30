import { createEngine } from './createEngine'
import { variable } from './tokenMarks'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

describe('a token whose value is a CSS-wide keyword, in a real browser', () => {
  it.each([
    ['by default', { text: { current: 'inherit' } }],
    ['with a variable asked for', { text: variable({ current: 'inherit' }) }],
  ])('inherits the colour of the parent, %s', (_, theme) => {
    const engine = createEngine(theme, { prefix: 'kw' })
    const themeClass = engine.themeClass(theme)
    const own = engine.cache.css({ color: engine.refs.text.current })
    const parent = document.createElement('div')
    parent.className = `${themeClass} ${engine.cache.css({ color: 'rgb(1, 2, 3)' })}`
    const child = document.createElement('span')
    child.className = own
    parent.appendChild(child)
    document.body.appendChild(parent)
    expect(getComputedStyle(child).color).toBe('rgb(1, 2, 3)')
  })
})
