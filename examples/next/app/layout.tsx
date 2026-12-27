import { StyleRegistry } from '@umber-style/next'
import { ThemeScript } from '@umber-style/react'
import type { ReactNode } from 'react'
import { Nav } from './nav'
import { Global, themes, ThemeProvider } from './style'

export const metadata = { title: 'UmberStyle with Next.js', icons: { icon: 'data:,' } }

// The script puts the stored theme on <html> before the first paint, so there is no flash. React does
// not know of that attribute, hence `suppressHydrationWarning`.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript names={Object.keys(themes)} defaultTheme="system" />
      </head>
      <body>
        <StyleRegistry>
          <ThemeProvider themes={themes} defaultTheme="system">
            <Global
              styles={(theme) => ({
                '*, *::before, *::after': { boxSizing: 'border-box' },
                body: {
                  margin: 0,
                  backgroundColor: theme.palette.bg,
                  color: theme.palette.text,
                  fontFamily: theme.font,
                  lineHeight: 1.55,
                },
              })}
            />
            <Nav />
            {children}
          </ThemeProvider>
        </StyleRegistry>
      </body>
    </html>
  )
}
