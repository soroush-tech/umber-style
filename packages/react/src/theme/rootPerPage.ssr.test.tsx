import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { createCache, extractPageStyles } from '@umber-style/core'
import { CacheProvider } from '../cache/CacheProvider'
import { createStyle } from '../style/createStyle'

afterEach(() => {
  vi.unstubAllGlobals()
})

const light = { palette: { primary: '#0000ff', text: '#111111' } }
const dark = { palette: { primary: '#8888ff', text: '#eeeeee' } }

/** One engine, and the pages of a prerender that differ in their outermost provider. */
function createPages(options: { hasServerStyleElements?: boolean } = {}) {
  const style = createStyle(light, { prefix: 'rp', ...options })
  const Box = style.styled('div', { name: 'Box' })(({ theme }) => ({
    color: theme.palette.primary,
  }))
  const pages = {
    themes: (
      <style.ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <Box>themes</Box>
      </style.ThemeProvider>
    ),
    isRoot: (
      <style.ThemeProvider theme={light} isRoot>
        <Box>root</Box>
      </style.ThemeProvider>
    ),
    single: (
      <style.ThemeProvider theme={dark} colorScheme="dark">
        <Box>single</Box>
      </style.ThemeProvider>
    ),
    none: <Box>none</Box>,
  }
  /** Renders a page as a server does, then asks for its CSS, before the next page. */
  const render = (name: keyof typeof pages) => {
    vi.stubGlobal('document', undefined)
    try {
      const html = renderToString(pages[name])
      return { html, css: extractPageStyles(style.cache, html).css }
    } finally {
      vi.unstubAllGlobals()
    }
  }
  return { render, pages }
}

/** The root rules of the set and of the single theme. */
const SET_RULE = ':root[data-theme="dark"]'
const SINGLE_RULE =
  ':where(:root){--rp-palette-primary:#8888ff;--rp-palette-text:#eeeeee;color-scheme:dark;}'

describe('the root theme of pages rendered one after the other on one engine', () => {
  it('is the one of the page that rendered it, in its markup, and in no other page', () => {
    const { render } = createPages()
    const themes = render('themes')
    expect(themes.html).toContain(SET_RULE)
    const isRoot = render('isRoot')
    expect(isRoot.html).not.toContain(':root')
    expect(isRoot.css).not.toContain(':root')
    const single = render('single')
    expect(single.html).toContain(SINGLE_RULE)
    expect(single.html).not.toContain('data-theme')
    for (const name of ['isRoot', 'none'] as const) {
      const page = render(name)
      expect(page.html).not.toContain(':root')
      expect(page.css).not.toContain(':root')
    }
    expect(render('themes').html).toContain(SET_RULE)
    const after = render('none')
    expect(after.css).not.toContain('data-theme')
    expect(after.css).not.toContain(SINGLE_RULE)
  })

  it('names its root in a marker where the style elements are not sent, and the page holds no root of another page', () => {
    const { render } = createPages({ hasServerStyleElements: false })
    const themes = render('themes')
    expect(themes.html).toMatch(/^<meta name="rp-root" content="rp-root-\w+"\/>/)
    expect(themes.html).not.toContain('<style')
    expect(themes.css).toContain(SET_RULE)
    for (const name of ['isRoot', 'none'] as const) {
      const page = render(name)
      expect(page.html).not.toContain('rp-root"')
      expect(page.css).not.toContain(':root')
    }
    const single = render('single')
    expect(single.css).toContain(':where(:root){--rp-palette-primary:#8888ff;color-scheme:dark;}')
    expect(single.css).not.toContain('data-theme')
  })

  it('renders no marker where there is a document', () => {
    const { pages } = createPages({ hasServerStyleElements: false })
    expect(renderToString(pages.themes)).not.toContain('rp-root')
  })
})

/** The pages of the design system's probe: a set, none, a theme, and a theme with `isRoot`. */
const probeBase = { palette: { text: '#000001', surface: '#000002' } }
const probeSet = { light: { palette: { text: '#aaaaa1' } }, dark: { palette: { text: '#aaaaa2' } } }
const probeTheme = { palette: { text: '#ccccc1' } }
const MARKS = ['aaaaa1', 'aaaaa2', 'ccccc1', 'data-theme']
const EXPECTED = { A: 'aaaaa1,aaaaa2,data-theme', B: '-', C: 'ccccc1', D: '-' }
const ORDERS = [
  ['A', 'B'],
  ['B', 'A'],
  ['A', 'D'],
  ['C', 'B'],
  ['A', 'C'],
  ['C', 'A'],
] as const

