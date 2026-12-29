import { styled } from '@umber-style/react'
import { Button, Title } from './components'

/** Only on this page, and rendered with props that change what its base says. */
export const Card = styled('article', { name: 'Card' })<{ depth?: number; accent?: string }>(
  { padding: 10, margin: 5, color: '#444444', borderLeft: '4px solid #999999' },
  { '&:hover': { color: '#000000' } },
  ({ depth = 0, accent }) => ({ padding: 10 + depth * 8, borderLeftColor: accent })
)

/** The style of `Tag` in `components.ts`. */
export const Tag = styled('span', { name: 'Tag' })<{ gap?: number }>(
  { display: 'inline-block', padding: 6, backgroundColor: '#ffe9b0' },
  ({ gap }) => ({ padding: gap })
)

export default function LazyPage() {
  return (
    <>
      <Title>Lazy</Title>
      <Card data-hover>Card</Card>
      <Card data-hover depth={2} accent="#1b5fd1">
        Card with props
      </Card>
      <Tag gap={18}>Tag with a gap</Tag>
      <Button data-hover tone="#e4dcfb">
        Button
      </Button>
    </>
  )
}
