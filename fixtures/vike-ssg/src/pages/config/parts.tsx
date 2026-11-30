import { styled, useTheme } from '@umber-style/react'

// Styled components, defined at the top level of a module: defining binds nothing.
export const Card = styled('section', { target: 'cfg-card' })(({ theme }) => ({
  color: theme.palette.primary,
  padding: theme.space[3],
}))

export const Note = styled('p', { name: 'CfgNote' })({
  margin: 0,
  [`${Card}:hover &`]: { opacity: 0.8 },
})

export const Badge = styled('span', { name: 'CfgBadge' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  // A part with the mode asIs in the `$modes` of the theme: its real value, as a token that has no variable.
  width: theme.breakpoints.md,
  display: 'inline-block',
}))

/** What a component reads with `useTheme()` below the provider: the theme that it gave. */
export function ThemeProbe() {
  const theme = useTheme()
  return <code data-testid="cfg-client-theme">{JSON.stringify(theme.breakpoints)}</code>
}

/** What a component reads with no provider above it: the `serverTheme` of `configure`. */
export function BareProbe() {
  const theme = useTheme()
  return <code data-testid="cfg-client-bare">{JSON.stringify(theme.breakpoints)}</code>
}
