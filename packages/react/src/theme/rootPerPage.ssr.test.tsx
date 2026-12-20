import { renderToString } from 'react-dom/server'
import { extractPageStyles } from '@umber-style/core'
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
  return { render }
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

  it('stays in the CSS of the pages after it where the style elements are not sent: the old limit', () => {
    const { render } = createPages({ hasServerStyleElements: false })
    expect(render('themes').css).toContain(SET_RULE)
    expect(render('isRoot').css).toContain(SET_RULE)
  })
})
