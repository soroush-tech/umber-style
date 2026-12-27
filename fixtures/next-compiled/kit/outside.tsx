import 'server-only'
import './setup'
import { styled } from '@umber-style/react'

// The step before the build cannot run a module that imports `server-only`, so this one stays at run time.
export const Outside = styled('p', { name: 'Outside' })<{ gap?: number }>(
  { color: 'teal', margin: 1 },
  ({ gap }) => (gap ? { margin: gap } : undefined)
)
