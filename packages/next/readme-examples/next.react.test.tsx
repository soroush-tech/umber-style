// readme start
import { StyleRegistry } from '@umber-style/next'
import { styled } from '@umber-style/react'
import type { ReactNode } from 'react'
import { renderToString } from 'react-dom/server'

const Page = styled('main', { name: 'Page' })({ padding: 16 })

// app/layout.tsx: the registry goes once, around the page.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StyleRegistry>{children}</StyleRegistry>
      </body>
    </html>
  )
}
// readme end

vi.mock('next/navigation', () => ({ useServerInsertedHTML: () => undefined }))

it('renders the page inside the registry, which adds no element of its own', () => {
  const html = renderToString(
    <RootLayout>
      <Page>Hello</Page>
    </RootLayout>
  )
  expect(html).toMatch(/<body><main class="[^"]*page-root-[^"]+">Hello<\/main><\/body>/)
})
