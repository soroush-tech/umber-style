import { styled } from '@umber-style/vue'
import { Button } from './components'

/** The server renders this chunk, so its styles are in the page before its CSS file is. */
export const Card = styled('article', { name: 'Card' })(
  { padding: 10, margin: 5, color: '#444444', borderLeft: '4px solid #999999' },
  { '&:hover': { color: '#000000', borderLeftColor: '#222222' } },
  ({ depth = 0, accent }) => ({
    padding: 10 + (depth as number) * 8,
    borderLeftColor: accent as string,
  })
)

/** Another component over one of the first chunk. */
export const WideButton = styled(Button, { name: 'WideButton' })(
  { width: 240, padding: 2 },
  ({ wide }) => ({ width: wide as number })
)
