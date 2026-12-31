import { StyleRegistry } from '@umber-style/next'
import { PAGE_DEFAULT, pageThemes } from '@umber-fixtures/shared/pageThemes'
import { readThemeChoices } from '@umber-style/next/cookie'
import { themeAttributes, ThemeScript } from '@umber-style/react'
import type { ReactNode } from 'react'

export const metadata = { title: 'UmberStyle theme cookie', icons: { icon: 'data:,' } }

// A root layout of its own that reads the theme cookies of the request (#330), so its two routes, and no
// other route of the app, are rendered for each request. `ThemeScript` with `choices` corrects a stale
// cookie before the first paint; the attribute it may then change on <html> is why the warning is off.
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
