import { styled } from '@umber-style/react'
import { Chip } from './components'

/** Only the browser renders this chunk, and nothing else reads the accent colour of the theme. */
export const Note = styled('p', { name: 'Note' })<{ gap?: number }>(
  ({ theme }) => ({ color: theme.palette.accent, padding: 2 }),
  ({ gap }) => ({ padding: gap })
)

export const BigChip = styled(Chip, { name: 'BigChip' })({ padding: 9 })

export default function Extra() {
  return (
    <div>
      <Note>Note</Note>
      <Note gap={11}>Note with a gap</Note>
      <BigChip data-hover tone="#fff3c4">
        Big chip
      </BigChip>
    </div>
  )
}
