'use client'

import { styled, useTheme } from '@umber-style/react'

// Styled client components, defined at the top level of a module: defining binds nothing.
export const ClientBadge = styled('span', { name: 'CfgBadge' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  // A part with the mode asIs in the `$modes` of the theme: its real value, as a token that has no variable.
  width: theme.breakpoints.md,
  display: 'inline-block',
}))

/** What a client component reads below a provider of the server build: the theme that crossed, with its `$modes`. */
export function ClientProbe() {
  const theme = useTheme()
  return <code data-testid="cfg-client-theme">{JSON.stringify(theme.breakpoints)}</code>
}

/** What a client component reads with no provider above it: the `serverTheme` of `configure`, in the browser too. */
export function ClientBareProbe() {
  const theme = useTheme()
  return <code data-testid="cfg-client-bare">{JSON.stringify(theme.breakpoints)}</code>
}
