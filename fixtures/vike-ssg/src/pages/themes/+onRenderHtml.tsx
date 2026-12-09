import { themesStyle } from '@umber-fixtures/shared/themesStyle'
import { extractPageStyles } from '@umber-style/core'
import { ThemeScript } from '@umber-style/react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { StrictMode } from 'react'
import { dangerouslySkipEscape, escapeInject } from 'vike/server'
import type { OnRenderHtmlAsync } from 'vike/types'
import { PAGE_DEFAULT, pageThemes } from '@umber-fixtures/shared/pageThemes'

// This page has its own outermost provider (one given `themes`), so it renders without the shell of the
// other pages, whose root provider is `isRoot` with classes on <html>.
export const onRenderHtml: OnRenderHtmlAsync = async (pageContext) => {
  const { Page } = pageContext
  const html = renderToString(
    <StrictMode>
      <Page />
    </StrictMode>
  )
  const { tag: styleTag } = extractPageStyles(themesStyle.cache, html)
  // The page's switch, applied on <html> before the first paint.
  const script = renderToStaticMarkup(
    <ThemeScript names={Object.keys(pageThemes)} defaultTheme={PAGE_DEFAULT} />
  )
  return escapeInject`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>UmberStyle fixture: themes</title>
    <link rel="icon" href="data:," />
    ${dangerouslySkipEscape(styleTag)}
    ${dangerouslySkipEscape(script)}
  </head>
  <body>
    <div id="root">${dangerouslySkipEscape(html)}</div>
  </body>
</html>`
}
