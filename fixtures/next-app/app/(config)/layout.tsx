import { Hydrated } from '@umber-fixtures/shared/interactive'
import { ThemeProvider } from '@umber-style/react'
import type { ReactNode } from 'react'
// The components first, the theme module after them: the order that failed a build before a definition
// stopped binding the default style.
import './server-parts'
import { configTheme } from './theme'
import Providers from './providers'

export const metadata = {
  title: 'UmberStyle configure after definitions',
  icons: { icon: 'data:,' },
}

// A root layout of its own: the theme of the page is the one of its outermost provider, of the server
// build, which sends it to the browser with the paths that are marked in it.
export default function ConfigLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <ThemeProvider theme={configTheme}>{children}</ThemeProvider>
        </Providers>
        <Hydrated />
      </body>
    </html>
  )
}
