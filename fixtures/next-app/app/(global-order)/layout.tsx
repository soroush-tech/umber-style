import { Hydrated } from '@umber-fixtures/shared/interactive'
import { styled, ThemeProvider } from '@umber-fixtures/shared/style'
import { lightTheme } from '@umber-fixtures/shared/themes'
import { StyleRegistry } from '@umber-style/next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ClientBodyColor } from './client'

export const metadata = { title: 'UmberStyle global order', icons: { icon: 'data:,' } }

// A styled `body` of a server layout: its class is in the components layer, so it wins over every
// `Global` for `body`, that of the client component below too.
const Body = styled('body', { name: 'Body' })({ textIndent: '2px' })

// A root layout of its own for the pages that set one property of `body` in a server component and in a
// client component: the client's wins, on a first load and after a navigation that adds the server's late.
export default function GlobalOrderLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <Body>
        <StyleRegistry>
          <ThemeProvider theme={lightTheme} colorScheme="light" isRoot>
            <ClientBodyColor />
            <nav>
              <Link href="/global-order" data-testid="link-global-order">
                Page
              </Link>
              <Link href="/global-order/late" data-testid="link-global-order-late">
                Late
              </Link>
            </nav>
            {children}
          </ThemeProvider>
        </StyleRegistry>
        <Hydrated />
      </Body>
    </html>
  )
}
