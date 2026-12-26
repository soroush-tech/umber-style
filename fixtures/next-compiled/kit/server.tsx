import './setup'
import { styled } from '@umber-style/react'

export const Card = styled('article', { name: 'Card' })<{ gap?: number }>(
  ({ theme }) => ({ backgroundColor: theme.palette.surface, padding: 8 }),
  ({ gap }) => (gap ? { padding: gap } : undefined)
)
export const Heading = styled('h1', { name: 'Heading' })(({ theme }) => ({
  color: theme.palette.accent,
  margin: 3,
}))
/** It has no name, so its class is that of the one in `loose.tsx`. */
export const Row = styled('div')({ display: 'flex', columnGap: 7 })
