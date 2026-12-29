import { styled } from '@umber-style/react'
import { useEffect } from 'react'
import { Button } from './components'
import { mark } from './marks'

/** The server renders this chunk, so its styles are in the page before its CSS file is. */
const Card = styled('article', { name: 'Card' })<{ depth?: number; accent?: string }>(
  { padding: 10, margin: 5, color: '#444444', borderLeft: '4px solid #999999' },
  { '&:hover': { color: '#000000', borderLeftColor: '#222222' } },
  ({ depth = 0, accent }) => ({ padding: 10 + depth * 8, borderLeftColor: accent })
)

/** Another component over one of the first chunk. */
const WideButton = styled(Button, { name: 'WideButton' })<{ wide?: number }>(
  { width: 240, padding: 2 },
  ({ wide }) => ({ width: wide })
)

export { Card, WideButton }

export default function LazyCard({ isChanged }: { isChanged: boolean }) {
  useEffect(() => mark('lazy'), [])
  return (
    <div>
      <Card data-hover>Card</Card>
      <Card data-hover depth={isChanged ? 3 : 2} accent={isChanged ? '#0b7a3b' : '#1b5fd1'}>
        Card with props
      </Card>
      <WideButton data-hover tone="#fbdcdc">
        Wide
      </WideButton>
      <WideButton data-hover wide={isChanged ? 300 : 280}>
        Wider
      </WideButton>
    </div>
  )
}
