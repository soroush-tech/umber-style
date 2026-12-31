import { globalStyles, styled } from '@umber-style/vue'

export const Body = styled('main', { name: 'Body' })(({ theme }) => ({
  backgroundColor: theme.palette.background,
  color: theme.palette.text,
  padding: theme.space[3],
  fontFamily: 'sans-serif',
}))

export const Nav = styled('nav', { name: 'Nav' })(({ theme }) => ({
  display: 'flex',
  gap: theme.space[3],
  padding: theme.space[2],
  backgroundColor: theme.palette.surface,
  '& a': { color: theme.palette.primary },
}))

export const Title = styled('h1', { name: 'Title' })(({ theme }) => ({
  margin: 0,
  color: theme.palette.primary,
  fontSize: theme.fontSizes[4],
}))

/** A static base, which the build writes to a CSS file, and a padding that a prop picks over it. */
export const Card = styled('section', { name: 'Card' })(
  ({ theme }) => ({
    backgroundColor: theme.palette.surface,
    border: `1px solid ${theme.palette.border}`,
    borderRadius: theme.radii[2],
    padding: theme.space[1],
  }),
  ({ wide }) => (wide ? { padding: '24px' } : {})
)

export const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  color: theme.palette.onPrimary,
  backgroundColor: theme.palette.primary,
  border: 0,
  padding: theme.space[2],
}))

export const pageGlobals = globalStyles(({ palette }) => ({
  body: { margin: 0, backgroundColor: palette.background },
}))
