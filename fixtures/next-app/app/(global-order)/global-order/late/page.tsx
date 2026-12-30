import { Global } from '@umber-fixtures/shared/style'
import { Suspense } from 'react'

export const dynamic = 'force-dynamic'

// An async server component: its `Global` comes with a later piece of the stream, after the rules of
// the client components are in the page.
async function Late() {
  await new Promise((resolve) => setTimeout(resolve, 400))
  return (
    <>
      <Global styles={{ body: { color: 'rgb(200, 0, 0)', letterSpacing: '5px' } }} />
      <p data-testid="late-global">Arrived late</p>
    </>
  )
}

export default function GlobalOrderLatePage() {
  return (
    <main data-testid="page-global-order-late">
      <Suspense fallback={<p>Loading</p>}>
        <Late />
      </Suspense>
    </main>
  )
}
