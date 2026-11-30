import { styled, useTheme } from '@umber-style/react'

// Styled server components, defined at the top level of a module that the layout imports before the
// theme module: defining binds nothing, so `configure` still runs after it.
export const ServerCard = styled('section', { target: 'cfg-card' })(({ theme }) => ({
  color: theme.palette.primary,
  padding: theme.space[3],
}))

// A component selector of a component with a `target` needs no engine either.
export const ServerNote = styled('p', { name: 'CfgNote' })({
  margin: 0,
  [`${ServerCard}:hover &`]: { opacity: 0.8 },
})

/** What a server component reads with `useTheme()`: `serverTheme` of `configure`. */
export function ServerProbe() {
  const theme = useTheme()
  return <code data-testid="cfg-server-theme">{JSON.stringify(theme.breakpoints)}</code>
}
