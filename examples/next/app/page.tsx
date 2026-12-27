import { Counter } from './counter'
import { Caption, Card, Heading, Main, Tile, Title } from './ui'

// A server component: these styled components send no JavaScript of their own to the browser.
export default function HomePage() {
  return (
    <Main>
      <header>
        <Heading>UmberStyle with Next.js</Heading>
        <p>Server and client components styled the same way, with no CSS files.</p>
      </header>
      <Card>
        <Title>Server component</Title>
        <Caption>The first HTML holds these styles, so they apply with scripts off.</Caption>
        <Tile>Rendered on the server</Tile>
      </Card>
      <Card>
        <Title>Client component</Title>
        <Caption>State and keyframes; the same styled and the same theme.</Caption>
        <Counter />
      </Card>
    </Main>
  )
}
