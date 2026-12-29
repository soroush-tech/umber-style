import { connection } from 'next/server'
import { Suspense } from 'react'
import { Button } from '../../../kit/client'
import { Card, Heading } from '../../../kit/server'

/** What the server renders for the request, after the part that was prerendered. */
async function Late() {
  await connection()
  return (
    <>
      <Card gap={21}>Late card with a gap</Card>
      <Card>Late card</Card>
      <Button data-hover tone="lime">
        Late button
      </Button>
    </>
  )
}

export default function Page() {
  return (
    <main>
      <Heading>Partly prerendered</Heading>
      <Button data-hover>Base</Button>
      <Button data-hover tone="pink">
        Props
      </Button>
      <Suspense fallback={<p>Loading</p>}>
        <Late />
      </Suspense>
    </main>
  )
}
