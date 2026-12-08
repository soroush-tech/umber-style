import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { extractPageStyles } from '@umber-style/core'
import { createStyle } from '../style/createStyle'

const light = { palette: { primary: '#0000ff', text: '#111111' } }
const dark = { palette: { primary: '#8888ff' } }
const brand = { palette: { primary: '#ff0000' } }

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** The app: an outermost provider with a set, and a nested one that follows the page. */
function createApp(hasServerStyleElements: boolean) {
  const style = createStyle(light, { prefix: 'rs', hasServerStyleElements })
  const Box = style.styled('div', { name: 'Box' })(({ theme: view }) => ({
    color: view.palette.primary,
    background: view.palette.text,
  }))
  const App = () => (
    <style.ThemeProvider themes={{ light, dark }} defaultTheme="light">
      <Box data-testid="outer">outer</Box>
      <style.ThemeProvider themes={{ light: brand, dark: brand }} defaultTheme="light">
        <Box data-testid="inner">inner</Box>
      </style.ThemeProvider>
    </style.ThemeProvider>
  )
  return { ...style, App }
}

/** What a server render makes of the app, with no `document`, as a server has none. */
function renderOnServer(hasServerStyleElements: boolean) {
  vi.stubGlobal('document', undefined)
  try {
    const { App, cache } = createApp(hasServerStyleElements)
    const html = renderToString(<App />)
    return { html, page: extractPageStyles(cache, html) }
  } finally {
    vi.unstubAllGlobals()
  }
}

describe('a classic server render of a set', () => {
  it('has one rule for the whole set in the CSS of the page, pruned to the page, and hydrates with no warning', async () => {
    const { html, page } = renderOnServer(false)
    expect(page.css).toContain(
      '@layer rs-theme{:where(:root){--rs-palette-primary:#0000ff;--rs-palette-text:#111111;color-scheme:light;}' +
        ':root[data-theme="light"],:host([data-theme="light"]){--rs-palette-primary:#0000ff;--rs-palette-text:#111111;color-scheme:light;}' +
        ':root[data-theme="dark"],:host([data-theme="dark"]){--rs-palette-primary:#8888ff;--rs-palette-text:#111111;color-scheme:dark;}}'
    )
    expect(page.ids[0]).toMatch(/^rs-root-/)
    expect(page.css.match(/data-theme="dark"\]\),:host/g) ?? []).toHaveLength(0)
    document.head.innerHTML = page.tag
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const wrapper = container.children[1]

    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { App, cache } = createApp(false)
    await act(async () => {
      hydrateRoot(container, <App />)
    })
    expect(error).not.toHaveBeenCalled()
    expect(container.innerHTML).toBe(html)
    expect(container.children[1]).toBe(wrapper)
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    // The rules of the server's set are replaced by the browser's: one set is in the page's sheets.
    const sets = [...document.querySelectorAll('style')].flatMap((element) =>
      [...(element.sheet?.cssRules ?? [])].filter((rule) =>
        rule.cssText.includes('data-theme="dark"],')
      )
    )
    expect(sets).toHaveLength(1)
    expect(cache.extract().ids.filter((id) => id.startsWith('rs-root-'))).toHaveLength(1)
  })
})

describe('a server render of the client build with style elements', () => {
  it('sends one style element for the whole set, and hydrates with no warning and the same markup', async () => {
    const { html, page } = renderOnServer(true)
    expect(html.match(/:where\(:root\)\{/g)).toHaveLength(1)
    expect(html.match(/rs-root-\w+/g)).toHaveLength(1)
    expect(html).toContain('data-theme="dark"')
    expect(page.css).not.toContain(':where(:root)')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const inner = container.querySelector('[data-testid="inner"]')

    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { App } = createApp(true)
    await act(async () => {
      hydrateRoot(container, <App />)
    })
    expect(error).not.toHaveBeenCalled()
    expect(container.querySelector('[data-testid="inner"]')).toBe(inner)
  })
})
