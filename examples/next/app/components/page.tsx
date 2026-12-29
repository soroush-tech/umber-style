import { styled } from '../style'
import { Caption, Card, Heading, Main, Row, Tile, Title } from '../ui'
import { Variants } from './variants'

// Extending a server component: one element with the styles of both.
const Outlined = styled(Tile, { name: 'Outlined' })(({ theme }) => ({
  backgroundColor: 'transparent',
  color: theme.palette.primary,
  border: `2px dashed ${theme.palette.primary}`,
}))

export default function ComponentsPage() {
  return (
    <Main>
      <header>
        <Heading>Components</Heading>
        <p>Variants in a client component, extending in a server component.</p>
      </header>
      <Card>
        <Title>Variants</Title>
        <Caption>Props choose the style, state chooses the props.</Caption>
        <Variants />
      </Card>
      <Card>
        <Title>Extending</Title>
        <Caption>styled(Tile) keeps the padding and changes the colours.</Caption>
        <Row>
          <Tile>Tile</Tile>
          <Outlined>styled(Tile)</Outlined>
        </Row>
      </Card>
    </Main>
  )
}
