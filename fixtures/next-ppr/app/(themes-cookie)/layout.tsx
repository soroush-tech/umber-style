import { StyleRegistry } from '@umber-style/next'
import { PAGE_DEFAULT, pageThemes } from '@umber-fixtures/shared/pageThemes'
import { readThemeChoices } from '@umber-style/next/cookie'
import { themeAttributes, ThemeScript } from '@umber-style/react'
import type { ReactNode } from 'react'

export const metadata = { title: 'UmberStyle theme cookie', icons: { icon: 'data:,' } }

export const instant = false

// A root layout of its own that reads the theme cookies of the request (#330), under `cacheComponents`: a
// layout that reads them above <html> builds only as one that blocks (`instant = false`), so its two routes
// are rendered for each request. No other route of the app changes.
export default async function ThemesCookieLayout({ children }: { children: ReactNode }) {
  const options = {
    names: Object.keys(pageThemes),
    defaultTheme: PAGE_DEFAULT,
    choices: await readThemeChoices(),
  }
  return (
    <html lang="en" {...themeAttributes(options)} suppressHydrationWarning>
      <head>
        <ThemeScript {...options} />
      </head>
      <body>
        <StyleRegistry>{children}</StyleRegistry>
      </body>
    </html>
  )
}
