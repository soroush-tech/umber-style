import createCache from '@umber-style/cache'
import { CacheProvider, createStyle } from '@umber-style/react'
import { renderToString } from 'react-dom/server'
import createInstance from './createInstance'

const light = { palette: { primary: '#1b5fd1' } }
const dark = { palette: { primary: '#8888ff' } }

/** The styling of an app, one cache that serves every page, and pages that differ in their outermost provider. */
function createApp() {
  const { styled, ThemeProvider } = createStyle(light)
  const cache = createCache({ key: 'roots' })
  const Box = styled('p', { name: 'Box' })(({ theme }) => ({ color: theme.palette.primary }))
  const inCache = (page: React.ReactElement) => <CacheProvider value={cache}>{page}</CacheProvider>
  const pages = {
    themes: inCache(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <Box>themes</Box>
      </ThemeProvider>
    ),
    single: inCache(
      <ThemeProvider theme={dark} colorScheme="dark">
        <Box>single</Box>
      </ThemeProvider>
    ),
    isRoot: inCache(
      <ThemeProvider theme={light} isRoot>
        <Box>root</Box>
      </ThemeProvider>
    ),
    none: inCache(<Box>none</Box>),
  }
  return { cache, pages }
}

/** Renders where there is no document, as a server does. */
function renderOnServer(node: React.ReactElement): string {
  vi.stubGlobal('document', undefined)
  try {
    return renderToString(node)
  } finally {
    vi.unstubAllGlobals()
  }
}

describe('the root theme of pages that one cache serves', () => {
  it('is in the critical CSS of the page that rendered it only, whichever page was rendered after', () => {
    const { cache, pages } = createApp()
    const themes = renderOnServer(pages.themes)
    const single = renderOnServer(pages.single)
    const isRoot = renderOnServer(pages.isRoot)
    const none = renderOnServer(pages.none)
    const { extractCritical } = createInstance(cache)
    expect(extractCritical(themes).css).toContain(':root[data-theme="dark"]')
    expect(extractCritical(single).css).toContain('color-scheme:dark')
    expect(extractCritical(single).css).not.toContain('data-theme')
    expect(extractCritical(isRoot).css).not.toContain(':root')
    expect(extractCritical(none).css).not.toContain(':root')
  })

  it('is in the global chunk of its page with its id, and in no other', () => {
    const { cache, pages } = createApp()
    const themes = renderOnServer(pages.themes)
    const none = renderOnServer(pages.none)
    const { extractCriticalToChunks, constructStyleTagsFromChunks } = createInstance(cache)
    const [themesGlobal] = extractCriticalToChunks(themes).styles
    const [noneGlobal] = extractCriticalToChunks(none).styles
    expect(themesGlobal.ids.filter((id) => id.startsWith('roots-root-'))).toHaveLength(1)
    expect(noneGlobal.ids.filter((id) => id.startsWith('roots-root-'))).toHaveLength(0)
    expect(constructStyleTagsFromChunks(extractCriticalToChunks(themes))).toContain(':root')
  })
})
