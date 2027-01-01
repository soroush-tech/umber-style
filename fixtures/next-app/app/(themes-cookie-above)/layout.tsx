import { StyleRegistry } from '@umber-style/next'
import type { ReactNode } from 'react'

export const metadata = {
  title: 'UmberStyle theme cookie, registry above',
  icons: { icon: 'data:,' },
}

// A `StyleRegistry` above the layout that reads the theme cookies (#436): it renders before the read, so
// the providers get no choices (docs/nextjs.md, Limits).
export default function ThemesCookieAboveLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StyleRegistry>{children}</StyleRegistry>
      </body>
    </html>
  )
}
