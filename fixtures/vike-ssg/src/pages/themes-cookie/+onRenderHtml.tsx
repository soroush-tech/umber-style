import { PAGE_DEFAULT, pageThemes } from '@umber-fixtures/shared/pageThemes'
import { style } from '@umber-fixtures/shared/style'
import { extractPageStyles } from '@umber-style/core'
import { themeAttributes, ThemeScript } from '@umber-style/react'
import { readThemeChoices } from '@umber-style/server/cookie'
import { withThemeCookies } from '@umber-style/server/request'
import { StrictMode } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { dangerouslySkipEscape, escapeInject } from 'vike/server'
import type { OnRenderHtmlAsync } from 'vike/types'

// The page of the four cases, rendered with the theme choices of the request: the chosen theme is in the
// first HTML, on <html> and on the element of the panel.
export const onRenderHtml: OnRenderHtmlAsync = async (pageContext) => {
  const { Page } = pageContext
  const choices = readThemeChoices(pageContext.headers?.cookie)
  const options = { names: Object.keys(pageThemes), defaultTheme: PAGE_DEFAULT, choices }
  // The one line that gives the providers the cookies of this request.
  const html = withThemeCookies(pageContext.headers?.cookie, () =>
    renderToString(
      <StrictMode>
        <Page />
      </StrictMode>
    )
  )
  const { tag: styleTag } = extractPageStyles(style.cache, html)
  // The names and the values are checked by themeAttributes.
  const attributes = Object.entries(themeAttributes(options))
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('')
  const script = renderToStaticMarkup(<ThemeScript {...options} />)
  const documentHtml = escapeInject`<!doctype html>
<html lang="en"${dangerouslySkipEscape(attributes)}>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>UmberStyle fixture: theme cookie</title>
    <link rel="icon" href="data:," />
    ${dangerouslySkipEscape(styleTag)}
    ${dangerouslySkipEscape(script)}
  </head>
  <body>
    <div id="root">${dangerouslySkipEscape(html)}</div>
  </body>
</html>`
  return { documentHtml }
}
