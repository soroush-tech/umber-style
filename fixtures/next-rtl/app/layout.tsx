import type { ReactNode } from 'react'
import { Hydrated } from './client-panels'
import { setup } from './setup'

// next build never calls register(): the root layout configures the default style as it loads, before
// any page of the build renders.
setup()

export const metadata = { title: 'UmberStyle right to left', icons: { icon: 'data:,' } }

// The app writes the direction of the page on <html> itself.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        {children}
        <Hydrated />
      </body>
    </html>
  )
}
