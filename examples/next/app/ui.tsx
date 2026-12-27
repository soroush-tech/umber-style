// No 'use client': server components render these, and client components may import them too.
import { styled } from './style'

export const Main = styled('main')(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: theme.space[4],
  maxWidth: 920,
  marginInline: 'auto',
  padding: theme.space[5],
  [`@media (min-width: ${theme.breakpoints.md})`]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    '& > header': { gridColumn: '1 / -1' },
  },
}))

export const Heading = styled('h1')({ margin: 0, fontSize: '2rem', lineHeight: 1.15 })

export const Card = styled('section', { name: 'Card' })(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.space[3],
  backgroundColor: theme.palette.surface,
  border: `1px solid ${theme.palette.border}`,
  borderRadius: theme.radii.lg,
  padding: theme.space[5],
}))

export const Title = styled('h2')(({ theme }) => ({ margin: 0, fontSize: theme.fontSizes.lg }))

export const Caption = styled('p')(({ theme }) => ({
  margin: 0,
  color: theme.palette.muted,
  fontSize: theme.fontSizes.sm,
}))

export const Row = styled('div')(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: theme.space[2],
  minHeight: 36,
}))

export const Tile = styled('div', { name: 'Tile' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  borderRadius: theme.radii.md,
  padding: theme.space[4],
  fontWeight: 600,
}))

export const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  font: 'inherit',
  fontSize: theme.fontSizes.sm,
  fontWeight: 600,
  cursor: 'pointer',
  paddingBlock: theme.space[2],
  paddingInline: theme.space[4],
  borderRadius: theme.radii.full,
  border: `1px solid ${theme.palette.border}`,
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
  '&:hover': { borderColor: theme.palette.primary },
  '&:focus-visible': { outline: `2px solid ${theme.palette.primary}`, outlineOffset: 2 },
  '&[aria-pressed="true"]': {
    backgroundColor: theme.palette.primary,
    borderColor: theme.palette.primary,
    color: theme.palette.onPrimary,
  },
}))