describe('the root theme of pages with different outermost providers in the classic mode', () => {
  const marks = (css: string) => MARKS.filter((mark) => css.includes(mark)).join(',') || '-'

  function createProbe() {
    const style = createStyle(probeBase, { prefix: 'u', hasServerStyleElements: false })
    const Box = style.styled('div', { name: 'Box' })(({ theme }) => ({
      color: theme.palette.text,
      background: theme.palette.surface,
    }))
    const pages = {
      A: (
        <style.ThemeProvider themes={probeSet} defaultTheme="light">
          <Box>a</Box>
        </style.ThemeProvider>
      ),
      B: <Box>b</Box>,
      C: (
        <style.ThemeProvider theme={probeTheme}>
          <Box>c</Box>
        </style.ThemeProvider>
      ),
      D: (
        <style.ThemeProvider theme={probeTheme} isRoot>
          <Box>d</Box>
        </style.ThemeProvider>
      ),
    }
    const render = (name: keyof typeof pages) => {
      vi.stubGlobal('document', undefined)
      try {
        return renderToString(pages[name])
      } finally {
        vi.unstubAllGlobals()
      }
    }
    return { style, render }
  }

  it.each(ORDERS.flatMap((order) => [[order, false] as const, [order, true] as const]))(
    'holds only its own root: %s, interleaved: %s',
    (order, isInterleaved) => {
      const { style, render } = createProbe()
      const page = (name: string, html: string) =>
        marks(html + extractPageStyles(style.cache, html).css)
      const got = isInterleaved
        ? order.map(render).map((html, index) => page(order[index], html))
        : order.map((name) => page(name, render(name)))
      expect(got).toEqual(order.map((name) => EXPECTED[name]))
    }
  )

  it('gives each page the root and the marker when one provider is above every page', () => {
    const style = createStyle(probeBase, { prefix: 'u', hasServerStyleElements: false })
    const Box = style.styled('div', { name: 'Box' })(({ theme }) => ({ color: theme.palette.text }))
    const pages = [
      <Box key="1">one</Box>,
      <style.ThemeProvider key="2" theme={probeTheme}>
        <Box>two</Box>
      </style.ThemeProvider>,
    ]
    vi.stubGlobal('document', undefined)
    try {
      for (const page of pages) {
        const html = renderToString(
          <style.ThemeProvider themes={probeSet} defaultTheme="light">
            {page}
          </style.ThemeProvider>
        )
        expect(html).toMatch(/^<meta name="u-root" content="u-root-\w+"\/>/)
        expect(extractPageStyles(style.cache, html).css).toContain('aaaaa1')
      }
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

/** The root rule of the single theme of the pages that share one cache: only the variables its page uses. */
const CACHED_SINGLE_RULE = ':where(:root){--rc-palette-primary:#8888ff;color-scheme:dark;}'

describe('the root theme of pages rendered one after the other on one cache of a CacheProvider', () => {
  /** One cache that serves every page, and the pages of a prerender that differ in their outermost provider. */
  function createCachedPages() {
    const style = createStyle(light, { prefix: 'rc' })
    const cache = createCache({ prefix: 'rc' })
    const Box = style.styled('div', { name: 'Box' })(({ theme }) => ({
      color: theme.palette.primary,
    }))
    const inCache = (page: ReactElement) => <CacheProvider value={cache}>{page}</CacheProvider>
    const pages = {
      themes: inCache(
        <style.ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <Box>themes</Box>
        </style.ThemeProvider>
      ),
      isRoot: inCache(
        <style.ThemeProvider theme={light} isRoot>
          <Box>root</Box>
        </style.ThemeProvider>
      ),
      single: inCache(
        <style.ThemeProvider theme={dark} colorScheme="dark">
          <Box>single</Box>
        </style.ThemeProvider>
      ),
      none: inCache(<Box>none</Box>),
    }
    const render = (name: keyof typeof pages) => {
      vi.stubGlobal('document', undefined)
      try {
        return renderToString(pages[name])
      } finally {
        vi.unstubAllGlobals()
      }
    }
    /** The render, then the CSS of the page. */
    const renderPage = (name: keyof typeof pages) => {
      const html = render(name)
      return { html, css: extractPageStyles(cache, html).css }
    }
    return { cache, pages, render, renderPage }
  }

  it('names its root in a marker, and the page holds it and no root of another page', () => {
    const { renderPage } = createCachedPages()
    const themes = renderPage('themes')
    expect(themes.html).toMatch(/^<meta name="rc-root" content="rc-root-\w+"\/>/)
    expect(themes.html).not.toContain('<style')
    expect(themes.css).toContain(SET_RULE)
    for (const name of ['isRoot', 'none'] as const) {
      const page = renderPage(name)
      expect(page.html).not.toContain('rc-root"')
      expect(page.css).not.toContain(':root')
    }
    const single = renderPage('single')
    expect(single.css).toContain(CACHED_SINGLE_RULE)
    expect(single.css).not.toContain('data-theme')
    expect(renderPage('themes').css).toContain(SET_RULE)
    const after = renderPage('none')
    expect(after.css).not.toContain(':root')
    expect(after.css).not.toContain(CACHED_SINGLE_RULE)
  })

  it('holds the root of each page when the renders are done before either is extracted', () => {
    const { cache, render } = createCachedPages()
    const themes = render('themes')
    const single = render('single')
    const none = render('none')
    const themesAgain = render('themes')
    expect(extractPageStyles(cache, none).css).not.toContain(':root')
    expect(extractPageStyles(cache, themes).css).toBe(extractPageStyles(cache, themesAgain).css)
    expect(extractPageStyles(cache, themes).css).toContain(SET_RULE)
    expect(extractPageStyles(cache, single).css).toContain(CACHED_SINGLE_RULE)
    expect(extractPageStyles(cache, single).css).not.toContain('data-theme')
  })

  it('is the same CSS for a page whichever page the cache rendered before it', () => {
    const first = createCachedPages()
    first.render('single')
    const afterSingle = first.renderPage('themes').css
    const second = createCachedPages()
    expect(second.renderPage('themes').css).toBe(afterSingle)
  })

  it('renders no marker where there is a document', () => {
    const { cache, pages } = createCachedPages()
    expect(typeof document).toBe('object')
    expect(renderToString(pages.themes)).not.toContain('rc-root')
    expect(extractPageStyles(cache, '<p></p>').css).not.toContain(':root')
  })
})
