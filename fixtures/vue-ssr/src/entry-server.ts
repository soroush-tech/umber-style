import { createBootScript } from '@umber-fixtures/shared/bootScript'
import { PAGE_DEFAULT, pageThemes } from '@umber-fixtures/shared/pageThemes'
import { extractPageStyles } from '@umber-style/core'
import { readThemeChoices } from '@umber-style/server/cookie'
import { withThemeCookies } from '@umber-style/server/request'
import { themeAttributes, themeScript } from '@umber-style/vue'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createApp } from './app'
import { darkClass, lightClass, style } from './style'
import { createThemesApp } from './themesApp'

// The approach of docs/server-rendering.md for Vue: render, then ask the cache for the CSS of this page.
/** Renders the page at `url`: its HTML, the style element of its CSS (with the nonce of the request), the boot script and the class of `<html>`. */
export async function render(url: string, nonce: string) {
  const app = createSSRApp(createApp(url))
  // The context of this render: the provider records its root in it, and the page's CSS is that of its root.
  const context = {}
  const html = await renderToString(app, context)
  return {
    html,
    styleTag: extractPageStyles(style.cache, html, {
      themes: [lightClass, darkClass],
      context,
      nonce,
    }).tag,
    boot: createBootScript(lightClass, darkClass),
    htmlClass: lightClass,
  }
}

/** Renders /themes-cookie with the theme choices of the `Cookie` header of the request, and the attributes of `<html>` for them. */
export async function renderThemes(cookie: string | undefined, nonce: string) {
  const choices = readThemeChoices(cookie)
  const options = { names: Object.keys(pageThemes), defaultTheme: PAGE_DEFAULT, choices }
  const context = {}
  // The one line that gives the providers the cookies of this request.
  const html = await withThemeCookies(cookie, () =>
    renderToString(createSSRApp(createThemesApp()), context)
  )
  return {
    html,
    styleTag: extractPageStyles(style.cache, html, { context, nonce }).tag,
    boot: themeScript(options),
    htmlClass: '',
    // The names and the values are checked by themeAttributes.
    htmlAttributes: Object.entries(themeAttributes(options))
      .map(([name, value]) => ` ${name}="${value}"`)
      .join(''),
  }
}
