'use client'

import './setup'
import { keyframes, styled } from '@umber-style/react'

const pulse = keyframes({ from: { opacity: 0.2 }, to: { opacity: 1 } })

export const Button = styled('button', { name: 'Button' })<{ tone?: string }>(
  ({ theme }) => ({ color: theme.palette.primary, padding: 4, border: 0 }),
  { '&:hover': { opacity: 0.5 } },
  ({ tone }) => (tone ? { backgroundColor: tone, padding: 12 } : undefined)
)
export const Panel = styled('section', { name: 'Panel' })(({ theme }) => ({
  display: 'grid',
  gap: theme.space[2],
}))
export const Pulse = styled('span', { name: 'Pulse' })({ animation: `${pulse} 1s infinite` })
