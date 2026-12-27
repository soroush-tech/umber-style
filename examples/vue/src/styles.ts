import {
  globalStyles,
  keyframes,
  StyleSheet,
  styled,
  type Theme,
  type ThemeRefs,
} from '@umber-style/vue'

export const base = globalStyles((theme) => ({
  '*, *::before, *::after': { boxSizing: 'border-box' },
  body: {
    margin: 0,
    backgroundColor: theme.palette.bg,
    color: theme.palette.text,
    fontFamily: theme.font,
    lineHeight: 1.55,
  },
}))

// A function of the theme.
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

// A plain object.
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

export const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  font: 'inherit',
  fontSize: theme.fontSizes.sm,
  fontWeight: 600,
  cursor: 'pointer',
  textDecoration: 'none',
  paddingBlock: theme.space[2],
  paddingInline: theme.space[4],
  borderRadius: theme.radii.full,
  border: `1px solid ${theme.palette.border}`,
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
  transition: `translate ${theme.fast}`,
  '&:hover': { borderColor: theme.palette.primary, translate: '0 -1px' },
  '&:focus-visible': { outline: `2px solid ${theme.palette.primary}`, outlineOffset: 2 },
  '&[aria-pressed="true"]': {
    backgroundColor: theme.palette.primary,
    borderColor: theme.palette.primary,
    color: theme.palette.onPrimary,
  },
}))

type Refs = ThemeRefs<Theme>

const variants = {
  solid: (theme: Refs) => ({
    backgroundColor: theme.palette.primary,
    color: theme.palette.onPrimary,
  }),
  outline: (theme: Refs) => ({
    borderColor: theme.palette.primary,
    color: theme.palette.primary,
  }),
  ghost: () => ({ borderColor: 'transparent', backgroundColor: 'transparent' }),
}

const sizes = {
  sm: { padding: '2px 10px' },
  md: {},
  lg: { padding: '12px 24px', fontSize: '1rem' },
}

export type VariantName = keyof typeof variants
export type SizeName = keyof typeof sizes

// Variants from attributes: `shouldForwardProp` keeps them off the element.
export const Variant = styled(Button, {
  name: 'Variant',
  shouldForwardProp: (prop) => prop !== 'variant' && prop !== 'sizing',
})(({ theme, variant, sizing }: { theme: Refs; variant: VariantName; sizing: SizeName }) => [
  variants[variant](theme),
  sizes[sizing],
])

// Extending: one element with the styles of both.
export const Wide = styled(Button, { name: 'Wide' })({ width: '100%', textAlign: 'center' })

const pulse = keyframes({ '50%': { scale: 1.3, opacity: 0.5 } }, { label: 'pulse' })

export const Dot = styled('span')(({ theme }) => ({
  display: 'inline-block',
  width: 12,
  height: 12,
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.primary,
  animation: `${pulse} 1.6s ease-in-out infinite`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
}))

export const Track = styled('div')(({ theme }) => ({
  height: 16,
  overflow: 'hidden',
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.sunken,
}))

export const Fill = styled('div')(({ theme }) => ({
  height: '100%',
  backgroundColor: theme.palette.primary,
}))

export const Range = styled('input')(({ theme }) => ({
  width: '100%',
  accentColor: theme.palette.primary,
}))

export const Chip = styled('button', { name: 'Chip' })(({ theme }) => ({
  font: 'inherit',
  fontSize: theme.fontSizes.sm,
  cursor: 'pointer',
  padding: '4px 14px',
  borderRadius: theme.radii.md,
  border: `1px dashed ${theme.palette.border}`,
  backgroundColor: 'transparent',
  color: theme.palette.text,
}))

export const sheet = StyleSheet.create((theme) => ({
  done: {
    borderStyle: 'solid',
    borderColor: theme.palette.primary,
    backgroundColor: theme.palette.sunken,
    textDecoration: 'line-through',
  },
}))
