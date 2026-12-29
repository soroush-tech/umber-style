import { styled } from '@umber-style/vue'
import { Chip } from './components'

/** Only the browser renders this chunk, and nothing else reads the accent colour of the theme. */
export const Note = styled('p', { name: 'Note' })(
  ({ theme }) => ({ color: theme.palette.accent, padding: 2 }),
  ({ gap }) => ({ padding: gap as number })
)

export const BigChip = styled(Chip, { name: 'BigChip' })({ padding: 9 })
