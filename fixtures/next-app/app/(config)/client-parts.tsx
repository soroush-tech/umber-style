'use client'

import { styled, useTheme } from '@umber-style/react'

// Styled client components, defined before the providers file imports the theme module.
export const ClientBadge = styled('span', { name: 'CfgBadge' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  // A part marked asIs() on the server: its real value, as a token that has no variable.
  width: theme.breakpoints.md,
  display: 'inline-block',
}))

/** What a client component reads below a provider of the server build: the theme that crossed, with its marks. */
export function ClientProbe() {
  const theme = useTheme()
  return <code data-testid="cfg-client-theme">{JSON.stringify(theme.breakpoints)}</code>
}
