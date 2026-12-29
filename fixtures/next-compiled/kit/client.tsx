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

/** A static base, and a color that a prop picks: the base is in the CSS file, each color is a class of the run time. */
export const VariantButton = styled('button', { name: 'VariantButton' })<{ variant?: boolean }>(
  { color: '#ffffff', padding: '8px 16px', border: 0, borderRadius: 6, cursor: 'pointer' },
  ({ variant }) => ({ background: variant ? '#635147' : '#000000' })
)

/** A static base, and a value that comes from a prop as it is: each width is a class of the run time. */
export const WidthBox = styled('div', { name: 'WidthBox' })<{ width: number }>(
  { color: '#ffffff', background: '#635147', padding: 8, borderRadius: 6 },
  ({ width }) => ({ width })
)
