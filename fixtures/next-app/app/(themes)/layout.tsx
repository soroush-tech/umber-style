import { PAGE_DEFAULT, pageThemes } from '@umber-fixtures/shared/pageThemes'
import { ThemeScript } from '@umber-style/react'
import type { ReactNode } from 'react'

export const metadata = { title: 'UmberStyle themes', icons: { icon: 'data:,' } }

// A root layout of its own: the page below has its own outermost provider (one given `themes`), so it
// has no `isRoot` provider and no class on <html>. The script sets the page's attribute on <html>
// before the first paint, which React does not know of, hence `suppressHydrationWarning`.
export default function ThemesLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript names={Object.keys(pageThemes)} defaultTheme={PAGE_DEFAULT} />
      </head>
      <body>{children}</body>
    </html>
  )
}
