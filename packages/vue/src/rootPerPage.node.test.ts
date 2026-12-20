// @vitest-environment node
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { extractPageStyles } from '@umber-style/core'
import { createStyle } from './createStyle'

const light = { palette: { primary: '#0000ff', text: '#111111' } }
const dark = { palette: { primary: '#8888ff', text: '#eeeeee' } }

/** One engine, and the pages of a prerender that differ in their outermost provider. */
function createPages() {
  const style = createStyle(light, { prefix: 'vp' })
  const Box = style.styled('div', { name: 'Box' })(({ theme }) => ({
    color: theme.palette.primary,
  }))
  const pages = {
    themes: () =>
      h(style.ThemeProvider, { themes: { light, dark }, defaultTheme: 'light' }, () => h(Box)),
    isRoot: () => h(style.ThemeProvider, { theme: light, isRoot: true }, () => h(Box)),
    single: () => h(style.ThemeProvider, { theme: dark, colorScheme: 'dark' }, () => h(Box)),
    none: () => h(Box),
  }
  /** Renders a page with a context of its own, as a server does. */
  const render = async (name: keyof typeof pages) => {
    const context = {}
    const html = await renderToString(createSSRApp(pages[name]), context)
    return { html, context }
  }
  return { style, render }
}

const SET_RULE = ':root[data-theme="dark"]'
const SINGLE_RULE = ':where(:root){--vp-palette-primary:#8888ff'

describe('the root theme of Vue pages rendered one after the other on one engine', () => {
  it('is the one of the page that rendered it when the context is given, whenever it is extracted', async () => {
    const { style, render } = createPages()
    const themes = await render('themes')
    const isRoot = await render('isRoot')
    const single = await render('single')
    const none = await render('none')
    const css = ({ html, context }: typeof themes) =>
      extractPageStyles(style.cache, html, { context }).css
    // Extracted after all four rendered: the engine's root is the single theme's.
    expect(css(themes)).toContain(SET_RULE)
    expect(css(themes)).not.toContain(SINGLE_RULE)
    expect(css(isRoot)).not.toContain(':root')
    expect(css(single)).toContain(SINGLE_RULE)
    expect(css(single)).not.toContain(SET_RULE)
    expect(css(none)).not.toContain(':root')
  })

  it('keeps pages apart when two renders run at once', async () => {
    const { style, render } = createPages()
    const [themes, single] = await Promise.all([render('themes'), render('single')])
    expect(extractPageStyles(style.cache, themes.html, { context: themes.context }).css).toContain(
      SET_RULE
    )
    expect(
      extractPageStyles(style.cache, single.html, { context: single.context }).css
    ).not.toContain(SET_RULE)
  })

  it('is the root declared last in every page without the context: the old way', async () => {
    const { style, render } = createPages()
    await render('themes')
    const none = await render('none')
    expect(extractPageStyles(style.cache, none.html).css).toContain(SET_RULE)
    const single = await render('single')
    const after = await render('none')
    expect(extractPageStyles(style.cache, after.html).css).toContain(SINGLE_RULE)
    expect(
      extractPageStyles(style.cache, after.html, { context: after.context }).css
    ).not.toContain(':root')
    expect(single.context).not.toBe(after.context)
  })
})
