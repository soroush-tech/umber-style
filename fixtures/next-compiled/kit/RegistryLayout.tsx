import './nonce'
import { StyleRegistry } from '@umber-style/next'
import type { ReactNode } from 'react'
import { Providers } from './Providers'

/** A root layout for the routes with a strict policy: `StyleRegistry` writes the styles, with the nonce of the request. */
export function RegistryLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StyleRegistry>
          <Providers>{children}</Providers>
        </StyleRegistry>
      </body>
    </html>
  )
}
