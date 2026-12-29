import Link from 'next/link'
import { Button } from './client'
import { Card, Heading, Row } from './server'

/** A page of server components, with one client component. */
export function OtherPage({ home }: { home: string }) {
  return (
    <main>
      <Link href={home}>To home</Link>
      <Heading>Other</Heading>
      <Row>
        <Card>Card</Card>
        <Card gap={21}>Card with a gap</Card>
      </Row>
      <Button data-hover>Client base</Button>
      <Button data-hover tone="lime">
        Client in other
      </Button>
      <Button data-hover tone="aqua">
        Client again
      </Button>
    </main>
  )
}
