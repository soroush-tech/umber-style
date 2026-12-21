import { act, useId } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { createCache, extractPageStyles } from '@umber-style/core'
import { CacheProvider } from '../cache/CacheProvider'
import { createStyle } from '../style/createStyle'

const theme = { palette: { primary: '#0000ff', text: '#111111' } }
const brand = { palette: { primary: '#ff0000' } }

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** The app: an outermost provider, and a nested one around a part of the page. */
function createApp(hasServerStyleElements: boolean) {
  const style = createStyle(theme, { prefix: 'rh', hasServerStyleElements })
  const Box = style.styled('div', { name: 'Box' })(({ theme: view }) => ({
    color: view.palette.primary,
    background: view.palette.text,
  }))
  const App = () => (
    <style.ThemeProvider theme={theme} colorScheme="light">
      <Box data-testid="outer">outer</Box>
      <style.ThemeProvider theme={brand}>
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

/** The text of the root rules of the page's style elements. */
const pageRoots = () =>
  [...document.querySelectorAll('style')].flatMap((element) =>
    [...(element.sheet?.cssRules ?? [])]
      .map((rule) => rule.cssText.replace(/\s+/g, ''))
      .filter((text) => text.includes(':root'))
  )

describe('a classic server render of the outermost provider', () => {
  it('has the :root rule in the CSS of the page, and hydrates with no warning and the same markup', async () => {
    const { html, page } = renderOnServer(false)
    expect(html).toMatch(
      /^<meta name="rh-root" content="rh-root-\w+"\/><div data-testid="outer" class="rh-box-root-\w+">outer<\/div><div class="rh-theme-/
    )
    expect(page.css).toContain(
      '@layer rh-theme{:where(:root){--rh-palette-primary:#0000ff;--rh-palette-text:#111111;color-scheme:light;}}'
    )
    expect(page.ids[0]).toMatch(/^rh-root-/)
    document.head.innerHTML = page.tag
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const wrapper = container.children[2]

    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { App, cache } = createApp(false)
    await act(async () => {
      hydrateRoot(container, <App />)
    })
    expect(error).not.toHaveBeenCalled()
    expect(container.innerHTML).toBe(html.replace('"/>', '">'))
    expect(container.children[2]).toBe(wrapper)
    // The browser cache writes the root rule itself, in place of the one of the page: the same declarations.
    expect(pageRoots()).toEqual([
      '@layerrh-theme{:where(:root){--rh-palette-primary:#0000ff;--rh-palette-text:#111111;color-scheme:light;}}',
    ])
    expect(cache.extract().ids.some((id) => id.startsWith('rh-root-'))).toBe(true)
  })
})

describe('a server render of the client build with style elements', () => {
  it('sends the :root rule as a style element, and hydrates with no warning and the same markup', async () => {
    const { html, page } = renderOnServer(true)
    expect(html).toMatch(/<style data-precedence="rh" data-href="rh-root-\w+/)
    // The markup carries the root rule, so the CSS of the page does not repeat it.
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
    expect(pageRoots()).toHaveLength(1)
  })
})

describe('a server render of the outermost provider under a CacheProvider', () => {
  /** The app under a cache of its own, with a component that writes its `useId`: one for each side. */
  function createCachedApp() {
    const style = createStyle(theme, { prefix: 'rm' })
    const cache = createCache({ prefix: 'rm' })
    const Box = style.styled('div', { name: 'Box' })(({ theme: view }) => ({
      color: view.palette.primary,
    }))
    const Labelled = () => {
      const id = useId()
      made.push(id)
      return <span data-testid="probe" id={id} />
    }
    const App = () => (
      <CacheProvider value={cache}>
        <style.ThemeProvider theme={theme}>
          <Box data-testid="outer">outer</Box>
          <Labelled />
        </style.ThemeProvider>
      </CacheProvider>
    )
    return { App, cache }
  }
  const made: string[] = []

  it('renders its root marker for a server only: the browser hydrates it with no warning, the same ids and the same elements', async () => {
    vi.stubGlobal('document', undefined)
    let html: string
    let css: string
    try {
      const server = createCachedApp()
      html = renderToString(<server.App />)
      css = extractPageStyles(server.cache, html).css
    } finally {
      vi.unstubAllGlobals()
    }
    expect(html).toMatch(/^<meta name="rm-root" content="rm-root-\w+"\/><div data-testid="outer"/)
    expect(css).toContain(':where(:root){--rm-palette-primary:#0000ff;}')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const outer = container.querySelector('[data-testid="outer"]')
    const probe = container.querySelector('[data-testid="probe"]') as HTMLElement

    made.length = 0
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { App, cache } = createCachedApp()
    await act(async () => {
      hydrateRoot(container, <App />)
    })
    expect(error).not.toHaveBeenCalled()
    expect(container.querySelector('[data-testid="outer"]')).toBe(outer)
    expect(container.querySelector('[data-testid="probe"]')).toBe(probe)
    expect(made.at(-1)).toBe(probe.id)
    expect(container.innerHTML).toBe(html.replace('"/>', '">'))
    expect(cache.extract().ids.some((id) => id.startsWith('rm-root-'))).toBe(true)
  })
})

describe('a classic server render with a component that reads useId', () => {
  const made: string[] = []
  function createLabelledApp() {
    const style = createStyle(theme, { prefix: 'rl', hasServerStyleElements: false })
    const Box = style.styled('div', { name: 'Box' })(({ theme: view }) => ({
      color: view.palette.primary,
    }))
    const Labelled = () => {
      const id = useId()
      made.push(id)
      return <span data-testid="probe" id={id} />
    }
    const App = () => (
      <style.ThemeProvider theme={theme}>
        <Box data-testid="outer">outer</Box>
        <Labelled />
      </style.ThemeProvider>
    )
    return { App, cache: style.cache }
  }

  it('renders its root marker for a server only: the browser hydrates it with no warning, the same ids and the same elements', async () => {
    vi.stubGlobal('document', undefined)
    let html: string
    try {
      const server = createLabelledApp()
      html = renderToString(<server.App />)
    } finally {
      vi.unstubAllGlobals()
    }
    expect(html).toMatch(/^<meta name="rl-root" content="rl-root-\w+"\/><div data-testid="outer"/)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const outer = container.querySelector('[data-testid="outer"]')
    const probe = container.querySelector('[data-testid="probe"]') as HTMLElement

    made.length = 0
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { App } = createLabelledApp()
    await act(async () => {
      hydrateRoot(container, <App />)
    })
    expect(error).not.toHaveBeenCalled()
    expect(container.querySelector('[data-testid="outer"]')).toBe(outer)
    expect(container.querySelector('[data-testid="probe"]')).toBe(probe)
    expect(made.at(-1)).toBe(probe.id)
    expect(container.innerHTML).toBe(html.replace('"/>', '">'))
  })
})
