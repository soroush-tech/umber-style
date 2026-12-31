import { PAGE_DEFAULT, pageThemes } from '@umber-fixtures/shared/pageThemes'
import { readThemeChoices } from '@umber-style/next/cookie'
import { themeAttributes, ThemeScript } from '@umber-style/react'
import type { ReactNode } from 'react'

export const metadata = {
  title: 'UmberStyle theme cookie, no registry',
  icons: { icon: 'data:,' },
}

// The layout of /themes-cookie with no `StyleRegistry` (#436): <html> has the chosen theme, and the
// providers render their defaults until the browser has mounted them (docs/nextjs.md, Limits).
export default async function ThemesCookieBareLayout({ children }: { children: ReactNode }) {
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
      <body>{children}</body>
    </html>
  )
}
