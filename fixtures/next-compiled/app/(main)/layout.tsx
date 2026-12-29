import type { ReactNode } from 'react'
import { Providers } from '../../kit/Providers'

export const metadata = { title: 'UmberStyle fixture', icons: { icon: 'data:,' } }

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
