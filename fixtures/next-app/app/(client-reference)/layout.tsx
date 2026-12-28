import './setup'
import { Hydrated } from '@umber-fixtures/shared/interactive'
import type { ReactNode } from 'react'

export const metadata = { title: 'UmberStyle client reference', icons: { icon: 'data:,' } }

// A root layout of its own, with no provider: the pages use the default style.
export default function ClientReferenceLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Hydrated />
      </body>
    </html>
  )
}
