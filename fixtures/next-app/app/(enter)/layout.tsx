import { Hydrated } from '@umber-fixtures/shared/interactive'
import type { ReactNode } from 'react'

export const metadata = { title: 'UmberStyle enter', icons: { icon: 'data:,' } }

// A root layout of its own with nothing of the client build's styles in it: the pages below hold
// `on('enter')` in server components only.
export default function EnterLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Hydrated />
      </body>
    </html>
  )
}
