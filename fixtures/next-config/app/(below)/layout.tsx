import { Hydrated } from '@umber-fixtures/shared/interactive'
import { ThemeProvider } from '@umber-style/react'
import type { ReactNode } from 'react'
import { ClientBareProbe } from '../client-parts'
import Providers from '../providers'
import { configTheme, setup } from '../setup'

// next build never calls register(): the root layout configures the default style as it loads, before
// any page of the build renders.
setup()

export const metadata = { title: 'UmberStyle configure at the top', icons: { icon: 'data:,' } }

// The client component below the provider of the server build: the other order.
export default function BelowLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ClientBareProbe />
        <ThemeProvider theme={configTheme}>
          <Providers>{children}</Providers>
        </ThemeProvider>
        <Hydrated />
      </body>
    </html>
  )
}
